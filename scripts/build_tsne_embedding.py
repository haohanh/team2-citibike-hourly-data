#!/usr/bin/env python3
"""Precompute t-SNE from the pooled q=7 graph's K-dimensional spectral coordinates."""
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
import sklearn
from scipy.sparse import coo_matrix
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE, spectral_embedding

ROOT = Path(__file__).resolve().parents[1]


def load_spectral():
    """Reconstruct the shared spectral input in display station order."""
    source = ROOT / 'interactive/data.js'
    edges = ROOT / 'outputs/preliminary_clustering/preliminary_neighbor_edges.csv'
    text = source.read_text()
    data = json.loads(text[text.index('{'):].rstrip(';\n'))
    names = [station['station'] for station in data['stations']]
    index = {name: i for i, name in enumerate(names)}
    if len(index) != len(names):
        raise ValueError('Station names must be unique.')
    rows, cols, weights = [], [], []
    with edges.open() as handle:
        for edge in csv.DictReader(handle):
            i, j = index[edge['source_station']], index[edge['target_station']]
            rows.extend([i, j])
            cols.extend([j, i])
            weights.extend([float(edge['affinity'])] * 2)
    affinity = coo_matrix((weights, (rows, cols)),
                          shape=(len(names), len(names))).tocsr()
    affinity.setdiag(1.0)
    spectral = spectral_embedding(affinity, n_components=29,
                                  random_state=42, drop_first=False)
    pca = PCA(n_components=2).fit(spectral)
    correlations = np.corrcoef(pca.transform(spectral).T,
                               np.asarray(data['embedding']).T)[:2, 2:]
    if not (np.allclose(pca.explained_variance_ratio_,
                        data['embedding_pca_variance'], atol=1e-7)
            and np.all(np.abs(np.diag(correlations)) > .99999)):
        raise ValueError('Saved graph does not reproduce the display PCA.')
    return data, names, edges, spectral


def main():
    data, names, edges, spectral = load_spectral()
    layouts = {}
    for k in data['k_values']:
        model = TSNE(n_components=2, perplexity=30, init='pca',
                     learning_rate='auto', max_iter=2000, random_state=42)
        coordinates = model.fit_transform(spectral[:, :k])
        projection = PCA(n_components=2).fit(spectral[:, :k])
        layouts[str(k)] = {
            'pca_coordinates': projection.transform(spectral[:, :k]).tolist(),
            'pca_variance': projection.explained_variance_ratio_.tolist(),
            'coordinates': coordinates.astype(float).tolist(),
            'spectral_dimensions': k,
            'kl_divergence': float(model.kl_divergence_),
        }
        print(f'Computed t-SNE for K={k}', flush=True)
    result = {
        'stations': names,
        'layouts': layouts,
        'metadata': {
            'period': '2023-2025 pooled', 'q': 7, 'spectral_dimensions': 'K',
            'drop_first': False, 'seed': 42, 'perplexity': 30,
            'init': 'pca', 'learning_rate': 'auto', 'max_iter': 2000,
            'metric': 'euclidean', 'method': 'barnes_hut',
            'sklearn_version': sklearn.__version__,
            'graph_sha256': hashlib.sha256(edges.read_bytes()).hexdigest(),
            'pca_source_match': True,
        },
    }
    output = ROOT / 'interactive/embedding_tsne.js'
    output.write_text('window.PROJECT_TSNE=' +
                      json.dumps(result, separators=(',', ':')) + ';\n')
    print(f'Wrote {len(names)} station coordinates to {output}')


if __name__ == '__main__':
    main()
