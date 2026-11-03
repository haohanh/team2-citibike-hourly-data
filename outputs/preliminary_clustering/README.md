# Preliminary clustering results

The default exploratory run (`K=12`, `q=7`, seed 42) used all 2,098 stations
in the coordinate reference and 2023–2025 hourly arrival/departure records.

## Compact result summary

- 12 clusters, ranging from 52 to 267 stations (median 183);
- 8,434 undirected geographic-neighbor edges;
- two connected geographic graph components;
- 3.09% of total local-edge affinity crosses cluster boundaries;
- mean squared Hellinger distance is 0.0164 on within-cluster local edges and
  0.0207 on between-cluster local edges;
- global functional-feature silhouette is -0.047.

The low edge-cut share and lower within-cluster local Hellinger distance show
that the partition preserves most strong local functional connections. The
slightly negative global silhouette also matters: these spatially constrained
clusters are not cleanly separated if every station is compared with every
other station only in signature space. Therefore, the output should be read as
a preliminary local functional regionalization, not as evidence that `K=12`
is an optimal or uniquely correct classification.

See `preliminary_clustering_diagnostics.json` for machine-readable diagnostics
and `../../docs/PRELIMINARY_CLUSTERING.md` for the full baseline specification.
