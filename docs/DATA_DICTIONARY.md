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

Normalized profiles, geographic-neighbor relationships, similarity measures,
and cluster labels are stored as derived analysis outputs under
`outputs/preliminary_clustering/`.

## Coordinate reference

`data/stations/station_coordinates_2023_2025.csv` contains the station
coordinate reference used by the graph analysis:

| Field | Type | Definition |
|---|---|---|
| `station` | string | Harmonized station name used to join hourly records |
| `lat` | float | Station latitude in WGS84 |
| `lng` | float | Station longitude in WGS84 |

The clustering script derives labels after joining this coordinate reference to
the hourly observations.

## Clustering outputs

`outputs/preliminary_clustering/preliminary_station_clusters.csv` adds the
`cluster` label, pooled `total_trips`, and
`weekday_trip_share` to the coordinate reference. The neighboring-edge file
reports geographic distance, mean daily squared Hellinger distance, the
`sqrt(2D)` temporal distance, endpoint-specific local scales, and functional
affinity for each undirected admissible edge. All fields are derived from the
hourly observations and coordinate reference.

