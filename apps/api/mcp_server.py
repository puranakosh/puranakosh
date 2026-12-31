"""Read-only Model Context Protocol (MCP) Streamable HTTP endpoint for Puranakosh.

Exposes 4 strictly read-only heritage tools over JSON-RPC 2.0 at POST /mcp
so AI clients (Claude, Cursor, Gemini, OpenClaw) can query Puranakosh with
3-layer separation and Indian Copyright Act (1957) Sec. 28 provenance intact.
"""

from __future__ import annotations

import json
import os
from typing import Any

import psycopg
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh",
)

router = APIRouter(tags=["mcp"])

MCP_PROTOCOL_VERSION = "2025-03-26"
SERVER_INFO = {
    "name": "puranakosh-heritage-mcp",
    "version": "1.0.0",
}

TOOLS: list[dict[str, Any]] = [
    {
        "name": "search_heritage_rag",
        "description": "Search Puranakosh 3-layer heritage passages (Layer 1 ASI/Epigraphy, Layer 2 Sthala Purana/Vedic/Kavya, Layer 3 Scholarly Correlation).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Search query (e.g. 'ramappa kakatiya floating bricks')"},
                "layer": {
                    "type": "string",
                    "enum": ["all", "asi_and_epigraphy", "sthala_purana_and_vedic", "scholarly_correlation"],
                    "default": "all",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": 20, "default": 5},
            },
            "required": ["query"],
        },
    },
    {
        "name": "find_nearby_sites",
        "description": "Find Indian monuments and temples near a latitude/longitude using PostGIS geodesic distance.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "lat": {"type": "number", "description": "Latitude (-90 to 90)"},
                "lon": {"type": "number", "description": "Longitude (-180 to 180)"},
                "radius_km": {"type": "number", "minimum": 1, "maximum": 500, "default": 100},
                "limit": {"type": "integer", "minimum": 1, "maximum": 30, "default": 10},
            },
            "required": ["lat", "lon"],
        },
    },
    {
        "name": "search_public_domain_citations",
        "description": "Search verified pre-1966 public-domain epigraphy volumes (Epigraphia Indica, South Indian Inscriptions, CII) compliant with Indian Copyright Act 1957 Sec. 28.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "default": "", "description": "Optional keyword filter"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 10},
            },
        },
    },
    {
        "name": "get_site_profile",
        "description": "Fetch a site's metadata, Layer 1 ASI records & inscriptions, and Layer 2 Sthala Puranas by slug.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "slug": {"type": "string", "description": "Monument slug (e.g. 'ramappa-temple', 'lepakshi-veerabhadra-temple')"},
            },
            "required": ["slug"],
        },
    },
]


def _run_tool(name: str, args: dict[str, Any]) -> dict[str, Any]:
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            if name == "search_heritage_rag":
                q = str(args.get("query", "")).strip()
                layer = str(args.get("layer", "all"))
                limit = max(1, min(int(args.get("limit", 5)), 20))
                if not q:
                    return {"error": "query is required"}
                layer_clause = "" if layer == "all" else "AND rc.layer_type = %s"
                params: list[Any] = [q, q]
                if layer != "all":
                    params.append(layer)
                params.append(limit)
                cur.execute(
                    f"""
                    SELECT
                        s.slug,
                        s.name_en,
                        s.state,
                        rc.layer_type,
                        rc.content_text,
                        c.source_title,
                        c.publication_year,
                        c.is_public_domain
                    FROM rag_chunks rc
                    JOIN sites s ON s.id = rc.site_id
                    LEFT JOIN citations c ON c.id = rc.citation_id
                    WHERE to_tsvector('english', rc.content_text) @@ plainto_tsquery('english', %s)
                    {layer_clause}
                    ORDER BY ts_rank(to_tsvector('english', rc.content_text), plainto_tsquery('english', %s)) DESC
                    LIMIT %s
                    """,
                    (q, *( [layer] if layer != "all" else [] ), q, limit),
                )
                return {"query": q, "layer": layer, "results": cur.fetchall()}

            if name == "find_nearby_sites":
                lat = float(args["lat"])
                lon = float(args["lon"])
                radius_km = max(1.0, min(float(args.get("radius_km", 100)), 500.0))
                limit = max(1, min(int(args.get("limit", 10)), 30))
                cur.execute(
                    """
                    SELECT
                        slug,
                        name_en,
                        state,
                        district,
                        asi_p1371_id,
                        architectural_style,
                        ROUND((ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography) / 1000.0)::numeric, 2)::float AS distance_km
                    FROM sites
                    WHERE geom IS NOT NULL
                      AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s)
                    ORDER BY distance_km ASC
                    LIMIT %s
                    """,
                    (lon, lat, lon, lat, radius_km * 1000.0, limit),
                )
                return {"lat": lat, "lon": lon, "radius_km": radius_km, "results": cur.fetchall()}

            if name == "search_public_domain_citations":
                q = str(args.get("query", "")).strip()
                limit = max(1, min(int(args.get("limit", 10)), 50))
                if q:
                    like = f"%{q}%"
                    cur.execute(
                        """
                        SELECT source_title, author_or_org, publication_year, volume_page, url
                        FROM citations
                        WHERE is_public_domain = TRUE
                          AND (publication_year IS NULL OR publication_year <= 1965)
                          AND (source_title ILIKE %s OR author_or_org ILIKE %s OR COALESCE(volume_page, '') ILIKE %s)
                        ORDER BY publication_year ASC NULLS LAST, source_title ASC
                        LIMIT %s
                        """,
                        (like, like, like, limit),
                    )
                else:
                    cur.execute(
                        """
                        SELECT source_title, author_or_org, publication_year, volume_page, url
                        FROM citations
                        WHERE is_public_domain = TRUE
                          AND (publication_year IS NULL OR publication_year <= 1965)
                        ORDER BY publication_year ASC NULLS LAST, source_title ASC
                        LIMIT %s
                        """,
                        (limit,),
                    )
                return {
                    "copyright_gate": "Indian Copyright Act (1957) Sec. 28 (<= 1965)",
                    "results": cur.fetchall(),
                }

            if name == "get_site_profile":
                slug = str(args.get("slug", "")).strip()
                cur.execute(
                    """
                    SELECT id::text AS id, slug, name_en, name_local, asi_p1371_id,
                           state, district, architectural_style, protection_status,
                           ST_Y(geom) AS latitude, ST_X(geom) AS longitude
                    FROM sites WHERE slug = %s LIMIT 1
                    """,
                    (slug,),
                )
                site = cur.fetchone()
                if not site:
                    return {"error": f"Site not found: {slug}"}
                sid = site["id"]
                cur.execute(
                    "SELECT period_bce_ce, dynasty, excavation_summary, verification_tier FROM asi_records WHERE site_id = %s LIMIT 5",
                    (sid,),
                )
                asi_records = cur.fetchall()
                cur.execute(
                    "SELECT deity_primary, narrative_summary, manuscript_source, verification_tier FROM sthala_puranas WHERE site_id = %s LIMIT 5",
                    (sid,),
                )
                puranas = cur.fetchall()
                return {
                    "site": site,
                    "layer_1_asi_records": asi_records,
                    "layer_2_sthala_puranas": puranas,
                }

            return {"error": f"Unknown tool: {name}"}


@router.get("/mcp")
def mcp_info() -> dict[str, Any]:
    """Human/agent discovery endpoint for Puranakosh MCP."""
    return {
        "protocol": "Model Context Protocol (JSON-RPC 2.0 Streamable HTTP)",
        "protocolVersion": MCP_PROTOCOL_VERSION,
        "serverInfo": SERVER_INFO,
        "mode": "read-only",
        "tools": [t["name"] for t in TOOLS],
    }


@router.post("/mcp")
async def mcp_rpc(request: Request) -> JSONResponse:
    body = await request.json()
    req_id = body.get("id")
    method = body.get("method")
    params = body.get("params") or {}

    if method == "initialize":
        return JSONResponse(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": MCP_PROTOCOL_VERSION,
                    "capabilities": {"tools": {"listChanged": False}},
                    "serverInfo": SERVER_INFO,
                },
            }
        )

    if method == "notifications/initialized":
        return JSONResponse({"jsonrpc": "2.0", "id": req_id, "result": {}})

    if method == "tools/list":
        return JSONResponse({"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}})

    if method == "tools/call":
        tool_name = params.get("name", "")
        tool_args = params.get("arguments") or {}
        try:
            payload = _run_tool(tool_name, tool_args)
            return JSONResponse(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps(payload, ensure_ascii=False)}],
                        "isError": "error" in payload,
                    },
                }
            )
        except Exception as exc:
            return JSONResponse(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps({"error": str(exc)})}],
                        "isError": True,
                    },
                }
            )

    return JSONResponse(
        {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        },
        status_code=400,
    )
