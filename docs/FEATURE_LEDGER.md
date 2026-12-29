# Puranakosh — Feature & Source Audit Ledger

| ID | Module | Feature | Open-Source Stack | Verification Gate | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FEAT-01 | Search UI | Cosmic Solar System Login + Google-style search bar + Cosmic/Parchment toggle | Next.js + Tailwind + Meilisearch | E2E + <=150kB JS | In Progress |
| FEAT-02 | Evidence Layer | Split 3-Layer Display (ASI/Epigraphy vs Sthala Purana/Vedic vs Correlations) | PostgreSQL JSONB | Strict schema separation | In Progress |
| FEAT-03 | RAG Engine | Strict source-grounded chatbot with clickable inline citations & refusal | pgvector + Ollama + FastAPI | 100% citation accuracy | In Progress |
| FEAT-04 | Live APIs | Wikidata P1371 ASI Monument ID + GPS live lookup (72h cache) | Wikidata API | API smoke test | In Progress |
| FEAT-05 | Archive API | Internet Archive live search for pre-1966 Epigraphia Indica & SII | Archive.org API | Public-domain filter | Todo |
| FEAT-06 | OCR Pipeline | Automated PDF-to-chunk OCR (Sanskrit, Telugu, Tamil, Hindi, English) | PyMuPDF + Surya/Tesseract | Spot-check 98%+ | Todo |
| FEAT-07 | Knowledge Graph | Cross-links: Temples, Dynasties, 18 Mahapuranas, Vedas & Itihasas | PostgreSQL Relations | Schema integrity | In Progress |
| FEAT-08 | Interactive Map | Dynasty boundaries, ancient river routes & pilgrimage circuits | Leaflet + OpenStreetMap / MapLibre GL JS + PostGIS | Mobile + Desktop render | In Progress |
| FEAT-09 | Visual Stories | Pre-rendered AI Sthala Purana reels embedded free via YouTube | ComfyUI + FFmpeg | Illustrative badge | Todo |
| FEAT-10 | Architecture Viz | Interactive SVG/Lottie temple anatomy & Vedic-to-Modern slider | Lottie / SVG / GSAP | 60fps mobile check | Todo |
| FEAT-11 | Accessibility | Dual Dark/Light themes, multilingual scripts & IAST transliteration | Tailwind CSS | 390/768/1280px E2E | Todo |
| FEAT-12 | Open Research | Read-only public JSON API, /llms.txt & BibTeX/APA citation export | FastAPI OpenAPI | Rate-limit + docs test | Todo |

## Verified Staging Milestones (`staging`, through `63baa15` / 2026-12-30)

| Milestone | Task / Ref | Commit | Status |
| :--- | :--- | :--- | :--- |
| Meilisearch indexing & typo-tolerant fallback (`GET /search` → PostgreSQL fallback) | `T-08` | `4593963` | Verified on `staging` |
| Wikidata ASI `P1371` bulk importer (12-state prefix fast-path, label sanitizer, regional-script `name_local` mapping, `--update-local-names`; **525 synced monuments**) | — | `4593963`, `0b12cb9`, `a0f4509` | Verified on `staging` |
| `pgvector` Ollama (`nomic-embed-text`) semantic RAG indexing & citation-locked `GET /rag/search` (**537 embedded chunks**) | `T-09` | `0b12cb9` | Verified on `staging` |
| Dual-mode Cosmic Search + **Ask Archive (RAG)** UI panel | `T-13` | `be33fed` | Verified on `staging` |
| Playwright v1.0 E2E regression suite (5 tests, `apps/web/e2e/`) | — | `9ebc78b` | Verified on `staging` |
| Deep 3-layer seed: Konark Sun Temple (`infra/sql/003_seed_konark.sql`, `N-OR-78`, 5 public-domain citations, 6 `rag_chunks`) | — | `c812c26` | Verified on `staging` |
| GitHub Actions CI (`.github/workflows/ci.yml`: `api-and-scripts` + `web-lint-build`) | — | `18b898d` | Verified on `staging` |
| Monument Explorer (`/explore`) + `GET /sites` directory API + 6th Playwright E2E test | — | `0e1db57` | Verified on `staging` |
| `/sites/[slug]` **ASI Monument Registry Stub** polish + OpenStreetMap links + Interactive Heritage Atlas (`/map`, `GET /sites/map`, Leaflet + OSM tiles) + E2E tests 7–8 | — | `62c6b8a`, `aa39d4f` | Verified on `staging` |
| 3rd flagship 3-layer seed: Brihadeeswarar Temple, Thanjavur (`infra/sql/004_seed_brihadeeswarar.sql`; **526 total sites**, **543 embedded `rag_chunks`**, **3 gold pins**) | — | `63baa15` | Verified on `staging` |
| Meilisearch bulk sync task timeout raised to `30000 ms` (`scripts/sync_meilisearch.py`) | — | Uncommitted | Patched (awaiting commit & sync run) |
