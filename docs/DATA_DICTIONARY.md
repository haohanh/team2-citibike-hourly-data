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

