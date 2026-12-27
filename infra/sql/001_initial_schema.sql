-- Puranakosh v0.1.0 Core 8-Table Schema (PostgreSQL 16 + PostGIS + pgvector)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) UNIQUE NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    name_local VARCHAR(255),
    asi_p1371_id VARCHAR(50),
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    geom GEOMETRY(Point, 4326) NOT NULL,
    protection_status VARCHAR(50) DEFAULT 'ASI_PROTECTED',
    architectural_style VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS asi_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    period_bce_ce VARCHAR(100) NOT NULL,
    dynasty VARCHAR(100),
    excavation_summary TEXT NOT NULL,
    conservation_notes TEXT,
    verification_tier VARCHAR(50) DEFAULT 'ASI-Verified',
    copyright_status VARCHAR(50) DEFAULT 'Public_Domain'
);

CREATE TABLE IF NOT EXISTS inscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    script VARCHAR(80) NOT NULL,
    language VARCHAR(80) NOT NULL,
    date_ce VARCHAR(50),
    ruler VARCHAR(120),
    transcript_original TEXT,
    transliteration_iast TEXT NOT NULL,
    translation_en TEXT NOT NULL,
    bharatshri_url TEXT,
    volume_ref VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS sthala_puranas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    deity_primary VARCHAR(150) NOT NULL,
    narrative_summary TEXT NOT NULL,
    manuscript_source VARCHAR(255),
    language VARCHAR(80),
    verification_tier VARCHAR(50) DEFAULT 'Peer-Reviewed Manuscript'
);

CREATE TABLE IF NOT EXISTS vedic_puranic_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    corpus_type VARCHAR(50) NOT NULL,
    text_name VARCHAR(150) NOT NULL,
    canto_chapter_verse VARCHAR(100) NOT NULL,
    relation_note TEXT
);

CREATE TABLE IF NOT EXISTS citations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_title TEXT NOT NULL,
    author_or_org VARCHAR(255) NOT NULL,
    publication_year INT,
    volume_page VARCHAR(100),
    url TEXT,
    is_public_domain BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS visual_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    asset_type VARCHAR(50) NOT NULL,
    embed_url TEXT NOT NULL,
    license VARCHAR(50) NOT NULL,
    is_ai_illustrative BOOLEAN DEFAULT FALSE,
    caption TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rag_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    layer_type VARCHAR(50) NOT NULL,
    content_text TEXT NOT NULL,
    embedding vector(768),
    citation_id UUID REFERENCES citations(id),
    metadata_jsonb JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_sites_geom ON sites USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_vec ON rag_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_rag_site ON rag_chunks(site_id);
