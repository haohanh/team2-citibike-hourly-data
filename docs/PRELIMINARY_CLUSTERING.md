# Clustering analysis

This analysis converts the hourly-data checkpoint into a station-level
mobility-functional regionalization for the course project.

## Inputs

- 2023–2025 station-date-hour arrival and departure counts in `data/hourly/`;
- station coordinates in
  `data/stations/station_coordinates_2023_2025.csv`.

The coordinate file contains station name, latitude, and longitude from the
project's harmonized 2023–2025 station reference. The clustering joins these
coordinates directly to the hourly observations.

## Method

1. Retain station, service date, direction, and hour throughout signature
   construction.
2. For every observed station-day-direction, normalize its 24 hourly counts to
   shares before combining information across dates.
3. Measure each station pair's squared Hellinger distance on every service day.
   A missing station-day curve is represented by that station's mean observed
   square-root curve within the same weekday/weekend and direction block.
4. Average daily distances within four blocks: weekday departures, weekday
   arrivals, weekend departures, and weekend arrivals. Weekday blocks jointly
   receive weight `5/7` and weekend blocks `2/7`; arrival and departure receive
   equal weight within each day type. Denote the resulting mean daily squared
   Hellinger distance by `D(i,j)`.
5. Connect every station to its `q=7` geographically nearest stations. Distance
   sets the candidate pairs, while Hellinger similarity sets edge strength.
   Directed selections are symmetrized by edge union; if the union graph has
   separate system components, their closest cross-component pair is added as
   an admissible bridge.
6. For every station, set `sigma_i` to the third-smallest `sqrt(2D)` distance
   among its seven directed geographic candidates. Give each admissible edge
   the self-tuned functional affinity:

   `w_ij = exp[-2D(i,j) / (sigma_i sigma_j)]`.
7. Apply spectral clustering to the sparse affinity graph. The included run
   uses `K=12` and random seed 42.

The included configuration uses `K=12` and `q=7`. Both parameters can be
changed from the command line for resolution and graph-sensitivity comparisons.

## Reproduce

```bash
python scripts/run_preliminary_clustering.py
```

For another resolution:

```bash
python scripts/run_preliminary_clustering.py --n-clusters 15 --neighbors 9
```

## Outputs

The script writes to `outputs/preliminary_clustering/`:

- `preliminary_station_clusters.csv`: station coordinates, activity, and label;
- `preliminary_cluster_summary.csv`: cluster size and descriptive totals;
- `preliminary_neighbor_edges.csv`: local graph edges and affinities;
- `preliminary_clustering_diagnostics.json`: compact graph/partition checks;
- `preliminary_cluster_map.png`: station-level cluster map;
- `preliminary_cluster_signatures.png`: mean four-curve signature by cluster.

These outputs provide the station classification, local graph structure,
cluster signatures, and diagnostics needed for subsequent K comparisons.
