# Hourly Data Dictionary

Each file named `daily_hourly_station_flow_YYYY.parquet` has the same schema.

| Field | Type | Definition |
|---|---|---|
| `station` | string | Station name reported in the trip-history release |
| `service_date` | date | Calendar date of the departure or arrival event |
| `is_weekend` | integer | 1 for Saturday or Sunday and 0 otherwise |
| `hour` | integer | Local hour of day from 0 through 23 |
| `outflow` | nonnegative integer | Trips beginning at the station in the date-hour cell |
| `inflow` | nonnegative integer | Trips ending at the station in the date-hour cell |

The files aggregate trip starts and trip ends separately and then combine them
at the station-date-hour level. A row may have zero departures or zero
arrivals, but at least one of the two counts is positive.

The current files do not contain:

- normalized 24-hour profiles;
- station inclusion or exclusion flags;
- geographic-neighbour relationships;
- similarity or distance matrices;
- cluster or community labels;
- K-selection or validation results.

## Coordinate reference

`data/stations/station_coordinates_2023_2025.csv` contains the coordinate-only
reference used by the preliminary graph analysis:

| Field | Type | Definition |
|---|---|---|
| `station` | string | Harmonized station name used to join hourly records |
| `lat` | float | Station latitude in WGS84 |
| `lng` | float | Station longitude in WGS84 |

The file contains no prior cluster or community label.

## Preliminary clustering outputs

`outputs/preliminary_clustering/preliminary_station_clusters.csv` adds the
exploratory `cluster` label, pooled `total_trips`, and
`weekday_trip_share` to the coordinate reference. The neighboring-edge file
reports geographic distance, squared Hellinger distance, and functional
affinity for each undirected local edge. These are derived outputs rather than
additional raw observations.

