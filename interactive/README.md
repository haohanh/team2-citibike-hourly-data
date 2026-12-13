# Mobility Community Explorer

Open `index.html` directly in a browser, or run `python -m http.server 8000`
from the repository root and visit `http://localhost:8000/interactive/`.

## Controls

- A skippable first-visit guide highlights search, selection, overlays, map
  comparisons, playback, comparison values, embeddings, activity profiles,
  temporal reproducibility, and q sensitivity in ten steps.
  Use Back/Next, Finish, Skip tour, or Escape. Guide in the header reopens it.
  Completion/skipping is stored in this browser's local storage. If storage is
  unavailable, the guide can appear again on reload. The guide pauses playback
  and scrolls to targets without changing chart settings or selected stations.
- The guided tour implementation and wording were AI-assisted.

- Explore groups neighborhood search, Inspect, and Clear selection. Map display
  groups boundaries, reassignment highlighting, and reference overlays.
  Inspect's tooltip explains Shift-click selection.
- Monthly playback is inside View B below its parameter controls. Its info
  popup explains pooled months and the shared K used during playback.

- Find neighborhood searches NTA 2020 names and station names, ignoring spaces
  and capitalization (for example, `1Ave`). Results contain only NTAs, with
  direct neighborhood matches first. Selecting a result outlines the NTA and
  highlights each view's communities containing stations inside it. Matching
  uses exported station coordinates and polygon interiors, including holes.
  Community highlights may extend outside the NTA. Areas without exported
  stations remain searchable and report zero. Clear selection removes the NTA.
- The current A–B summary reports ARI and the count/percentage of reassigned
  stations after the existing one-to-one overlap matching on all 2,098 stations.
  These describe the displayed comparison, not the temporal-chart averages.
- Monthly steps update maps and embedding colors without rebuilding embedding
  layouts or redrawing profiles and metric charts. Playback initializes pooled
  View A profiles once. The activity heading identifies View A and its period.
- NTA search, comparison summary, and these interface edits were AI-assisted.

- The introduction and visible embedding explanation describe the linked panels
  and how to interpret the selected PCA/t-SNE projection.
- Monthly playback (months pooled across 2023–2025) has Play/Pause and a
  January–December slider. It sets View A to pooled, View B to the chosen month,
  both K values to View B’s K, and q=7. Reassigned stations are outlined in orange
  using the existing overlap-matched colors. Positions and selected station IDs
  stay fixed across months. Playback advances every 1.8 seconds and stops after
  December. Manual configuration changes, slider input, or hiding the tab pause
  playback. Months combine matching calendar months across all three years;
  playback does not show separate annual fits. The activity chart follows A.
- The introduction, embedding explanation, and monthly playback were AI-assisted.

- Choose K=23–29 and the observation period in each map's own title bar.
- Both maps share their geographic center and zoom. Each map footer shows
  the shared selected-station count, including zero after clearing selection.
- Drag either grip near the bottom of the shared map divider: vertical motion
  changes both map heights, and horizontal motion grows one view while shrinking
  the other. Diagonal dragging adjusts both together. Focus a grip and use
  arrow keys for keyboard resizing. On narrow screens, only height changes.
  The chosen sizes return after leaving expanded mode.
- Expand in either map header enlarges that map while retaining its K/q/period
  controls and selections. Restore or Escape returns to the dashboard.
- Station symbols adapt to map zoom and the nearest station's screen distance,
  reducing overlap while retaining every station at its original coordinates.
  Close-up symbols grow to a 7-pixel radius, with a spacing cap for close pairs.
- Enable reassignment highlighting to enlarge changed stations and outline them
  with thin orange rings. The checkbox includes a matching ring legend.
  Playback instructions are available from the info control beside the slider.
- Select a station or community on either map to highlight its observations
  across views. Station details list the name and both community assignments.
- The activity-chart heading identifies the selected community and whether the
  selection came from View A or View B. Station-only selections are marked.
- Use the shared PCA/t-SNE buttons beside Spectral embeddings to choose the
  projection for both views. Each plot follows its view’s K and has independent
  wheel/button zoom, pan, and Reset controls. Expand enlarges both plots;
  Escape closes the expanded view.
- Clear selection also restores the full-system map extent and embedding zoom.
- Toggle Community Districts or NTA 2020 for geographic context.
- Community envelope boundaries are shown by default. Toggle `Community
  boundaries` to compare outlines with station points alone. Clicking an area
  selects its stations across the linked views in Community mode. Areas and
  stations share one canvas so area interiors remain clickable between stations.
  Reference outlines provide non-interactive context without blocking selection.
- Use Maps, Embeddings, and Sensitivity plots beside the dashboard title to
  independently show or hide those views. Map headers remain available.
- Hover, focus, or click a section’s ⓘ icon for a concise explanation. Click
  outside or press Escape to dismiss it.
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
29-dimensional spectral embedding. The projection buttons select PCA
(variance retained depends on K) or t-SNE (perplexity 30, seed 42,
PCA initialization, automatic learning rate, 2,000 iterations). Two embedding
plots follow View A and View B's respective K values. A shared
projection button group selects PCA or t-SNE (default) for both. Each uses the
first K spectral coordinates and has independent zoom/reset controls. All
layouts use the pooled q=7 graph. Period/q changes affect colors only.
View B uses the same membership-aligned colors as Map B. Layout movement or
gaps between independently optimized plots do not measure reassignment.

A normal click selects one station or community according to Inspect mode.
Shift-click toggles an individual station in Station mode; in Community mode
it removes a community if all its stations are selected, otherwise adds all
its stations. This works on map markers, community outlines, and embedding
dots. Selections can span views and preserve station identities when K changes.
The activity chart averages the selected stations together; it does not draw
separate curves per selected community. Clear selection restores all stations.
Both axes use equal screen units. t-SNE emphasizes local neighborhoods;
inter-group gaps and group sizes do not quantify differences.

The t-SNE export reconstructs the 29D normalized-Laplacian embedding from the
saved pooled q=7 affinity edges, retaining the first eigenvector
(`drop_first=False`). Its PCA variance and coordinates reproduce the existing
PCA display (up to eigenvector sign). The first K columns of this reference
embedding are used for each PCA/t-SNE layout. No additional feature
standardization is applied before t-SNE. The manuscript evaluates K=23–29
but does not specify
29 display dimensions; the original reason for that display choice remains
undocumented. The t-SNE layout does not alter cluster assignments.

Regenerate with `python scripts/build_tsne_embedding.py`. The export records
station order, graph SHA-256, scikit-learn version, settings, and final KL
divergence. This generation was AI-assisted; review the script when using
these outputs in submitted work.

## Projection evaluation

Run `python scripts/evaluate_embeddings.py` from the repository root to score
saved PCA/t-SNE coordinates against the corresponding K-dimensional spectral
inputs. Trustworthiness penalizes introduced neighbors; continuity penalizes
lost original neighbors. Both use Euclidean distances and higher is better.

The primary setting is `n_neighbors=7`, chosen for a local scale comparable to
geographic q=7. Evaluation neighbors are determined in spectral/projected
spaces, not by geographic distance. Sensitivity settings are 5, 10, and 30.
At seven neighbors, mean trustworthiness/continuity across K=23–29 are
0.803019/0.979879 for PCA and 0.999770/0.998808 for t-SNE. These measure local
preservation, not inter-group distances, group sizes, or clustering validity.

[Scores, summaries, plots, and validation details](../outputs/embedding_evaluation/README.md)
are provided separately; no projection-quality charts are added to the dashboard.
Saved projections and evaluations used scikit-learn 1.9.1, while the repository
requirements currently pin 1.5.2. The generation and evaluation code was
AI-assisted; retain attribution in submitted work.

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
- `embedding_tsne.js`: precomputed t-SNE coordinates and provenance.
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

View visibility buttons independently toggle maps, embeddings, and sensitivity
plots. Map headers remain available for K/period controls when maps are hidden.
Selected embedding dots are larger and unselected dots dim; dark outlines are
removed. Orange outlines still mark reassignments when enabled.

## GitHub Pages

The `Publish interactive website` workflow publishes this folder at
https://haohanh.github.io/team2-citibike-hourly-data/.
In repository Settings → Pages, set Source to GitHub Actions once, then run
this workflow from Actions. Later changes to `interactive/` on `main` deploy
automatically. The deployment uploads only this folder, not raw data or outputs.
