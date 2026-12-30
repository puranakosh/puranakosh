#!/usr/bin/env python3
"""Idempotent Wikimedia Commons (Wikidata P18) photo enricher for ASI sites."""

from __future__ import annotations

import json
import os
import time
import urllib.parse
import urllib.request
from typing import Any

import psycopg

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
SPARQL_URL = "https://query.wikidata.org/sparql"
USER_AGENT = "PuranakoshImageEnricher/0.1 (https://puranakosh.in; open non-profit heritage archive)"
BATCH_SIZE = 40


def fetch_p18_batch(p1371_ids: list[str]) -> dict[str, tuple[str, str]]:
    values = " ".join(f'"{pid}"' for pid in p1371_ids)
    query = f"""
    SELECT ?p1371 ?item (SAMPLE(?img) AS ?image) WHERE {{
      VALUES ?p1371 {{ {values} }}
      ?item wdt:P1371 ?p1371 ;
            wdt:P18 ?img .
    }}
    GROUP BY ?p1371 ?item
    """
    url = f"{SPARQL_URL}?format=json&query={urllib.parse.quote(query)}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/sparql-results+json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    out: dict[str, tuple[str, str]] = {}
    for row in data.get("results", {}).get("bindings", []):
        pid = row["p1371"]["value"]
        img_url = row["image"]["value"]
        qid = row["item"]["value"].rsplit("/", 1)[-1]
        if "Special:FilePath/" in img_url and "width=" not in img_url:
            sep = "&" if "?" in img_url else "?"
            img_url = f"{img_url}{sep}width=1200"
        img_url = img_url.replace("http://", "https://", 1)
        out[pid] = (img_url, qid)
    return out


def main() -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT s.id, s.name_en, s.asi_p1371_id
                FROM sites s
                WHERE s.asi_p1371_id IS NOT NULL
                  AND NOT EXISTS (
                      SELECT 1 FROM visual_assets va
                      WHERE va.site_id = s.id
                        AND va.asset_type = 'wikimedia_commons_photo'
                  )
                ORDER BY s.name_en ASC
                """
            )
            sites = cur.fetchall()

        print(f"Sites pending Wikimedia P18 enrichment: {len(sites)}")
        inserted = 0

        for i in range(0, len(sites), BATCH_SIZE):
            batch = sites[i : i + BATCH_SIZE]
            pids = [row[2] for row in batch]
            try:
                hits = fetch_p18_batch(pids)
            except Exception as exc:
                print(f"Batch {i // BATCH_SIZE + 1} failed: {exc}")
                time.sleep(2.0)
                continue

            with conn.cursor() as cur:
                for site_id, name_en, pid in batch:
                    if pid not in hits:
                        continue
                    img_url, qid = hits[pid]
                    caption = f"{name_en} (ASI {pid} · Wikidata {qid}) — Real heritage photograph via Wikimedia Commons."
                    cur.execute(
                        """
                        INSERT INTO visual_assets (site_id, asset_type, embed_url, license, is_ai_illustrative, caption)
                        VALUES (%s, 'wikimedia_commons_photo', %s, 'Wikimedia Commons (CC / Public Domain)', FALSE, %s)
                        """,
                        (site_id, img_url, caption),
                    )
                    inserted += 1
            conn.commit()
            print(f"Processed {min(i + BATCH_SIZE, len(sites))}/{len(sites)} — inserted {inserted} photos")
            time.sleep(1.2)

    print(f"Done. Total real Wikimedia Commons photos added: {inserted}")


if __name__ == "__main__":
    main()
