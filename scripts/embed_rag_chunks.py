#!/usr/bin/env python3
"""Generate and store pgvector embeddings for `rag_chunks` using local Ollama.

Uses only Python stdlib (`urllib.request`, `json`, `argparse`) + `psycopg`.
Matches the declared `rag_chunks.embedding` vector dimension in PostgreSQL
before updating any row.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import urllib.error
import urllib.request
from typing import Any

import psycopg

DEFAULT_DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)
DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
DEFAULT_EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")
REQUEST_TIMEOUT_SECONDS = 30.0

VECTOR_DIM_RE = re.compile(r"vector\((\d+)\)")


def _format_pgvector(vec: list[float]) -> str:
    return "[" + ",".join(f"{float(v):.9g}" for v in vec) + "]"


def _validate_vector(raw: Any) -> list[float]:
    if not isinstance(raw, list) or not raw:
        raise RuntimeError("Ollama returned an empty or non-list embedding.")
    vec: list[float] = []
    for item in raw:
        if not isinstance(item, (int, float)):
            raise RuntimeError("Ollama returned a non-numeric embedding value.")
        val = float(item)
        if math.isnan(val) or math.isinf(val):
            raise RuntimeError("Ollama returned a NaN or infinite embedding value.")
        vec.append(val)
    return vec


def _post_json(url: str, payload: dict[str, Any], timeout: float) -> dict[str, Any]:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _embed_text(ollama_url: str, model: str, text: str) -> list[float]:
    base_url = ollama_url.rstrip("/")
    try:
        try:
            payload = _post_json(
                f"{base_url}/api/embed",
                {"model": model, "input": text},
                REQUEST_TIMEOUT_SECONDS,
            )
            embeddings = payload.get("embeddings")
            if isinstance(embeddings, list) and embeddings:
                return _validate_vector(embeddings[0])
            raise RuntimeError(
                f"Ollama /api/embed response missing 'embeddings' list for model '{model}'."
            )
        except urllib.error.HTTPError as exc:
            if exc.code not in (404, 405):
                detail = exc.read().decode("utf-8", errors="replace")[:300]
                raise RuntimeError(
                    f"Ollama /api/embed returned HTTP {exc.code}: {detail}"
                ) from exc

        # Fallback for older Ollama versions exposing only /api/embeddings.
        payload = _post_json(
            f"{base_url}/api/embeddings",
            {"model": model, "prompt": text},
            REQUEST_TIMEOUT_SECONDS,
        )
        return _validate_vector(payload.get("embedding"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(
            f"Ollama /api/embeddings returned HTTP {exc.code}: {detail}"
        ) from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise RuntimeError(
            f"Unable to reach Ollama at {base_url} ({exc}). "
            f"Ensure Ollama is running and model '{model}' is pulled."
        ) from exc


def _get_embedding_column_dim(cur: psycopg.Cursor[Any]) -> int | None:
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
    if not row or not isinstance(row[0], str):
        raise RuntimeError("Could not find column `rag_chunks.embedding` in PostgreSQL.")
    match = VECTOR_DIM_RE.search(row[0])
    return int(match.group(1)) if match else None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Embed `rag_chunks` rows into pgvector using local Ollama."
    )
    parser.add_argument(
        "--reembed",
        action="store_true",
        help="Re-embed all non-empty rows (default: only rows where embedding IS NULL).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of rows to embed in this run.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Report rows that would be embedded without calling Ollama or updating PostgreSQL.",
    )
    parser.add_argument(
        "--database-url",
        default=DEFAULT_DATABASE_URL,
        help="PostgreSQL connection URL (defaults to DATABASE_URL env or localhost:5433).",
    )
    parser.add_argument(
        "--ollama-url",
        default=DEFAULT_OLLAMA_URL,
        help="Ollama base URL (defaults to OLLAMA_URL env or http://localhost:11434).",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_EMBED_MODEL,
        help="Ollama embedding model (defaults to EMBED_MODEL env or nomic-embed-text).",
    )
    args = parser.parse_args(argv)

    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be at least 1.")

    with psycopg.connect(args.database_url) as conn:
        with conn.cursor() as cur:
            expected_dim = _get_embedding_column_dim(cur)

            where_parts = ["COALESCE(TRIM(content_text), '') <> ''"]
            if not args.reembed:
                where_parts.append("embedding IS NULL")

            sql = (
                "SELECT id::text, layer_type, content_text "
                "FROM rag_chunks "
                f"WHERE {' AND '.join(where_parts)} "
                "ORDER BY id ASC"
            )
            params: list[Any] = []
            if args.limit is not None:
                sql += " LIMIT %s"
                params.append(args.limit)

            cur.execute(sql, params)
            rows = cur.fetchall()

            print(
                f"Found {len(rows)} rag_chunks row(s) to embed "
                f"(target column dimension: {expected_dim or 'unconstrained'}, "
                f"model: {args.model}, reembed: {args.reembed})."
            )

            if args.dry_run:
                for row_id, layer_type, text in rows:
                    preview = " ".join(text.split())[:80]
                    print(f"[DRY-RUN] {row_id} | {layer_type} | {preview}")
                return 0

            if not rows:
                return 0

            updated = 0
            try:
                for row_id, _layer_type, content_text in rows:
                    vec = _embed_text(args.ollama_url, args.model, content_text)
                    if expected_dim is not None and len(vec) != expected_dim:
                        raise RuntimeError(
                            f"Embedding dimension mismatch for model '{args.model}': "
                            f"got {len(vec)}, expected {expected_dim} "
                            f"(rag_chunks.embedding column is vector({expected_dim}))."
                        )
                    cur.execute(
                        """
                        UPDATE rag_chunks
                        SET embedding = %s::vector
                        WHERE id = %s
                        """,
                        (_format_pgvector(vec), row_id),
                    )
                    updated += 1
            except RuntimeError as exc:
                conn.rollback()
                print(f"Error: {exc}", file=sys.stderr)
                return 1

        conn.commit()

    print(
        f"Embedded and updated {updated} rag_chunks row(s) using model '{args.model}'."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
