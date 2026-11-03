#!/usr/bin/env python3
"""Exploratory station clustering from hourly flows and local geography.

The script intentionally implements a compact course-project baseline rather
than the full research pipeline. It forms four normalized 24-hour station
profiles, measures functional dissimilarity with squared Hellinger distance,
weights a geographic nearest-neighbor graph by functional similarity, and
partitions the graph with spectral clustering.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import duckdb
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from sklearn.cluster import SpectralClustering
from sklearn.metrics import silhouette_score
from sklearn.neighbors import NearestNeighbors


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT / "data" / "hourly"
DEFAULT_COORDS = ROOT / "data" / "stations" / "station_coordinates_2023_2025.csv"
DEFAULT_OUTPUT = ROOT / "outputs" / "preliminary_clustering"
EARTH_RADIUS_KM = 6371.0088


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--coordinates", type=Path, default=DEFAULT_COORDS)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--n-clusters", type=int, default=12)
    parser.add_argument("--neighbors", type=int, default=7)
    parser.add_argument("--random-state", type=int, default=42)
    return parser.parse_args()


def load_profiles(data_dir: Path, coordinate_path: Path) -> tuple[pd.DataFrame, np.ndarray]:
    files = sorted(data_dir.glob("daily_hourly_station_flow_20*.parquet"))
    if not files:
        raise FileNotFoundError(f"no hourly Parquet files found in {data_dir}")
    if not coordinate_path.exists():
        raise FileNotFoundError(f"station coordinates not found: {coordinate_path}")

    coords = pd.read_csv(coordinate_path).drop_duplicates("station")
    required = {"station", "lat", "lng"}
    if not required.issubset(coords.columns):
        raise ValueError(f"coordinates require columns {sorted(required)}")

    placeholders = ", ".join("?" for _ in files)
    query = f"""
        SELECT station, is_weekend, hour,
               SUM(outflow)::DOUBLE AS outflow,
               SUM(inflow)::DOUBLE AS inflow
        FROM read_parquet([{placeholders}])
        GROUP BY station, is_weekend, hour
        ORDER BY station, is_weekend, hour
    """
    with duckdb.connect() as con:
        hourly = con.execute(query, [str(path) for path in files]).fetchdf()

    stations = coords.loc[coords.station.isin(hourly.station.unique())].copy()
    stations = stations.sort_values("station").reset_index(drop=True)
    station_index = {name: i for i, name in enumerate(stations.station)}

    # Four probability curves: weekday departures/arrivals and weekend
    # departures/arrivals. Block weights sum to one and give weekdays 5/7 of
    # total influence while treating arrival and departure symmetrically.
    raw = np.zeros((len(stations), 4, 24), dtype=np.float64)
    for row in hourly.itertuples(index=False):
        i = station_index.get(row.station)
        if i is None:
            continue
        base = 2 if int(row.is_weekend) else 0
        raw[i, base, int(row.hour)] += float(row.outflow)
        raw[i, base + 1, int(row.hour)] += float(row.inflow)

    totals = raw.sum(axis=2)
    valid = np.all(totals > 0, axis=1)
    if not np.all(valid):
        stations = stations.loc[valid].reset_index(drop=True)
        raw = raw[valid]
        totals = totals[valid]

    probabilities = raw / totals[:, :, None]
    block_weights = np.array([5 / 14, 5 / 14, 1 / 7, 1 / 7])
    features = (
        np.sqrt(probabilities)
        * np.sqrt(block_weights[None, :, None] / 2.0)
    ).reshape(len(stations), -1)

    stations["total_trips"] = raw.sum(axis=(1, 2)).astype(np.int64)
    stations["weekday_trip_share"] = (
        raw[:, :2, :].sum(axis=(1, 2)) / raw.sum(axis=(1, 2))
    )
    return stations, features


def build_graph(
    stations: pd.DataFrame, features: np.ndarray, q: int
) -> tuple[sparse.csr_matrix, pd.DataFrame, int]:
    n = len(stations)
    if not 1 <= q < n:
        raise ValueError(f"neighbors must be between 1 and {n - 1}")

    radians = np.radians(stations[["lat", "lng"]].to_numpy())
    knn = NearestNeighbors(n_neighbors=q + 1, metric="haversine")
    knn.fit(radians)
    distances, indices = knn.kneighbors(radians)

    undirected: dict[tuple[int, int], float] = {}
    for i in range(n):
        for distance, j in zip(distances[i, 1:], indices[i, 1:]):
            a, b = sorted((i, int(j)))
            key = (a, b)
            distance_km = float(distance * EARTH_RADIUS_KM)
            undirected[key] = min(undirected.get(key, np.inf), distance_km)

    pairs = np.array(list(undirected), dtype=np.int64)
    geo_km = np.array([undirected[tuple(pair)] for pair in pairs])
    h2 = np.sum((features[pairs[:, 0]] - features[pairs[:, 1]]) ** 2, axis=1)
    h = np.sqrt(np.maximum(h2, 0.0))

    local_scale = np.zeros(n, dtype=np.float64)
    incident: list[list[float]] = [[] for _ in range(n)]
    for (i, j), distance in zip(pairs, h):
        incident[int(i)].append(float(distance))
        incident[int(j)].append(float(distance))
    positive = h[h > 0]
    fallback = float(np.median(positive)) if len(positive) else 1.0
    for i, values in enumerate(incident):
        local_scale[i] = np.median(values) if values else fallback
    local_scale = np.maximum(local_scale, 1e-12)

    weights = np.exp(
        -h2 / (local_scale[pairs[:, 0]] * local_scale[pairs[:, 1]])
    )
    rows = np.r_[pairs[:, 0], pairs[:, 1]]
    cols = np.r_[pairs[:, 1], pairs[:, 0]]
    values = np.r_[weights, weights]
    affinity = sparse.csr_matrix((values, (rows, cols)), shape=(n, n))
    components, _ = connected_components(affinity, directed=False)

    edges = pd.DataFrame(
        {
            "source_station": stations.station.iloc[pairs[:, 0]].to_numpy(),
            "target_station": stations.station.iloc[pairs[:, 1]].to_numpy(),
            "geographic_distance_km": geo_km,
            "squared_hellinger_distance": h2,
            "affinity": weights,
        }
    )
    return affinity, edges, int(components)


def relabel_spatially(stations: pd.DataFrame, labels: np.ndarray) -> np.ndarray:
    centroids = (
        stations.assign(_label=labels)
        .groupby("_label")[["lat", "lng"]]
        .mean()
        .sort_values(["lat", "lng"], ascending=[False, True])
    )
    mapping = {old: new for new, old in enumerate(centroids.index, start=1)}
    return np.array([mapping[int(label)] for label in labels], dtype=np.int64)


def cluster_graph(
    affinity: sparse.csr_matrix,
    stations: pd.DataFrame,
    n_clusters: int,
    random_state: int,
) -> np.ndarray:
    if not 2 <= n_clusters < len(stations):
        raise ValueError("n-clusters must be at least 2 and below station count")
    model = SpectralClustering(
        n_clusters=n_clusters,
        affinity="precomputed",
        assign_labels="kmeans",
        n_init=20,
        random_state=random_state,
    )
    return relabel_spatially(stations, model.fit_predict(affinity))


def make_summary(stations: pd.DataFrame) -> pd.DataFrame:
    return (
        stations.groupby("cluster", as_index=False)
        .agg(
            stations=("station", "size"),
            total_trips=("total_trips", "sum"),
            mean_lat=("lat", "mean"),
            mean_lng=("lng", "mean"),
            mean_weekday_trip_share=("weekday_trip_share", "mean"),
        )
        .sort_values("cluster")
    )


def plot_map(stations: pd.DataFrame, output: Path) -> None:
    fig, ax = plt.subplots(figsize=(10, 11), constrained_layout=True)
    scatter = ax.scatter(
        stations.lng,
        stations.lat,
        c=stations.cluster,
        cmap="turbo",
        s=10,
        alpha=0.9,
        linewidths=0,
    )
    ax.set_title("Preliminary mobility-functional station clusters (2023–2025)")
    ax.set_xlabel("Longitude")
    ax.set_ylabel("Latitude")
    ax.set_aspect("equal", adjustable="datalim")
    legend = ax.legend(*scatter.legend_elements(), title="Cluster", loc="best", ncol=2)
    ax.add_artist(legend)
    fig.savefig(output, dpi=220)
    plt.close(fig)


def plot_cluster_profiles(
    stations: pd.DataFrame, features: np.ndarray, output: Path
) -> None:
    # Undo feature scaling only for visualization. Each block is normalized
    # independently, so cluster means remain comparable as hourly shares.
    block_weights = np.array([5 / 14, 5 / 14, 1 / 7, 1 / 7])
    sqrt_profiles = features.reshape(-1, 4, 24) / np.sqrt(
        block_weights[None, :, None] / 2.0
    )
    profiles = sqrt_profiles**2
    names = ["Weekday dep.", "Weekday arr.", "Weekend dep.", "Weekend arr."]
    colors = ["#2166ac", "#b2182b", "#67a9cf", "#ef8a62"]
    clusters = sorted(stations.cluster.unique())
    ncols = 3
    nrows = int(np.ceil(len(clusters) / ncols))
    fig, axes = plt.subplots(nrows, ncols, figsize=(14, 3.2 * nrows), sharex=True)
    axes = np.atleast_1d(axes).ravel()
    for ax, cluster in zip(axes, clusters):
        mask = stations.cluster.to_numpy() == cluster
        mean_profile = profiles[mask].mean(axis=0)
        for curve, name, color in zip(mean_profile, names, colors):
            ax.plot(range(24), curve, label=name, color=color, lw=1.8)
        ax.set_title(f"Cluster {cluster} (n={mask.sum()})")
        ax.set_xticks([0, 6, 12, 18, 23])
        ax.grid(alpha=0.2)
    for ax in axes[len(clusters) :]:
        ax.axis("off")
    axes[0].legend(fontsize=8, ncol=2)
    fig.suptitle("Mean normalized hourly signatures by preliminary cluster", y=1.002)
    fig.supxlabel("Hour of day")
    fig.supylabel("Within-curve trip share")
    fig.tight_layout()
    fig.savefig(output, dpi=220, bbox_inches="tight")
    plt.close(fig)


def diagnostics(
    stations: pd.DataFrame,
    features: np.ndarray,
    edges: pd.DataFrame,
    components: int,
    n_clusters: int,
    q: int,
    random_state: int,
) -> dict[str, object]:
    cluster_by_station = stations.set_index("station").cluster
    same = (
        edges.source_station.map(cluster_by_station).to_numpy()
        == edges.target_station.map(cluster_by_station).to_numpy()
    )
    cut_weight = float(edges.loc[~same, "affinity"].sum())
    all_weight = float(edges.affinity.sum())
    labels = stations.cluster.to_numpy()
    return {
        "analysis_period": "2023-2025",
        "stations": int(len(stations)),
        "clusters": int(n_clusters),
        "geographic_neighbors_q": int(q),
        "random_state": int(random_state),
        "graph_edges": int(len(edges)),
        "graph_connected_components": int(components),
        "functional_silhouette": float(silhouette_score(features, labels)),
        "edge_cut_weight_share": cut_weight / all_weight if all_weight else None,
        "mean_within_cluster_edge_h2": float(
            edges.loc[same, "squared_hellinger_distance"].mean()
        ),
        "mean_between_cluster_edge_h2": float(
            edges.loc[~same, "squared_hellinger_distance"].mean()
        ),
        "cluster_size_min": int(stations.groupby("cluster").size().min()),
        "cluster_size_median": float(stations.groupby("cluster").size().median()),
        "cluster_size_max": int(stations.groupby("cluster").size().max()),
        "note": "Exploratory baseline; K and q are user-set, not optimized.",
    }


def main() -> None:
    args = parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    stations, features = load_profiles(args.data_dir, args.coordinates)
    affinity, edges, components = build_graph(stations, features, args.neighbors)
    stations["cluster"] = cluster_graph(
        affinity, stations, args.n_clusters, args.random_state
    )

    summary = make_summary(stations)
    report = diagnostics(
        stations,
        features,
        edges,
        components,
        args.n_clusters,
        args.neighbors,
        args.random_state,
    )

    stations.to_csv(args.output_dir / "preliminary_station_clusters.csv", index=False)
    summary.to_csv(args.output_dir / "preliminary_cluster_summary.csv", index=False)
    edges.to_csv(args.output_dir / "preliminary_neighbor_edges.csv", index=False)
    with (args.output_dir / "preliminary_clustering_diagnostics.json").open("w") as fh:
        json.dump(report, fh, indent=2)
    plot_map(stations, args.output_dir / "preliminary_cluster_map.png")
    plot_cluster_profiles(
        stations, features, args.output_dir / "preliminary_cluster_signatures.png"
    )

    print(json.dumps(report, indent=2))
    print("\nCluster sizes")
    print(summary[["cluster", "stations", "total_trips"]].to_string(index=False))
    print(f"\nWrote results to {args.output_dir}")


if __name__ == "__main__":
    main()
