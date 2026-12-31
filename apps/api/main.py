from __future__ import annotations

import json
import logging
import math
import os
import re
import time
import urllib.error
import urllib.request
from typing import Any

import psycopg
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row

logger = logging.getLogger("puranakosh.api")

from apps.api.mcp_server import router as mcp_router

app = FastAPI(title="Puranakosh API", version="0.1.0")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
MEILI_URL = os.getenv("MEILI_URL", "http://localhost:7700")
MEILI_MASTER_KEY = os.getenv("MEILI_MASTER_KEY") or None
MEILI_INDEX = os.getenv("MEILI_INDEX", "sites")
MEILI_SEARCH_TIMEOUT_SECONDS = 2

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")
OLLAMA_TIMEOUT_SECONDS = 2.5
VECTOR_DIM_RE = re.compile(r"vector\((\d+)\)")

RAG_LAYER_FILTERS: dict[str, tuple[str, ...] | None] = {
    "all": None,
    "asi_and_epigraphy": ("asi_and_epigraphy", "asi", "layer_1"),
    "sthala_purana_and_vedic": ("sthala_purana_and_vedic", "purana", "layer_2"),
    "correlation": ("correlation", "correlations", "scholarly_correlation", "layer_3"),
}

PUBLIC_SITE_KEYS = (
    "id",
    "slug",
    "name_en",
    "name_local",
    "asi_p1371_id",
    "state",
    "district",
    "latitude",
    "longitude",
    "protection_status",
    "architectural_style",
)

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)

LAYER_ALIASES: dict[str, str] = {
    "": "all",
    "all": "all",
    "asi": "asi_and_epigraphy",
    "asi_and_epigraphy": "asi_and_epigraphy",
    "purana": "sthala_purana_and_vedic",
    "sthala_purana_and_vedic": "sthala_purana_and_vedic",
    "correlation": "correlations",
    "correlations": "correlations",
    "layer_3": "correlations",
    "visual": "visual",
}

SITE_META_MATCH_SQL = r"""(
    s.slug ILIKE %s ESCAPE '\'
    OR s.name_en ILIKE %s ESCAPE '\'
    OR COALESCE(s.name_local, '') ILIKE %s ESCAPE '\'
    OR COALESCE(s.asi_p1371_id, '') ILIKE %s ESCAPE '\'
    OR s.state ILIKE %s ESCAPE '\'
    OR s.district ILIKE %s ESCAPE '\'
    OR COALESCE(s.architectural_style, '') ILIKE %s ESCAPE '\'
)"""

ASI_MATCH_SQL = r"""(
    EXISTS (
        SELECT 1 FROM asi_records ar
        WHERE ar.site_id = s.id
          AND (
              COALESCE(ar.dynasty, '') ILIKE %s ESCAPE '\'
              OR ar.period_bce_ce ILIKE %s ESCAPE '\'
              OR ar.excavation_summary ILIKE %s ESCAPE '\'
              OR COALESCE(ar.conservation_notes, '') ILIKE %s ESCAPE '\'
          )
    )
    OR EXISTS (
        SELECT 1 FROM inscriptions ins
        WHERE ins.site_id = s.id
          AND (
              ins.script ILIKE %s ESCAPE '\'
              OR ins.language ILIKE %s ESCAPE '\'
              OR COALESCE(ins.ruler, '') ILIKE %s ESCAPE '\'
              OR ins.translation_en ILIKE %s ESCAPE '\'
              OR ins.volume_ref ILIKE %s ESCAPE '\'
          )
    )
)"""

PURANA_MATCH_SQL = r"""(
    EXISTS (
        SELECT 1 FROM sthala_puranas sp
        WHERE sp.site_id = s.id
          AND (
              sp.deity_primary ILIKE %s ESCAPE '\'
              OR sp.narrative_summary ILIKE %s ESCAPE '\'
              OR COALESCE(sp.manuscript_source, '') ILIKE %s ESCAPE '\'
          )
    )
    OR EXISTS (
        SELECT 1 FROM vedic_puranic_links vpl
        WHERE vpl.site_id = s.id
          AND (
              vpl.corpus_type ILIKE %s ESCAPE '\'
              OR vpl.text_name ILIKE %s ESCAPE '\'
              OR vpl.canto_chapter_verse ILIKE %s ESCAPE '\'
              OR COALESCE(vpl.relation_note, '') ILIKE %s ESCAPE '\'
          )
    )
)"""

CORRELATION_MATCH_SQL = r"""EXISTS (
    SELECT 1 FROM rag_chunks rc
    WHERE rc.site_id = s.id
      AND LOWER(rc.layer_type) IN ('correlation', 'scholarly_correlation', 'layer_3')
      AND rc.content_text ILIKE %s ESCAPE '\'
)"""

VISUAL_MATCH_SQL = r"""EXISTS (
    SELECT 1 FROM visual_assets va
    WHERE va.site_id = s.id
      AND (
          va.asset_type ILIKE %s ESCAPE '\'
          OR va.caption ILIKE %s ESCAPE '\'
      )
)"""

LAYER_PRESENCE_SQL: dict[str, str] = {
    "asi_and_epigraphy": """(
        EXISTS (SELECT 1 FROM asi_records ar WHERE ar.site_id = s.id)
        OR EXISTS (SELECT 1 FROM inscriptions ins WHERE ins.site_id = s.id)
    )""",
    "sthala_purana_and_vedic": """(
        EXISTS (SELECT 1 FROM sthala_puranas sp WHERE sp.site_id = s.id)
        OR EXISTS (SELECT 1 FROM vedic_puranic_links vpl WHERE vpl.site_id = s.id)
    )""",
    "correlations": """EXISTS (
        SELECT 1 FROM rag_chunks rc
        WHERE rc.site_id = s.id
          AND LOWER(rc.layer_type) IN ('correlation', 'scholarly_correlation', 'layer_3')
    )""",
    "visual": """EXISTS (
        SELECT 1 FROM visual_assets va WHERE va.site_id = s.id
    )""",
}

# Wikidata bulk imports seed a stub `asi_records` row with verification_tier =
# 'Wikidata P1371 (Pending ASI Verification)'. Exclude those stubs when
# identifying deep 3-layer archives (e.g., Lepakshi, Konark).
DEEP_RECORDS_SQL = """(
    EXISTS (
        SELECT 1 FROM asi_records ar
        WHERE ar.site_id = s.id
          AND COALESCE(ar.verification_tier, '') <> 'Wikidata P1371 (Pending ASI Verification)'
    )
    OR EXISTS (
        SELECT 1 FROM sthala_puranas sp
        WHERE sp.site_id = s.id
    )
)"""


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _format_pgvector(vec: list[float]) -> str:
    return "[" + ",".join(f"{float(v):.9g}" for v in vec) + "]"


def _parse_embedding_vector(raw: Any) -> list[float] | None:
    if not isinstance(raw, list) or not raw:
        return None
    vec: list[float] = []
    for item in raw:
        if not isinstance(item, (int, float)):
            return None
        val = float(item)
        if math.isnan(val) or math.isinf(val):
            return None
        vec.append(val)
    return vec


def _post_ollama_json(url: str, payload: dict[str, Any], timeout: float) -> dict[str, Any]:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _embed_query_ollama(text: str) -> list[float] | None:
    deadline = time.monotonic() + OLLAMA_TIMEOUT_SECONDS
    remaining = max(0.2, deadline - time.monotonic())
    try:
        try:
            payload = _post_ollama_json(
                f"{OLLAMA_URL}/api/embed",
                {"model": EMBED_MODEL, "input": text},
                remaining,
            )
            embeddings = payload.get("embeddings")
            if isinstance(embeddings, list) and embeddings:
                return _parse_embedding_vector(embeddings[0])
            return None
        except urllib.error.HTTPError as exc:
            if exc.code not in (404, 405):
                logger.warning("Ollama /api/embed returned HTTP %s; falling back to FTS.", exc.code)
                return None

        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return None
        payload = _post_ollama_json(
            f"{OLLAMA_URL}/api/embeddings",
            {"model": EMBED_MODEL, "prompt": text},
            remaining,
        )
        return _parse_embedding_vector(payload.get("embedding"))
    except Exception as exc:
        logger.warning(
            "Ollama embedding unavailable (%s); falling back to PostgreSQL FTS.",
            type(exc).__name__,
        )
        return None


def _get_rag_embedding_dim(cur: psycopg.Cursor[Any]) -> int | None:
    cur.execute(
        """
        SELECT format_type(a.atttypid, a.atttypmod)
        FROM pg_attribute a
        INNER JOIN pg_class c ON c.oid = a.attrelid
        WHERE pg_table_is_visible(c.oid)
          AND c.relname = 'rag_chunks'
          AND a.attname = 'embedding'
          AND NOT a.attisdropped
        LIMIT 1
        """
    )
    row = cur.fetchone()
    if not row:
        return None
    col_type = next(iter(row.values())) if isinstance(row, dict) else row[0]
    if not isinstance(col_type, str):
        return None
    match = VECTOR_DIM_RE.search(col_type)
    return int(match.group(1)) if match else None


def _format_rag_hit(row: dict[str, Any]) -> dict[str, Any]:
    distance = row.get("distance")
    score = row.get("score")
    return {
        "id": row["id"],
        "layer_type": row["layer_type"],
        "content_text": row["content_text"],
        "metadata": row["metadata"],
        "score": round(float(score), 6) if score is not None else None,
        "distance": round(float(distance), 6) if distance is not None else None,
        "site": {
            "slug": row["site_slug"],
            "name_en": row["site_name_en"],
            "asi_p1371_id": row["asi_p1371_id"],
            "state": row["site_state"],
        },
        "citation": {
            "id": row["citation_id"],
            "title": row["citation_title"],
            "author": row["citation_author"],
            "publication_year": row["citation_publication_year"],
            "is_public_domain": bool(row["citation_is_public_domain"]),
            "source_url": row["citation_source_url"],
        },
    }


def _search_meilisearch(
    query: str,
    normalized_layer: str,
    limit: int,
) -> list[dict[str, Any]] | None:
    try:
        import meilisearch
    except ImportError:
        logger.warning("meilisearch package not installed; falling back to PostgreSQL.")
        return None

    options: dict[str, Any] = {"limit": limit}
    if normalized_layer != "all":
        options["filter"] = f'layers = "{normalized_layer}"'

    try:
        client = meilisearch.Client(
            MEILI_URL,
            MEILI_MASTER_KEY,
            timeout=MEILI_SEARCH_TIMEOUT_SECONDS,
        )
        response = client.index(MEILI_INDEX).search(query, options)
        hits = response.get("hits") if isinstance(response, dict) else None
        if not hits:
            return None
        return [
            {key: hit.get(key) for key in PUBLIC_SITE_KEYS}
            for hit in hits
            if isinstance(hit, dict) and hit.get("slug")
        ] or None
    except Exception as exc:
        logger.warning(
            "Meilisearch query failed (%s); falling back to PostgreSQL.",
            type(exc).__name__,
        )
        return None


def _enrich_citation(row: dict[str, Any]) -> dict[str, Any]:
    is_pd = bool(row["is_public_domain"])
    if is_pd:
        copyright_status = "public_domain"
        copyright_note = (
            "Indian Copyright Act (1957) Sec. 28: pre-1966 / ancient public-domain "
            "source (archival text/scan permitted)."
        )
    else:
        copyright_status = "metadata_only"
        copyright_note = (
            "Indian Copyright Act (1957) Sec. 28: post-1965 or restricted source "
            "(structured factual metadata and deep-link only)."
        )

    return {
        "id": row["id"],
        "source_title": row["source_title"],
        "author_or_org": row["author_or_org"],
        "publication_year": row["publication_year"],
        "volume_page": row["volume_page"],
        "url": row["url"],
        "is_public_domain": is_pd,
        "copyright_status": copyright_status,
        "copyright_act_sec_28_note": copyright_note,
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "puranakosh-api"}


@app.get("/sites")
def list_sites(
    state: str | None = Query(default=None, max_length=100),
    has_deep_records: bool | None = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    cleaned_state = state.strip() if state else ""
    conditions: list[str] = []
    params: list[Any] = []

    if cleaned_state:
        conditions.append("LOWER(s.state) = LOWER(%s)")
        params.append(cleaned_state)

    if has_deep_records is True:
        conditions.append(DEEP_RECORDS_SQL)
    elif has_deep_records is False:
        conditions.append(f"NOT {DEEP_RECORDS_SQL}")

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT state, COUNT(*)::int AS count
                    FROM sites
                    GROUP BY state
                    ORDER BY count DESC, state ASC
                    """
                )
                states = [
                    {"state": row["state"], "count": int(row["count"])}
                    for row in cur.fetchall()
                ]

                cur.execute(
                    f"""
                    SELECT COUNT(*)::int AS total
                    FROM sites s
                    {where_sql}
                    """,
                    params,
                )
                total_row = cur.fetchone()
                total = int(total_row["total"]) if total_row else 0

                cur.execute(
                    f"""
                    SELECT
                        s.id::text AS id,
                        s.slug,
                        s.name_en,
                        s.name_local,
                        s.asi_p1371_id,
                        s.state,
                        s.district,
                        s.protection_status,
                        s.architectural_style,
                        {DEEP_RECORDS_SQL} AS has_deep_records
                    FROM sites s
                    {where_sql}
                    ORDER BY has_deep_records DESC, LOWER(s.name_en) ASC, s.id ASC
                    LIMIT %s OFFSET %s
                    """,
                    [*params, limit, offset],
                )
                results = [
                    {**row, "has_deep_records": bool(row["has_deep_records"])}
                    for row in cur.fetchall()
                ]

                return {
                    "total": total,
                    "limit": limit,
                    "offset": offset,
                    "states": states,
                    "results": results,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/sites/map")
def get_sites_map(
    state: str | None = Query(default=None, max_length=100),
    has_deep_records: bool | None = Query(default=None),
) -> dict[str, Any]:
    cleaned_state = state.strip() if state else ""
    conditions: list[str] = ["s.geom IS NOT NULL"]
    params: list[Any] = []

    if cleaned_state:
        conditions.append("LOWER(s.state) = LOWER(%s)")
        params.append(cleaned_state)

    if has_deep_records is True:
        conditions.append(DEEP_RECORDS_SQL)
    elif has_deep_records is False:
        conditions.append(f"NOT {DEEP_RECORDS_SQL}")

    where_sql = f"WHERE {' AND '.join(conditions)}"

    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT state, COUNT(*)::int AS count
                    FROM sites
                    WHERE geom IS NOT NULL
                    GROUP BY state
                    ORDER BY count DESC, state ASC
                    """
                )
                states = [
                    {"state": row["state"], "count": int(row["count"])}
                    for row in cur.fetchall()
                ]

                cur.execute(
                    f"""
                    SELECT
                        s.slug,
                        s.name_en,
                        s.name_local,
                        s.state,
                        s.district,
                        s.asi_p1371_id,
                        ST_Y(s.geom) AS latitude,
                        ST_X(s.geom) AS longitude,
                        {DEEP_RECORDS_SQL} AS has_deep_records
                    FROM sites s
                    {where_sql}
                    ORDER BY has_deep_records DESC, LOWER(s.name_en) ASC, s.id ASC
                    """,
                    params,
                )
                points = [
                    {
                        "slug": row["slug"],
                        "name_en": row["name_en"],
                        "name_local": row["name_local"],
                        "state": row["state"],
                        "district": row["district"],
                        "asi_p1371_id": row["asi_p1371_id"],
                        "latitude": float(row["latitude"]),
                        "longitude": float(row["longitude"]),
                        "has_deep_records": bool(row["has_deep_records"]),
                    }
                    for row in cur.fetchall()
                ]

                return {
                    "count": len(points),
                    "states": states,
                    "points": points,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/citations/public-domain")
def list_public_domain_citations(
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=25, ge=1, le=100),
) -> dict[str, Any]:
    """List verified pre-1966 public-domain epigraphy volumes (Internet Archive & ASI)."""
    search = q.strip()
    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                if search:
                    like = f"%{search}%"
                    cur.execute(
                        """
                        SELECT
                            id::text AS id,
                            source_title,
                            author_or_org,
                            publication_year,
                            volume_page,
                            url,
                            is_public_domain
                        FROM citations
                        WHERE is_public_domain = TRUE
                          AND (publication_year IS NULL OR publication_year <= 1965)
                          AND (
                              source_title ILIKE %s
                              OR author_or_org ILIKE %s
                              OR COALESCE(volume_page, '') ILIKE %s
                          )
                        ORDER BY publication_year ASC NULLS LAST, source_title ASC
                        LIMIT %s
                        """,
                        (like, like, like, limit),
                    )
                else:
                    cur.execute(
                        """
                        SELECT
                            id::text AS id,
                            source_title,
                            author_or_org,
                            publication_year,
                            volume_page,
                            url,
                            is_public_domain
                        FROM citations
                        WHERE is_public_domain = TRUE
                          AND (publication_year IS NULL OR publication_year <= 1965)
                        ORDER BY publication_year ASC NULLS LAST, source_title ASC
                        LIMIT %s
                        """,
                        (limit,),
                    )
                items = [_enrich_citation(row) for row in cur.fetchall()]
                return {
                    "query": search,
                    "copyright_gate": "Indian Copyright Act (1957) Sec. 28 (<= 1965)",
                    "count": len(items),
                    "results": items,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/sites/nearby")
def nearby_sites(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    radius_km: float = Query(default=100.0, ge=1.0, le=1000.0),
    limit: int = Query(default=15, ge=1, le=50),
) -> dict[str, Any]:
    """Return ASI heritage sites within radius_km sorted by geodesic distance."""
    radius_m = radius_km * 1000.0
    sql = """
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
            ROUND(
                (ST_Distance(
                    s.geom::geography,
                    ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography
                ) / 1000.0)::numeric,
                2
            )::double precision AS distance_km
        FROM sites s
        WHERE s.geom IS NOT NULL
          AND ST_DWithin(
              s.geom::geography,
              ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography,
              %s
          )
        ORDER BY distance_km ASC, s.name_en ASC
        LIMIT %s
    """
    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (lon, lat, lon, lat, radius_m, limit))
                results = cur.fetchall()
                return {
                    "latitude": lat,
                    "longitude": lon,
                    "radius_km": radius_km,
                    "count": len(results),
                    "results": results,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/sites/{slug}")
def get_site(slug: str) -> dict[str, Any]:
    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        slug,
                        name_en,
                        name_local,
                        asi_p1371_id,
                        state,
                        district,
                        ST_Y(geom) AS latitude,
                        ST_X(geom) AS longitude,
                        protection_status,
                        architectural_style
                    FROM sites
                    WHERE slug = %s
                    """,
                    (slug,),
                )
                site = cur.fetchone()
                if not site:
                    raise HTTPException(status_code=404, detail="Site not indexed yet")

                site_id = site["id"]

                # Layer 1: Archaeological & Epigraphical Record
                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        period_bce_ce,
                        dynasty,
                        excavation_summary,
                        conservation_notes,
                        verification_tier,
                        copyright_status
                    FROM asi_records
                    WHERE site_id = %s
                    ORDER BY period_bce_ce ASC, id ASC
                    """,
                    (site_id,),
                )
                asi_records = cur.fetchall()

                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        script,
                        language,
                        date_ce,
                        ruler,
                        transcript_original,
                        transliteration_iast,
                        translation_en,
                        bharatshri_url,
                        volume_ref
                    FROM inscriptions
                    WHERE site_id = %s
                    ORDER BY date_ce ASC NULLS LAST, volume_ref ASC, id ASC
                    """,
                    (site_id,),
                )
                inscriptions = cur.fetchall()

                # Layer 2: Sthala Purana, Vedic & Traditional Account
                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        deity_primary,
                        narrative_summary,
                        manuscript_source,
                        language,
                        verification_tier
                    FROM sthala_puranas
                    WHERE site_id = %s
                    ORDER BY deity_primary ASC, id ASC
                    """,
                    (site_id,),
                )
                sthala_puranas = cur.fetchall()

                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        corpus_type,
                        text_name,
                        canto_chapter_verse,
                        relation_note
                    FROM vedic_puranic_links
                    WHERE site_id = %s
                    ORDER BY corpus_type ASC, text_name ASC, id ASC
                    """,
                    (site_id,),
                )
                vedic_puranic_links = cur.fetchall()

                # Layer 3: Scholarly Correlations & Divergences
                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        layer_type,
                        content_text,
                        citation_id::text AS citation_id,
                        metadata_jsonb AS metadata
                    FROM rag_chunks
                    WHERE site_id = %s
                      AND LOWER(layer_type) IN ('correlation', 'scholarly_correlation', 'layer_3')
                    ORDER BY id ASC
                    """,
                    (site_id,),
                )
                correlations = cur.fetchall()

                # Citations linked to this site (with Indian Copyright Act 1957 Sec. 28 metadata)
                cur.execute(
                    """
                    SELECT DISTINCT
                        c.id::text AS id,
                        c.source_title,
                        c.author_or_org,
                        c.publication_year,
                        c.volume_page,
                        c.url,
                        c.is_public_domain
                    FROM citations c
                    INNER JOIN rag_chunks rc ON rc.citation_id = c.id
                    WHERE rc.site_id = %s
                    ORDER BY c.publication_year ASC NULLS LAST, c.source_title ASC
                    """,
                    (site_id,),
                )
                citations = [_enrich_citation(row) for row in cur.fetchall()]

                # Visual assets (real Wikimedia Commons / ASI photos & diagrams)
                cur.execute(
                    """
                    SELECT
                        id::text AS id,
                        asset_type,
                        embed_url,
                        license,
                        is_ai_illustrative,
                        caption
                    FROM visual_assets
                    WHERE site_id = %s
                    ORDER BY is_ai_illustrative ASC, id ASC
                    """,
                    (site_id,),
                )
                visual_assets = cur.fetchall()

                return {
                    "site": site,
                    "asi_and_epigraphy": {
                        "asi_records": asi_records,
                        "inscriptions": inscriptions,
                    },
                    "sthala_purana_and_vedic": {
                        "sthala_puranas": sthala_puranas,
                        "vedic_puranic_links": vedic_puranic_links,
                    },
                    "correlations": correlations,
                    "citations": citations,
                    "visual_assets": visual_assets,
                }
    except HTTPException:
        raise
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/search")
def search_sites(
    q: str = Query(default="", max_length=200),
    layer: str = Query(default="all", max_length=40),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict[str, Any]:
    normalized_layer = LAYER_ALIASES.get(layer.strip().lower())
    if normalized_layer is None:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid layer parameter. Allowed values: all, asi, asi_and_epigraphy, "
                "purana, sthala_purana_and_vedic, correlations, visual."
            ),
        )

    cleaned_q = q.strip()
    if cleaned_q:
        meili_results = _search_meilisearch(cleaned_q, normalized_layer, limit)
        if meili_results is not None:
            return {
                "query": cleaned_q,
                "layer": normalized_layer,
                "engine": "meilisearch",
                "count": len(meili_results),
                "results": meili_results,
            }

    conditions: list[str] = []
    params: list[Any] = []

    if cleaned_q:
        pattern = f"%{_escape_like(cleaned_q)}%"
        match_clauses = [SITE_META_MATCH_SQL]
        params.extend([pattern] * 7)

        if normalized_layer in ("all", "asi_and_epigraphy"):
            match_clauses.append(ASI_MATCH_SQL)
            params.extend([pattern] * 9)
        if normalized_layer in ("all", "sthala_purana_and_vedic"):
            match_clauses.append(PURANA_MATCH_SQL)
            params.extend([pattern] * 7)
        if normalized_layer in ("all", "correlations"):
            match_clauses.append(CORRELATION_MATCH_SQL)
            params.append(pattern)
        if normalized_layer in ("all", "visual"):
            match_clauses.append(VISUAL_MATCH_SQL)
            params.extend([pattern] * 2)

        conditions.append("(" + " OR ".join(match_clauses) + ")")
    elif normalized_layer != "all":
        conditions.append(LAYER_PRESENCE_SQL[normalized_layer])

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    sql = f"""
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
            s.architectural_style
        FROM sites s
        {where_sql}
        ORDER BY s.name_en ASC
        LIMIT %s
    """
    params.append(limit)

    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, params)
                results = cur.fetchall()
                return {
                    "query": cleaned_q,
                    "layer": normalized_layer,
                    "engine": "postgres",
                    "count": len(results),
                    "results": results,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/rag/search")
def rag_search(
    q: str = Query(..., min_length=1, max_length=500),
    layer: str = Query(default="all", max_length=40),
    limit: int = Query(default=5, ge=1, le=20),
) -> dict[str, Any]:
    cleaned_q = q.strip()
    if not cleaned_q:
        raise HTTPException(
            status_code=400,
            detail="Query parameter 'q' must be a non-empty string.",
        )

    normalized_layer = layer.strip().lower()
    if normalized_layer not in RAG_LAYER_FILTERS:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid layer parameter. Allowed values: all, asi_and_epigraphy, "
                "sthala_purana_and_vedic, correlation."
            ),
        )

    allowed_layers = RAG_LAYER_FILTERS[normalized_layer]
    layer_sql = "AND LOWER(rc.layer_type) = ANY(%s)" if allowed_layers is not None else ""

    try:
        with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                # Only consider chunks with a valid linked citation (zero uncited passages).
                exists_params: list[Any] = []
                if allowed_layers is not None:
                    exists_params.append(list(allowed_layers))

                cur.execute(
                    f"""
                    SELECT EXISTS (
                        SELECT 1
                        FROM rag_chunks rc
                        INNER JOIN sites s ON s.id = rc.site_id
                        INNER JOIN citations c ON c.id = rc.citation_id
                        WHERE rc.citation_id IS NOT NULL
                          AND rc.embedding IS NOT NULL
                          {layer_sql}
                    ) AS has_embeddings
                    """,
                    exists_params,
                )
                exists_row = cur.fetchone()
                has_embeddings = bool(exists_row and exists_row["has_embeddings"])

                if has_embeddings:
                    expected_dim = _get_rag_embedding_dim(cur)
                    query_vec = _embed_query_ollama(cleaned_q)
                    if query_vec is not None and (
                        expected_dim is None or len(query_vec) == expected_dim
                    ):
                        vec_literal = _format_pgvector(query_vec)
                        vec_params: list[Any] = [vec_literal, vec_literal]
                        if allowed_layers is not None:
                            vec_params.append(list(allowed_layers))
                        vec_params.extend([vec_literal, limit])

                        cur.execute(
                            f"""
                            SELECT
                                rc.id::text AS id,
                                rc.layer_type,
                                rc.content_text,
                                rc.metadata_jsonb AS metadata,
                                (rc.embedding <=> %s::vector) AS distance,
                                (1 - (rc.embedding <=> %s::vector)) AS score,
                                s.slug AS site_slug,
                                s.name_en AS site_name_en,
                                s.asi_p1371_id,
                                s.state AS site_state,
                                c.id::text AS citation_id,
                                c.source_title AS citation_title,
                                c.author_or_org AS citation_author,
                                c.publication_year AS citation_publication_year,
                                c.is_public_domain AS citation_is_public_domain,
                                c.url AS citation_source_url
                            FROM rag_chunks rc
                            INNER JOIN sites s ON s.id = rc.site_id
                            INNER JOIN citations c ON c.id = rc.citation_id
                            WHERE rc.citation_id IS NOT NULL
                              AND rc.embedding IS NOT NULL
                              {layer_sql}
                            ORDER BY rc.embedding <=> %s::vector ASC, rc.id ASC
                            LIMIT %s
                            """,
                            vec_params,
                        )
                        results = [_format_rag_hit(row) for row in cur.fetchall()]
                        return {
                            "query": cleaned_q,
                            "layer": normalized_layer,
                            "engine": "pgvector",
                            "count": len(results),
                            "results": results,
                        }
                    if query_vec is not None and expected_dim is not None:
                        logger.warning(
                            "Query embedding dimension %s != column dimension %s; "
                            "falling back to PostgreSQL FTS.",
                            len(query_vec),
                            expected_dim,
                        )

                # Fallback: Weighted PostgreSQL FTS across site metadata + citations + chunk text,
                # with conversational stop-word stripping and automatic OR-query fallback.
                import re

                stop_words = {
                    "tell", "me", "about", "what", "is", "are", "the", "a", "an", "of",
                    "in", "on", "to", "for", "and", "or", "story", "history", "explain",
                    "please", "give", "show", "find", "where", "who", "built", "why",
                }
                tokens = [
                    t for t in re.findall(r"[a-zA-Z0-9]+", cleaned_q.lower())
                    if len(t) >= 2 and t not in stop_words
                ]
                and_query = " ".join(tokens) if tokens else cleaned_q
                or_query = " OR ".join(tokens) if len(tokens) > 1 else and_query
                pattern = f"%{_escape_like(and_query)}%"

                doc_vector = (
                    "setweight(to_tsvector('english', coalesce(s.name_en, '') || ' ' || coalesce(s.name_local, '') || ' ' || coalesce(s.asi_p1371_id, '')), 'A') || "
                    "setweight(to_tsvector('english', coalesce(s.state, '') || ' ' || coalesce(s.district, '') || ' ' || coalesce(c.source_title, '')), 'B') || "
                    "setweight(to_tsvector('english', coalesce(rc.content_text, '')), 'C')"
                )

                def _run_fts(ts_query_text: str) -> list[dict[str, Any]]:
                    fts_params: list[Any] = [ts_query_text, pattern, pattern, ts_query_text, pattern, pattern]
                    if allowed_layers is not None:
                        fts_params.append(list(allowed_layers))
                    fts_params.append(limit)
                    cur.execute(
                        rf"""
                        SELECT
                            rc.id::text AS id,
                            rc.layer_type,
                            rc.content_text,
                            rc.metadata_jsonb AS metadata,
                            NULL::double precision AS distance,
                            (
                                ts_rank_cd({doc_vector}, websearch_to_tsquery('english', %s))
                                + CASE WHEN s.name_en ILIKE %s ESCAPE '\' THEN 1.2 ELSE 0.0 END
                                + CASE WHEN rc.content_text ILIKE %s ESCAPE '\' THEN 0.5 ELSE 0.0 END
                            ) AS score,
                            s.slug AS site_slug,
                            s.name_en AS site_name_en,
                            s.asi_p1371_id,
                            s.state AS site_state,
                            c.id::text AS citation_id,
                            c.source_title AS citation_title,
                            c.author_or_org AS citation_author,
                            c.publication_year AS citation_publication_year,
                            c.is_public_domain AS citation_is_public_domain,
                            c.url AS citation_source_url
                        FROM rag_chunks rc
                        INNER JOIN sites s ON s.id = rc.site_id
                        INNER JOIN citations c ON c.id = rc.citation_id
                        WHERE rc.citation_id IS NOT NULL
                          AND (
                              ({doc_vector}) @@ websearch_to_tsquery('english', %s)
                              OR s.name_en ILIKE %s ESCAPE '\'
                              OR rc.content_text ILIKE %s ESCAPE '\'
                          )
                          {layer_sql}
                        ORDER BY score DESC, rc.id ASC
                        LIMIT %s
                        """,
                        fts_params,
                    )
                    return [_format_rag_hit(row) for row in cur.fetchall()]

                results = _run_fts(and_query)
                engine_used = "postgres_fts_weighted"
                if not results and or_query != and_query:
                    results = _run_fts(or_query)
                    engine_used = "postgres_fts_weighted_or"

                return {
                    "query": cleaned_q,
                    "layer": normalized_layer,
                    "engine": engine_used,
                    "count": len(results),
                    "results": results,
                }
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


import json as _json
import logging as _logging
import time as _time
import uuid as _uuid
from datetime import datetime as _dt, timezone as _tz
from fastapi import Request as _Request

_req_logger = _logging.getLogger("puranakosh.http")
if not _req_logger.handlers:
    _handler = _logging.StreamHandler()
    _handler.setFormatter(_logging.Formatter("%(message)s"))
    _req_logger.addHandler(_handler)
    _req_logger.setLevel(_logging.INFO)


@app.middleware("http")
async def puranakosh_request_logger(request: _Request, call_next):
    request_id = request.headers.get("x-request-id") or _uuid.uuid4().hex[:12]
    start = _time.perf_counter()
    response = await call_next(request)
    latency_ms = round((_time.perf_counter() - start) * 1000.0, 2)
    response.headers["X-Request-ID"] = request_id
    _req_logger.info(
        _json.dumps(
            {
                "ts": _dt.now(_tz.utc).isoformat(),
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "latency_ms": latency_ms,
            }
        )
    )
    return response


app.include_router(mcp_router)
