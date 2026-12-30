'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Scale, Send, ShieldCheck } from 'lucide-react';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://api-staging.puranakosh.in'
).replace(/\/+$/, '');

export default function AboutLegalPage() {
  const [siteSlug, setSiteSlug] = useState('');
  const [field, setField] = useState('Attribution / Layer Classification');
  const [notes, setNotes] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;
    setSubmitted(true);
  };

  return (
    <main className="min-h-screen bg-[#070b1a] px-4 py-8 text-amber-50 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-amber-100 hover:border-amber-300/40"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Search
          </Link>
          <div className="flex gap-2 text-xs">
            <Link href="/explore" className="rounded-xl border border-white/15 px-3 py-2 text-slate-200 hover:border-amber-300/40">
              Archive
            </Link>
            <Link href="/map" className="rounded-xl border border-white/15 px-3 py-2 text-slate-200 hover:border-amber-300/40">
              Atlas
            </Link>
          </div>
        </div>

        <header className="rounded-2xl border border-amber-300/25 bg-slate-950/85 p-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
            Non-Profit Heritage Charter · T-23
          </p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
            Legal Disclaimer, Attribution &amp; Open Research API
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Puranakosh is an open, non-profit Indian heritage encyclopedia separating verified
            archaeological records (Layer 1) from textual, *sthala purana*, *kavya*, *rishi*,
            *peethadhipathi*, and sampradaya traditions (Layers 2–3).
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
            <div className="flex items-center gap-2 text-amber-300">
              <Scale className="h-4 w-4" />
              <h2 className="text-sm font-semibold">Copyright &amp; Sec. 28 Policy</h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>• Pre-1966 epigraphy and archival volumes (≤ 1965) follow Indian Copyright Act (1957) Sec. 28 public-domain guidelines where verified.</li>
              <li>• Heritage photographs use Wikidata P18 / Wikimedia Commons CC or public-domain sources with per-item attribution.</li>
              <li>• Post-1965 portals, living *matha* publications, and contemporary translations are deep-linked or cited—never mirrored in full.</li>
            </ul>
          </article>

          <article className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
            <div className="flex items-center gap-2 text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <h2 className="text-sm font-semibold">3-Layer Epistemic Guardrail</h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>• <strong>Layer 1:</strong> ASI monument records, inscriptions, and excavated stratigraphy.</li>
              <li>• <strong>Layer 2:</strong> Sthala Puranas, Itihasa/Gita, *kavulu*, *rishis*, *peethadhipathis*, yoga, and Aghora/Tantric lineages.</li>
              <li>• <strong>Layer 3:</strong> Scholarly correlations and cross-references with explicit verification tiers.</li>
            </ul>
          </article>
        </section>

        <section className="rounded-2xl border border-amber-300/20 bg-slate-950/80 p-6">
          <div className="flex items-center gap-2 text-amber-200">
            <BookOpen className="h-4 w-4" />
            <h2 className="text-base font-semibold">Open Research API Endpoints</h2>
          </div>
          <div className="mt-3 space-y-2 font-mono text-xs text-slate-200">
            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3">
              GET {API_BASE}/sites/nearby?lat=17.45&amp;lon=78.48&amp;radius_km=150&amp;limit=15
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3">
              GET {API_BASE}/rag/search?q=ramappa+kakatiya&amp;limit=5
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3">
              GET {API_BASE}/citations/public-domain?q=Epigraphia+Indica&amp;limit=25
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/15 bg-slate-950/85 p-6">
          <h2 className="text-base font-semibold text-white">Scholar Correction &amp; Takedown Notice</h2>
          <p className="mt-1 text-xs text-slate-400">
            Report an inscription reading, coordinate mismatch, layer misclassification, or rights issue.
          </p>

          {submitted ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/40 p-4 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Correction note staged locally for review. For formal archival/takedown requests, include your citation and attach to your staging review queue.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={siteSlug}
                  onChange={(e) => setSiteSlug(e.target.value)}
                  placeholder="Monument slug (e.g. lepakshi-veerabhadra-temple)"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-white outline-none focus:border-amber-400"
                />
                <select
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-white outline-none focus:border-amber-400"
                >
                  <option>Attribution / Layer Classification</option>
                  <option>Epigraphy / Translation Accuracy</option>
                  <option>GPS Coordinates / ASI ID</option>
                  <option>Copyright / Sec. 28 Review</option>
                </select>
              </div>
              <input
                type="text"
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
                placeholder="Primary source reference (e.g. Epigraphia Indica Vol., Archive URL)"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-white outline-none focus:border-amber-400"
              />
              <textarea
                rows={3}
                required
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe the correction or attribution detail..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 p-3 text-xs text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Send className="h-4 w-4" />
                Submit Correction Note
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
