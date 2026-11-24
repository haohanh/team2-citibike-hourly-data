# Mobility Community Explorer

Open `index.html` directly in a browser, or run `python -m http.server 8000`
from the repository root and visit `http://localhost:8000/interactive/`.

## Controls

- Choose K=23–29 and the observation period in each map's own title bar.
- Both maps share their geographic center and zoom.
- Station symbols adapt to map zoom and the nearest station's screen distance,
  reducing overlap while retaining every station at its original coordinates.
  Close-up symbols grow to a 7-pixel radius, with a spacing cap for close pairs.
- Enable reassignment highlighting to outline changed stations in orange.
- Select a station or community on either map to highlight its observations
  across views. Station details list the name and both community assignments.
- The activity-chart heading identifies the selected community and whether the
  selection came from View A or View B. Station-only selections are marked.
- Zoom the shared spectral embedding with the mouse wheel or +/− buttons;
  drag to pan. Expand opens a large view; Reset restores the embedding zoom;
  Escape closes the expanded view.
- Clear selection also restores the full-system map extent and embedding zoom.
- Toggle Community Districts or NTA 2020 for geographic context.
- Community envelope boundaries are shown by default. Toggle `Community
  boundaries` to compare outlines with station points alone. Clicking an area
  selects its stations across the linked views in Community mode. Areas and
  stations share one canvas so area interiors remain clickable between stations.
  Reference outlines provide non-interactive context without blocking selection.
- Switch between linked views, standalone maps, and temporal metrics.
- Temporal reproducibility plots mean monthly and seasonal ARI against K.
- Hover over a temporal ARI point to see its value. Click to pin the value and
  set the right map's K; click the same point again or the tooltip's × to unpin.
  The popup shows the month/season series name and ARI value without a K label.
- Click an activity-curve legend label to keep that line colored and show the
  other three in gray. Click the active label again to restore all four colors.
- For pooled K=26, choose q=4–12 independently in either map's header. Other
  K values and calendar subsets retain q=7. The q selector resets to 7 when
  changing to a subset or K without a q sensitivity fit.
- The q sensitivity chart displays partition agreement with q=7 using ARI.
  Click a point to compare q=7 on the left with that q on the right at K=26.

The activity chart follows period A. Colors in B are matched to A by maximum
station overlap with a one-to-one Hungarian assignment. Added communities
contribute to reassignment highlighting. The embedding is a fixed pooled
29-dimensional spectral embedding projected to two dimensions with PCA; its
displayed components explain 7.68% of spectral-coordinate variance. The
embedding stays fixed at the pooled q=7 reference during q comparisons.

## Included results

The tool contains 119 independently fitted partitions on the supplied fixed
2,098-station universe: seven K values multiplied by a pooled fit, twelve
month-of-year fits, and four seasonal fits. Months and seasons pool matching
calendar months across 2023–2025. Distances use daily normalization before
aggregation, square-root-space mean imputation, q=7 geographic candidates,
third-smallest sqrt(2D) local scales, the nearest-component bridge, and
exp(-2D/(sigma_i*sigma_j)) affinities.

The K=26 fit reproduces the existing main partition at ARI=1. Its community
sizes range from 37 to 147 stations, with median 80.5. Research cross-validation
summaries in the data bundle come from the project's existing five-fold
K-validation tables. Calendar-subset fits and
comparisons were newly computed for the course final project.

The q sensitivity results are imported from the existing research analysis
at `bike2.5/k/outputs/q_sensitivity_k26/`. They use the exact same 2,098 station
names and coordinates; the q=7 assignment matches the explorer's pooled K=26
labels exactly. ARI versus q=7 is recomputed and checked during import. These
are fixed-K sensitivity results; they do not select q across all K values.
Additional research metrics remain in the source bundle; the interface shows
only the ARI agreement curve for q sensitivity.

## Files and sources

- `index.html`, `app.js`: interface and interaction logic.
- `data.js`: station locations, assignments, display profiles, embedding,
  temporal metrics, adjacent-K cases, and research validation summaries.
- `boundaries.js`: project copies of NYC Department of City Planning NTA 2020
  and 59 ordinary Community District polygons. The original CD download vintage
  is not recorded.
- `community_boundaries.js`: precomputed station-supported outlines for all
  119 partitions. These use the main research map's alpha-hull construction
  with 25 m display padding, Voronoi ownership to resolve overlaps, and its
  small-interior-enclave display cleanup. Display geometry does not change
  the existing station labels or model results.
- `q_sensitivity.js`: validated q=4–12, K=26 station labels, community outlines,
  and sensitivity metrics. Regenerate with
  `python scripts/import_q_sensitivity.py --source /path/to/q_sensitivity_k26`
  from the repository root.
- `vendor/`: D3, Leaflet, and their license notices.

The original hourly data remain in `../data/hourly/`. Full course final-project
analysis scripts, detailed outputs, and the eight-page report are delivered
separately in the local `3001/Project/Team2_Final_Project` package.

Basemaps use public Esri Light Gray and OpenStreetMap endpoints. Analytical
data and JavaScript libraries load locally; only basemap tiles require network
access. Basemap attribution is displayed on each map.
