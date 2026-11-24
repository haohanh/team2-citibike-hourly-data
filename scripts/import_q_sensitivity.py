"""Import existing fixed-K=26 q sensitivity into the local explorer.

Usage: python scripts/import_q_sensitivity.py --source /path/to/q_sensitivity_k26
This checks the station universe, coordinates, canonical q=7 labels and ARIs.
It imports previously computed results without refitting any partition.
"""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def ari(left, right):
    choose = lambda n: n * (n - 1) / 2
    cells = sum(choose(n) for n in Counter(zip(left, right)).values())
    rows = sum(choose(n) for n in Counter(left).values())
    cols = sum(choose(n) for n in Counter(right).values())
    expected = rows * cols / choose(len(left))
    return (cells - expected) / ((rows + cols) / 2 - expected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'interactive/q_sensitivity.js')
    args = parser.parse_args()
    raw = (ROOT / 'interactive/data.js').read_text()
    data = json.loads(raw.removeprefix('window.PROJECT_DATA=').rstrip(';\n'))
    stations = data['stations']
    assert len(stations) == 2098
    reference = data['labels']['pooled_26']
    with (args.source / 'fixed_k26_q_sensitivity_metrics.csv').open() as handle:
        rows = [{key: float(value) for key, value in row.items()} for row in csv.DictReader(handle)]
    assert [int(row['q']) for row in rows] == list(range(4, 13))
    labels, boundaries = {}, {}
    for row in rows:
        q = int(row['q'])
        points = json.loads((args.source / f'geography/q{q}_k26_points.geojson').read_text())
        lookup = {feature['properties']['station']: feature for feature in points['features']}
        assert len(points['features']) == len(lookup) == len(stations)
        assert set(lookup) == {station['station'] for station in stations}
        for station in stations:
            xy = lookup[station['station']]['geometry']['coordinates']
            assert abs(xy[0] - station['lng']) < 1e-6 and abs(xy[1] - station['lat']) < 1e-6
        labels[q] = [lookup[station['station']]['properties']['community'] for station in stations]
        assert len(set(labels[q])) == 26
        assert abs(ari(reference, labels[q]) - row['ari_vs_q7']) < 1e-10
        core = json.loads((args.source / f'geography/q{q}_k26_cores.geojson').read_text())
        counts = Counter(labels[q])
        assert len(core['features']) == 26
        for feature in core['features']:
            community = feature['properties']['community']
            assert counts[community] == feature['properties']['n_stations']
            feature['properties'] = {'community': community, 'stations': counts[community]}
        boundaries[q] = core
    assert labels[7] == reference
    bundle = {
        'q_values': list(range(4, 13)), 'k': 26, 'reference_q': 7,
        'stations': len(stations), 'labels': labels, 'boundaries': boundaries, 'metrics': rows,
        'provenance': 'Existing bike2.5/k/outputs/q_sensitivity_k26 results; no new fits',
        'temporal_validation': 'Five year-stratified seven-day folds; existing research results',
    }
    args.output.write_text('window.Q_SENSITIVITY=' + json.dumps(bundle, separators=(',', ':')) + ';\n')
    print(f'Validated and imported q=4–12: {len(stations)} stations; q=7 exactly matches pooled K=26.')


if __name__ == '__main__':
    main()
