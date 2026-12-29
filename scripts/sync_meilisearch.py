#!/usr/bin/env python3
"""Sync PostgreSQL `sites` and `rag_chunks` into the Meilisearch `sites` index."""

from __future__ import annotations

import os
import sys
from collections import defaultdict
from typing import Any

import meilisearch
from meilisearch.errors import MeilisearchApiError
import psycopg
from psycopg.rows import dict_row

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
MEILI_URL = os.getenv("MEILI_URL", "http://localhost:7700")
MEILI_MASTER_KEY = os.getenv("MEILI_MASTER_KEY") or None
MEILI_INDEX = os.getenv("MEILI_INDEX", "sites")

SEARCHABLE_ATTRIBUTES = [
    "name_en",
    "name_local",
    "slug",
    "asi_p1371_id",
    "state",
    "district",
    "architectural_style",
    "chunk_text",
]
FILTERABLE_ATTRIBUTES = [
    "state",
    "protection_status",
    "layers",
]


def _wait_task(client: meilisearch.Client, task_uid: int) -> None:
    result = client.wait_for_task(task_uid, timeout_in_ms=30000)
    status = getattr(result, "status", None)
    if status == "failed":
        error = getattr(result, "error", None)
        raise RuntimeError(f"Meilisearch task {task_uid} failed: {error}")


def _fetch_documents(database_url: str) -> list[dict[str, Any]]:
    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    s.id::text AS id,
                    s.slug,
                    s.name_en,
                    s.name_local,
                    s.asi_p1371_id,
                    s.state,
                    s.district,
                    ST_Y(s.geom) AS latitude,
                    ST_X(s.geom) AS longitude,
                    s.protection_status,
                    s.architectural_style,
                    (
                        EXISTS (SELECT 1 FROM asi_records ar WHERE ar.site_id = s.id)
                        OR EXISTS (SELECT 1 FROM inscriptions ins WHERE ins.site_id = s.id)
                        OR EXISTS (
                            SELECT 1 FROM rag_chunks rc
                            WHERE rc.site_id = s.id
                              AND LOWER(rc.layer_type) IN ('asi_and_epigraphy', 'asi', 'layer_1')
                        )
                    ) AS has_asi,
                    (
                        EXISTS (SELECT 1 FROM sthala_puranas sp WHERE sp.site_id = s.id)
                        OR EXISTS (SELECT 1 FROM vedic_puranic_links vpl WHERE vpl.site_id = s.id)
                        OR EXISTS (
                            SELECT 1 FROM rag_chunks rc
                            WHERE rc.site_id = s.id
                              AND LOWER(rc.layer_type) IN ('sthala_purana_and_vedic', 'purana', 'layer_2')
                        )
                    ) AS has_purana,
                    EXISTS (
                        SELECT 1 FROM rag_chunks rc
                        WHERE rc.site_id = s.id
                          AND LOWER(rc.layer_type) IN ('correlation', 'correlations', 'scholarly_correlation', 'layer_3')
                    ) AS has_correlations,
                    EXISTS (
                        SELECT 1 FROM visual_assets va WHERE va.site_id = s.id
                    ) AS has_visual
                FROM sites s
                ORDER BY s.name_en ASC, s.id ASC
                """
            )
            sites = cur.fetchall()

            cur.execute(
                """
                SELECT
                    site_id::text AS site_id,
                    content_text
                FROM rag_chunks
                ORDER BY site_id ASC, layer_type ASC, id ASC
                """
            )
            chunks_by_site: dict[str, list[str]] = defaultdict(list)
            for row in cur.fetchall():
                text = (row["content_text"] or "").strip()
                if text:
                    chunks_by_site[row["site_id"]].append(text)

    documents: list[dict[str, Any]] = []
    for site in sites:
        layers: list[str] = []
        if site["has_asi"]:
            layers.append("asi_and_epigraphy")
        if site["has_purana"]:
            layers.append("sthala_purana_and_vedic")
        if site["has_correlations"]:
            layers.append("correlations")
        if site["has_visual"]:
            layers.append("visual")

        documents.append(
            {
                "id": site["id"],
                "slug": site["slug"],
                "name_en": site["name_en"],
                "name_local": site["name_local"],
                "asi_p1371_id": site["asi_p1371_id"],
                "state": site["state"],
                "district": site["district"],
                "latitude": site["latitude"],
                "longitude": site["longitude"],
                "protection_status": site["protection_status"],
                "architectural_style": site["architectural_style"],
                "chunk_text": "\n\n".join(chunks_by_site.get(site["id"], [])),
                "layers": layers,
            }
        )

    return documents


def sync_meilisearch() -> int:
    if not MEILI_MASTER_KEY:
        print(
            "Warning: MEILI_MASTER_KEY is not set; connecting without an API key.",
            file=sys.stderr,
        )

    documents = _fetch_documents(DATABASE_URL)
    client = meilisearch.Client(MEILI_URL, MEILI_MASTER_KEY, timeout=10)

    try:
        client.get_index(MEILI_INDEX)
    except MeilisearchApiError as exc:
        if getattr(exc, "code", None) == "index_not_found":
            task = client.create_index(MEILI_INDEX, {"primaryKey": "id"})
            _wait_task(client, task.task_uid)
        else:
            raise

    index = client.index(MEILI_INDEX)

    task = index.update_searchable_attributes(SEARCHABLE_ATTRIBUTES)
    _wait_task(client, task.task_uid)

    task = index.update_filterable_attributes(FILTERABLE_ATTRIBUTES)
    _wait_task(client, task.task_uid)

    if documents:
        task = index.add_documents(documents, primary_key="id")
        _wait_task(client, task.task_uid)

    print(
        f"Synced {len(documents)} site document(s) to Meilisearch index "
        f"'{MEILI_INDEX}' at {MEILI_URL}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(sync_meilisearch())
