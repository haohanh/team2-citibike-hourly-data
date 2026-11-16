# Processing Notes

The hourly processing script performs the following operations:

1. discover one canonical NYC release and the applicable Jersey City release
   for each month;
2. harmonize timestamp field names across release schemas;
3. parse trip start and end timestamps;
4. count trip starts as station departures;
5. count trip ends as station arrivals;
6. aggregate the counts by station, date, weekday/weekend class, and hour;
7. write one compressed Parquet file for each year.

The hourly preparation script retains station names as the analysis key. The
clustering script intersects those names with a harmonized coordinate
reference, normalizes each station-day-direction curve before averaging daily
Hellinger distances, and estimates the graph partition.

The raw records come from Citi Bike's public 2023–2025 trip-history releases.
The repository stores the hourly aggregates to keep the course submission
compact, while the source trip-level releases remain available from Citi Bike.

