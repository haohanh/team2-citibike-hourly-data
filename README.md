# Team 2 Citi Bike Hourly Data Preparation

This repository contains the current data-preparation checkpoint for the Team 2
visualization and machine-learning project. At this stage, the project scope is
limited to converting Citi Bike trip-history records from 2023 through 2025
into consistent station-level hourly arrival and departure counts.

No station filtering, temporal-profile normalization, Hellinger-distance
calculation, graph construction, clustering, K selection, or community
assignment is included in this checkpoint.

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
├── docs/                        # data dictionary and processing boundary
├── outputs/hourly_data_audit.csv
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
counts. It does not perform modeling or clustering.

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

This submission represents an hourly-data preparation milestone. It does not
claim that station filtering, signature construction, clustering, K selection,
or mobility-community evaluation has been completed in this repository.

