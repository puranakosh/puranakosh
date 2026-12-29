-- Puranakosh v0.1.0 Deep 3-Layer Seed: Konark Sun Temple
-- Idempotent seed script (safe to run repeatedly via psql or Docker initdb).
-- Obeys strict 3-layer separation and Indian Copyright Act (1957) Sec. 28
-- (pre-1966 public-domain scholarship and ancient Puranic corpus only).

BEGIN;

-- 1. Core Site Metadata (ASI Monument ID N-OR-78; preserves existing UUID on conflict)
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
    '10000000-0000-4000-8000-000000000002',
    'konark-sun-temple',
    'Konark Sun Temple',
    'କୋଣାର୍କ ସୂର୍ଯ୍ୟ ମନ୍ଦିର',
    'N-OR-78',
    'Odisha',
    'Puri',
    ST_SetSRID(ST_MakePoint(86.094596, 19.887444), 4326),
    'ASI_PROTECTED',
    'Kalinga (Eastern Ganga)'
)
ON CONFLICT (slug) DO UPDATE SET
    name_en = EXCLUDED.name_en,
    name_local = EXCLUDED.name_local,
    asi_p1371_id = EXCLUDED.asi_p1371_id,
    state = EXCLUDED.state,
    district = EXCLUDED.district,
    geom = EXCLUDED.geom,
    protection_status = EXCLUDED.protection_status,
    architectural_style = EXCLUDED.architectural_style;

-- 2. Source Citations (Pre-1966 public domain & classical Sanskrit corpus; Sec. 28 compliant)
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
        '20000000-0000-4000-8000-000000000101',
        'The Antiquities of Orissa',
        'Mitra, Rajendralala',
        1880,
        'Vol. II (Calcutta: Wyman & Co.)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000102',
        'Copper-Plate Inscription of Nrsimha-Deva II of Orissa (Kendupatna Plates, 1296 CE)',
        'Vasu, Nagendra Nath (Journal of the Asiatic Society of Bengal)',
        1896,
        'Vol. LXV, Part I (Kendupatna Plates, 1296 CE)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000103',
        'Konarka: The Black Pagoda of Orissa',
        'Swarup, Bishan (Government of Bengal)',
        1910,
        'Cuttack: Government of Bengal (1910)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000104',
        'Brahma Purāṇa (Arka Kṣetra / Koṇāditya Section)',
        'Purāṇic Corpus (Public-Domain Sanskrit Tradition)',
        NULL,
        'Chapters 27–33 (exact verse mapping pending verification)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000105',
        'Sāmba Purāṇa (Maitreyavana / Arka Kṣetra Corpus)',
        'Purāṇic Corpus (Public-Domain Sanskrit Tradition)',
        NULL,
        'Maitreyavana / Arka Kṣetra (critical verse check pending)',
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
    (SELECT id FROM sites WHERE slug = 'konark-sun-temple'),
    v.period_bce_ce,
    v.dynasty,
    v.excavation_summary,
    v.conservation_notes,
    v.verification_tier,
    v.copyright_status
FROM (
    VALUES
        (
            '30000000-0000-4000-8000-000000000101',
            'c. 1238–1264 CE (Mid-13th century CE)',
            'Eastern Ganga Dynasty (Narasimhadeva I)',
            'Monumental Kalinga-style temple dedicated to Surya, conceived as a colossal khondalite stone chariot resting on a richly sculpted plinth with 24 carved wheels (12 on each side) and 7 horses positioned as though drawing the chariot eastward. Built primarily of khondalite stone with fine sculptural programs covering the podium, walls, and roof tiers.',
            'Attributed epigraphically to Eastern Ganga emperor Narasimhadeva I by the 1296 CE Kendupatna copper-plate grant of Narasimhadeva II (Vasu 1896) and surveyed in Mitra (1880).',
            'Pre-1966 Survey',
            'Public_Domain'
        ),
        (
            '30000000-0000-4000-8000-000000000102',
            '19th–early 20th century CE structural state',
            'Colonial-era documentation & stabilization',
            'The monumental main sanctum tower (rekha deul) had collapsed prior to modern systematic documentation, leaving the surviving tiered assembly hall (jagamohana / pidha deul), the plinth of the collapsed sanctum, and associated subsidiary structures including the detached nata mandira pavilion. Structural stabilization documented by Bishan Swarup (1910) records clearing of accumulated debris and interior sand-filling and sealing of the jagamohana to counter structural failure of the khondalite masonry.',
            'Grounded strictly in pre-1966 public-domain records: Rajendralala Mitra (1880), Vol. II, and Bishan Swarup (1910).',
            'Pre-1966 Survey',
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
    (SELECT id FROM sites WHERE slug = 'konark-sun-temple'),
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
            '40000000-0000-4000-8000-000000000101',
            'Gaudiya / Proto-Odia (Eastern Nagari)',
            'Sanskrit',
            '1296 CE (Śaka 1217; corr. 1218)',
            'Narasimhadeva II (Eastern Ganga Dynasty)',
            NULL,
            'Summary only — full critical IAST transcript pending archival verification (JASB Vol. LXV, Part I, 1896).',
            'Kendupatna copper-plate grant issued by Eastern Ganga king Narasimhadeva II (grandson of Narasimhadeva I). Among the royal genealogical praises, the charter attests that Narasimhadeva I (r. c. 1238–1264 CE) erected a great shrine dedicated to the Sun god (Surya) in the sacred kshetra of Konakona (Konarka).',
            NULL,
            'Vasu, Nagendra Nath (1896), Journal of the Asiatic Society of Bengal, Vol. LXV, Part I — Kendupatna Plates'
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
    (SELECT id FROM sites WHERE slug = 'konark-sun-temple'),
    v.deity_primary,
    v.narrative_summary,
    v.manuscript_source,
    v.language,
    v.verification_tier
FROM (
    VALUES
        (
            '50000000-0000-4000-8000-000000000101',
            'Sūrya (Koṇāditya / Arkakṣetra)',
            'In the Samba Purana tradition, Samba, son of Krishna, is afflicted with leprosy following a curse and performs twelve years of severe penance in honor of Surya at Maitreyavana along the banks of the Chandrabhaga river. Pleased by his devotion, Surya cures Samba and directs him to establish solar worship and consecrate an image discovered in the waters of the Chandrabhaga, founding the sacred solar kshetra of Arka Kshetra / Konarka.',
            'Sāmba Purāṇa (traditional Sanskrit Upapurāṇa account)',
            'Sanskrit',
            'Traditional Account'
        ),
        (
            '50000000-0000-4000-8000-000000000102',
            'Sūrya (Koṇāditya)',
            'The Brahma Purana (Ch. 27–33) celebrates the coastal tract of Arka Kshetra / Konaditya on the northern shore of the ocean near the Chandrabhaga as an eminent solar pilgrimage center (kshetra). Devotional bathing at the Chandrabhaga and darshana of the Sun deity are praised for purification and spiritual merit within the sacred geography of Utkala.',
            'Brahma Purāṇa, Ch. 27–33 (traditional Sanskrit Mahāpurāṇa corpus)',
            'Sanskrit',
            'Traditional Account'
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
    (SELECT id FROM sites WHERE slug = 'konark-sun-temple'),
    v.corpus_type,
    v.text_name,
    v.canto_chapter_verse,
    v.relation_note
FROM (
    VALUES
        (
            '60000000-0000-4000-8000-000000000101',
            'Mahapurana',
            'Brahma Purāṇa',
            'Chapters 27–33 (exact verse mapping pending critical-edition check)',
            'Identifies Arka Kshetra / Konaditya on the eastern coast near the Chandrabhaga river as a sacred solar pilgrimage locus (kshetra) within Utkala; chapter/verse boundaries vary slightly across printed recensions.'
        ),
        (
            '60000000-0000-4000-8000-000000000102',
            'Upapurana',
            'Sāmba Purāṇa',
            'Maitreyavana / Arka Kṣetra solar-worship section (verse check pending)',
            'Preserves the traditional narrative of Samba (son of Krishna) performing 12 years of penance at Maitreyavana by the Chandrabhaga river to be cured of leprosy by Surya and establishing the solar shrine at Konarka.'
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
    (SELECT id FROM sites WHERE slug = 'konark-sun-temple'),
    v.layer_type,
    v.content_text,
    NULL,
    v.citation_id::uuid,
    v.metadata_jsonb::jsonb
FROM (
    VALUES
        (
            '70000000-0000-4000-8000-000000000101',
            'asi_and_epigraphy',
            'Rajendralala Mitra (1880), The Antiquities of Orissa, Vol. II, documents the ruined Kalinga solar temple at Konark constructed primarily in khondalite stone and shaped as a celestial chariot with 24 carved stone wheels and 7 horses, describing the surviving tiered jagamohana (pidha deul) alongside the fallen main sanctum tower (rekha deul).',
            '20000000-0000-4000-8000-000000000101',
            '{"layer": 1, "source_type": "pre_1966_survey", "author": "Rajendralala Mitra", "year": 1880}'
        ),
        (
            '70000000-0000-4000-8000-000000000102',
            'asi_and_epigraphy',
            'The Kendupatna copper-plate grant of Narasimhadeva II (1296 CE; plate reads Saka 1217), published by Nagendra Nath Vasu (1896) in the Journal of the Asiatic Society of Bengal, Vol. LXV, Part I, epigraphically attests that Eastern Ganga emperor Narasimhadeva I (r. c. 1238–1264 CE) erected the Sun temple at Konakona (Konarka).',
            '20000000-0000-4000-8000-000000000102',
            '{"layer": 1, "source_type": "epigraphy", "inscription": "Kendupatna Plates", "date_ce": "1296"}'
        ),
        (
            '70000000-0000-4000-8000-000000000103',
            'asi_and_epigraphy',
            'Bishan Swarup (1910), Konarka: The Black Pagoda of Orissa (Cuttack: Government of Bengal), records the structural engineering survey and early 20th-century conservation of the khondalite monument, detailing the intact jagamohana (pidha deul), the collapsed rekha deul, the 24 chariot wheels and 7 horses, and the sand-filling stabilization of the hall interior.',
            '20000000-0000-4000-8000-000000000103',
            '{"layer": 1, "source_type": "pre_1966_survey", "author": "Bishan Swarup", "year": 1910}'
        ),
        (
            '70000000-0000-4000-8000-000000000104',
            'sthala_purana_and_vedic',
            'In the classical Brahma Purana (Chapters 27–33), the coastal site of Konaditya / Arka Kshetra near the Chandrabhaga river is celebrated as an eminent solar pilgrimage locus (kshetra) within Utkala dedicated to the worship of Surya.',
            '20000000-0000-4000-8000-000000000104',
            '{"layer": 2, "corpus": "Mahapurana", "text": "Brahma Purana"}'
        ),
        (
            '70000000-0000-4000-8000-000000000105',
            'sthala_purana_and_vedic',
            'The Samba Purana tradition narrates that Samba, son of Krishna, performed twelve years of penance to Surya at Maitreyavana on the banks of the Chandrabhaga river to be cured of leprosy, establishing the sacred solar worship tradition of Arka Kshetra / Konarka.',
            '20000000-0000-4000-8000-000000000105',
            '{"layer": 2, "corpus": "Upapurana", "text": "Samba Purana"}'
        ),
        (
            '70000000-0000-4000-8000-000000000106',
            'correlation',
            'Scholarly distinction on chronology: the Samba Purana and Brahma Purana (Ch. 27–33) preserve a much older coastal solar-worship locus (Arka Kshetra / Maitreyavana) near the Chandrabhaga mouth, whereas the extant monumental Kalinga khondalite stone chariot temple is epigraphically dated by the 1296 CE Kendupatna copper-plate grant to Eastern Ganga emperor Narasimhadeva I in the mid-13th century CE (r. c. 1238–1264 CE). Puranic origins remain Layer 2 sacred geography rather than dated structural evidence.',
            '20000000-0000-4000-8000-000000000102',
            '{"layer": 3, "title": "Puranic Arka Kshetra vs. Eastern Ganga Construction Chronology", "relation": "distinct_chronologies"}'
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
