#!/usr/bin/env python3
"""Turn a Goodreads library export into data/books.json for the reading log page.

Only the columns the charts need are kept, so reviews, notes and ISBNs never reach the repo.

Usage:
    python3 scripts/import_goodreads.py ~/Downloads/goodreads_library_export.csv
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "books.json"


def trim(row: dict[str, str]) -> dict[str, object]:
    """Keep what the charts use. The page only counts the other shelves, so they keep just the shelf."""
    if row["Exclusive Shelf"] not in ("read", "currently-reading"):
        return {"shelf": row["Exclusive Shelf"]}
    year = row["Original Publication Year"] or row["Year Published"]
    return {
        "title": row["Title"],
        "author": row["Author"],
        "shelf": row["Exclusive Shelf"],
        "rating": float(row["My Rating"] or 0),
        "pages": int(row["Number of Pages"]) if row["Number of Pages"] else None,
        "year": int(year) if year else None,
        "read": row["Date Read"].replace("/", "-") or None,
    }


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__.strip().split("\n\n")[-1])
    with open(sys.argv[1], encoding="utf-8", newline="") as file:
        books = [trim(row) for row in csv.DictReader(file)]
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(books, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {len(books)} books to data/books.json")


if __name__ == "__main__":
    main()
