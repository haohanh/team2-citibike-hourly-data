#!/usr/bin/env python3
"""Create a descriptive integrity audit of the included hourly Parquet files."""
from __future__ import annotations

from pathlib import Path

import duckdb
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "hourly"
OUTPUT = ROOT / "outputs" / "hourly_data_audit.csv"


def main() -> None:
    rows = []
    for path in sorted(DATA.glob("daily_hourly_station_flow_*.parquet")):
        year = int(path.stem.rsplit("_", 1)[-1])
        with duckdb.connect() as con:
            result = con.execute(
                """
                SELECT COUNT(*) AS rows,
                       COUNT(DISTINCT station) AS stations,
                       MIN(service_date) AS first_date,
                       MAX(service_date) AS last_date,
                       SUM(outflow)::BIGINT AS departures,
                       SUM(inflow)::BIGINT AS arrivals,
                       SUM(CASE WHEN station IS NULL OR TRIM(station)=''
                                THEN 1 ELSE 0 END)::BIGINT AS missing_station_rows,
                       SUM(CASE WHEN service_date IS NULL OR hour IS NULL
                                THEN 1 ELSE 0 END)::BIGINT AS missing_time_rows
                FROM read_parquet(?)
                """,
                [str(path)],
            ).fetchdf().iloc[0].to_dict()
        result["year"] = year
        result["file_mb"] = path.stat().st_size / 1024**2
        rows.append(result)

    audit = pd.DataFrame(rows)[[
        "year", "rows", "stations", "first_date", "last_date",
        "departures", "arrivals", "missing_station_rows",
        "missing_time_rows", "file_mb",
    ]]
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    audit.to_csv(OUTPUT, index=False)
    print(audit.to_string(index=False))
    print(f"wrote {OUTPUT}")


if __name__ == "__main__":
    main()

