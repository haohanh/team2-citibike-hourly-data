# Data and analysis scripts

Run these commands from the repository root. Install the Python dependencies
with `python -m pip install -r requirements.txt` before running scripts.

## Build the hourly files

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

## Audit the included hourly data

```bash
python scripts/audit_hourly_data.py
```

The audit writes `outputs/hourly_data_audit.csv`. It reports row count,
distinct stations, date coverage, total arrivals/departures, and missing-value
counts.

## Run the clustering analysis

```bash
python scripts/run_preliminary_clustering.py
```

The default run uses 12 clusters and seven geographic neighbors.
It creates station assignments, graph diagnostics, a cluster summary, and two
figures under `outputs/preliminary_clustering/`. See
`docs/PRELIMINARY_CLUSTERING.md` for the exact Hellinger weighting and graph
construction.

## Generate spectral projections

```bash
python scripts/build_tsne_embedding.py
```

Reconstructs the pooled q=7 graph's shared 29D spectral representation and
exports 2D PCA/t-SNE layouts for K=23–29 to `interactive/embedding_tsne.js`.
The script checks the reference PCA before generating layouts. t-SNE uses
perplexity 30, seed 42, PCA initialization, automatic learning rate, and
2,000 iterations. It does not change community assignments.

## Evaluate neighborhood preservation

```bash
python scripts/evaluate_embeddings.py
```

Scores the saved projections against their corresponding K-dimensional
spectral inputs using Euclidean distance. The primary evaluation uses
`n_neighbors=7`; 5, 10, and 30 are sensitivity settings. Evaluation neighbors
are determined in spectral/projected space, independently of geographic q=7.

Results in [`outputs/embedding_evaluation/`](../outputs/embedding_evaluation/)
include per-K scores, mean/std/min/max summaries, comparison plots, and
validation/provenance metadata. Across K=23–29, mean trustworthiness/continuity
at seven neighbors are 0.803019/0.979879 for PCA and 0.999770/0.998808 for t-SNE.
These support t-SNE for local neighborhood inspection, without establishing
faithful global geometry or clustering validity. See the
[evaluation notes](../outputs/embedding_evaluation/README.md) for limitations
and AI-assistance disclosure. Saved projections and evaluations used
scikit-learn 1.9.1; `requirements.txt` currently pins 1.5.2.

## Validate the repository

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

## Analysis configuration

The preliminary clustering script defaults to `K=12`, `q=7`, and seed 42;
`K` and `q` are command-line parameters. The interactive explorer instead uses
precomputed K=23–29 partitions, with pooled K=26 q=4–12 sensitivity results.
Its PCA/t-SNE layouts and neighborhood evaluations are separate from this
preliminary K=12 example.


The browser bundles exported partitions and community outlines. The full
workflow generating all 119 partitions and outlines is not included. See
[reproducibility and attribution](../interactive/README.md#reproducibility-and-attribution).
