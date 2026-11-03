#!/usr/bin/env python3
"""Aggregate Citi Bike trip CSVs to annual station-date-hour flow files."""
from __future__ import annotations

import argparse
import re
from pathlib import Path

import duckdb


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-root", type=Path, required=True)
    parser.add_argument("--jc-root", type=Path, default=None)
    parser.add_argument("--output-dir", type=Path, default=Path("data/hourly"))
    parser.add_argument(
        "--years", nargs="+", type=int,
        default=[2023, 2024, 2025],
    )
    parser.add_argument("--force", action="store_true")
    return parser.parse_args()


def quote(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def month_token(path: Path, year: int) -> str | None:
    match = re.search(rf"(?:JC-)?({year}\d{{1,2}})", path.name)
    if not match:
        return None
    digits = match.group(1)
    if len(digits) == 5:
        return digits[:4] + "0" + digits[4]
    return digits[:6]


def canonical_nyc_files(raw_root: Path, year: int) -> list[Path]:
    """Choose one NYC release group for each month and avoid duplicates."""
    year_dir = raw_root / str(year)
    candidates = [
        path for path in year_dir.rglob("*.csv")
        if not path.name.startswith("JC-")
    ]
    by_month: dict[str, list[Path]] = {}
    for path in candidates:
        token = month_token(path, year)
        if token:
            by_month.setdefault(token, []).append(path)

    selected: list[Path] = []
    for month, paths in sorted(by_month.items()):
        paths = sorted(set(paths))
        exact = year_dir / f"{month}-citibike-tripdata.csv"
        if exact in paths:
            selected.append(exact)
            continue
        flat = [path for path in paths if path.parent == year_dir]
        if flat:
            selected.extend(flat)
            continue
        groups: dict[Path, list[Path]] = {}
        for path in paths:
            groups.setdefault(path.parent, []).append(path)
        parent = max(
            groups,
            key=lambda folder: (
                -len(folder.relative_to(year_dir).parts),
                sum(item.stat().st_size for item in groups[folder]),
                str(folder),
            ),
        )
        selected.extend(sorted(groups[parent]))
    return selected


def jersey_city_files(jc_root: Path, year: int) -> list[Path]:
    selected = []
    for path in sorted(jc_root.rglob(f"JC-{year}*.csv")):
        if month_token(path, year):
            selected.append(path)
    return selected


def source_sql(paths: list[Path]) -> str:
    joined = ",".join(quote(str(path.resolve())) for path in paths)
    return (
        f"read_csv_auto([{joined}], union_by_name=true, normalize_names=true, "
        "header=true, ignore_errors=true, sample_size=200000, parallel=true)"
    )


def timestamp_expression(columns: set[str], candidates: tuple[str, ...]) -> str:
    present = [name for name in candidates if name in columns]
    if not present:
        raise ValueError(f"none of the timestamp fields {candidates} is present")
    formats = (
        "['%m/%d/%Y %H:%M:%S.%f','%m/%d/%Y %H:%M:%S',"
        "'%m/%d/%Y %H:%M','%m/%d/%Y %I:%M:%S %p',"
        "'%m/%d/%Y %I:%M %p']"
    )
    alternatives = []
    for name in present:
        alternatives.extend([
            f'TRY_CAST("{name}" AS TIMESTAMP)',
            f'TRY_STRPTIME(CAST("{name}" AS VARCHAR), {formats})',
        ])
    return "COALESCE(" + ",".join(alternatives) + ")"


def build_year(
    raw_root: Path, jc_root: Path, output_dir: Path, year: int, force: bool,
) -> Path:
    output = output_dir / f"daily_hourly_station_flow_{year}.parquet"
    if output.exists() and not force:
        print(f"reuse {output}")
        return output

    nyc = canonical_nyc_files(raw_root, year)
    jc = jersey_city_files(jc_root, year) if jc_root.exists() else []
    paths = sorted(set(nyc + jc))
    if not paths:
        raise FileNotFoundError(f"no trip CSVs found for {year}")

    source = source_sql(paths)
    output_dir.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".parquet.partial")
    with duckdb.connect() as con:
        con.execute("PRAGMA threads=8")
        description = con.execute(f"DESCRIBE SELECT * FROM {source}").fetchdf()
        columns = set(description["column_name"].astype(str))
        started = timestamp_expression(
            columns, ("started_at", "starttime", "start_time")
        )
        ended = timestamp_expression(
            columns, ("ended_at", "stoptime", "stop_time")
        )
        query = f"""
        COPY (
          WITH raw AS (
            SELECT {started} AS started_ts, {ended} AS ended_ts,
                   start_station_name, end_station_name
            FROM {source}
          ), directional AS (
            SELECT start_station_name AS station,
                   CAST(started_ts AS DATE) AS service_date,
                   CASE WHEN DAYOFWEEK(started_ts) IN (0,6)
                        THEN 1 ELSE 0 END::UTINYINT AS is_weekend,
                   HOUR(started_ts)::UTINYINT AS hour,
                   COUNT(*)::UINTEGER AS outflow,
                   0::UINTEGER AS inflow
            FROM raw
            WHERE YEAR(started_ts)={year}
              AND start_station_name IS NOT NULL
              AND TRIM(start_station_name)!=''
            GROUP BY 1,2,3,4
            UNION ALL
            SELECT end_station_name AS station,
                   CAST(ended_ts AS DATE) AS service_date,
                   CASE WHEN DAYOFWEEK(ended_ts) IN (0,6)
                        THEN 1 ELSE 0 END::UTINYINT AS is_weekend,
                   HOUR(ended_ts)::UTINYINT AS hour,
                   0::UINTEGER AS outflow,
                   COUNT(*)::UINTEGER AS inflow
            FROM raw
            WHERE YEAR(ended_ts)={year}
              AND end_station_name IS NOT NULL
              AND TRIM(end_station_name)!=''
            GROUP BY 1,2,3,4
          )
          SELECT station, service_date, is_weekend, hour,
                 SUM(outflow)::UINTEGER AS outflow,
                 SUM(inflow)::UINTEGER AS inflow
          FROM directional
          GROUP BY 1,2,3,4
          ORDER BY station, service_date, hour
        ) TO {quote(str(temporary.resolve()))}
          (FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 250000)
        """
        con.execute(query)
    temporary.replace(output)
    print(f"wrote {output}: {len(nyc)} NYC + {len(jc)} JC source files")
    return output


def main() -> None:
    args = parse_args()
    raw_root = args.raw_root.resolve()
    jc_root = (
        args.jc_root.resolve() if args.jc_root
        else (raw_root / "JC1526").resolve()
    )
    for year in args.years:
        build_year(
            raw_root, jc_root, args.output_dir.resolve(), int(year), args.force
        )


if __name__ == "__main__":
    main()

