import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { CitationExport, type CitationRecord } from '@/components/CitationExport';
import { StoryBeatStepper, type StoryBeat } from '@/components/StoryBeatStepper';

interface SitePageProps {
  params: Promise<{ slug: string }>;
}

interface SiteMeta {
  id: string;
  slug: string;
  name_en: string;
  name_local: string | null;
  asi_p1371_id: string | null;
  state: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
  protection_status: string | null;
  architectural_style: string | null;
}

interface AsiRecord {
  id: string;
  period_bce_ce: string;
  dynasty: string | null;
  excavation_summary: string;
  conservation_notes: string | null;
  verification_tier: string | null;
  copyright_status: string | null;
}

interface InscriptionRecord {
  id: string;
  script: string;
  language: string;
  date_ce: string | null;
  ruler: string | null;
  transcript_original: string | null;
  transliteration_iast: string;
  translation_en: string;
  bharatshri_url: string | null;
  volume_ref: string;
}

interface SthalaPuranaRecord {
  id: string;
  deity_primary: string;
  narrative_summary: string;
  manuscript_source: string | null;
  language: string | null;
  verification_tier: string | null;
}

interface VedicPuranicLinkRecord {
  id: string;
  corpus_type: string;
  text_name: string;
  canto_chapter_verse: string;
  relation_note: string | null;
}

interface CorrelationRecord {
  id: string;
  layer_type: string;
  content_text: string;
  citation_id: string | null;
  metadata: Record<string, unknown> | null;
}

interface VisualAssetRecord {
  id: string;
  asset_type: string;
  embed_url: string;
  license: string;
  is_ai_illustrative: boolean;
  caption: string;
}

interface SiteDetailResponse {
  site: SiteMeta;
  asi_and_epigraphy: {
    asi_records: AsiRecord[];
    inscriptions: InscriptionRecord[];
  };
  sthala_purana_and_vedic: {
    sthala_puranas: SthalaPuranaRecord[];
    vedic_puranic_links: VedicPuranicLinkRecord[];
  };
  correlations: CorrelationRecord[];
  citations: CitationRecord[];
  visual_assets?: VisualAssetRecord[];
}

type FetchSiteResult =
  | { status: 'ok'; data: SiteDetailResponse }
  | { status: 'not_found' }
  | { status: 'offline'; apiBase: string }
  | { status: 'error'; statusCode: number; detail: string };

const WIKIDATA_STUB_TIER = 'Wikidata P1371 (Pending ASI Verification)';

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function isSafeHttpUrl(url: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function formatCoordinates(latitude: number, longitude: number): string {
  const latDir = latitude >= 0 ? 'N' : 'S';
  const lonDir = longitude >= 0 ? 'E' : 'W';
  return `${Math.abs(latitude).toFixed(4)}° ${latDir}, ${Math.abs(longitude).toFixed(4)}° ${lonDir}`;
}

function buildOpenStreetMapUrl(latitude: number, longitude: number): string {
  const lat = latitude.toFixed(6);
  const lon = longitude.toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`;
}

function formatSlugTitle(slug: string): string {
  return slug.replace(/-/g, ' ');
}

function readMetadataString(
  metadata: Record<string, unknown> | null,
  key: string
): string | null {
  if (!metadata) return null;
  const value = metadata[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function buildStoryBeats(
  asiAndEpigraphy: SiteDetailResponse['asi_and_epigraphy'],
  sthalaPuranaAndVedic: SiteDetailResponse['sthala_purana_and_vedic'],
  correlations: CorrelationRecord[],
  citationMap: Map<string, CitationRecord>
): StoryBeat[] {
  const beats: StoryBeat[] = [];

  for (const rec of asiAndEpigraphy.asi_records) {
    beats.push({
      id: `asi-${rec.id}`,
      layer: 'Layer 1 · ASI & Epigraphy',
      title: rec.dynasty ? `${rec.period_bce_ce} · ${rec.dynasty}` : rec.period_bce_ce,
      summary: rec.excavation_summary,
      provenance:
        [rec.verification_tier, rec.copyright_status?.replace(/_/g, ' ')]
          .filter(Boolean)
          .join(' · ') || 'ASI record',
    });
  }

  for (const ins of asiAndEpigraphy.inscriptions) {
    beats.push({
      id: `ins-${ins.id}`,
      layer: 'Layer 1 · ASI & Epigraphy',
      title: ins.date_ce ? `${ins.volume_ref} (${ins.date_ce})` : ins.volume_ref,
      summary: ins.translation_en,
      provenance: [ins.volume_ref, `${ins.script} / ${ins.language}`, ins.ruler]
        .filter(Boolean)
        .join(' · '),
    });
  }

  for (const sp of sthalaPuranaAndVedic.sthala_puranas) {
    beats.push({
      id: `sp-${sp.id}`,
      layer: 'Layer 2 · Sthala Purana & Vedic',
      title: sp.deity_primary,
      summary: sp.narrative_summary,
      provenance:
        [sp.manuscript_source, sp.language, sp.verification_tier]
          .filter(Boolean)
          .join(' · ') || 'Sthala Purana record',
    });
  }

  for (const link of sthalaPuranaAndVedic.vedic_puranic_links) {
    beats.push({
      id: `vpl-${link.id}`,
      layer: 'Layer 2 · Sthala Purana & Vedic',
      title: `${link.text_name} (${link.corpus_type})`,
      summary: link.relation_note ?? link.canto_chapter_verse,
      provenance: `${link.text_name} · ${link.canto_chapter_verse}`,
    });
  }

  for (const corr of correlations) {
    const title = readMetadataString(corr.metadata, 'title') ?? 'Scholarly Correlation';
    const relation = readMetadataString(corr.metadata, 'relation');
    const linkedCitation = corr.citation_id
      ? citationMap.get(corr.citation_id)
      : undefined;
    const provenance = linkedCitation
      ? [
          linkedCitation.author_or_org,
          linkedCitation.publication_year !== null
            ? String(linkedCitation.publication_year)
            : null,
          linkedCitation.source_title,
        ]
          .filter(Boolean)
          .join(' · ')
      : 'Layer 3 correlation record';

    beats.push({
      id: `corr-${corr.id}`,
      layer: 'Layer 3 · Correlation',
      title: relation ? `${title} · ${relation.replace(/_/g, ' ')}` : title,
      summary: corr.content_text,
      provenance,
    });
  }

  return beats;
}

async function fetchSiteRecord(slug: string): Promise<FetchSiteResult> {
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(
    /\/+$/,
    ''
  );
  const endpoint = `${apiBase}/sites/${encodeURIComponent(slug)}`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
  } catch {
    return { status: 'offline', apiBase };
  }

  if (res.status === 404) {
    return { status: 'not_found' };
  }

  if (!res.ok) {
    let detail = 'Unexpected response from the Puranakosh API.';
    try {
      const payload = (await res.json()) as { detail?: unknown };
      if (typeof payload.detail === 'string' && payload.detail.trim()) {
        detail = payload.detail;
      }
    } catch {
      // Ignore non-JSON error bodies.
    }
    return { status: 'error', statusCode: res.status, detail };
  }

  try {
    const data = (await res.json()) as SiteDetailResponse;
    return { status: 'ok', data };
  } catch {
    return {
      status: 'error',
      statusCode: res.status,
      detail: 'API returned malformed JSON for this site record.',
    };
  }
}

function SiteHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string | null;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-400/20 pb-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-amber-300/80">
          Puranakosh · Split 3-Layer Record
        </p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-amber-200/80">{subtitle}</p>}
      </div>
      <Link
        href="/"
        className="shrink-0 rounded-full border border-amber-300/35 px-4 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-amber-400/10"
      >
        Back to Search
      </Link>
    </div>
  );
}


const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://staging.puranakosh.in').replace(/\/+$/, '');

function buildSiteJsonLd(data: SiteDetailResponse) {
  const { site, asi_and_epigraphy, sthala_purana_and_vedic, citations, visual_assets } = data;
  const hero = visual_assets?.find((a) => isSafeHttpUrl(a.embed_url));
  const summary =
    asi_and_epigraphy.asi_records[0]?.excavation_summary ||
    sthala_purana_and_vedic.sthala_puranas[0]?.narrative_summary ||
    `${site.name_en} in ${site.district}, ${site.state} — 3-layer Indian heritage record on Puranakosh.`;

  return {
    '@context': 'https://schema.org',
    '@type': 'LandmarksOrHistoricalBuildings',
    name: site.name_en,
    alternateName: site.name_local || undefined,
    description: summary,
    url: `${SITE_URL}/sites/${site.slug}`,
    identifier: site.asi_p1371_id || undefined,
    image: hero ? hero.embed_url : undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: site.district,
      addressRegion: site.state,
      addressCountry: 'IN',
    },
    geo:
      site.latitude !== null && site.longitude !== null
        ? {
            '@type': 'GeoCoordinates',
            latitude: site.latitude,
            longitude: site.longitude,
          }
        : undefined,
    citation: citations.slice(0, 10).map((c) => ({
      '@type': 'CreativeWork',
      name: c.source_title,
      author: c.author_or_org || undefined,
      datePublished: c.publication_year ? String(c.publication_year) : undefined,
      url: c.url || undefined,
    })),
  };
}

export async function generateMetadata({ params }: SitePageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = safeDecodeSlug(rawSlug);
  const result = await fetchSiteRecord(slug);

  if (result.status !== 'ok') {
    return {
      title: formatSlugTitle(slug),
      description: '3-layer Indian heritage and epigraphy record on Puranakosh.',
    };
  }

  const { site, asi_and_epigraphy, sthala_purana_and_vedic, visual_assets } = result.data;
  const description =
    asi_and_epigraphy.asi_records[0]?.excavation_summary ||
    sthala_purana_and_vedic.sthala_puranas[0]?.narrative_summary ||
    `${site.name_en} (${site.district}, ${site.state}) — ASI archaeology, epigraphy & Sthala Purana record.`;
  const hero = visual_assets?.find((a) => isSafeHttpUrl(a.embed_url));
  const canonical = `${SITE_URL}/sites/${site.slug}`;

  return {
    title: `${site.name_en} — ${site.state}`,
    description: description.slice(0, 160),
    alternates: { canonical },
    openGraph: {
      title: `${site.name_en} | Puranakosh`,
      description: description.slice(0, 160),
      url: canonical,
      type: 'article',
      images: hero ? [{ url: hero.embed_url, alt: hero.caption || site.name_en }] : undefined,
    },
  };
}

async function SiteEncyclopediaContent({ params }: SitePageProps) {
  const { slug: rawSlug } = await params;
  const slug = safeDecodeSlug(rawSlug);
  const result = await fetchSiteRecord(slug);

  if (result.status === 'not_found') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <SiteHeader title={formatSlugTitle(slug)} />
        <section className="rounded-2xl border border-amber-400/25 bg-slate-950/75 p-6">
          <span className="inline-block rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-medium text-amber-200">
            Unindexed Record (404)
          </span>
          <h2 className="mt-3 text-lg font-semibold">No verified record is indexed yet</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Puranakosh does not fabricate unverified entries. No database record was found for{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-amber-100">
              {slug}
            </code>
            .
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/sites/lepakshi-veerabhadra-temple"
              className="rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              Open Lepakshi Veerabhadra Temple
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/10"
            >
              Try Another Search
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (result.status === 'offline') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <SiteHeader title={formatSlugTitle(slug)} />
        <section className="rounded-2xl border border-rose-400/30 bg-slate-950/75 p-6">
          <span className="inline-block rounded-full bg-rose-500/15 px-3 py-0.5 text-xs font-medium text-rose-200">
            API Offline
          </span>
          <h2 className="mt-3 text-lg font-semibold">Unable to reach Puranakosh API</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Could not connect to{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-rose-100">
              {result.apiBase}
            </code>
            . Ensure the FastAPI service and PostgreSQL database are running, then refresh this page.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/80 p-3 text-xs text-slate-200">
            <code>uvicorn main:app --app-dir apps/api --reload --port 8000</code>
          </pre>
        </section>
      </div>
    );
  }

  if (result.status === 'error') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <SiteHeader title={formatSlugTitle(slug)} />
        <section className="rounded-2xl border border-rose-400/30 bg-slate-950/75 p-6">
          <span className="inline-block rounded-full bg-rose-500/15 px-3 py-0.5 text-xs font-medium text-rose-200">
            API Error ({result.statusCode})
          </span>
          <h2 className="mt-3 text-lg font-semibold">Could not load this record</h2>
          <p className="mt-2 text-sm text-slate-300">{result.detail}</p>
        </section>
      </div>
    );
  }

  const { site, asi_and_epigraphy, sthala_purana_and_vedic, correlations, citations, visual_assets = [] } =
    result.data;
  const hasDeepAsiRecord = asi_and_epigraphy.asi_records.some(
    (rec) => (rec.verification_tier ?? '').trim() !== WIKIDATA_STUB_TIER
  );
  const isRegistryStub =
    !hasDeepAsiRecord &&
    asi_and_epigraphy.inscriptions.length === 0 &&
    sthala_purana_and_vedic.sthala_puranas.length === 0 &&
    sthala_purana_and_vedic.vedic_puranic_links.length === 0 &&
    correlations.length === 0;
  const citationMap = new Map(citations.map((c) => [c.id, c]));
  const beats = isRegistryStub
    ? []
    : buildStoryBeats(
        asi_and_epigraphy,
        sthala_purana_and_vedic,
        correlations,
        citationMap
      );
  const hasCoordinates = site.latitude !== null && site.longitude !== null;
  const osmUrl =
    site.latitude !== null && site.longitude !== null
      ? buildOpenStreetMapUrl(site.latitude, site.longitude)
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildSiteJsonLd(result.data)) }}
      />
      <SiteHeader title={site.name_en} subtitle={site.name_local} />

      {visual_assets.length > 0 && (() => {
        const hero = visual_assets[0];
        const heroSafeUrl = isSafeHttpUrl(hero.embed_url) ? hero.embed_url : null;
        if (!heroSafeUrl) return null;
        return (
          <section
            aria-label="Heritage Photograph"
            className="overflow-hidden rounded-2xl border border-amber-300/20 bg-slate-950/70 shadow-xl"
          >
            <div className="relative aspect-[16/10] w-full bg-slate-900 sm:aspect-[21/9]">
              <img
                src={heroSafeUrl}
                alt={hero.caption || site.name_en}
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <span
                className={`absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                  hero.is_ai_illustrative
                    ? 'border-purple-300/40 bg-purple-950/80 text-purple-100'
                    : 'border-emerald-300/40 bg-slate-950/80 text-emerald-200'
                }`}
              >
                {hero.is_ai_illustrative ? 'AI Illustrative' : 'Real Heritage Photo'}
              </span>
            </div>
            <div className="flex flex-col gap-1.5 border-t border-white/10 px-4 py-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
              <p className="leading-relaxed">{hero.caption}</p>
              <div className="flex shrink-0 items-center gap-3 text-[11px] text-amber-200/90">
                <span>{hero.license}</span>
                <a
                  href={heroSafeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-amber-400/60 underline-offset-2 hover:text-amber-100"
                >
                  Full image ↗
                </a>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Core Site Metadata */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-200">
          {site.district}, {site.state}
        </span>
        {site.asi_p1371_id && (
          <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-sky-200">
            ASI ID: {site.asi_p1371_id}
          </span>
        )}
        {site.protection_status && (
          <span className="rounded-full border border-sky-400/25 bg-slate-900/70 px-3 py-1 text-slate-200">
            {site.protection_status.replace(/_/g, ' ')}
          </span>
        )}
        {site.architectural_style && (
          <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-amber-100">
            Style: {site.architectural_style}
          </span>
        )}
        {hasCoordinates && site.latitude !== null && site.longitude !== null && (
          <span className="rounded-full border border-white/15 bg-slate-900/70 px-3 py-1 font-mono text-[11px] text-slate-300">
            {formatCoordinates(site.latitude, site.longitude)}
          </span>
        )}
      </div>

      {/* Registry Stub Banner (Wikidata P1371 imports pending deep 3-layer research) */}
      {isRegistryStub && (
        <section
          aria-label="ASI Monument Registry Stub"
          className="space-y-5 rounded-2xl border border-amber-400/30 bg-slate-950/80 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 text-xs font-medium text-amber-200">
                CC0 Registry Metadata
              </span>
              <h2 className="text-lg font-semibold text-amber-50">
                ASI Monument Registry Stub
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
                Indexed from Wikidata P1371 (CC0). Deep ASI epigraphy, Sthala Purana, and Layer 3 correlation research are pending scholarly curation.
              </p>
            </div>
            <Link
              href="/explore?has_deep_records=true"
              className="shrink-0 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              Browse Full 3-Layer Archives
            </Link>
          </div>

          <dl className="grid gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-400">
                ASI P1371 ID
              </dt>
              <dd className="mt-1 font-mono text-sm font-medium text-sky-200">
                {site.asi_p1371_id ?? 'Pending'}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-400">
                Location
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-100">
                {site.district}, {site.state}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-400">
                Protection Status
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-100">
                {site.protection_status
                  ? site.protection_status.replace(/_/g, ' ')
                  : 'Unspecified'}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-400">
                Coordinates
              </dt>
              <dd className="mt-1 space-y-1">
                {site.latitude !== null && site.longitude !== null && osmUrl ? (
                  <>
                    <p className="font-mono text-xs text-slate-100">
                      {formatCoordinates(site.latitude, site.longitude)}
                    </p>
                    <a
                      href={osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
                    >
                      View on OpenStreetMap
                    </a>
                  </>
                ) : (
                  <p className="text-sm text-slate-400">Not recorded</p>
                )}
              </dd>
            </div>
          </dl>

          <p className="text-xs text-slate-400">
            Visual Story Mode is unavailable until deep Layer 1 and Layer 2 research records are curated for this monument.{' '}
            <Link
              href="/explore"
              className="text-amber-200 underline underline-offset-4 hover:text-amber-100"
            >
              Explore all indexed monuments
            </Link>
            .
          </p>
        </section>
      )}

      {/* Visual Story Mode (hidden for Wikidata metadata-only stub monuments) */}
      {!isRegistryStub && (
        <StoryBeatStepper
          siteName={site.name_en}
          heroImageUrl={visual_assets[0]?.embed_url ?? null}
          heroCaption={visual_assets[0]?.caption ?? null}
          latitude={site.latitude}
          longitude={site.longitude}
          beats={beats}
        />
      )}

      {/* Strict Split: Layer 1 (Empirical) vs Layer 2 (Traditional) */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Layer 1 */}
        <article className="space-y-4 rounded-2xl border border-sky-400/25 bg-slate-950/75 p-6">
          <div>
            <span className="inline-block rounded-full bg-sky-500/15 px-3 py-0.5 text-xs font-medium text-sky-200">
              Layer 1 · ASI &amp; Epigraphy
            </span>
            <h2 className="mt-3 text-lg font-semibold">
              Archaeological &amp; Inscriptional Evidence
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Empirical surveys, architectural chronology, and epigraphical records kept strictly separate from traditional lore.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-300/90">
              ASI &amp; Survey Records ({asi_and_epigraphy.asi_records.length})
            </h3>
            {asi_and_epigraphy.asi_records.length === 0 ? (
              <p className="text-xs text-slate-400">No ASI survey records indexed yet.</p>
            ) : (
              asi_and_epigraphy.asi_records.map((rec) => (
                <div
                  key={rec.id}
                  className="space-y-2 rounded-xl border border-sky-400/15 bg-slate-900/60 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-100">{rec.period_bce_ce}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {rec.verification_tier && (
                        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-200">
                          {rec.verification_tier}
                        </span>
                      )}
                      {rec.copyright_status && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">
                          {rec.copyright_status.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                  </div>
                  {rec.dynasty && (
                    <p className="text-xs text-sky-200/80">Dynasty: {rec.dynasty}</p>
                  )}
                  <p className="text-slate-200">{rec.excavation_summary}</p>
                  {rec.conservation_notes && (
                    <p className="text-xs text-slate-400">{rec.conservation_notes}</p>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-sky-400/15 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-300/90">
              Inscriptions ({asi_and_epigraphy.inscriptions.length})
            </h3>
            {asi_and_epigraphy.inscriptions.length === 0 ? (
              <p className="text-xs text-slate-400">No inscriptions indexed yet.</p>
            ) : (
              asi_and_epigraphy.inscriptions.map((ins) => (
                <div
                  key={ins.id}
                  className="space-y-2 rounded-xl border border-sky-400/15 bg-slate-900/60 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-100">{ins.volume_ref}</span>
                    {ins.date_ce && (
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-200">
                        {ins.date_ce}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    Script: {ins.script} · Language: {ins.language}
                    {ins.ruler ? ` · Ruler: ${ins.ruler}` : ''}
                  </p>
                  <p className="text-slate-200">{ins.translation_en}</p>
                  <p className="text-xs italic text-slate-400">{ins.transliteration_iast}</p>
                  {ins.transcript_original && (
                    <p className="rounded-lg bg-slate-950/70 p-2 text-xs text-slate-300">
                      {ins.transcript_original}
                    </p>
                  )}
                  {isSafeHttpUrl(ins.bharatshri_url) && (
                    <a
                      href={ins.bharatshri_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs text-sky-300 underline underline-offset-4 hover:text-sky-200"
                    >
                      View BharatSHRI Record
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </article>

        {/* Layer 2 */}
        <article className="space-y-4 rounded-2xl border border-amber-400/25 bg-slate-950/75 p-6">
          <div>
            <span className="inline-block rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-medium text-amber-200">
              Layer 2 · Sthala Purana &amp; Vedic
            </span>
            <h2 className="mt-3 text-lg font-semibold">Traditional &amp; Manuscript Accounts</h2>
            <p className="mt-1 text-xs text-slate-400">
              Sthala Puranas, oral traditions, and Vedic/Itihasa/Puranic corpus links attributed strictly to traditional sources.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-amber-300/90">
              Sthala Purana Accounts ({sthala_purana_and_vedic.sthala_puranas.length})
            </h3>
            {sthala_purana_and_vedic.sthala_puranas.length === 0 ? (
              <p className="text-xs text-slate-400">No Sthala Purana accounts indexed yet.</p>
            ) : (
              sthala_purana_and_vedic.sthala_puranas.map((sp) => (
                <div
                  key={sp.id}
                  className="space-y-2 rounded-xl border border-amber-400/15 bg-slate-900/60 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-100">{sp.deity_primary}</span>
                    {sp.verification_tier && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200">
                        {sp.verification_tier}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-200">{sp.narrative_summary}</p>
                  <p className="text-xs text-slate-400">
                    {sp.manuscript_source ? `Source: ${sp.manuscript_source}` : 'Source pending'}
                    {sp.language ? ` · Language: ${sp.language}` : ''}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-amber-400/15 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-amber-300/90">
              Vedic, Puranic &amp; Itihasa Links ({sthala_purana_and_vedic.vedic_puranic_links.length})
            </h3>
            {sthala_purana_and_vedic.vedic_puranic_links.length === 0 ? (
              <p className="text-xs text-slate-400">No Vedic or Puranic links indexed yet.</p>
            ) : (
              sthala_purana_and_vedic.vedic_puranic_links.map((link) => (
                <div
                  key={link.id}
                  className="space-y-1.5 rounded-xl border border-amber-400/15 bg-slate-900/60 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-100">{link.text_name}</span>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200">
                      {link.corpus_type}
                    </span>
                  </div>
                  <p className="text-xs text-amber-200/80">{link.canto_chapter_verse}</p>
                  {link.relation_note && (
                    <p className="text-slate-300">{link.relation_note}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </article>
      </section>

      {/* Layer 3: Scholarly Correlations & Citations */}
      <section className="space-y-5 rounded-2xl border border-emerald-400/25 bg-slate-950/70 p-6">
        <div>
          <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-medium text-emerald-200">
            Layer 3 · Scholarly Correlations &amp; Citations
          </span>
          <h2 className="mt-3 text-lg font-semibold">
            Cross-Layer Analysis, Divergences &amp; Source Registry
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Explicitly marks where empirical evidence aligns with or diverges from traditional lore. All sources carry Indian Copyright Act (1957) Sec. 28 status.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-emerald-300/90">
            Correlations &amp; Divergences ({correlations.length})
          </h3>
          {correlations.length === 0 ? (
            <p className="text-xs text-slate-400">No scholarly correlation notes indexed yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {correlations.map((corr) => {
                const title = readMetadataString(corr.metadata, 'title');
                const relation = readMetadataString(corr.metadata, 'relation');
                const linkedCitation = corr.citation_id
                  ? citationMap.get(corr.citation_id)
                  : undefined;

                return (
                  <div
                    key={corr.id}
                    className="space-y-2 rounded-xl border border-emerald-400/15 bg-slate-900/60 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-100">
                        {title ?? 'Scholarly Correlation'}
                      </span>
                      {relation && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
                          {relation.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-200">{corr.content_text}</p>
                    {linkedCitation && (
                      <p className="text-xs text-slate-400">
                        Source: {linkedCitation.author_or_org}
                        {linkedCitation.publication_year !== null
                          ? ` (${linkedCitation.publication_year})`
                          : ''}
                        {' — '}
                        {linkedCitation.source_title}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-200">
            Verified Citations ({citations.length})
          </h3>
          {citations.length === 0 ? (
            <p className="text-xs text-slate-400">No citation rows linked to this site yet.</p>
          ) : (
            <ol className="space-y-2.5 text-sm">
              {citations.map((c, idx) => (
                <li
                  key={c.id}
                  className="rounded-xl border border-white/10 bg-slate-900/50 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium text-amber-50">
                      <span className="mr-2 text-xs text-slate-400">[{idx + 1}]</span>
                      {c.source_title}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        c.is_public_domain
                          ? 'bg-emerald-500/15 text-emerald-200'
                          : 'bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {c.is_public_domain
                        ? 'Public Domain · Sec. 28'
                        : 'Metadata Only · Sec. 28'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {c.author_or_org}
                    {c.publication_year !== null ? ` · ${c.publication_year}` : ''}
                    {c.volume_page ? ` · ${c.volume_page}` : ''}
                  </p>
                  {c.copyright_act_sec_28_note && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {c.copyright_act_sec_28_note}
                    </p>
                  )}
                  {isSafeHttpUrl(c.url) && (
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-xs text-amber-300 underline underline-offset-4 hover:text-amber-200"
                    >
                      Open External Reference
                    </a>
                  )}
                </li>
              ))}
            </ol>
          )}

          <CitationExport siteSlug={site.slug} citations={citations} />
        </div>
      </section>

      <footer className="pb-4 text-center text-[11px] text-slate-400">
        Independent non-profit open archive · Not an official ASI portal · Indian Copyright Act (1957) Sec. 28 compliant
      </footer>
    </div>
  );
}

function SiteEncyclopediaFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
      <div className="h-16 rounded-2xl border border-amber-400/20 bg-slate-950/60" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-56 rounded-2xl border border-sky-400/20 bg-slate-950/60" />
        <div className="h-56 rounded-2xl border border-amber-400/20 bg-slate-950/60" />
      </div>
      <div className="h-44 rounded-2xl border border-emerald-400/20 bg-slate-950/60" />
    </div>
  );
}

export default function SiteEncyclopediaPage({ params }: SitePageProps) {
  return (
    <main className="min-h-screen bg-[#070b1a] px-4 py-8 text-amber-50 sm:px-8">
      <Suspense fallback={<SiteEncyclopediaFallback />}>
        <SiteEncyclopediaContent params={params} />
      </Suspense>
    </main>
  );
}
