import { Suspense } from 'react';
import Link from 'next/link';

interface SitePageProps {
  params: Promise<{ slug: string }>;
}

async function SiteEncyclopediaContent({ params }: SitePageProps) {
  const { slug } = await params;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-400/20 pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-amber-300/80">
            Puranakosh · Split 3-Layer Record
          </p>
          <h1 className="mt-1 text-2xl font-semibold capitalize sm:text-3xl">
            {slug.replace(/-/g, ' ')}
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-full border border-amber-300/35 px-4 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/10"
        >
          Back to Search
        </Link>
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-sky-400/25 bg-slate-950/70 p-6">
          <span className="inline-block rounded-full bg-sky-500/15 px-3 py-0.5 text-xs font-medium text-sky-200">
            Layer 1 · ASI &amp; Epigraphy
          </span>
          <h2 className="mt-3 text-lg font-semibold">Archaeological &amp; Inscriptional Evidence</h2>
          <p className="mt-2 text-sm text-slate-300">
            Awaiting seeded records from <code>sites</code>, <code>asi_records</code>, and{' '}
            <code>inscriptions</code> via FastAPI (<code>GET /sites/{'{slug}'}</code>).
          </p>
        </article>

        <article className="rounded-2xl border border-amber-400/25 bg-slate-950/70 p-6">
          <span className="inline-block rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-medium text-amber-200">
            Layer 2 · Sthala Purana &amp; Vedic
          </span>
          <h2 className="mt-3 text-lg font-semibold">Traditional &amp; Manuscript Accounts</h2>
          <p className="mt-2 text-sm text-slate-300">
            Awaiting seeded records from <code>sthala_puranas</code> and{' '}
            <code>vedic_puranic_links</code> with strict source citations.
          </p>
        </article>
      </section>

      <section className="rounded-2xl border border-white/15 bg-slate-950/60 p-6">
        <span className="inline-block rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-slate-200">
          Layer 3 · Scholarly Correlations &amp; Citations
        </span>
        <p className="mt-2 text-sm text-slate-300">
          BibTeX and APA exports will render here once <code>citations</code> rows are linked to this site.
        </p>
      </section>
    </div>
  );
}

function SiteEncyclopediaFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
      <div className="h-16 rounded-2xl border border-amber-400/20 bg-slate-950/60" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-44 rounded-2xl border border-sky-400/20 bg-slate-950/60" />
        <div className="h-44 rounded-2xl border border-amber-400/20 bg-slate-950/60" />
      </div>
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
