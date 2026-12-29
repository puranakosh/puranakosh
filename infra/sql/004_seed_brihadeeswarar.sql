-- Puranakosh v0.1.0 Deep 3-Layer Seed: Brihadeeswarar Temple, Thanjavur
-- Idempotent seed script (safe to run repeatedly via psql or Docker initdb).
-- Obeys strict 3-layer separation and Indian Copyright Act (1957) Sec. 28
-- (pre-1966 public-domain scholarship and classical Tamil Shaiva corpus only).

BEGIN;

-- 1. Core Site Metadata (preserves existing UUID and asi_p1371_id on conflict)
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
    '10000000-0000-4000-8000-000000000003',
    'brihadeeswarar-temple-thanjavur',
    'Brihadeeswarar Temple, Thanjavur',
    'பெருவுடையார் கோயில், தஞ்சாவூர்',
    NULL,
    'Tamil Nadu',
    'Thanjavur',
    ST_SetSRID(ST_MakePoint(79.1318, 10.7828), 4326),
    'ASI_PROTECTED',
    'Dravida (Imperial Chola)'
)
ON CONFLICT (slug) DO UPDATE SET
    name_en = EXCLUDED.name_en,
    name_local = EXCLUDED.name_local,
    asi_p1371_id = COALESCE(sites.asi_p1371_id, EXCLUDED.asi_p1371_id),
    state = EXCLUDED.state,
    district = EXCLUDED.district,
    geom = EXCLUDED.geom,
    protection_status = EXCLUDED.protection_status,
    architectural_style = EXCLUDED.architectural_style;

-- 2. Source Citations (Pre-1966 public domain & classical Tamil corpus; Sec. 28 compliant)
INSERT INTO citations (
    id,
    source_title,
    author_or_org,
    publication_year,
    volume_page,
    url,
    is_public_domain
)
VALUES
    (
        '20000000-0000-4000-8000-000000000201',
        'South-Indian Inscriptions, Vol. II, Parts I–III: Tamil Inscriptions of Rajaraja, Rajendra-Chola, and Others in the Rajarajesvara Temple at Tanjavur',
        'Hultzsch, E. (Archaeological Survey of India, Madras: Government Press)',
        1891,
        'Vol. II, Parts I–III (1891–1895; Madras: Government Press)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000202',
        'History of Indian and Eastern Architecture',
        'Fergusson, James',
        1876,
        'London: John Murray (1876); Dravidian Style — Tanjore',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000203',
        'Tiruviśaippā (Ninth Tirumuṟai) — Hymn on Tañjai Rājarājeśvaram',
        'Karuvūr Devar (Tamil Śaiva Canonical Corpus)',
        NULL,
        '9th Tirumurai, Tañjai Rājarājeśvaram padigam (11th c. CE)',
        NULL,
        TRUE
    )
ON CONFLICT (id) DO UPDATE SET
    source_title = EXCLUDED.source_title,
    author_or_org = EXCLUDED.author_or_org,
    publication_year = EXCLUDED.publication_year,
    volume_page = EXCLUDED.volume_page,
    url = EXCLUDED.url,
    is_public_domain = EXCLUDED.is_public_domain;

-- 3. Layer 1 — ASI & Archaeological Records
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
SELECT
    v.id::uuid,
    (SELECT id FROM sites WHERE slug = 'brihadeeswarar-temple-thanjavur'),
    v.period_bce_ce,
    v.dynasty,
    v.excavation_summary,
    v.conservation_notes,
    v.verification_tier,
    v.copyright_status
FROM (
    VALUES
        (
            '30000000-0000-4000-8000-000000000201',
            'c. 1010 CE (25th regnal year of Rajaraja I)',
            'Imperial Chola Dynasty (Rajaraja Chola I)',
            'Monumental Dravida-style granite temple complex originally designated Rajarajesvaram in Thanjavur, constructed under Imperial Chola emperor Rajaraja I and brought to consecration in his 25th regnal year (c. 1010 CE). Dominated by a towering pyramidal granite vimana rising approximately 66 m (216 ft), crowned by a monolithic octagonal sikhara (cupola) within a fortified axial prakara courtyard.',
            'Architectural survey documented in James Fergusson (1876), History of Indian and Eastern Architecture, and epigraphical chronology established in E. Hultzsch (1891–1895), South-Indian Inscriptions, Vol. II, Parts I–III.',
            'Pre-1966 Survey',
            'Public_Domain'
        ),
        (
            '30000000-0000-4000-8000-000000000202',
            '11th century CE temple economy & plinth archive',
            'Imperial Chola Dynasty (Rajaraja I & successors)',
            'The granite moulded plinth (adhishthana) and enclosure walls serve as a systematic state archive recording royal gold vessels, bronze ritual icons, jewel weights, village land-revenue endowments, daily oil and lamp obligations, and salaried rosters of temple musicians, singers, dancers, and administrative staff.',
            'Grounded strictly in pre-1966 public-domain editions edited and translated by E. Hultzsch in South-Indian Inscriptions, Vol. II, Parts I–III (Madras: Government Press, 1891–1895).',
            'ASI-Verified',
            'Public_Domain'
        )
) AS v(id, period_bce_ce, dynasty, excavation_summary, conservation_notes, verification_tier, copyright_status)
ON CONFLICT (id) DO UPDATE SET
    site_id = EXCLUDED.site_id,
    period_bce_ce = EXCLUDED.period_bce_ce,
    dynasty = EXCLUDED.dynasty,
    excavation_summary = EXCLUDED.excavation_summary,
    conservation_notes = EXCLUDED.conservation_notes,
    verification_tier = EXCLUDED.verification_tier,
    copyright_status = EXCLUDED.copyright_status;

-- 4. Layer 1 — Epigraphical Inscriptions
INSERT INTO inscriptions (
    id,
    site_id,
    script,
    language,
    date_ce,
    ruler,
    transcript_original,
    transliteration_iast,
    translation_en,
    bharatshri_url,
    volume_ref
)
SELECT
    v.id::uuid,
    (SELECT id FROM sites WHERE slug = 'brihadeeswarar-temple-thanjavur'),
    v.script,
    v.language,
    v.date_ce,
    v.ruler,
    v.transcript_original,
    v.transliteration_iast,
    v.translation_en,
    v.bharatshri_url,
    v.volume_ref
FROM (
    VALUES
        (
            '40000000-0000-4000-8000-000000000201',
            'Tamil & Grantha',
            'Tamil (with Sanskrit phrases)',
            'c. 1010 CE (Regnal yr 25, day 275; engr. yr 26)',
            'Rajaraja Chola I (Imperial Chola Dynasty)',
            NULL,
            'Summary only — full critical Tamil/Grantha IAST transcript pending archival import (SII Vol. II, No. 1).',
            'Central shrine wall inscription (SII Vol. II, No. 1). Records the royal order issued on the 20th day of the 26th regnal year to engrave all gifts made to the Lord of Sri Rajarajesvaram, including the gilded copper finial pot (kudam) presented on the 275th day of the 25th regnal year (c. 1010 CE) to crown the great vimana, along with royal gold and temple ornaments.',
            NULL,
            'Hultzsch, E. (1891), South-Indian Inscriptions, Vol. II, Part I, No. 1'
        ),
        (
            '40000000-0000-4000-8000-000000000202',
            'Tamil & Grantha',
            'Tamil',
            '11th century CE (Rajaraja I)',
            'Rajaraja Chola I (Imperial Chola Dynasty)',
            NULL,
            'Summary only — full critical Tamil/Grantha IAST transcript pending archival import (SII Vol. II, Parts I–III).',
            'Plinth and enclosure inscriptions cataloguing revenue-yielding land endowments from villages across the Chola realm, grain and gold measures, perpetual lamps, and detailed stipends assigned to temple musicians, Vedic chanters, dancers, drummers, and administrative functionaries.',
            NULL,
            'Hultzsch, E. (1891–1895), South-Indian Inscriptions, Vol. II, Parts I–III'
        )
) AS v(id, script, language, date_ce, ruler, transcript_original, transliteration_iast, translation_en, bharatshri_url, volume_ref)
ON CONFLICT (id) DO UPDATE SET
    site_id = EXCLUDED.site_id,
    script = EXCLUDED.script,
    language = EXCLUDED.language,
    date_ce = EXCLUDED.date_ce,
    ruler = EXCLUDED.ruler,
    transcript_original = EXCLUDED.transcript_original,
    transliteration_iast = EXCLUDED.transliteration_iast,
    translation_en = EXCLUDED.translation_en,
    bharatshri_url = EXCLUDED.bharatshri_url,
    volume_ref = EXCLUDED.volume_ref;

-- 5. Layer 2 — Sthala Purana & Traditional Accounts
INSERT INTO sthala_puranas (
    id,
    site_id,
    deity_primary,
    narrative_summary,
    manuscript_source,
    language,
    verification_tier
)
SELECT
    v.id::uuid,
    (SELECT id FROM sites WHERE slug = 'brihadeeswarar-temple-thanjavur'),
    v.deity_primary,
    v.narrative_summary,
    v.manuscript_source,
    v.language,
    v.verification_tier
FROM (
    VALUES
        (
            '50000000-0000-4000-8000-000000000201',
            'Śiva (Peruvuḍaiyār / Rājarājeśvara / Dakṣiṇameru)',
            'In the canonical Tamil Tiruvisaippa hymns (Ninth Tirumurai), the 11th-century Shaiva saint-poet Karuvur Devar celebrates the Lord of Tanjai Rajarajesvaram (Peruvudaiyar) as the radiant manifest presence of Shiva. Within Shaiva Agamic sacred cosmology, the towering temple is revered as Dakshinameru — the "Meru of the South" — symbolizing the cosmic axis linking the earthly realm to Mount Kailasa.',
            'Tiruviśaippā (Ninth Tirumuṟai, Karuvūr Devar) & Śaiva Āgamic tradition',
            'Tamil / Sanskrit',
            'Traditional Account'
        ),
        (
            '50000000-0000-4000-8000-000000000202',
            'Śiva & Karuvūr Devar (consecration lore)',
            'Later regional Shaiva hagiographic tradition recounts that during the consecration of the Rajarajesvaram sanctum, the sacred sealing paste (ashtabandhana) refused to bind the great linga until the siddha-saint Karuvur Devar arrived and sanctified the installation. This devotional narrative is preserved in later temple tradition distinct from the surviving 11th-century Chola plinth inscriptions.',
            'Regional Tamil Śaiva hagiography (oral & later sthala tradition)',
            'Tamil',
            'Oral / Local Folklore'
        )
) AS v(id, deity_primary, narrative_summary, manuscript_source, language, verification_tier)
ON CONFLICT (id) DO UPDATE SET
    site_id = EXCLUDED.site_id,
    deity_primary = EXCLUDED.deity_primary,
    narrative_summary = EXCLUDED.narrative_summary,
    manuscript_source = EXCLUDED.manuscript_source,
    language = EXCLUDED.language,
    verification_tier = EXCLUDED.verification_tier;

-- 6. Layer 2 — Vedic, Puranic & Itihasa Links
INSERT INTO vedic_puranic_links (
    id,
    site_id,
    corpus_type,
    text_name,
    canto_chapter_verse,
    relation_note
)
SELECT
    v.id::uuid,
    (SELECT id FROM sites WHERE slug = 'brihadeeswarar-temple-thanjavur'),
    v.corpus_type,
    v.text_name,
    v.canto_chapter_verse,
    v.relation_note
FROM (
    VALUES
        (
            '60000000-0000-4000-8000-000000000201',
            'Tirumurai',
            'Tiruviśaippā (Ninth Tirumuṟai)',
            'Tañjai Rājarājeśvaram padigam (Karuvūr Devar; verse numbering pending)',
            'Canonical 11th-century Tamil Shaiva hymn directly naming and praising Tanjai Rajarajesvaram (Brihadeeswarar), composed contemporaneously with the Imperial Chola temple era.'
        ),
        (
            '60000000-0000-4000-8000-000000000202',
            'Agama',
            'Śaiva Āgama Cosmology (Dakṣiṇameru)',
            'Temple axis & Meru symbolism (specific āgama chapter check pending)',
            'Traditional ritual-architectural framework framing the Rajarajesvaram vimana as Dakshinameru ("Meru of the South"), the sacred cosmic mountain axis of Shiva.'
        )
) AS v(id, corpus_type, text_name, canto_chapter_verse, relation_note)
ON CONFLICT (id) DO UPDATE SET
    site_id = EXCLUDED.site_id,
    corpus_type = EXCLUDED.corpus_type,
    text_name = EXCLUDED.text_name,
    canto_chapter_verse = EXCLUDED.canto_chapter_verse,
    relation_note = EXCLUDED.relation_note;

-- 7. Citation-Locked RAG Chunks (Layers 1, 2, and 3)
-- embedding left NULL on initial insert (and reset only if content_text changes)
-- so scripts/embed_rag_chunks.py can populate pgvector embeddings cleanly.
INSERT INTO rag_chunks (
    id,
    site_id,
    layer_type,
    content_text,
    embedding,
    citation_id,
    metadata_jsonb
)
SELECT
    v.id::uuid,
    (SELECT id FROM sites WHERE slug = 'brihadeeswarar-temple-thanjavur'),
    v.layer_type,
    v.content_text,
    NULL,
    v.citation_id::uuid,
    v.metadata_jsonb::jsonb
FROM (
    VALUES
        (
            '70000000-0000-4000-8000-000000000201',
            'asi_and_epigraphy',
            'James Fergusson (1876), History of Indian and Eastern Architecture (London: John Murray), surveys the Imperial Chola Dravida granite temple at Thanjavur (Brihadeeswarar / Rajarajesvaram), highlighting its monumental pyramidal granite vimana (approximately 66 m / 216 ft) and massive crowning sikhara.',
            '20000000-0000-4000-8000-000000000202',
            '{"layer": 1, "source_type": "pre_1966_survey", "author": "James Fergusson", "year": 1876}'
        ),
        (
            '70000000-0000-4000-8000-000000000202',
            'asi_and_epigraphy',
            'South-Indian Inscriptions, Vol. II, Part I, No. 1 (ed. E. Hultzsch, 1891) records Chola emperor Rajaraja I''s consecration milestone on the 275th day of his 25th regnal year (c. 1010 CE), when he presented the gilded copper finial pot (kudam) for the Rajarajesvaram vimana, and his order in the 26th regnal year to engrave all royal gifts upon the shrine plinth.',
            '20000000-0000-4000-8000-000000000201',
            '{"layer": 1, "source_type": "epigraphy", "sii_ref": "Vol. II, No. 1", "date_ce": "1010"}'
        ),
        (
            '70000000-0000-4000-8000-000000000203',
            'asi_and_epigraphy',
            'E. Hultzsch (1891–1895), South-Indian Inscriptions, Vol. II, Parts I–III (Madras: Government Press), preserves extensive Tamil and Grantha plinth inscriptions at Rajarajesvaram enumerating royal gold and jewel donations, revenue-bearing village land grants, perpetual lamps, and salaried temple musicians, dancers, and administrators.',
            '20000000-0000-4000-8000-000000000201',
            '{"layer": 1, "source_type": "epigraphy", "sii_ref": "Vol. II, Parts I-III"}'
        ),
        (
            '70000000-0000-4000-8000-000000000204',
            'sthala_purana_and_vedic',
            'In the Tiruvisaippa (Ninth Tirumurai), the 11th-century Tamil Shaiva poet-saint Karuvur Devar praises Peruvudaiyar at Tanjai Rajarajesvaram in canonical devotional verse, framing the royal shrine within living Tamil Shaiva temple worship.',
            '20000000-0000-4000-8000-000000000203',
            '{"layer": 2, "corpus": "Tirumurai", "author": "Karuvur Devar"}'
        ),
        (
            '70000000-0000-4000-8000-000000000205',
            'sthala_purana_and_vedic',
            'Within Shaiva Agamic sacred cosmology associated with Rajarajesvaram, the towering shrine is celebrated as Dakshinameru ("Meru of the South"), the cosmic axis linking the earthly realm to Shiva''s sacred mountain Kailasa. Separate later hagiographic lore recounts Karuvur Devar miraculously binding the linga during consecration.',
            '20000000-0000-4000-8000-000000000203',
            '{"layer": 2, "corpus": "Agama_and_Tradition", "concept": "Dakshinameru"}'
        ),
        (
            '70000000-0000-4000-8000-000000000206',
            'correlation',
            'Scholarly correlation: unlike sites where textual tradition and surviving masonry are separated by centuries, Karuvur Devar''s 11th-century Tiruvisaippa hymn on Tanjai Rajarajesvaram (Ninth Tirumurai) is broadly contemporaneous with Rajaraja I''s epigraphic consecration records (c. 1010 CE, 25th regnal year) edited in South-Indian Inscriptions Vol. II. By contrast, later miracle accounts of Karuvur Devar fixing the linga''s ashtabandhana paste are absent from the Chola plinth inscriptions and remain strictly Layer 2 hagiography.',
            '20000000-0000-4000-8000-000000000201',
            '{"layer": 3, "title": "Tiruvisaippa Devotional Corpus vs. Rajaraja I Epigraphy", "relation": "contemporaneous_corroboration_with_later_lore"}'
        )
) AS v(id, layer_type, content_text, citation_id, metadata_jsonb)
ON CONFLICT (id) DO UPDATE SET
    site_id = EXCLUDED.site_id,
    layer_type = EXCLUDED.layer_type,
    content_text = EXCLUDED.content_text,
    embedding = CASE
        WHEN rag_chunks.content_text IS DISTINCT FROM EXCLUDED.content_text THEN NULL
        ELSE rag_chunks.embedding
    END,
    citation_id = EXCLUDED.citation_id,
    metadata_jsonb = EXCLUDED.metadata_jsonb;

COMMIT;
