#!/usr/bin/env python3
"""Idempotent Internet Archive connector for pre-1966 Indian epigraphy volumes.

Strictly enforces Indian Copyright Act (1957) Sec. 28 by importing only
verified pre-1966 (<= 1965) public-domain volumes of:
  - Epigraphia Indica
  - South Indian Inscriptions
  - Corpus Inscriptionum Indicarum
"""

from __future__ import annotations

import json
import os
import re
import time
import urllib.parse
import urllib.request
from typing import Any

import psycopg

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
IA_SEARCH_URL = "https://archive.org/advancedsearch.php"
USER_AGENT = (
    "PuranakoshArchiveConnector/0.1 "
    "(https://puranakosh.in; open non-profit heritage archive)"
)
MAX_PUBLIC_DOMAIN_YEAR = 1965

SERIES_QUERIES: list[tuple[str, str]] = [
    ("Epigraphia Indica", 'title:("Epigraphia Indica") AND mediatype:texts AND year:[1880 TO 1965]'),
    ("South Indian Inscriptions", 'title:("South Indian Inscriptions" OR "South-Indian Inscriptions") AND mediatype:texts AND year:[1880 TO 1965]'),
    ("Corpus Inscriptionum Indicarum", 'title:("Corpus Inscriptionum Indicarum") AND mediatype:texts AND year:[1870 TO 1965]'),
]

VOL_RE = re.compile(r"\b(?:vol(?:ume)?\.?\s*[0-9ivxlcdm]+(?:\s*,?\s*(?:pt|part)\.?\s*[0-9ivxlcdm]+)?)\b", re.IGNORECASE)


def _extract_year(raw: Any) -> int | None:
    if raw is None:
        return None
    if isinstance(raw, list) and raw:
        raw = raw[0]
    m = re.search(r"\b(18\d{2}|19[0-6]\d)\b", str(raw))
    if not m:
        return None
    yr = int(m.group(1))
    return yr if 1850 <= yr <= MAX_PUBLIC_DOMAIN_YEAR else None


def _extract_creator(raw: Any) -> str:
    if isinstance(raw, list):
        cleaned = [str(x).strip() for x in raw if str(x).strip()]
        if cleaned:
            return ", ".join(cleaned[:2])[:240]
    elif isinstance(raw, str) and raw.strip():
        return raw.strip()[:240]
    return "Archaeological Survey of India"


def _extract_volume(title: str, raw_vol: Any) -> str | None:
    if isinstance(raw_vol, str) and raw_vol.strip():
        return raw_vol.strip()[:95]
    m = VOL_RE.search(title)
    return m.group(0).strip()[:95] if m else None


def fetch_ia_series(query: str, rows: int = 50) -> list[dict[str, Any]]:
    params = urllib.parse.urlencode(
        {
            "q": query,
            "fl[]": ["identifier", "title", "creator", "year", "volume"],
            "sort[]": "year asc",
            "rows": str(rows),
            "page": "1",
            "output": "json",
        },
        doseq=True,
    )
    req = urllib.request.Request(
        f"{IA_SEARCH_URL}?{params}",
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return payload.get("response", {}).get("docs", [])


def main() -> None:
    inserted = 0
    skipped = 0

    with psycopg.connect(DATABASE_URL) as conn:
        for series_name, query in SERIES_QUERIES:
            print(f"Fetching {series_name} (<= {MAX_PUBLIC_DOMAIN_YEAR}) from Internet Archive...")
            try:
                docs = fetch_ia_series(query, rows=60)
            except Exception as exc:
                print(f"  Failed to query {series_name}: {exc}")
                continue

            series_inserted = 0
            with conn.cursor() as cur:
                for doc in docs:
                    ident = str(doc.get("identifier") or "").strip()
                    title = str(doc.get("title") or "").strip()
                    pub_year = _extract_year(doc.get("year"))
                    if not ident or not title or pub_year is None or pub_year > MAX_PUBLIC_DOMAIN_YEAR:
                        skipped += 1
                        continue

                    url = f"https://archive.org/details/{ident}"
                    author = _extract_creator(doc.get("creator"))
                    vol_page = _extract_volume(title, doc.get("volume"))

                    cur.execute("SELECT 1 FROM citations WHERE url = %s LIMIT 1", (url,))
                    if cur.fetchone():
                        skipped += 1
                        continue

                    cur.execute(
                        """
                        INSERT INTO citations (
                            source_title,
                            author_or_org,
                            publication_year,
                            volume_page,
                            url,
                            is_public_domain
                        )
                        VALUES (%s, %s, %s, %s, %s, TRUE)
                        """,
                        (title, author, pub_year, vol_page, url),
                    )
                    inserted += 1
                    series_inserted += 1
            conn.commit()
            print(f"  {series_name}: {len(docs)} returned, {series_inserted} inserted")
            time.sleep(1.0)

    print(f"Done. Total pre-1966 Internet Archive citations inserted: {inserted} (skipped/existing: {skipped})")


if __name__ == "__main__":
    main()
