#!/usr/bin/env python3
"""Fail fast if the submitted Team 2 hourly-data repository is inconsistent."""
from __future__ import annotations

from pathlib import Path

import duckdb


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "hourly"
EXPECTED_YEARS = (2023, 2024, 2025)
EXPECTED_COLUMNS = (
    "station", "service_date", "is_weekend", "hour", "outflow", "inflow"
)


def main() -> None:
    expected = {
        DATA / f"daily_hourly_station_flow_{year}.parquet"
        for year in EXPECTED_YEARS
    }
    observed = set(DATA.glob("daily_hourly_station_flow_*.parquet"))
    if observed != expected:
        missing = sorted(str(path.name) for path in expected - observed)
        extra = sorted(str(path.name) for path in observed - expected)
        raise SystemExit(f"hourly file mismatch; missing={missing}; extra={extra}")

    with duckdb.connect() as con:
        for year in EXPECTED_YEARS:
            path = DATA / f"daily_hourly_station_flow_{year}.parquet"
            columns = tuple(
                con.execute("DESCRIBE SELECT * FROM read_parquet(?)", [str(path)])
                .fetchdf()["column_name"].astype(str)
            )
            if columns != EXPECTED_COLUMNS:
                raise SystemExit(
                    f"{path.name}: expected columns {EXPECTED_COLUMNS}, found {columns}"
                )
            row = con.execute(
                """
                SELECT COUNT(*) AS rows,
                       MIN(YEAR(service_date)) AS first_year,
                       MAX(YEAR(service_date)) AS last_year,
                       COUNT(*) FILTER (
                         WHERE station IS NULL OR TRIM(station)=''
                            OR service_date IS NULL OR hour IS NULL
                            OR outflow IS NULL OR inflow IS NULL
                       ) AS invalid_rows,
                       COUNT(*) FILTER (
                         WHERE hour NOT BETWEEN 0 AND 23
                            OR is_weekend NOT IN (0,1)
                            OR outflow < 0 OR inflow < 0
                       ) AS invalid_values
                FROM read_parquet(?)
                """,
                [str(path)],
            ).fetchone()
            rows, first_year, last_year, invalid_rows, invalid_values = row
            if rows <= 0:
                raise SystemExit(f"{path.name}: no rows")
            if (first_year, last_year) != (year, year):
                raise SystemExit(
                    f"{path.name}: dates span {first_year}–{last_year}, expected {year}"
                )
            if invalid_rows or invalid_values:
                raise SystemExit(
                    f"{path.name}: invalid rows={invalid_rows}, values={invalid_values}"
                )
            print(f"PASS {path.name}: {rows:,} rows")
    print("PASS Team 2 repository validation")


if __name__ == "__main__":
    main()

