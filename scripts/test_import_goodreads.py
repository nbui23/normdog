#!/usr/bin/env python3
from __future__ import annotations

import unittest

import import_goodreads

ROW = {
    "Title": "Mistborn", "Author": "Brandon Sanderson", "Exclusive Shelf": "read", "My Rating": "5",
    "Number of Pages": "541", "Original Publication Year": "2006", "Year Published": "2010",
    "Date Read": "2026/02/03", "My Review": "secret", "Private Notes": "secret", "ISBN": "x",
}


class TrimTests(unittest.TestCase):
    def test_read_book_keeps_only_chart_fields(self) -> None:
        self.assertEqual(import_goodreads.trim(ROW), {
            "title": "Mistborn", "author": "Brandon Sanderson", "shelf": "read", "rating": 5.0,
            "pages": 541, "year": 2006, "read": "2026-02-03",
        })

    def test_blank_numbers_become_none(self) -> None:
        book = import_goodreads.trim({**ROW, "Number of Pages": "", "Original Publication Year": "", "Year Published": "", "Date Read": ""})
        self.assertEqual((book["pages"], book["year"], book["read"]), (None, None, None))

    def test_other_shelves_keep_only_the_shelf(self) -> None:
        self.assertEqual(import_goodreads.trim({**ROW, "Exclusive Shelf": "to-read"}), {"shelf": "to-read"})


if __name__ == "__main__":
    unittest.main()
