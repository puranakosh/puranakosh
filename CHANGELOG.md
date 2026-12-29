# Changelog

All notable changes to **Puranakosh** are documented here.

## [Unreleased] (staging)
### Added
- **Meilisearch indexing & fallback (`T-08`, `4593963`):** Added `scripts/sync_meilisearch.py` and wired typo-tolerant Meilisearch search into FastAPI `GET /search` with automatic PostgreSQL fallback when Meilisearch is unavailable.
- **Wikidata ASI `P1371` bulk importer (`4593963`, `0b12cb9`, `a0f4509`):** Added `scripts/import_asi_wikidata.py` with a 12-state ASI prefix fast-path (`STATE_ASI_PREFIX_MAP`), label sanitization (`_clean_label()`), regional-script `name_local` mapping (`STATE_LOCAL_LANG_MAP`), and **525 synced monuments**.
- **Semantic RAG indexing & endpoint (`T-09`, `0b12cb9`):** Added `scripts/embed_rag_chunks.py` for local Ollama (`nomic-embed-text`) `pgvector` embeddings and citation-locked `GET /rag/search` (with PostgreSQL FTS fallback and non-null `citation_id` filtering), indexing **537 embedded chunks**.
- **Dual-mode Cosmic Search + Ask Archive (RAG) UI (`T-13`, `be33fed`):** Wired the citation-locked **Ask Archive (RAG)** panel into the Next.js Cosmic Search interface alongside typo-tolerant monument search.
- **Playwright v1.0 E2E regression suite (`9ebc78b`):** Added 5 Playwright regression tests under `apps/web/e2e/` (`npm run test:e2e`).
- **Second deep 3-layer seed — Konark Sun Temple (`c812c26`):** Added idempotent `infra/sql/003_seed_konark.sql` (`slug = 'konark-sun-temple'`, `asi_p1371_id = 'N-OR-78'`) with 5 pre-1966 / classical public-domain citations (Mitra 1880, Vasu 1896 Kendupatna Plates, Swarup 1910, *Brahma Purāṇa* Ch. 27–33, *Sāmba Purāṇa*), strict Layer 1/2/3 separation, and 6 citation-locked `rag_chunks`.
- **GitHub Actions CI (`18b898d`):** Added `.github/workflows/ci.yml` running `api-and-scripts` (`python3 -m py_compile`) and `web-lint-build` (`npm ci`, `npm run lint`, `npm run build`) on `push` and `pull_request` to `staging` and `main`.
- **Monument Explorer (`/explore`) & directory API (`0e1db57`):** Added `GET /sites` (`state`, `has_deep_records`, `limit`, `offset`, deep-first ordering) in `apps/api/main.py`, responsive `/explore` page with state filter pills, **Deep 3-Layer Archives Only** toggle, and pagination, homepage link, and 6th Playwright E2E test.
- **Registry stub polish, Heritage Atlas (`/map`) & E2E tests 7–8 (`62c6b8a`, `aa39d4f`):** Added **ASI Monument Registry Stub** banner with OpenStreetMap coordinate links (hiding Visual Story Mode for metadata-only stubs) on `/sites/[slug]`, added `GET /sites/map` PostGIS endpoint, created the Interactive Heritage Atlas (`/map`, dynamic Leaflet + OpenStreetMap tiles, gold pins for deep 3-layer records, state & deep-archive filters) with links from `/` and `/explore`, and added Playwright E2E tests 7–8.
- **Third flagship 3-layer seed — Brihadeeswarar Temple, Thanjavur (`63baa15`):** Added idempotent `infra/sql/004_seed_brihadeeswarar.sql` (`slug = 'brihadeeswarar-temple-thanjavur'`, Dravida / Imperial Chola) with pre-1966 / classical public-domain citations (Hultzsch 1891–1895 *SII* Vol. II, Fergusson 1876, Karuvūr Devar *Tiruviśaippā*), bringing the archive to **526 total sites**, **543 embedded `rag_chunks`**, and **3 gold pins**.

### Fixed
- **Meilisearch bulk sync timeout (uncommitted):** Increased `_wait_task()` timeout in `scripts/sync_meilisearch.py` to `timeout_in_ms=30000` (from the 5000 ms default) so 526+ monument syncs do not time out under local or VPS load.
- **Regional-script `name_local` mapping (`a0f4509`):** Scoped Wikidata `?localLabel` queries strictly to each state's primary ISO 639-1 language code (`FILTER(LANG(?localLabel) = "<lang>")`, falling back to `NULL` when absent), validated `xml:lang` in `_parse_monuments()`, and added `--update-local-names` to repair imported monuments in place while protecting `lepakshi-veerabhadra-temple`.

## [0.1.0] - 2026-12-27 (staging)
### Added
- Initialized public MIT-licensed monorepo (`github.com/puranakosh/puranakosh`) with `staging` branch.
- Added `AGENTS.md` (Puranakosh Bhagavad Gita guardrails), `.gitignore`, and `.env.example`.
- Added `docs/FEATURE_LEDGER.md` tracking all 12 core v1.0 modules.
- Added `infra/docker-compose.yml` (PostgreSQL 16 + PostGIS + pgvector + Meilisearch).
- Added `infra/sql/001_initial_schema.sql` with the 8-table 3-layer encyclopedia schema.
