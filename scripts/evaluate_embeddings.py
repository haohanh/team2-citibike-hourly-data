#!/usr/bin/env python3
"""Evaluate saved PCA/t-SNE neighborhoods against their spectral inputs."""
import hashlib
import json

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.decomposition import PCA
from sklearn.manifold import trustworthiness
from sklearn.metrics import pairwise_distances

from build_tsne_embedding import ROOT, load_spectral

NEIGHBORS = (5, 7, 10, 30)
PRIMARY_NEIGHBORS = 7
METHODS = {'PCA': 'pca_coordinates', 't-SNE': 'coordinates'}
COLORS = {'PCA': '#0072B2', 't-SNE': '#D55E00'}


def scores(original, projected, neighbors):
    """Continuity is trustworthiness with the two spaces exchanged."""
    return (
        trustworthiness(original, projected, n_neighbors=neighbors,
                        metric='euclidean'),
        trustworthiness(projected, original, n_neighbors=neighbors,
                        metric='euclidean'),
    )


def main():
    data, names, edges, spectral = load_spectral()
    source = ROOT / 'interactive/embedding_tsne.js'
    text = source.read_text()
    saved = json.loads(text[text.index('{'):].rstrip(';\n'))
    graph_hash = hashlib.sha256(edges.read_bytes()).hexdigest()
    if saved['stations'] != names:
        raise ValueError('Saved projections have a different station order.')
    metadata = saved['metadata']
    if (metadata['graph_sha256'] != graph_hash or metadata['q'] != 7
            or metadata['drop_first'] is not False or metadata['seed'] != 42
            or metadata['period'] != '2023-2025 pooled'):
        raise ValueError('Saved projections have incompatible provenance.')
    rows = []
    identity = []
    for k in range(23, 30):
        original = spectral[:, :k]
        layout = saved['layouts'][str(k)]
        if k not in data['k_values'] or layout['spectral_dimensions'] != k:
            raise ValueError(f'Incompatible spectral dimensions for K={k}.')
        # Distances are invariant to PCA axis signs and rotations.
        expected = PCA(n_components=2).fit_transform(original)
        if not np.allclose(pairwise_distances(expected), pairwise_distances(
                layout['pca_coordinates']), atol=1e-7, rtol=1e-5):
            raise ValueError(f'Reconstructed PCA differs for K={k}.')
        for neighbors in NEIGHBORS:
            same = scores(original, original, neighbors)
            if not np.allclose(same, 1, atol=1e-12, rtol=0):
                raise ValueError(f'Identity check failed: {k}, {neighbors}.')
            identity.append({'K': k, 'n_neighbors': neighbors,
                             'trustworthiness': same[0], 'continuity': same[1]})
            for method, key in METHODS.items():
                projected = np.asarray(layout[key], dtype=float)
                if (projected.shape != (len(names), 2)
                        or not np.isfinite(projected).all()):
                    raise ValueError(f'Invalid {method} coordinates for K={k}.')
                trust, continuity = scores(original, projected, neighbors)
                if not all(np.isfinite(s) and 0 <= s <= 1
                           for s in (trust, continuity)):
                    raise ValueError('Neighborhood score outside [0, 1].')
                rows.append((k, method, neighbors, trust, continuity))
        print(f'Evaluated K={k}', flush=True)
    result = pd.DataFrame(rows, columns=[
        'K', 'method', 'n_neighbors', 'trustworthiness', 'continuity'])
    output = ROOT / 'outputs/embedding_evaluation'
    output.mkdir(parents=True, exist_ok=True)
    result.to_csv(output / 'scores.csv', index=False)
    summary = result.groupby(['method', 'n_neighbors'])[
        ['trustworthiness', 'continuity']].agg(['mean', 'std', 'min', 'max'])
    summary.columns = ['_'.join(column) for column in summary.columns]
    summary.to_csv(output / 'summary.csv')
    primary = result[result.n_neighbors == PRIMARY_NEIGHBORS]
    for metric in ('trustworthiness', 'continuity'):
        fig, ax = plt.subplots(figsize=(7, 4.5), layout='constrained')
        for method, marker in zip(METHODS, ('o', 's')):
            subset = primary[primary.method == method]
            ax.plot(subset.K, subset[metric], marker=marker,
                    color=COLORS[method], label=method)
        ax.set(xlabel='K (spectral input dimensions)',
               ylabel=f'{metric.capitalize()} (higher is better)',
               title=f'{metric.capitalize()} · evaluation neighbors = {PRIMARY_NEIGHBORS}',
               ylim=(0, 1.05), yticks=np.linspace(0, 1, 6),
               xticks=range(23, 30))
        ax.grid(alpha=.2)
        ax.legend()
        fig.savefig(output / f'{metric}_vs_k.png', dpi=180)
        plt.close(fig)
    provenance = {
        'stations': len(names), 'excluded_stations': 0,
        'station_order_matches': True, 'pca_distances_match': True,
        'metric': 'euclidean', 'primary_n_neighbors': PRIMARY_NEIGHBORS,
        'evaluation_n_neighbors': NEIGHBORS, 'summary_std_ddof': 1,
        'graph_sha256': graph_hash,
        'projection_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'projection_metadata': metadata, 'sklearn_version': sklearn.__version__,
        'identity_checks': identity,
    }
    (output / 'metadata.json').write_text(json.dumps(provenance, indent=2) + '\n')
    print(summary.to_string(float_format=lambda value: f'{value:.6f}'))


if __name__ == '__main__':
    main()
