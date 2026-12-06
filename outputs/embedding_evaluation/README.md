# Spectral projection neighborhood evaluation

Run `python scripts/evaluate_embeddings.py` with the repository dependencies.
This AI-assisted evaluation reuses the saved interactive PCA/t-SNE coordinates;
it does not refit projections or change clustering.

Inputs are the pooled 2023–2025 q=7 affinity edges, station ordering from
`interactive/data.js`, and layouts from `interactive/embedding_tsne.js`.
The shared 29D spectral input is reconstructed by the same helper as the
projection generator. Each K=23–29 uses its first K columns, with no additional
standardization. PCA pairwise distances are checked against the saved layout.
Graph hashes, exact station order, coordinate shapes, and finite values are
checked before scoring. No stations are excluded.

Trustworthiness uses `sklearn.manifold.trustworthiness(X, Y, metric='euclidean')`;
continuity exchanges X and Y. Both penalize neighborhood rank errors and have
an ideal score of 1. The primary evaluation uses **n_neighbors=7**, with 5, 10, and 30 retained
for sensitivity analysis. Seven reflects our interest in a local scale
comparable to geographic q=7 in affinity graph construction. Evaluation
neighbors use Euclidean distances in spectral and projected spaces, rather
than geographic distances; the two neighbor sets need not match. Geographic
q=7 and t-SNE perplexity=30 remain fixed. The metric definitions follow the course's [dimensionality reduction lecture](https://ctsilva.github.io/2026-VisML-CDS/slides/dimensionality-reduction.html).

- `scores.csv`: 56 rows, one per K, method, and evaluation neighborhood size.
- `summary.csv`: mean, sample standard deviation (ddof=1), minimum, and maximum
  across the seven K values for each method and neighborhood size.
- `trustworthiness_vs_k.png`, `continuity_vs_k.png`: primary comparisons with
  matching method colors, 0–1 ticks, and headroom up to 1.05.
- `metadata.json`: input hashes, versions, projection settings, and self-input
  checks for every K and neighborhood size. Both identity scores must equal 1
  within 1e-12; every evaluated score must be finite and in [0, 1].

Variation across K is descriptive, not uncertainty from independent runs.
These scores evaluate local neighborhoods in the spectral representation, not
geographic fidelity, cluster validity, inter-group distances, or group sizes.
They evaluate the existing seed and perplexity only. High aggregate scores can
still conceal individual stations with poorly preserved neighborhoods.

## Results

All 2,098 stations were evaluated. At 7 evaluation neighbors, mean ± sample
standard deviation across K was:

| Method | Trustworthiness | Continuity |
| --- | --- | --- |
| PCA | 0.803019 ± 0.011720 | 0.979879 ± 0.000763 |
| t-SNE | 0.999770 ± 0.000004 | 0.998808 ± 0.000082 |

t-SNE scores higher on both metrics at every K and all four neighborhood
sizes. These results support choosing the existing t-SNE layouts for local
spectral neighborhood inspection, with the largest gain in avoiding false
neighbors. They do not establish faithful global geometry or seed robustness.

The evaluation completed with scikit-learn 1.9.1 (also the saved projection
version). All 56 score pairs passed the range checks; all 28 identity
comparisons returned both scores equal to 1. Station ordering, graph hash,
and reconstructed PCA distances passed. Both exported plots were visually
inspected. No projection coordinates or parameters were changed.
