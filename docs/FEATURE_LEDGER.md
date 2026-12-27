# Puranakosh — Feature & Source Audit Ledger

| ID | Module | Feature | Open-Source Stack | Verification Gate | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FEAT-01 | Search UI | Cosmic Solar System Login + Google-style search bar + Cosmic/Parchment toggle | Next.js + Tailwind | E2E + <=150kB JS | Todo |
| FEAT-02 | Evidence Layer | Split 3-Layer Display (ASI/Epigraphy vs Sthala Purana/Vedic vs Correlations) | PostgreSQL JSONB | Strict schema separation | In Progress |
| FEAT-03 | RAG Engine | Strict source-grounded chatbot with clickable inline citations & refusal | pgvector + FastAPI | 100% citation accuracy | Todo |
| FEAT-04 | Live APIs | Wikidata P1371 ASI Monument ID + GPS live lookup (72h cache) | Wikidata API | API smoke test | Todo |
| FEAT-05 | Archive API | Internet Archive live search for pre-1966 Epigraphia Indica & SII | Archive.org API | Public-domain filter | Todo |
| FEAT-06 | OCR Pipeline | Automated PDF-to-chunk OCR (Sanskrit, Telugu, Tamil, Hindi, English) | PyMuPDF + Surya/Tesseract | Spot-check 98%+ | Todo |
| FEAT-07 | Knowledge Graph | Cross-links: Temples, Dynasties, 18 Mahapuranas, Vedas & Itihasas | PostgreSQL Relations | Schema integrity | In Progress |
| FEAT-08 | Interactive Map | Dynasty boundaries, ancient river routes & pilgrimage circuits | MapLibre GL JS + PostGIS | Mobile + Desktop render | Todo |
| FEAT-09 | Visual Stories | Pre-rendered AI Sthala Purana reels embedded free via YouTube | ComfyUI + FFmpeg | Illustrative badge | Todo |
| FEAT-10 | Architecture Viz | Interactive SVG/Lottie temple anatomy & Vedic-to-Modern slider | Lottie / SVG / GSAP | 60fps mobile check | Todo |
| FEAT-11 | Accessibility | Dual Dark/Light themes, multilingual scripts & IAST transliteration | Tailwind CSS | 390/768/1280px E2E | Todo |
| FEAT-12 | Open Research | Read-only public JSON API, /llms.txt & BibTeX/APA citation export | FastAPI OpenAPI | Rate-limit + docs test | Todo |
