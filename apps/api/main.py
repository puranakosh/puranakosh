from __future__ import annotations

import logging
import os
from typing import Any

import psycopg
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row

logger = logging.getLogger("puranakosh.api")

app = FastAPI(title="Puranakosh API", version="0.1.0")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
MEILI_URL = os.getenv("MEILI_URL", "http://localhost:7700")
MEILI_MASTER_KEY = os.getenv("MEILI_MASTER_KEY") or None
MEILI_INDEX = os.getenv("MEILI_INDEX", "sites")
MEILI_SEARCH_TIMEOUT_SECONDS = 2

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


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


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
