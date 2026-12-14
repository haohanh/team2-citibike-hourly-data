# Team 2 Citi Bike Mobility Communities

## Open the visualization

Clone or download this repository, then open `interactive/index.html` in your
web browser (double-click the file in Finder or your file manager).
Keep the entire `interactive/` folder together; it includes the required data
and JavaScript libraries. No package installation or data processing is needed.

Alternatively, with Python 3 installed, open a terminal in the repository root:

```bash
python3 -m http.server 8000
```

Visit [http://localhost:8000/interactive/](http://localhost:8000/interactive/)
in your browser. Keep the terminal running; press Ctrl+C to stop the server.
An internet connection is needed for background map tiles.

Use **Guide** for a walkthrough. Compare K and observation periods in Views A
and B, then click a station or community to highlight it across maps and
embeddings. See [all controls](interactive/README.md) for more details.

## Interactive mobility community explorer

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

Additional exploration features:

- Neighborhood search by neighborhood or matching station street names
  (for example, Midtown or 1 Ave); results use NTA 2020 boundaries.
- Monthly playback in View B, using its K for both views and a pooled View A
  reference. Months pool matching calendar months across 2023–2025.
- A summary below the maps showing current A–B ARI agreement and the count
  and percentage of reassigned stations after community-label matching.
- A ten-step, skippable first-visit guide, reopened with Guide. Dismissal is
  remembered in that browser, including after closing and reopening it.

## Project overview

This Visualization for ML project uses linked geographic maps and spectral
projections to explore Citi Bike mobility communities: groups of nearby
stations with similar daily arrival and departure patterns. It supports
comparison across K=23–29 and pooled, monthly, and seasonal 2023–2025 data,
with activity profiles and agreement metrics for interpretation.

The repository also contains hourly data preparation, a preliminary clustering
workflow, and projection evaluation. Localized community changes are a question
to investigate; aggregate agreement alone does not establish local stability.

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
team2-citibike-hourly-data/
├── data/hourly/                 # 2023–2025 hourly Parquet files
├── data/stations/               # Station coordinates used by the graph
├── docs/                        # data dictionary and method documentation
├── interactive/                 # Linked maps, PCA/t-SNE, profiles, sensitivity
├── outputs/hourly_data_audit.csv
├── outputs/preliminary_clustering/
├── outputs/embedding_evaluation/ # Scores, summaries, plots, and provenance
├── scripts/                     # Processing, clustering, embedding, and evaluation
├── .github/workflows/           # Validation and deployment workflows
├── requirements.txt
└── README.md
```

## Code and methods

See [scripts/README.md](scripts/README.md) for setup, processing, clustering,
projection generation, and evaluation commands. Field definitions and processing
notes are in [docs/](docs/).

## Data source

Trip records come from Citi Bike's public system-data releases:
https://citibikenyc.com/system-data.

