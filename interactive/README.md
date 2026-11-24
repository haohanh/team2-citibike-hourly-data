# Mobility Community Explorer

Open `index.html` directly in a browser, or run `python -m http.server 8000`
from the repository root and visit `http://localhost:8000/interactive/`.

## Controls

- Choose K=23–29 and the observation period in each map's own title bar.
- Both maps share their geographic center and zoom.
- Enable reassignment highlighting to outline changed stations in orange.
- Select a station or community on either map, brush the spectral embedding,
  or click the overlap matrix to highlight the same observations across views.
- Choose a case to inspect the largest connected changed-station patch for an
  adjacent K comparison.
- Toggle Community Districts or NTA 2020 for geographic context.
- Community envelope boundaries are shown by default. Toggle `Community
  boundaries` to compare outlines with station points alone. Clicking an area
  selects its stations across the linked views.
- Switch between linked views, standalone maps, and aggregate metrics.

The activity chart follows period A. Colors in B are matched to A by maximum
station overlap with a one-to-one Hungarian assignment. Added communities
contribute to the reported reassignment count. The embedding is a fixed pooled
29-dimensional spectral embedding projected to two dimensions with PCA; its
displayed components explain 7.68% of spectral-coordinate variance.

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
readouts are imported from the project's existing five-fold K-validation
tables and identified as such in the interface. Calendar-subset fits and
comparisons were newly computed for the course final project.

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
- `vendor/`: D3, Leaflet, and their license notices.

The original hourly data remain in `../data/hourly/`. Full course final-project
analysis scripts, detailed outputs, and the eight-page report are delivered
separately in the local `3001/Project/Team2_Final_Project` package.

Basemaps use public Esri Light Gray and OpenStreetMap endpoints. Analytical
data and JavaScript libraries load locally; only basemap tiles require network
access. Basemap attribution is displayed on each map.
