-- Puranakosh v0.1.0 Sample Seed: Lepakshi Veerabhadra Temple
-- Idempotent seed script (safe to run repeatedly via psql or Docker initdb).
-- Obeys strict 3-layer separation and Indian Copyright Act (1957) Sec. 28.

BEGIN;

-- 1. Core Site Metadata (Wikidata Q7918143 / ASI Monument ID N-AP-8)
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
    '10000000-0000-4000-8000-000000000001',
    'lepakshi-veerabhadra-temple',
    'Lepakshi Veerabhadra Temple',
    'లేపాక్షి వీరభద్ర స్వామి దేవాలయం',
    'N-AP-8',
    'Andhra Pradesh',
    'Sri Sathya Sai',
    ST_SetSRID(ST_MakePoint(77.609444, 13.801389), 4326),
    'ASI_PROTECTED',
    'Vijayanagara'
)
ON CONFLICT (slug) DO NOTHING;

-- 2. Source Citations (Pre-1966 public domain + ancient texts + post-1965 metadata-only)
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
        '20000000-0000-4000-8000-000000000001',
        'Lists of the Antiquarian Remains in the Presidency of Madras',
        'Sewell, Robert (Archaeological Survey of Southern India)',
        1882,
        'Vol. I (Penukonda Taluk — Lepakshi)',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000002',
        'Annual Report on South-Indian Epigraphy for the Year 1912–1913',
        'Government of Madras / Archaeological Survey of India',
        1913,
        'Nos. 569–570 of 1912',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000003',
        'Vālmīki Rāmāyaṇa (Araṇya Kāṇḍa)',
        'Vālmīki (Traditional Corpus)',
        NULL,
        'Araṇya Kāṇḍa, Sargas 67–68',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000004',
        'Skanda Purāṇa (Traditional Kṣetra Reference: Lepākṣya-Pāpanāśanaḥ)',
        'Purāṇic Corpus (Traditional Attribution)',
        NULL,
        'Critical-edition canto/verse citation pending verification',
        NULL,
        TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000005',
        'ASI Protected Monument Listing: Veerabhadra Temple, Lepakshi (Amaravati Circle)',
        'Archaeological Survey of India (structured ID via Wikidata Q7918143)',
        NULL,
        'Monument ID: N-AP-8',
        'https://www.wikidata.org/wiki/Q7918143',
        FALSE
    )
ON CONFLICT (id) DO NOTHING;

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
    s.id,
    v.period_bce_ce,
    v.dynasty,
    v.excavation_summary,
    v.conservation_notes,
    v.verification_tier,
    v.copyright_status
FROM sites s
CROSS JOIN (
    VALUES
        (
            '30000000-0000-4000-8000-000000000001',
            '1533–1538 CE (Śaka 1455–1460)',
            'Vijayanagara (Tuluva Dynasty — Achyuta Deva Raya)',
            'Major architectural expansion of the Veerabhadra temple complex built on a low rocky tortoise-shaped granite hillock (Kurmasaila), incorporating shrines to Virabhadra, Papanasesvara, and Raghunatha, a multi-pillared Natya Mandapa, and an unfinished Kalyana Mandapa. Donative records attribute patronage to Virupanna (Virappannayya) and Virana-Nayaka, sons of Nandi Lakkisetti of Lepakshi.',
            'Recorded in pre-1966 surveys including Sewell (1882) and Annual Report on South-Indian Epigraphy (1912–13).',
            'ASI-Verified',
            'Public_Domain'
        ),
        (
            '30000000-0000-4000-8000-000000000002',
            'Pre-1533 CE core; modern protection status',
            'Earlier regional core & ASI protection',
            'Structural and epigraphical scholarship notes an earlier Papanasesvara shrine core preceding the extensive 16th-century Vijayanagara additions. Listed as a Centrally Protected Monument of National Importance (N-AP-8) under the Amaravati Circle.',
            'Structured metadata and external identifier reference only per Indian Copyright Act (1957) Sec. 28 for post-1965 ASI descriptive materials.',
            'ASI-Verified',
            'Metadata_Only'
        )
) AS v(id, period_bce_ce, dynasty, excavation_summary, conservation_notes, verification_tier, copyright_status)
WHERE s.slug = 'lepakshi-veerabhadra-temple'
ON CONFLICT (id) DO NOTHING;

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
    s.id,
    v.script,
    v.language,
    v.date_ce,
    v.ruler,
    v.transcript_original,
    v.transliteration_iast,
    v.translation_en,
    v.bharatshri_url,
    v.volume_ref
FROM sites s
CROSS JOIN (
    VALUES
        (
            '40000000-0000-4000-8000-000000000001',
            'Kannada & Sanskrit',
            'Sanskrit and Kannada',
            '1538 CE (Śaka 1459, Phālguna ba. di. 2)',
            'Achyuta Deva Raya (Vijayanagara)',
            NULL,
            'Summary only — full critical IAST transcript pending archival verification (ARIE 1912, No. 569).',
            'East wall of the second prakara. Records a gift to the shrines of Papavinasadeva, Raghunathadeva, and Viresvaradeva by the Mahajanas of Nagaragere (also called Krishnarayasamudra-agrahara) in Rodda-nadu, a subdivision of Penugonde-rajya.',
            NULL,
            'Annual Report on South-Indian Epigraphy (1912–13), No. 569 of 1912'
        ),
        (
            '40000000-0000-4000-8000-000000000002',
            'Kannada & Sanskrit',
            'Sanskrit and Kannada',
            'c. 1534 CE (Śaka 1456, Jaya, Vaiśākha śu. di. 15)',
            'Vīrapratāpa Achyutadeva-Mahārāya (Vijayanagara)',
            NULL,
            'Summary only — full critical IAST transcript pending archival verification (ARIE 1912, No. 570).',
            'Records a grant of merchant tolls collected at the weekly Sunday market in Viresvaradevarapura (a hamlet of Lepakshi), together with tolls raised in Haru-nadu and Hosura-nadu, designated for food offerings (amritapadi) at the shrines, executed at the instance of Virana-Nayaka / Virupanna.',
            NULL,
            'Annual Report on South-Indian Epigraphy (1912–13), No. 570 of 1912'
        )
) AS v(id, script, language, date_ce, ruler, transcript_original, transliteration_iast, translation_en, bharatshri_url, volume_ref)
WHERE s.slug = 'lepakshi-veerabhadra-temple'
ON CONFLICT (id) DO NOTHING;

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
    s.id,
    v.deity_primary,
    v.narrative_summary,
    v.manuscript_source,
    v.language,
    v.verification_tier
FROM sites s
CROSS JOIN (
    VALUES
        (
            '50000000-0000-4000-8000-000000000001',
            'Vīrabhadra (with Pāpanāśeśvara and Raghunātha shrines)',
            'Traditional Sthala Purana accounts associate the tortoise-shaped hillock (Kurmasaila) with Sage Agastya, who is said to have consecrated the Papanasesvara shrine to Shiva. Regional traditions link Lepakshi to the Skanda Purana epithet Lepakshya-Papanasanah, counting it among sacred Shaiva pilgrimage sites (kshetras).',
            'Regional Sthala Purana tradition; attributed conceptually to Skanda Purana',
            'Sanskrit / Telugu (regional transmission)',
            'Traditional Account'
        ),
        (
            '50000000-0000-4000-8000-000000000002',
            'Vīrabhadra & Śrī Rāma (local etymology)',
            'According to regional Ramayana lore, the wounded bird Jatayu fell here after attempting to rescue Sita from Ravana; arriving on the spot, Sri Rama reportedly said "Le Pakshi" (Telugu: "Rise, O bird"). A separate local legend tied to the unfinished Kalyana Mandapa tells that the patron Virupanna blinded himself against a temple wall after accusations of misusing imperial treasury funds.',
            'Local Telugu oral tradition (Sthala Mahatmya & regional folklore)',
            'Telugu',
            'Oral / Local Folklore'
        )
) AS v(id, deity_primary, narrative_summary, manuscript_source, language, verification_tier)
WHERE s.slug = 'lepakshi-veerabhadra-temple'
ON CONFLICT (id) DO NOTHING;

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
    s.id,
    v.corpus_type,
    v.text_name,
    v.canto_chapter_verse,
    v.relation_note
FROM sites s
CROSS JOIN (
    VALUES
        (
            '60000000-0000-4000-8000-000000000001',
            'Itihasa',
            'Vālmīki Rāmāyaṇa',
            'Araṇya Kāṇḍa, Sargas 67–68',
            'Canonical epic account of Rama discovering the mortally wounded Jatayu and performing his final rites. The Sanskrit epic does not name Lepakshi directly; the site identification derives from regional Telugu etymology ("Le Pakshi").'
        ),
        (
            '60000000-0000-4000-8000-000000000002',
            'Mahapurana',
            'Skanda Purāṇa',
            'Lepākṣya-Pāpanāśanaḥ (exact verse pending critical-edition check)',
            'Cited by regional Sthala Purana sources as recognizing Lepakshi among sacred Shaiva kshetras centered on Papanasesvara; critical-edition chapter and verse verification remains open.'
        )
) AS v(id, corpus_type, text_name, canto_chapter_verse, relation_note)
WHERE s.slug = 'lepakshi-veerabhadra-temple'
ON CONFLICT (id) DO NOTHING;

-- 7. RAG Chunks & Layer 3 Scholarly Correlations (links every citation to the site)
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
    s.id,
    v.layer_type,
    v.content_text,
    NULL,
    v.citation_id::uuid,
    v.metadata_jsonb::jsonb
FROM sites s
CROSS JOIN (
    VALUES
        (
            '70000000-0000-4000-8000-000000000001',
            'asi_and_epigraphy',
            'Robert Sewell (1882) documented the antiquarian remains and Vijayanagara temple complex at Lepakshi in Vol. I of Lists of the Antiquarian Remains in the Presidency of Madras.',
            '20000000-0000-4000-8000-000000000001',
            '{"layer": 1, "source_type": "pre_1966_survey"}'
        ),
        (
            '70000000-0000-4000-8000-000000000002',
            'asi_and_epigraphy',
            'ARIE 1912–13 Nos. 569 and 570 document Kannada and Sanskrit grants under Vijayanagara emperor Achyuta Deva Raya (c. 1534–1538 CE) naming Papavinasadeva, Raghunathadeva, and Viresvaradeva shrines and local patrons Virupanna and Virana-Nayaka.',
            '20000000-0000-4000-8000-000000000002',
            '{"layer": 1, "source_type": "epigraphy", "arie_numbers": ["569 of 1912", "570 of 1912"]}'
        ),
        (
            '70000000-0000-4000-8000-000000000003',
            'sthala_purana_and_vedic',
            'Valmiki Ramayana, Aranya Kanda Sargas 67–68, narrates Rama meeting the mortally wounded Jatayu after Sita''s abduction and performing his funeral rites.',
            '20000000-0000-4000-8000-000000000003',
            '{"layer": 2, "corpus": "Itihasa"}'
        ),
        (
            '70000000-0000-4000-8000-000000000004',
            'sthala_purana_and_vedic',
            'Regional Sthala Purana accounts cite a Skanda Purana reference to Lepakshya-Papanasanah as a sacred Shaiva kshetra on Kurmasaila associated with Sage Agastya; exact verse verification is pending.',
            '20000000-0000-4000-8000-000000000004',
            '{"layer": 2, "corpus": "Mahapurana", "verification_pending": true}'
        ),
        (
            '70000000-0000-4000-8000-000000000005',
            'asi_and_epigraphy',
            'Lepakshi Veerabhadra Temple is designated as ASI Centrally Protected Monument N-AP-8 (Amaravati Circle; Wikidata Q7918143). Metadata and deep-link only per Indian Copyright Act (1957) Sec. 28.',
            '20000000-0000-4000-8000-000000000005',
            '{"layer": 1, "asi_id": "N-AP-8", "wikidata_qid": "Q7918143", "metadata_only": true}'
        ),
        (
            '70000000-0000-4000-8000-000000000006',
            'correlation',
            'ARIE 1912–13 inscriptions (Nos. 569–570) confirm extensive Vijayanagara patronage under Achyuta Deva Raya (1533–1538 CE) by Virupanna and Virana-Nayaka, and records of Virupanna taper off around 1538 CE. However, the popular story that Virupanna blinded himself against the unfinished Kalyana Mandapa wall is absent from surviving inscriptions and remains strictly Layer 2 folklore.',
            '20000000-0000-4000-8000-000000000002',
            '{"layer": 3, "title": "Patronage Chronology vs. Virupanna Folklore", "relation": "partial_divergence"}'
        ),
        (
            '70000000-0000-4000-8000-000000000007',
            'correlation',
            'While the Valmiki Ramayana (Aranya Kanda, Sargas 67–68) preserves the narrative of Rama and the dying bird Jatayu, the epic does not name Lepakshi directly. The geographic association rests on regional Telugu Sthala Purana etymology ("Le Pakshi") rather than dated archaeological or epigraphical proof.',
            '20000000-0000-4000-8000-000000000003',
            '{"layer": 3, "title": "Ramayana Narrative vs. Regional Toponymy", "relation": "traditional_association"}'
        )
) AS v(id, layer_type, content_text, citation_id, metadata_jsonb)
WHERE s.slug = 'lepakshi-veerabhadra-temple'
ON CONFLICT (id) DO NOTHING;

COMMIT;
