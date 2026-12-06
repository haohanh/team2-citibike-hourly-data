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
├── interactive/                 # Linked maps, PCA/t-SNE, profiles, sensitivity
├── outputs/hourly_data_audit.csv
├── outputs/preliminary_clustering/
├── outputs/embedding_evaluation/ # Scores, summaries, plots, and provenance
├── scripts/                     # Processing, clustering, embedding, and evaluation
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
four seasonal pools. It links synchronized maps, two PCA/t-SNE spectral
projections, station/community selection, and normalized activity curves.
Each embedding uses its view’s K spectral dimensions; t-SNE is the default.
Projection layouts use the pooled q=7 graph; period/q changes affect colors
only. Community District/NTA reference
layers and reassignment highlighting are available. D3, Leaflet, and analytical
data are bundled; online basemaps require an internet connection. See
[`interactive/README.md`](interactive/README.md) for controls and provenance.

Fixed-K=26 q sensitivity (q=4–12) adds independent geographic-neighbor selectors
to the pooled maps and a chart of ARI agreement with q=7.
These results are imported from the existing
research analysis and checked against the same station universe and q=7 labels.

The header buttons independently show or hide maps, embeddings, and
sensitivity plots. Information icons explain each major section on hover,
focus, or click. Shift-click adds or removes stations or communities.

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

### Generate spectral projections

```bash
python scripts/build_tsne_embedding.py
```

Reconstructs the pooled q=7 graph's shared 29D spectral representation and
exports 2D PCA/t-SNE layouts for K=23–29 to `interactive/embedding_tsne.js`.
The script checks the reference PCA before generating layouts. t-SNE uses
perplexity 30, seed 42, PCA initialization, automatic learning rate, and
2,000 iterations. It does not change community assignments.

### Evaluate neighborhood preservation

```bash
python scripts/evaluate_embeddings.py
```

Scores the saved projections against their corresponding K-dimensional
spectral inputs using Euclidean distance. The primary evaluation uses
`n_neighbors=7`; 5, 10, and 30 are sensitivity settings. Evaluation neighbors
are determined in spectral/projected space, independently of geographic q=7.

Results in [`outputs/embedding_evaluation/`](outputs/embedding_evaluation/)
include per-K scores, mean/std/min/max summaries, comparison plots, and
validation/provenance metadata. Across K=23–29, mean trustworthiness/continuity
at seven neighbors are 0.803019/0.979879 for PCA and 0.999770/0.998808 for t-SNE.
These support t-SNE for local neighborhood inspection, without establishing
faithful global geometry or clustering validity. See the
[evaluation notes](outputs/embedding_evaluation/README.md) for limitations
and AI-assistance disclosure. Saved projections and evaluations used
scikit-learn 1.9.1; `requirements.txt` currently pins 1.5.2.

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

The preliminary clustering script defaults to `K=12`, `q=7`, and seed 42;
`K` and `q` are command-line parameters. The interactive explorer instead uses
precomputed K=23–29 partitions, with pooled K=26 q=4–12 sensitivity results.
Its PCA/t-SNE layouts and neighborhood evaluations are separate from this
preliminary K=12 example.

