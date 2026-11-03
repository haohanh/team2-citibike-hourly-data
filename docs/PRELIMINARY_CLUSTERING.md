# Preliminary clustering analysis

This exploratory baseline extends the hourly-data checkpoint without changing
the main research model. It is intended for a course-project demonstration.

## Inputs

- 2023–2025 station-date-hour arrival and departure counts in `data/hourly/`;
- station coordinates in
  `data/stations/station_coordinates_2023_2025.csv`.

The coordinate file contains only station name, latitude, and longitude. It was
extracted from the project's harmonized 2023–2025 station reference; no prior
community assignment is included or used.

## Method

1. Pool the three years of hourly observations.
2. For every station, form four 24-hour curves: weekday departures, weekday
   arrivals, weekend departures, and weekend arrivals.
3. Normalize each curve to sum to one.
4. Transform the curves so squared Euclidean distance equals a weighted
   squared Hellinger distance. Weekday curves jointly receive weight `5/7` and
   weekend curves `2/7`; arrival and departure receive equal weight within each
   day type.
5. Connect every station to its `q=7` geographically nearest stations. Distance
   determines which pairs can be compared; it does not enter edge strength.
6. Give each local edge a self-tuned functional affinity:

   `w_ij = exp[-H2(i,j) / (sigma_i sigma_j)]`,

   where each local scale is the median Hellinger distance among incident
   geographic-neighbor edges.
7. Apply spectral clustering to the sparse affinity graph. The included run
   uses `K=12` and random seed 42.

`K=12` and `q=7` are transparent exploratory settings, not estimates of a
unique true number of communities. Both can be changed from the command line.

## Reproduce

```bash
python scripts/run_preliminary_clustering.py
```

For another exploratory resolution:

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

These results are descriptive and preliminary. They do not constitute causal
evidence or a final choice of `K`.
