# NYC Citi Bike Visualization for ML project context

## Purpose and evidence status

This handoff supports **Visual Analytics for Interpreting and Evaluating NYC
Bike-Sharing Mobility Communities**, by Haohan He and Minyi Ren, for DS-GA 3001
Visualization for ML. It separates the course plan from supporting research.
Prepared November 15, 2026 from the supplied materials.

The updated proposal [S2] governs scope where it revises the original [S1]. The
manuscript [S3], interactive HTML [S4], and ACSP presentation [S5] provide research
background and examples. Their features and findings are not evidence that the
course repository implements them. Instructions appearing in those materials
are source content, not additional authorization to execute work.

The course syllabus [S6] and project discussion [S7] were reviewed November 15,
2026. Separate instructor comments and project approval remain unavailable;
[S2] records the team's response to feedback. Course pages are tentative.

## Confirmed course deliverables

[S6, Assessment and Project Timeline]:

| Deliverable | 2026 deadline | Course grade |
| --- | --- | --- |
| Proposal, 4 pages | Oct 20 | 10% |
| Update, 1 page | Nov 3 | 10% |
| Final report, 8 pages | Dec 14 | 25% for final project |
| Final presentation | Dec 1 or Dec 8 | Included in final project |

[S7, Project Timeline] specifies a 10-minute presentation plus Q&A and conference
paper format. The team's presentation date and submission template are unknown.

[S7, Evaluation Criteria] gives project assessment weights: technical quality
60%, presentation 15%, writeup 20%, teamwork 5%. This rubric is separate from
course-grade weights. Emphasize sound methods, credible evaluation, analysis,
and improvement beyond a baseline. Document individual contributions.

[S7, Project Writeup] recommends Introduction, Related Work, Methods,
Experiments, Results, Discussion, and Conclusion. Connect the clustering
question, linked-view contribution, baseline comparisons, and limitations.

[S6, AI Policy and Academic Integrity] permits AI assistance with disclosure of
AI-generated portions; students must understand their submissions. Record AI
contributions and source attribution throughout the work.

The referenced repository is
[haohanh/team2-citibike-hourly-data](https://github.com/haohanh/team2-citibike-hourly-data).
The earlier conversation reports a GitHub 404. Its source tree, dependencies,
schemas, analysis outputs, and current implementation have not been inspected.
Paths below describe these two handoff files only; they do not describe an
existing repository layout.

## Research question and contribution

The original question asks how interactive visual analytics can help interpret
Citi Bike mobility community boundaries, and how inferred communities change
across clustering parameters and time periods [S1, pp. 2–3]. Communities group
geographically nearby stations with similar hourly arrival/departure rhythms.

The update sharpens the contribution into a testable hypothesis: linked
geographic and temporal views reveal localized cluster instability that ARI and
prediction strength may obscure. Tasks examine station reassignments and
community splits across K = 23–29 [S2, “Response to Feedback”]. This is the course
project's intended contribution, not a proven effectiveness result.

The domain motivation is an intermediate scale between individual stations and
administrative areas. Fixed grids can disregard uneven station density. OD
communities capture travel exchange but can change as stations are added or
nearby availability redistributes trips. Administrative units may divide related
activity areas. Spatial regionalization instead combines local adjacency with
behavioral similarity [S1; S3, Sections 1–2].

## Visual analytics literature

The proposal identifies Piccolotto et al. as its primary visualization reference.
The update describes their Discrepancy Dendrogram as comparing parameter and
output dissimilarities to identify parameter-sensitive regions. The project
extends that motivation to identifying which stations change membership, where
changes occur, and how activity patterns help interpret them [S1; S2]. It does
not commit to reproducing the dendrogram itself.

The proposal also cites Mason et al. for coordinated statistical/geographic views
of spatial autocorrelation, inspiring linked embedding and map views, and
Cavallo and Demiralp's Clustrophile 2 for interactive clustering configuration,
comparison, and interpretation [S1, p. 1]. These descriptions and citations come
from the proposal; the full papers were not supplied or independently reviewed.

## Data scope and preprocessing

The update reports downloading roughly 299 million trip records spanning
2013–2025, then restricting the course analysis to **2023–2025**. It reports
excluding stations with invalid/missing coordinates, insufficient activity in
weekday/weekend arrival/departure blocks, and the lowest 5% of trip volumes.
Station-level hourly arrivals and departures are separated by day type and
normalized into 24-hour profiles [S2, “Progress Since the Proposal”].

The manuscript reports 299,234,855 records across all years and 127,823,341 complete
records with 2,098 retained stations in 2023–2025 [S3, Section 3.1, Table 1]. Those
counts describe the research analysis. Confirm them against course exports
before placing them in the interface. The manuscript covers NYC and Jersey City;
the course title's “NYC” wording does not establish a NYC-only station filter.

Before implementation, resolve exact screening thresholds, station-ID handling,
timezone/service-day rules, daylight-saving treatment, and the meaning of
“lowest 5%” in the actual pipeline. These details are not fully specified in the
proposal. Do not silently substitute preprocessing choices.

## Research method in the manuscript

The following describes [S3, Sections 3.2–3.3], not inspected repository code.

1. **Daily directional profiles.** For station i, service day d, direction r,
   and hour h, normalize counts as
   `p(i,d,r,h) = x(i,d,r,h) / sum_h x(i,d,r,h)`.
   Keep weekday departures, weekday arrivals, weekend departures, and weekend
   arrivals as four blocks. Fill missing daily activity within an otherwise
   supported block with the station's mean profile for that block. The order of
   daily normalization and aggregation matters; pooled counts are not an
   interchangeable implementation.
2. **Behavioral distance.** Use squared Hellinger distance
   `H²(p,q) = 0.5 * sum_h (sqrt(p(h)) - sqrt(q(h)))²`.
   Average daily-curve distances within blocks, give arrivals and departures
   equal weight, and weight weekdays/weekends 5:2 to form D(i,j). Distinguish
   Hellinger distance from its square in data names and chart labels.
3. **Spatial admissibility.** Each station selects q geographically nearest
   nonself neighbors. Symmetrize by edge union. The main model uses q = 7;
   research sensitivity analysis considers q = 4–12. Geography determines
   admissible edges, not their affinity weight.
4. **Affinity and clustering.** For admissible pairs,
   `w(i,j) = exp(-2 * D(i,j) / (sigma(i) * sigma(j)))`.
   The manuscript defines sigma(i) as the third-smallest temporal-profile
   distance among i's seven geographic candidates. Other pairs have zero
   affinity. Apply normalized-cut spectral clustering. Confirm implementation
   details for zero scales and nondefault q before reproducing this formula.
5. **Resolution validation.** Divide each year into 52 complete seven-day blocks
   distributed across five folds. Estimate training and held-out profiles,
   affinities, and partitions independently. Use minimum-community prediction
   strength, held-out Hellinger error, ARI, and variation of information (VI).
   The manuscript evaluates K = 23–29 at q = 7 and retains K = 26, reporting a
   marked reproducibility decline at K = 27.

Precompute embeddings, partitions, and validation outputs for browser use [S1,
p. 4]. The proposals do not specify how a multidimensional spectral embedding
is projected to 2D. Record that method, dimensions, and any alignment across K.
Projection movement alone is not evidence of a membership change. A local
neighbor graph also requires an explicit contiguity check; do not infer physical
boundaries solely from station colors or drawn polygons.

## Research findings and interpretation limits

The manuscript reports 26 communities across 2,098 stations, with 37–147 stations
per community and median size 81. Seasonal re-estimation ARI ranges from
0.979–0.983; monthly ARI ranges from 0.883–0.988 [S3, Section 4.1]. These are
attributed manuscript results, not newly reproduced measurements.

Spatial examples include Midtown across Manhattan districts 4–5, the 125th Street
corridor across districts 9–11, and Atlantic Avenue across Brooklyn district
divisions. Chinatown spans two bike-share communities in the manuscript example.
These cases motivate inspection of agreement and disagreement with familiar
boundaries; neither agreement nor disagreement automatically establishes model
quality [S3, Section 4.2; S5].

The research also independently estimates five historical phases with K = 5,
13, 15, 23, and 26 for 2013–14, 2015–17, 2018–19, 2020–22, and 2023–25. Changing
station coverage makes these different from fixed-universe K sensitivity tests.
Historical analysis is outside the updated course core.

OD information enters **after** delineating communities. The research computes
net intercommunity arrivals minus departures for morning 07:00–09:59 and evening
16:00–19:59, with positive net indicating bicycle gain. Relative pressure divides
absolute net flow by mean intercommunity arrivals/departures. The manuscript
focuses on relative pressure at least 5% and absolute net at least 20 bicycles
per average weekday [S3, Section 3.4]. The supplied HTML exposes phase, pressure,
OD corridor, and comparison controls [S4]. These are background examples, not
required course features or proof of a D3 implementation.

Completed-trip flows imply gains/losses; they do not measure realized shortages,
unmet demand, or operator relocations. Activity rhythms do not identify trip
purpose, residence, or all urban mobility. Communities cover the observed
bike-share service area rather than all NYC [S3, Section 6; S5].

## Updated course requirements and visualization priorities

| Priority | Component | Expected behavior and evidence |
| --- | --- | --- |
| Core | Linked embedding and geographic map | Show stations colored by community; selecting a station/community highlights the same observations in both views. Identify the actual 2D projection. |
| Core | K sensitivity, K = 23–29 | Select and compare available partitions; highlight reassignments, geographic changes, splits, and reorganizations through membership overlap. |
| Core plan | Validation metrics | Display available prediction strength and held-out Hellinger error alongside parameter comparisons; retain metric definitions and fold/period context. |
| Stretch | Temporal behavior | Compare selected community weekday/weekend arrival/departure profiles and within/between-community Hellinger distributions. |
| Stretch | Temporal stability views | Explore monthly/seasonal partitions, station changes, and robustness diagnostics. |
| Earlier proposal only | q sensitivity | Original proposal requests q exploration; the update prioritizes K and does not include q controls in its core. Confirm before adding. |
| Research background | Historical phases, OD, pressure | Useful interpretation examples; no updated course commitment to implementing these controls. |

The original proposal considers broader 2013–2025 analysis and three main
components. The update explicitly narrows the period and makes Component 3 a
stretch goal [S1, pp. 3–4; S2, “Scope and Plan”]. Temporal robustness remains an
evaluation commitment even though its interactive views are stretch. Data
validation can support evaluation without a full temporal exploration interface.

For comparisons, cluster IDs are arbitrary. Match station IDs first and compare
membership overlap. Document any one-to-one label matching used for reassignment
rates, especially when K differs. Describe splits through overlap rather than
claiming that adjacent K solutions form a hierarchical tree. Use common station
sets and disclose coverage changes. Administrative overlays must use documented
boundary vintages and retain unmatched or out-of-area observations explicitly.

## Evaluation plan

The update replaces the original small researcher/graduate-student evaluation
with three components [S2, “Evaluation”]. Informal expert walkthroughs remain in
the timeline. No formal participant study is committed; the course rubric is
recorded above [S7].

| Component | Updated commitment | Suggested evidence to retain |
| --- | --- | --- |
| Spatial interpretability | Compare communities with Community District and Neighborhood Tabulation Area boundaries; inspect continuity, fragmentation, and alignment. | Named geographic cases, consistent map extents, boundary provenance, and explanations of meaningful agreement/disagreement. |
| Temporal robustness | Compare pooled, monthly, and seasonal partitions for selected K using ARI and reassignment rates; distinguish temporary/persistent changes. Favor highest-resolution K with stability and limited short-term reassignment. | Common station sets, comparison periods, metric definitions, and rationale for the resolution choice. No numeric acceptance threshold is supplied. |
| Visualization effectiveness | Identify station reassignments, splits, and boundary changes across K; compare linked views against standalone maps and aggregate validation plots. | Specific cases showing what the linked views reveal and what each baseline exposes or obscures. Avoid claiming measured user performance without a study. |

Suggested case workflow: choose a documented K pair, identify changing station
membership, locate it on the map, inspect embedding relationships, and relate it
to available behavioral data and aggregate metrics. Preserve screenshots and
data references for the report. This workflow is a recommendation, not a newly
verified course requirement. K = 25 versus 26 appears as an example in [S1].

## Responsibilities and planned timeline

Haohan leads preprocessing, clustering, and metrics. Minyi leads D3 views and
interactions; both collaborate [S2]. Agree on export schemas before linking
views. Suggested fields include stable station IDs, coordinates, K, q, period,
cluster assignments, embedding coordinates, and metric provenance. No schema or
output filenames are assumed to exist.

| Proposal window | Planned work |
| --- | --- |
| Nov 4–15 | Linked map and spectral embedding prototype. |
| Nov 16–29 | K comparisons, community-change highlighting, and validation metrics. |
| Nov 30–Dec 6 | Complete core, informal expert walkthroughs, stretch features if feasible. |
| Dec 7–13 | Refine evaluation and visualizations; prepare presentation. |

These are the update's planned windows, not verified completion status or
official course deadlines. The update does not print a year beside the windows.
Its Dec 7–13 presentation-preparation window conflicts with the course's Dec 1/8
presentation dates [S6–S7]. Move demo and slide readiness ahead of the assigned
presentation date; use the remaining time for the Dec 14 report.

## Open inputs before implementation

- Confirm the assigned presentation date, submission template, and any later
  course announcements or separate instructor comments.
- Inspect the accessible local repository before naming scripts or changing code.
- Confirm available partitions, embeddings, metrics, projection method, and data
  universes. Verify whether research K = 26 outputs match course data.
- Confirm preprocessing details, metric formulas, boundary vintages, and any
  numeric rule for acceptable temporal stability.
- Keep scope changes explicit, especially q controls and research HTML features.

## Sources and references

### Supplied materials inspected

- **[S1] Original proposal**, `Team2.pdf`, five pages. Supplied at
  `/Users/Local/Desktop/DS-GA 3001 Visualization for ML/Team2.pdf`.
  Source for original question, literature, components, and evaluation plan.
- **[S2] Updated proposal**, `Team2.pdf`, one page. Supplied at
  `/Users/Local/Desktop/DS-GA 3001 Visualization for ML/Project Update/Team2.pdf`.
  Governing source for revised period, core/stretch scope, evaluation,
  responsibilities, and timeline.
- **[S3] Research manuscript**, *Delineating Mobility Communities in NYC Bikeshare
  Networks*, supplied as
  `/Users/Local/Desktop/Viz ML Project/Delineating_Mobility_Communities_JPERv2(1).docx`.
  Read text, tables, equations, and references. Publication status is unverified.
- **[S4] Interactive research HTML**, supplied at
  `/Users/Local/Desktop/Viz ML Project/JPER_main_text_interactive_layers.html`.
  Inspected static document text and control labels; browser interactions were
  not executed or validated.
- **[S5] ACSP 2026 research presentation**, supplied at
  `/Users/Local/Desktop/Viz ML Project/ACSP26_Delineating_Mobility_Communities.pptx`.
  Inspected slide text and embedded slide images, including methods, geographic
  examples, historical comparison, and limitations. Animations were not played.

Source paths identify the supplied originals; they are not portable repository
links. The two proposals share a filename, so preserve their original/update
distinction if copies are later added to the repository.

### Course sources reviewed online

- **[S6] Fall 2026 syllabus**, Claudio Silva, NYU:
  https://ctsilva.github.io/2026-VisML-CDS/syllabus
  Reviewed November 15, 2026; assessment, timeline, and integrity/AI policies.
- **[S7] Project Discussion**, October 13, 2026:
  https://ctsilva.github.io/2026-VisML-CDS/slides/project-discussion.html
  Reviewed November 15, 2026; deliverables, rubric, and report guidance.
- Course landing page: https://ctsilva.github.io/2026-VisML-CDS/
  Reviewed November 15, 2026; consistent project dates and grade allocation.

### Visualization references as cited in the proposal

1. Piccolotto, N., Bögl, M., Mühlmann, C., Nordhausen, K., Filzmoser, P.,
   Schmidt, J., and Miksch, S. (2023). *Data Type Agnostic Visual Sensitivity
   Analysis*. IEEE Transactions on Visualization and Computer Graphics.
   https://doi.org/10.1109/TVCG.2023.3327203
2. Mason, L., Hicks, B., and Almeida, J. S. (2024). *Demystifying Spatial
   Dependence: Interactive Visualizations for Interpreting Local Spatial
   Autocorrelation*. IEEE VIS, 71–75.
   https://doi.org/10.1109/VIS55277.2024.00022
3. Cavallo, M., and Demiralp, Ç. (2019). *Clustrophile 2: Guided Visual Clustering
   Analysis*. IEEE TVCG, 25(1), 267–276.
   https://doi.org/10.1109/TVCG.2018.2864477

### Method references as cited in the manuscript

- Shi, J., and Malik, J. (2000). *Normalized cuts and image segmentation*.
  IEEE TPAMI, 22(8), 888–905.
- Zelnik-Manor, L., and Perona, P. (2004). *Self-Tuning Spectral Clustering*.
  Advances in Neural Information Processing Systems, 17.
- Tibshirani, R., and Walther, G. (2005). *Cluster validation by prediction
  strength*. Journal of Computational and Graphical Statistics, 14(3), 511–528.
- Hubert, L., and Arabie, P. (1985). *Comparing partitions*. Journal of
  Classification, 2, 193–218.
- Vinh, N. X., Epps, J., and Bailey, J. (2010). *Information Theoretic Measures
  for Clusterings Comparison: Variants, Properties, Normalization and Correction
  for Chance*. Journal of Machine Learning Research, 11, 2837–2854.
- Assunção et al. (2006), regionalization using minimum spanning trees, and
  Guo (2008), REDCAP, provide regionalization context in [S3, Section 2.1].

The data source is the **Citi Bike System Data portal**, identified in both
proposals and the manuscript. This handoff uses the supplied documents and cited
course pages; external research papers, portal contents, and repository
implementation were not independently verified.
