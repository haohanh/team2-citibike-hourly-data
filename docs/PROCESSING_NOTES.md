# Processing Notes

The processing script performs only the following operations:

1. discover one canonical NYC release and the applicable Jersey City release
   for each month;
2. harmonize timestamp field names across release schemas;
3. parse trip start and end timestamps;
4. count trip starts as station departures;
5. count trip ends as station arrivals;
6. aggregate the counts by station, date, weekday/weekend class, and hour;
7. write one compressed Parquet file for each year.

The hourly preparation script retains station names as the analysis key. A
separate preliminary analysis script intersects those names with a harmonized
coordinate reference, normalizes pooled hourly curves, and estimates an
exploratory graph partition. It does not resolve every historical rename or
claim that its user-set cluster count is a final model selection.

The raw records come from Citi Bike's public 2023–2025 trip-history releases.
The course folder includes the hourly aggregates rather than the full raw
archive to keep the submission portable.

