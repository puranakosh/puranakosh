# Puranakosh — Agent Rules (The Puranakosh Bhagavad Gita)

All AI agents (Google Antigravity, OpenClaw, CLI assistants) MUST obey these permanent guardrails:

## 1. Branching & Release Discipline
- ALWAYS work on the `staging` branch or feature branches off `staging`. NEVER commit or push directly to `main`.
- Update `CHANGELOG.md` and `docs/FEATURE_LEDGER.md` on every milestone.
- Run Playwright E2E (Mobile 390px, Tablet 768px, Desktop 1280px, Cosmic Dark & Parchment Light modes) and `npm audit` (0 Critical, 0 High) before promoting `staging` -> `main`.

## 2. Strict 3-Layer Academic Separation
- NEVER mix empirical archaeological facts with traditional lore in the same database column or UI block.
- Layer 1: Archaeological & Epigraphical Record (ASI IAR, Epigraphia Indica, SII, BharatSHRI, NMMA).
- Layer 2: Sthala Purana, Vedic & Traditional Account (Vedas, 18 Mahapuranas, Itihasas, palm-leaf manuscripts).
- Layer 3: Scholarly Correlations & Divergences.

## 3. Zero-Hallucination Strict RAG & Copyright Law
- The chatbot MUST answer strictly from retrieved verified DB chunks or live API payloads with inline citations. If unindexed, explicitly respond that no verified record is indexed yet.
- Indian Copyright Act (1957) Sec 28: Store full text/scans ONLY for pre-1966 public-domain ASI works and ancient texts. For post-1965 ASI/BharatSHRI or modern books, store structured factual metadata and deep-link only.
- Every AI-generated illustration, animation, or 3D reconstruction MUST display the badge: `AI Visual Reconstruction (Illustrative)`.

## 4. 100% Open-Source, Zero-Secrets & Performance
- Opt for open-source, self-hostable tools only (Next.js, Tailwind, FastAPI, PostgreSQL 16, PostGIS, pgvector, Meilisearch, MapLibre GL JS, Ollama, Docker, Caddy).
- NEVER commit API keys, passwords, or `.env` files to Git.
- Keep First Load JS <= 150 kB on Search Home and <= 250 kB on Encyclopedia pages.
