# Team 2 Citi Bike Hourly Data Preparation

This repository contains the current data-preparation checkpoint for the Team 2
visualization and machine-learning project. The repository first converts Citi
Bike trip-history records from 2023 through 2025 into consistent station-level
hourly arrival and departure counts. It now also includes a deliberately
lightweight preliminary clustering baseline using Hellinger distance and a
geographic nearest-neighbor graph.

## Included data

`data/hourly/` contains one Parquet file per year. Each row represents a
station, service date, weekday/weekend indicator, and hour of day. The two
measure columns are departures (`outflow`) and arrivals (`inflow`).

The three files cover:

- 2023
- 2024
- 2025

These are analysis-ready hourly aggregates. The original trip-level CSV files
are not duplicated because of their substantially larger size.

## Repository structure

```text
team2/
├── data/hourly/                 # 2023–2025 hourly Parquet files
├── data/stations/               # Station coordinates used by the graph
├── docs/                        # data dictionary and processing boundary
├── outputs/hourly_data_audit.csv
├── outputs/preliminary_clustering/
├── scripts/                     # aggregation, audit, and repository checks
├── .github/workflows/validate.yml
├── requirements.txt
└── README.md
```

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

### Run the preliminary clustering

```bash
python scripts/run_preliminary_clustering.py
```

The default exploratory run uses 12 clusters and seven geographic neighbors.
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
`docs/PROCESSING_NOTES.md` for the current preprocessing boundary.

## Data source

Trip records come from Citi Bike's public system-data releases:
https://citibikenyc.com/system-data.

## Current project boundary

The clustering is a preliminary descriptive baseline. Its `K=12` and `q=7`
settings are user-specified and are not presented as an optimized or uniquely
correct regionalization. Formal K selection, sensitivity analysis, causal
interpretation, and the main research community solution remain outside this
course checkpoint.

