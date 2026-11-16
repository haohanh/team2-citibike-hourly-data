# Clustering results

The default run (`K=12`, `q=7`, seed 42) used all 2,098 stations
in the coordinate reference and 2023–2025 hourly arrival/departure records.

## Compact result summary

- 12 clusters, ranging from 52 to 299 stations (median 172.5);
- 8,435 undirected admissible edges, including one closest-component bridge;
- two initial geographic graph components and one connected analysis graph;
- 3.40% of total local-edge affinity crosses cluster boundaries;
- median station-specific temporal scale is 0.8293;
- mean daily-profile silhouette is -0.050.

Daily station-direction curves are normalized before distances are averaged.
Each station's temporal scale is the third-smallest functional distance among
its seven directed geographic candidates, and the affinity graph uses the
same self-tuned functional weighting specified in the method document. The
configurable workflow supports comparisons across alternative values of `K`
and `q`.

See `preliminary_clustering_diagnostics.json` for machine-readable diagnostics
and `../../docs/PRELIMINARY_CLUSTERING.md` for the full method specification.
