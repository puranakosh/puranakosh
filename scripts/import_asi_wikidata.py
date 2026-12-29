#!/usr/bin/env python3
"""Idempotent bulk importer for Indian ASI monuments (Wikidata P1371).

Imports strictly factual CC0 metadata (QID, P1371 ID, labels, coordinates,
state/district) into `sites`, `citations`, `asi_records`, and `rag_chunks`
without fabricating historical narratives or Sthala Purana text.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any

import psycopg

DEFAULT_DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
WIKIDATA_SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = (
    "PuranakoshImporter/0.1 "
    "(https://github.com/puranakosh/puranakosh; open non-profit heritage archive) "
    "python-urllib"
)
BATCH_SIZE = 50
RATE_LIMIT_SECONDS = 1.5
REQUEST_TIMEOUT_SECONDS = 30

POINT_RE = re.compile(
    r"^Point\(\s*([-+]?\d+(?:\.\d+)?)\s+([-+]?\d+(?:\.\d+)?)\s*\)$"
)
QID_RE = re.compile(r"(Q\d+)$")

STATE_ASI_PREFIX_MAP: dict[str, str] = {
    "Andhra Pradesh": "N-AP-",
    "Telangana": "N-TS-",
    "Karnataka": "N-KA-",
    "Tamil Nadu": "N-TN-",
    "Kerala": "N-KL-",
    "Maharashtra": "N-MH-",
    "Rajasthan": "N-RJ-",
    "Uttar Pradesh": "N-UP-",
    "Madhya Pradesh": "N-MP-",
    "Gujarat": "N-GJ-",
    "Odisha": "N-OR-",
    "Delhi": "N-DL-",
}

STATE_LOCAL_LANG_MAP: dict[str, str] = {
    "Andhra Pradesh": "te",
    "Telangana": "te",
    "Karnataka": "kn",
    "Tamil Nadu": "ta",
    "Kerala": "ml",
    "Maharashtra": "mr",
    "Rajasthan": "hi",
    "Uttar Pradesh": "hi",
    "Madhya Pradesh": "hi",
    "Gujarat": "gu",
    "Odisha": "or",
    "Delhi": "hi",
}


def _resolve_state_prefix(state: str | None) -> tuple[str, str] | None:
    if not state:
        return None
    needle = state.strip().lower()
    for canonical, prefix in STATE_ASI_PREFIX_MAP.items():
        if canonical.lower() == needle:
            return canonical, prefix
    return None


def _resolve_state_local_lang(state: str | None) -> str | None:
    if not state:
        return None
    needle = state.strip().lower()
    for canonical, lang in STATE_LOCAL_LANG_MAP.items():
        if canonical.lower() == needle:
            return lang
    return None


def _resolve_lang_from_asi_id(asi_id: str | None) -> str | None:
    if not asi_id:
        return None
    for canonical, prefix in STATE_ASI_PREFIX_MAP.items():
        if asi_id.startswith(prefix):
            return STATE_LOCAL_LANG_MAP.get(canonical)
    return None


def _escape_sparql_string(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\n", " ")
        .replace("\r", " ")
    )


def _clean_label(value: str) -> str:
    return re.sub(r"\s+", " ", value.replace("_", " ")).strip()


def _slugify(name: str, qid: str) -> str:
    normalized = (
        unicodedata.normalize("NFKD", name)
        .encode("ascii", "ignore")
        .decode("ascii")
        .lower()
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-")[:120].strip("-")
    return slug or qid.lower()


def _parse_point(wkt: str) -> tuple[float, float] | None:
    match = POINT_RE.match(wkt.strip())
    if not match:
        return None
    lon = float(match.group(1))
    lat = float(match.group(2))
    if not (-180.0 <= lon <= 180.0 and -90.0 <= lat <= 90.0):
        return None
    return lon, lat


def _build_sparql(state: str | None, batch_limit: int, offset: int) -> str:
    resolved_prefix = _resolve_state_prefix(state)
    if resolved_prefix is not None:
        canonical_state, prefix = resolved_prefix
        escaped_prefix = _escape_sparql_string(prefix)
        local_lang = STATE_LOCAL_LANG_MAP.get(canonical_state)
        if local_lang:
            escaped_lang = _escape_sparql_string(local_lang)
            local_label_select = "  (SAMPLE(?localLabel) AS ?localLabelVal)\n"
            local_label_block = (
                "\n  OPTIONAL {\n"
                "    ?monument rdfs:label ?localLabel .\n"
                f'    FILTER(LANG(?localLabel) = "{escaped_lang}")\n'
                "  }"
            )
        else:
            local_label_select = ""
            local_label_block = ""
        return f"""
SELECT
  ?monument
  (SAMPLE(?nameEn) AS ?nameEnVal)
{local_label_select}  (SAMPLE(?asiId) AS ?asiIdVal)
  (SAMPLE(?coord) AS ?coordVal)
  (SAMPLE(?districtLabel) AS ?districtVal)
WHERE {{
  ?monument wdt:P1371 ?asiId .
  FILTER(STRSTARTS(?asiId, "{escaped_prefix}"))
  ?monument wdt:P625 ?coord ;
            rdfs:label ?nameEn .
  FILTER(LANG(?nameEn) = "en")

  OPTIONAL {{
    ?monument wdt:P131 ?loc .
    ?loc rdfs:label ?districtLabel .
    FILTER(LANG(?districtLabel) = "en")
  }}{local_label_block}
}}
GROUP BY ?monument
ORDER BY ?monument
LIMIT {batch_limit}
OFFSET {offset}
""".strip()

    if state:
        escaped_state = _escape_sparql_string(state.strip().lower())
        state_block = (
            "  ?monument wdt:P131+ ?stateItem .\n"
            "  VALUES ?stateClass { wd:Q12443800 wd:Q467745 }\n"
            "  ?stateItem wdt:P31 ?stateClass ;\n"
            "             rdfs:label ?stateLabel .\n"
            f'  FILTER(LANG(?stateLabel) = "en" && LCASE(STR(?stateLabel)) = "{escaped_state}")'
        )
        local_label_select = ""
        local_label_block = ""
    else:
        state_block = (
            "  OPTIONAL {\n"
            "    ?monument wdt:P131+ ?stateItem .\n"
            "    VALUES ?stateClass { wd:Q12443800 wd:Q467745 }\n"
            "    ?stateItem wdt:P31 ?stateClass ;\n"
            "               rdfs:label ?stateLabel .\n"
            '    FILTER(LANG(?stateLabel) = "en")\n'
            "  }"
        )
        mapping_rows = "\n".join(
            f'      ("{_escape_sparql_string(prefix)}" '
            f'"{_escape_sparql_string(STATE_LOCAL_LANG_MAP[canonical])}")'
            for canonical, prefix in STATE_ASI_PREFIX_MAP.items()
            if canonical in STATE_LOCAL_LANG_MAP
        )
        local_label_select = "  (SAMPLE(?localLabel) AS ?localLabelVal)\n"
        local_label_block = (
            "\n  OPTIONAL {\n"
            "    VALUES (?statePrefix ?targetLang) {\n"
            f"{mapping_rows}\n"
            "    }\n"
            "    FILTER(STRSTARTS(?asiId, ?statePrefix))\n"
            "    ?monument rdfs:label ?localLabel .\n"
            "    FILTER(LANG(?localLabel) = ?targetLang)\n"
            "  }"
        )

    return f"""
SELECT
  ?monument
  (SAMPLE(?nameEn) AS ?nameEnVal)
{local_label_select}  (SAMPLE(?asiId) AS ?asiIdVal)
  (SAMPLE(?coord) AS ?coordVal)
  (SAMPLE(?stateLabel) AS ?stateVal)
  (SAMPLE(?districtLabel) AS ?districtVal)
WHERE {{
  ?monument wdt:P1371 ?asiId ;
            wdt:P625 ?coord ;
            rdfs:label ?nameEn .
  FILTER(LANG(?nameEn) = "en")

{state_block}

  OPTIONAL {{
    ?monument wdt:P131+ ?districtItem .
    ?districtItem wdt:P31 wd:Q1149652 ;
                  rdfs:label ?districtLabel .
    FILTER(LANG(?districtLabel) = "en")
  }}{local_label_block}
}}
GROUP BY ?monument
ORDER BY ?monument
LIMIT {batch_limit}
OFFSET {offset}
""".strip()


def _query_wikidata(sparql: str) -> list[dict[str, Any]]:
    query_params = urllib.parse.urlencode({"query": sparql})
    url = f"{WIKIDATA_SPARQL_ENDPOINT}?{query_params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/sparql-results+json",
        },
        method="GET",
    )

    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                return payload.get("results", {}).get("bindings", [])
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 503, 504) and attempt == 0:
                retry_after = exc.headers.get("Retry-After")
                try:
                    wait_seconds = min(30.0, max(RATE_LIMIT_SECONDS, float(retry_after or 5)))
                except ValueError:
                    wait_seconds = 5.0
                print(
                    f"Wikidata returned HTTP {exc.code}; retrying in {wait_seconds:.1f}s...",
                    file=sys.stderr,
                )
                time.sleep(wait_seconds)
                continue
            raise

    return []


def _binding_value(binding: dict[str, Any], key: str) -> str | None:
    node = binding.get(key)
    if not isinstance(node, dict):
        return None
    val = node.get("value")
    if isinstance(val, str) and val.strip():
        return val.strip()
    return None


def _binding_lang(binding: dict[str, Any], key: str) -> str | None:
    node = binding.get(key)
    if not isinstance(node, dict):
        return None
    lang = node.get("xml:lang")
    if isinstance(lang, str) and lang.strip():
        return lang.strip().lower()
    return None


def _parse_monuments(
    bindings: list[dict[str, Any]],
    requested_state: str | None,
) -> list[dict[str, Any]]:
    resolved_prefix = _resolve_state_prefix(requested_state)
    mapped_state = resolved_prefix[0] if resolved_prefix is not None else None
    monuments: list[dict[str, Any]] = []
    for row in bindings:
        entity_uri = _binding_value(row, "monument")
        raw_name_en = _binding_value(row, "nameEnVal")
        name_en = _clean_label(raw_name_en) if raw_name_en else None
        asi_id = _binding_value(row, "asiIdVal")
        coord_wkt = _binding_value(row, "coordVal")
        if not (entity_uri and name_en and asi_id and coord_wkt):
            continue

        qid_match = QID_RE.search(entity_uri)
        if not qid_match:
            continue
        qid = qid_match.group(1)

        coords = _parse_point(coord_wkt)
        if coords is None:
            print(f"Skipping {qid}: malformed coordinates '{coord_wkt}'", file=sys.stderr)
            continue
        lon, lat = coords

        state_name = (
            mapped_state
            or _binding_value(row, "stateVal")
            or (requested_state.strip() if requested_state else None)
            or "Unspecified"
        )
        district_name = _binding_value(row, "districtVal") or "Unspecified"
        expected_lang = (
            _resolve_state_local_lang(mapped_state)
            or _resolve_lang_from_asi_id(asi_id)
            or _resolve_state_local_lang(state_name)
        )
        local_label = _binding_value(row, "localLabelVal")
        local_lang = _binding_lang(row, "localLabelVal")
        if local_label and (
            expected_lang is None
            or (local_lang is not None and local_lang != expected_lang)
        ):
            local_label = None

        monuments.append(
            {
                "qid": qid,
                "asi_p1371_id": asi_id[:50],
                "slug": _slugify(name_en, qid),
                "name_en": name_en[:255],
                "name_local": local_label[:255] if local_label else None,
                "state": state_name[:100],
                "district": district_name[:100],
                "longitude": lon,
                "latitude": lat,
            }
        )
    return monuments


def fetch_monuments(state: str | None, limit: int) -> list[dict[str, Any]]:
    collected: list[dict[str, Any]] = []
    seen_qids: set[str] = set()
    offset = 0

    while len(collected) < limit:
        batch_limit = min(BATCH_SIZE, limit - len(collected))
        if offset > 0:
            time.sleep(RATE_LIMIT_SECONDS)

        sparql = _build_sparql(state, batch_limit, offset)
        bindings = _query_wikidata(sparql)
        if not bindings:
            break

        for item in _parse_monuments(bindings, state):
            if item["qid"] not in seen_qids:
                seen_qids.add(item["qid"])
                collected.append(item)

        if len(bindings) < batch_limit:
            break
        offset += len(bindings)

    return collected[:limit]


def _make_disambiguated_slug(base_slug: str, qid: str) -> str:
    suffix = f"-{qid.lower()}"
    return f"{base_slug[: 120 - len(suffix)].strip('-')}{suffix}"


def _import_into_postgres(
    database_url: str,
    monuments: list[dict[str, Any]],
    update_local_names: bool = False,
) -> tuple[int, int, int]:
    inserted = 0
    updated = 0
    skipped = 0

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            for item in monuments:
                qid = item["qid"]
                asi_id = item["asi_p1371_id"]
                wikidata_url = f"https://www.wikidata.org/wiki/{qid}"

                site_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{wikidata_url}#site"))
                citation_id = str(
                    uuid.uuid5(uuid.NAMESPACE_URL, f"{wikidata_url}#citation")
                )
                asi_record_id = str(
                    uuid.uuid5(uuid.NAMESPACE_URL, f"{wikidata_url}#asi_record")
                )
                rag_chunk_id = str(
                    uuid.uuid5(uuid.NAMESPACE_URL, f"{wikidata_url}#metadata_chunk")
                )

                # Check if a monument with the same ASI P1371 ID (or deterministic site UUID)
                # already exists (e.g. hand-seeded Lepakshi or a previously imported Wikidata row).
                cur.execute(
                    "SELECT slug FROM sites WHERE asi_p1371_id = %s LIMIT 1",
                    (asi_id,),
                )
                existing_row = cur.fetchone()
                if not existing_row:
                    cur.execute(
                        "SELECT slug FROM sites WHERE id = %s LIMIT 1",
                        (site_id,),
                    )
                    existing_row = cur.fetchone()

                if existing_row and not update_local_names:
                    skipped += 1
                    continue

                if existing_row:
                    slug = existing_row[0]
                    # Avoid colliding on sites_pkey before ON CONFLICT (slug) DO UPDATE runs.
                    insert_site_id = str(uuid.uuid4())
                else:
                    insert_site_id = site_id
                    # Avoid colliding on identical English names from distinct monuments.
                    slug = item["slug"]
                    cur.execute(
                        "SELECT asi_p1371_id FROM sites WHERE slug = %s LIMIT 1",
                        (slug,),
                    )
                    existing = cur.fetchone()
                    if existing and existing[0] != asi_id:
                        slug = _make_disambiguated_slug(slug, qid)

                if update_local_names:
                    cur.execute(
                        """
                        INSERT INTO sites (
                            id,
                            slug,
                            name_en,
                            name_local,
                            asi_p1371_id,
                            state,
                            district,
                            geom,
                            protection_status,
                            architectural_style
                        )
                        VALUES (
                            %s, %s, %s, %s, %s, %s, %s,
                            ST_SetSRID(ST_MakePoint(%s, %s), 4326),
                            'ASI_PROTECTED',
                            NULL
                        )
                        ON CONFLICT (slug) DO UPDATE
                        SET name_local = EXCLUDED.name_local
                        WHERE sites.slug <> 'lepakshi-veerabhadra-temple'
                        RETURNING id
                        """,
                        (
                            insert_site_id,
                            slug,
                            item["name_en"],
                            item["name_local"],
                            asi_id,
                            item["state"],
                            item["district"],
                            item["longitude"],
                            item["latitude"],
                        ),
                    )
                else:
                    cur.execute(
                        """
                        INSERT INTO sites (
                            id,
                            slug,
                            name_en,
                            name_local,
                            asi_p1371_id,
                            state,
                            district,
                            geom,
                            protection_status,
                            architectural_style
                        )
                        VALUES (
                            %s, %s, %s, %s, %s, %s, %s,
                            ST_SetSRID(ST_MakePoint(%s, %s), 4326),
                            'ASI_PROTECTED',
                            NULL
                        )
                        ON CONFLICT (slug) DO NOTHING
                        RETURNING id
                        """,
                        (
                            insert_site_id,
                            slug,
                            item["name_en"],
                            item["name_local"],
                            asi_id,
                            item["state"],
                            item["district"],
                            item["longitude"],
                            item["latitude"],
                        ),
                    )
                created_row = cur.fetchone()
                if not created_row:
                    skipped += 1
                    continue

                if existing_row is not None:
                    updated += 1
                    continue

                resolved_site_id = str(created_row[0])

                cur.execute(
                    """
                    INSERT INTO citations (
                        id,
                        source_title,
                        author_or_org,
                        publication_year,
                        volume_page,
                        url,
                        is_public_domain
                    )
                    VALUES (%s, %s, %s, NULL, %s, %s, TRUE)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (
                        citation_id,
                        f"Wikidata Entry: {item['name_en']} ({qid}) — ASI Monument ID {asi_id}",
                        "Wikidata Contributors (CC0 1.0) / Archaeological Survey of India ID (P1371)",
                        f"Wikidata QID: {qid}; ASI P1371: {asi_id}",
                        wikidata_url,
                    ),
                )

                summary = (
                    f"Structured monument metadata imported from Wikidata ({qid}) "
                    f"with ASI Monument ID (P1371): {asi_id}. "
                    f"Location: {item['district']}, {item['state']}. "
                    "Historical narrative and epigraphical records pending archival verification."
                )

                cur.execute(
                    """
                    INSERT INTO asi_records (
                        id,
                        site_id,
                        period_bce_ce,
                        dynasty,
                        excavation_summary,
                        conservation_notes,
                        verification_tier,
                        copyright_status
                    )
                    VALUES (%s, %s, %s, NULL, %s, %s, %s, %s)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (
                        asi_record_id,
                        resolved_site_id,
                        "Period pending archival verification",
                        summary,
                        "CC0 Wikidata structured metadata only. No fabricated history or Sthala Purana text.",
                        "Wikidata P1371 (Pending ASI Verification)",
                        "CC0_Public_Domain",
                    ),
                )

                metadata_json = json.dumps(
                    {
                        "layer": 1,
                        "source": "wikidata_sparql",
                        "wikidata_qid": qid,
                        "asi_p1371_id": asi_id,
                        "cc0_metadata_only": True,
                    }
                )
                cur.execute(
                    """
                    INSERT INTO rag_chunks (
                        id,
                        site_id,
                        layer_type,
                        content_text,
                        embedding,
                        citation_id,
                        metadata_jsonb
                    )
                    VALUES (%s, %s, 'asi_and_epigraphy', %s, NULL, %s, %s::jsonb)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (
                        rag_chunk_id,
                        resolved_site_id,
                        summary,
                        citation_id,
                        metadata_json,
                    ),
                )

                inserted += 1

        conn.commit()

    return inserted, updated, skipped


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Import Indian ASI monuments (Wikidata P1371) into Puranakosh."
    )
    parser.add_argument(
        "--state",
        default=None,
        help='Optional Indian state or union territory label (e.g., "Andhra Pradesh").',
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Maximum number of monuments to fetch (default: 50).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch and display parsed monuments without writing to PostgreSQL.",
    )
    parser.add_argument(
        "--update-local-names",
        action="store_true",
        help=(
            "Update existing sites' name_local on conflict (excluding "
            "lepakshi-veerabhadra-temple) instead of skipping existing rows."
        ),
    )
    parser.add_argument(
        "--database-url",
        default=DEFAULT_DATABASE_URL,
        help="PostgreSQL connection URL (defaults to DATABASE_URL env or localhost:5433).",
    )
    args = parser.parse_args(argv)

    if args.limit < 1:
        parser.error("--limit must be at least 1.")

    monuments = fetch_monuments(args.state, args.limit)
    print(f"Fetched {len(monuments)} monument record(s) from Wikidata.")

    if args.dry_run:
        for item in monuments:
            print(
                f"[DRY-RUN] {item['qid']} | {item['asi_p1371_id']} | "
                f"{item['slug']} | {item['name_en']} | "
                f"local={item['name_local'] or 'NULL'} | "
                f"{item['district']}, {item['state']} | "
                f"({item['latitude']:.4f}, {item['longitude']:.4f})"
            )
        return 0

    inserted, updated, skipped = _import_into_postgres(
        args.database_url,
        monuments,
        update_local_names=args.update_local_names,
    )
    if args.update_local_names:
        print(
            f"Import complete: {inserted} inserted, {updated} updated, "
            f"{skipped} skipped (already present or protected)."
        )
    else:
        print(
            f"Import complete: {inserted} inserted, {skipped} skipped "
            "(already present)."
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
