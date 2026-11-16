#!/usr/bin/env python3
"""Station clustering from daily hourly flows and local geography.

For every observed station-day-direction curve, the script first normalizes
the 24 hourly counts to shares. It then averages daily squared Hellinger
distances, weights a geographic nearest-neighbor graph by functional
similarity, and partitions the graph with spectral clustering.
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
from sklearn.metrics.pairwise import haversine_distances
from sklearn.neighbors import NearestNeighbors


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT / "data" / "hourly"
DEFAULT_COORDS = ROOT / "data" / "stations" / "station_coordinates_2023_2025.csv"
DEFAULT_OUTPUT = ROOT / "outputs" / "preliminary_clustering"
EARTH_RADIUS_KM = 6371.0088
LOCAL_TEMPORAL_SCALE_ORDER = 3
BLOCK_SPECS = (
    ("weekday_departures", 0, "outflow", 5.0 / 14.0),
    ("weekday_arrivals", 0, "inflow", 5.0 / 14.0),
    ("weekend_departures", 1, "outflow", 1.0 / 7.0),
    ("weekend_arrivals", 1, "inflow", 1.0 / 7.0),
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--coordinates", type=Path, default=DEFAULT_COORDS)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--n-clusters", type=int, default=12)
    parser.add_argument("--neighbors", type=int, default=7)
    parser.add_argument("--random-state", type=int, default=42)
    return parser.parse_args()


def parquet_files(data_dir: Path) -> list[Path]:
    files = sorted(data_dir.glob("daily_hourly_station_flow_20*.parquet"))
    if not files:
        raise FileNotFoundError(f"no hourly Parquet files found in {data_dir}")
    return files


def read_expression(files: list[Path]) -> str:
    escaped = [str(path).replace("'", "''") for path in files]
    return "read_parquet([" + ", ".join(f"'{path}'" for path in escaped) + "])"


def load_station_universe(
    data_dir: Path, coordinate_path: Path
) -> tuple[pd.DataFrame, list[Path], pd.Timestamp, pd.Timestamp]:
    files = parquet_files(data_dir)
    if not coordinate_path.exists():
        raise FileNotFoundError(f"station coordinates not found: {coordinate_path}")

    coords = pd.read_csv(coordinate_path).drop_duplicates("station")
    required = {"station", "lat", "lng"}
    if not required.issubset(coords.columns):
        raise ValueError(f"coordinates require columns {sorted(required)}")

    source = read_expression(files)
    query = f"""
        SELECT
            station,
            SUM(outflow + inflow)::DOUBLE AS total_trips,
            SUM(CASE WHEN is_weekend = 0 THEN outflow + inflow ELSE 0 END)::DOUBLE
                AS weekday_trips,
            SUM(CASE WHEN is_weekend = 0 THEN outflow ELSE 0 END)::DOUBLE AS wd_dep,
            SUM(CASE WHEN is_weekend = 0 THEN inflow ELSE 0 END)::DOUBLE AS wd_arr,
            SUM(CASE WHEN is_weekend = 1 THEN outflow ELSE 0 END)::DOUBLE AS we_dep,
            SUM(CASE WHEN is_weekend = 1 THEN inflow ELSE 0 END)::DOUBLE AS we_arr
        FROM {source}
        GROUP BY station
    """
    with duckdb.connect() as con:
        support = con.execute(query).fetchdf()
        bounds = con.execute(
            f"SELECT MIN(service_date), MAX(service_date) FROM {source}"
        ).fetchone()

    support = support.loc[(support[["wd_dep", "wd_arr", "we_dep", "we_arr"]] > 0).all(axis=1)]
    stations = coords.merge(support, on="station", how="inner", validate="one_to_one")
    stations = stations.sort_values("station").reset_index(drop=True)
    stations["total_trips"] = stations.total_trips.astype(np.int64)
    stations["weekday_trip_share"] = stations.weekday_trips / stations.total_trips
    stations = stations.drop(columns=["weekday_trips", "wd_dep", "wd_arr", "we_dep", "we_arr"])
    return stations, files, pd.Timestamp(bounds[0]), pd.Timestamp(bounds[1])


def build_candidate_graph(
    stations: pd.DataFrame, q: int
) -> tuple[np.ndarray, np.ndarray, np.ndarray, int, list[float]]:
    """Return directed q-NN candidates and their connected union edge set."""
    n = len(stations)
    if not LOCAL_TEMPORAL_SCALE_ORDER <= q < n:
        raise ValueError(
            f"neighbors must be between {LOCAL_TEMPORAL_SCALE_ORDER} and {n - 1}"
        )

    radians = np.radians(stations[["lat", "lng"]].to_numpy())
    knn = NearestNeighbors(n_neighbors=q + 1, metric="haversine").fit(radians)
    _, indices = knn.kneighbors(radians)
    geographic_neighbours = indices[:, 1:].astype(np.int64)

    edge_set: set[tuple[int, int]] = set()
    for i in range(n):
        for j in geographic_neighbours[i]:
            edge_set.add(tuple(sorted((i, int(j)))))

    def adjacency() -> sparse.csr_matrix:
        pairs_now = np.asarray(sorted(edge_set), dtype=np.int64)
        rows = np.r_[pairs_now[:, 0], pairs_now[:, 1]]
        cols = np.r_[pairs_now[:, 1], pairs_now[:, 0]]
        return sparse.csr_matrix((np.ones(len(rows)), (rows, cols)), shape=(n, n))

    graph = adjacency()
    n_components, labels = connected_components(graph, directed=False)
    initial_components = int(n_components)
    all_geo_km = haversine_distances(radians) * EARTH_RADIUS_KM
    bridge_distances: list[float] = []
    while n_components > 1:
        best: tuple[float, int, int] | None = None
        for left_component in range(n_components):
            left = np.flatnonzero(labels == left_component)
            for right_component in range(left_component + 1, n_components):
                right = np.flatnonzero(labels == right_component)
                sub = all_geo_km[np.ix_(left, right)]
                position = np.unravel_index(np.argmin(sub), sub.shape)
                candidate = (
                    float(sub[position]),
                    int(left[position[0]]),
                    int(right[position[1]]),
                )
                if best is None or candidate[0] < best[0]:
                    best = candidate
        assert best is not None
        edge_set.add(tuple(sorted((best[1], best[2]))))
        bridge_distances.append(best[0])
        graph = adjacency()
        n_components, labels = connected_components(graph, directed=False)

    pairs = np.asarray(sorted(edge_set), dtype=np.int64)
    geo_km = all_geo_km[pairs[:, 0], pairs[:, 1]]
    return geographic_neighbours, pairs, geo_km, initial_components, bridge_distances


def calendar_dates(start: pd.Timestamp, end: pd.Timestamp, is_weekend: int) -> pd.DatetimeIndex:
    dates = pd.date_range(start, end, freq="D")
    return dates[(dates.dayofweek >= 5) if is_weekend else (dates.dayofweek < 5)]


def load_daily_cube(
    files: list[Path], stations: pd.DataFrame, dates: pd.DatetimeIndex,
    is_weekend: int, value: str,
) -> np.ndarray:
    """Load station x service-day x hour counts without pooling dates."""
    station_index = pd.Series(np.arange(len(stations)), index=stations.station).to_dict()
    date_index = pd.Series(np.arange(len(dates)), index=dates.date).to_dict()
    cube = np.zeros((len(stations), len(dates), 24), dtype=np.float32)
    source = read_expression(files)
    query = f"""
        SELECT station, service_date, hour, SUM({value})::DOUBLE AS trips
        FROM {source}
        WHERE is_weekend = {int(is_weekend)} AND {value} > 0
        GROUP BY station, service_date, hour
        ORDER BY station, service_date, hour
    """
    with duckdb.connect() as con:
        result = con.execute(query)
        while True:
            chunk = result.fetch_df_chunk(vectors_per_chunk=20)
            if chunk.empty:
                break
            station_ids = chunk.station.map(station_index)
            day_ids = pd.to_datetime(chunk.service_date).dt.date.map(date_index)
            valid = station_ids.notna() & day_ids.notna()
            cube[
                station_ids.loc[valid].to_numpy(np.intp),
                day_ids.loc[valid].to_numpy(np.intp),
                chunk.loc[valid, "hour"].to_numpy(np.intp),
            ] = chunk.loc[valid, "trips"].to_numpy(np.float32)
    return cube


def daily_hellinger_signatures(
    files: list[Path], stations: pd.DataFrame, pairs: np.ndarray,
    start: pd.Timestamp, end: pd.Timestamp, chunk_size: int = 256,
) -> tuple[np.ndarray, np.ndarray]:
    """Average daily Hellinger distances on graph edges and mean plot curves."""
    edge_h2 = np.zeros(len(pairs), dtype=np.float64)
    mean_profiles = np.zeros((len(stations), 4, 24), dtype=np.float64)

    for block, (name, is_weekend, value, block_weight) in enumerate(BLOCK_SPECS):
        print(f"Loading and normalizing {name} ...", flush=True)
        dates = calendar_dates(start, end, is_weekend)
        cube = load_daily_cube(files, stations, dates, is_weekend, value)
        totals = cube.sum(axis=2, dtype=np.float64)
        observed = totals > 0
        if np.any(observed.sum(axis=1) == 0):
            bad = stations.loc[observed.sum(axis=1) == 0, "station"].head().tolist()
            raise ValueError(f"no observed daily curves in {name}: {bad}")

        cube /= np.where(observed, totals, 1.0)[:, :, None].astype(np.float32)
        mean_profiles[:, block, :] = np.divide(
            cube.sum(axis=1, dtype=np.float64),
            observed.sum(axis=1)[:, None],
        )
        np.sqrt(cube, out=cube)
        station_means = np.divide(
            cube.sum(axis=1, dtype=np.float64),
            observed.sum(axis=1)[:, None],
        ).astype(np.float32)
        rows, days = np.nonzero(~observed)
        cube[rows, days] = station_means[rows]

        block_h2 = np.empty(len(pairs), dtype=np.float64)
        for first in range(0, len(pairs), chunk_size):
            last = min(first + chunk_size, len(pairs))
            delta = cube[pairs[first:last, 0]] - cube[pairs[first:last, 1]]
            daily_squared = np.einsum("edh,edh->ed", delta, delta, optimize=True)
            block_h2[first:last] = daily_squared.mean(axis=1) / 2.0
        edge_h2 += block_weight * block_h2
        del cube

    return np.clip(edge_h2, 0.0, 1.0), mean_profiles


def build_affinity(
    stations: pd.DataFrame, geographic_neighbours: np.ndarray,
    pairs: np.ndarray, geo_km: np.ndarray, edge_h2: np.ndarray,
) -> tuple[sparse.csr_matrix, pd.DataFrame, np.ndarray, int]:
    """Apply third-neighbor temporal scaling and the paper affinity formula."""
    n = len(stations)
    pair_index = {tuple(pair): index for index, pair in enumerate(pairs.tolist())}
    temporal_d2 = 2.0 * edge_h2
    candidate_d = np.empty_like(geographic_neighbours, dtype=np.float64)
    for i in range(n):
        for position, j in enumerate(geographic_neighbours[i]):
            edge = pair_index[tuple(sorted((i, int(j))))]
            candidate_d[i, position] = np.sqrt(max(temporal_d2[edge], 0.0))
    local_scale = np.sort(candidate_d, axis=1)[:, LOCAL_TEMPORAL_SCALE_ORDER - 1]
    local_scale = np.maximum(local_scale, 1e-9)

    weights = np.exp(
        -temporal_d2 / (local_scale[pairs[:, 0]] * local_scale[pairs[:, 1]])
    )
    rows = np.r_[pairs[:, 0], pairs[:, 1]]
    cols = np.r_[pairs[:, 1], pairs[:, 0]]
    values = np.r_[weights, weights]
    affinity = sparse.csr_matrix((values, (rows, cols)), shape=(n, n))
    affinity.setdiag(1.0)
    components, _ = connected_components(affinity, directed=False)

    edges = pd.DataFrame(
        {
            "source_station": stations.station.iloc[pairs[:, 0]].to_numpy(),
            "target_station": stations.station.iloc[pairs[:, 1]].to_numpy(),
            "geographic_distance_km": geo_km,
            "mean_daily_squared_hellinger_distance": edge_h2,
            "temporal_distance_sqrt_2D": np.sqrt(temporal_d2),
            "source_local_scale": local_scale[pairs[:, 0]],
            "target_local_scale": local_scale[pairs[:, 1]],
            "affinity": weights,
        }
    )
    return affinity, edges, local_scale, int(components)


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
    affinity: sparse.csr_matrix, stations: pd.DataFrame,
    n_clusters: int, random_state: int,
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
        stations.lng, stations.lat, c=stations.cluster, cmap="turbo",
        s=10, alpha=0.9, linewidths=0,
    )
    ax.set_title("Mobility-functional station clusters (2023–2025)")
    ax.set_xlabel("Longitude")
    ax.set_ylabel("Latitude")
    ax.set_aspect("equal", adjustable="datalim")
    legend = ax.legend(*scatter.legend_elements(), title="Cluster", loc="best", ncol=2)
    ax.add_artist(legend)
    fig.savefig(output, dpi=220)
    plt.close(fig)


def plot_cluster_profiles(
    stations: pd.DataFrame, profiles: np.ndarray, output: Path
) -> None:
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
    for ax in axes[len(clusters):]:
        ax.axis("off")
    axes[0].legend(fontsize=8, ncol=2)
    fig.suptitle("Mean daily normalized hourly signatures by cluster", y=1.002)
    fig.supxlabel("Hour of day")
    fig.supylabel("Mean within-day trip share")
    fig.tight_layout()
    fig.savefig(output, dpi=220, bbox_inches="tight")
    plt.close(fig)


def diagnostics(
    stations: pd.DataFrame, mean_profiles: np.ndarray, edges: pd.DataFrame,
    components: int, initial_components: int, bridge_distances: list[float],
    local_scale: np.ndarray, n_clusters: int, q: int, random_state: int,
) -> dict[str, object]:
    cluster_by_station = stations.set_index("station").cluster
    same = (
        edges.source_station.map(cluster_by_station).to_numpy()
        == edges.target_station.map(cluster_by_station).to_numpy()
    )
    cut_weight = float(edges.loc[~same, "affinity"].sum())
    all_weight = float(edges.affinity.sum())
    labels = stations.cluster.to_numpy()
    block_weights = np.array([5 / 14, 5 / 14, 1 / 7, 1 / 7])
    display_features = (
        np.sqrt(mean_profiles) * np.sqrt(block_weights[None, :, None] / 2.0)
    ).reshape(len(stations), -1)
    distance_column = "mean_daily_squared_hellinger_distance"
    return {
        "analysis_period": "2023-2025",
        "stations": int(len(stations)),
        "clusters": int(n_clusters),
        "geographic_neighbors_q": int(q),
        "local_temporal_scale_order": LOCAL_TEMPORAL_SCALE_ORDER,
        "daily_normalization_before_averaging": True,
        "random_state": int(random_state),
        "graph_edges": int(len(edges)),
        "graph_components_before_closest_bridge": int(initial_components),
        "graph_connected_components": int(components),
        "bridge_distances_km": bridge_distances,
        "local_temporal_scale_median": float(np.median(local_scale)),
        "mean_daily_profile_silhouette": float(silhouette_score(display_features, labels)),
        "edge_cut_weight_share": cut_weight / all_weight if all_weight else None,
        "mean_within_cluster_edge_h2": float(edges.loc[same, distance_column].mean()),
        "mean_between_cluster_edge_h2": float(edges.loc[~same, distance_column].mean()),
        "cluster_size_min": int(stations.groupby("cluster").size().min()),
        "cluster_size_median": float(stations.groupby("cluster").size().median()),
        "cluster_size_max": int(stations.groupby("cluster").size().max()),
        "configuration": "Default run uses K=12 and q=7; both are command-line parameters.",
    }


def main() -> None:
    args = parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    stations, files, start, end = load_station_universe(args.data_dir, args.coordinates)
    neighbours, pairs, geo_km, initial_components, bridge_distances = (
        build_candidate_graph(stations, args.neighbors)
    )
    edge_h2, mean_profiles = daily_hellinger_signatures(
        files, stations, pairs, start, end
    )
    affinity, edges, local_scale, components = build_affinity(
        stations, neighbours, pairs, geo_km, edge_h2
    )
    stations["cluster"] = cluster_graph(
        affinity, stations, args.n_clusters, args.random_state
    )

    summary = make_summary(stations)
    report = diagnostics(
        stations, mean_profiles, edges, components, initial_components,
        bridge_distances, local_scale, args.n_clusters, args.neighbors,
        args.random_state,
    )

    stations.to_csv(args.output_dir / "preliminary_station_clusters.csv", index=False)
    summary.to_csv(args.output_dir / "preliminary_cluster_summary.csv", index=False)
    edges.to_csv(args.output_dir / "preliminary_neighbor_edges.csv", index=False)
    with (args.output_dir / "preliminary_clustering_diagnostics.json").open("w") as fh:
        json.dump(report, fh, indent=2)
    plot_map(stations, args.output_dir / "preliminary_cluster_map.png")
    plot_cluster_profiles(
        stations, mean_profiles, args.output_dir / "preliminary_cluster_signatures.png"
    )

    print(json.dumps(report, indent=2))
    print("\nCluster sizes")
    print(summary[["cluster", "stations", "total_trips"]].to_string(index=False))
    print(f"\nWrote results to {args.output_dir}")


if __name__ == "__main__":
    main()
