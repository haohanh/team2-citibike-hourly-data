# Team 2 Citi Bike Mobility Clustering

This repository contains the Team 2 data and analysis workflow. It converts
Citi Bike trip-history records from 2023 through 2025 into consistent
station-level hourly arrival and departure counts, then classifies stations
using Hellinger distance and a geographic nearest-neighbor graph.

## Included data

`data/hourly/` contains one Parquet file per year. Each row represents a
station, service date, weekday/weekend indicator, and hour of day. The two
measure columns are departures (`outflow`) and arrivals (`inflow`).

The three files cover:

- 2023
- 2024
- 2025

These are analysis-ready hourly aggregates. Citi Bike's source releases provide
the corresponding trip-level CSV files.

## Repository structure

```text
team2/
├── data/hourly/                 # 2023–2025 hourly Parquet files
├── data/stations/               # Station coordinates used by the graph
├── docs/                        # data dictionary and method documentation
├── interactive/                 # Linked maps, embedding, signatures, K comparisons
├── outputs/hourly_data_audit.csv
├── outputs/preliminary_clustering/
├── scripts/                     # aggregation, audit, and repository checks
├── .github/workflows/validate.yml
├── requirements.txt
└── README.md
```

## Interactive mobility community explorer

Open [`interactive/index.html`](interactive/index.html) in a browser after
cloning or downloading the repository. Alternatively, run from the repository
root:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000/interactive/`.

The explorer contains 119 precomputed daily-Hellinger partitions of the same
2,098 stations: K=23–29 for pooled 2023–2025, twelve calendar-month pools, and
four seasonal pools. It links synchronized maps, a fixed spectral projection,
linked station selection, and normalized activity curves. CB/NTA reference
layers and reassignment highlighting are available. D3, Leaflet, and analytical
data are bundled; online basemaps require an internet connection. See
[`interactive/README.md`](interactive/README.md) for controls and provenance.

Fixed-K=26 q sensitivity (q=4–12) adds independent geographic-neighbor selectors
to the pooled maps and a chart of ARI agreement with q=7.
These results are imported from the existing
research analysis and checked against the same station universe and q=7 labels.

The explorer's K=23–29 results are separate from the K=12 preliminary example
below.

## Scripts

### Build the hourly files

```bash
python scripts/build_hourly_station_flow.py \
  --raw-root /path/to/data/raw \
  --output-dir data/hourly \
  --years 2023 2024 2025
```

The raw root should contain annual NYC folders (`2023/`, `2024/`, `2025/`). If
Jersey City releases are stored together under `JC1526/`, the script discovers
and includes them automatically. A different Jersey City location can be
supplied with `--jc-root`.

### Audit the included hourly data

```bash
python scripts/audit_hourly_data.py
```

The audit writes `outputs/hourly_data_audit.csv`. It reports row count,
distinct stations, date coverage, total arrivals/departures, and missing-value
counts.

### Run the clustering analysis

```bash
python scripts/run_preliminary_clustering.py
```

The default run uses 12 clusters and seven geographic neighbors.
It creates station assignments, graph diagnostics, a cluster summary, and two
figures under `outputs/preliminary_clustering/`. See
`docs/PRELIMINARY_CLUSTERING.md` for the exact Hellinger weighting and graph
construction.

### Validate the repository

```bash
python scripts/validate_repository.py
```

This checks that the repository contains exactly the 2023–2025 hourly files,
that every file has the expected schema, that its dates remain inside the
nominal year, and that key fields are nonmissing. The same command runs in
GitHub Actions after every push or pull request.

## Environment

```bash
python -m pip install -r requirements.txt
```

See `docs/DATA_DICTIONARY.md` for field definitions and
`docs/PROCESSING_NOTES.md` for the processing workflow.

## Data source

Trip records come from Citi Bike's public system-data releases:
https://citibikenyc.com/system-data.

## Analysis configuration

The included clustering uses `K=12`, `q=7`, and random seed 42. Both `K` and
`q` are command-line parameters, making the workflow ready for resolution and
neighbor-graph sensitivity comparisons.

