'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

export interface CitationRecord {
  id: string;
  source_title: string;
  author_or_org: string;
  publication_year: number | null;
  volume_page: string | null;
  url: string | null;
  is_public_domain: boolean;
  copyright_status?: string;
  copyright_act_sec_28_note?: string;
}

interface CitationExportProps {
  siteSlug: string;
  citations: CitationRecord[];
}

type ExportFormat = 'bibtex' | 'apa';

function makeBibtexKey(siteSlug: string, citation: CitationRecord, index: number): string {
  const prefix =
    siteSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'puranakosh';
  const year = citation.publication_year ?? 'nd';
  return `${prefix}_${year}_${index + 1}`;
}

function escapeBibtex(value: string): string {
  return value.replace(/[\\{}&%$#_]/g, (char) =>
    char === '\\' ? '\\textbackslash{}' : `\\${char}`
  );
}

function formatBibTeX(siteSlug: string, citations: CitationRecord[]): string {
  return citations
    .map((c, idx) => {
      const key = makeBibtexKey(siteSlug, c, idx);
      const sec28Note = c.is_public_domain
        ? 'Indian Copyright Act (1957) Sec. 28: Public domain (pre-1966 / ancient source)'
        : 'Indian Copyright Act (1957) Sec. 28: Metadata & deep-link only';
      const noteParts = [c.volume_page, sec28Note].filter(Boolean).join('. ');
      const lines = [
        `@misc{${key},`,
        `  author = {${escapeBibtex(c.author_or_org)}},`,
        `  title = {${escapeBibtex(c.source_title)}},`,
      ];
      if (c.publication_year !== null) {
        lines.push(`  year = {${c.publication_year}},`);
      }
      if (c.url) {
        lines.push(`  howpublished = {\\url{${c.url}}},`);
      }
      lines.push(`  note = {${escapeBibtex(noteParts)}}`);
      lines.push('}');
      return lines.join('\n');
    })
    .join('\n\n');
}

function formatAPA(citations: CitationRecord[]): string {
  return citations
    .map((c) => {
      const year = c.publication_year !== null ? String(c.publication_year) : 'n.d.';
      const sec28Tag = c.is_public_domain
        ? '[Public domain; Indian Copyright Act 1957 Sec. 28]'
        : '[Metadata & deep-link only; Indian Copyright Act 1957 Sec. 28]';
      const parts = [
        `${c.author_or_org.replace(/\.+$/, '')}.`,
        `(${year}).`,
        `${c.source_title.replace(/\.+$/, '')}.`,
      ];
      if (c.volume_page) {
        parts.push(`${c.volume_page.replace(/\.+$/, '')}.`);
      }
      parts.push(sec28Tag);
      if (c.url) {
        parts.push(c.url);
      }
      return parts.join(' ');
    })
    .join('\n\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function downloadText(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function CitationExport({ siteSlug, citations }: CitationExportProps) {
  const [activeFormat, setActiveFormat] = useState<ExportFormat>('bibtex');
  const [copiedFormat, setCopiedFormat] = useState<ExportFormat | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const resetTimerRef = useRef<number | null>(null);

  const bibtexText = useMemo(
    () => formatBibTeX(siteSlug, citations),
    [siteSlug, citations]
  );
  const apaText = useMemo(() => formatAPA(citations), [citations]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  if (citations.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-3 text-xs text-slate-400">
        No citations indexed yet for BibTeX or APA export.
      </div>
    );
  }

  const handleCopy = async (format: ExportFormat) => {
    const content = format === 'bibtex' ? bibtexText : apaText;
    const ok = await copyText(content);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    if (ok) {
      setCopiedFormat(format);
      setStatusMessage(
        `${format === 'bibtex' ? 'BibTeX' : 'APA'} citations copied to clipboard.`
      );
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setCopiedFormat(null);
      }, 2000);
    } else {
      setStatusMessage('Clipboard unavailable. Use the download button instead.');
    }
  };

  const handleDownload = (format: ExportFormat) => {
    const safeSlug =
      siteSlug.replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '') || 'puranakosh';
    if (format === 'bibtex') {
      downloadText(
        `${safeSlug}-citations.bib`,
        `${bibtexText}\n`,
        'application/x-bibtex;charset=utf-8'
      );
      setStatusMessage(`Downloaded ${safeSlug}-citations.bib.`);
    } else {
      downloadText(
        `${safeSlug}-citations-apa.txt`,
        `${apaText}\n`,
        'text/plain;charset=utf-8'
      );
      setStatusMessage(`Downloaded ${safeSlug}-citations-apa.txt.`);
    }
  };

  const previewText = activeFormat === 'bibtex' ? bibtexText : apaText;

  return (
    <div className="mt-5 rounded-xl border border-white/15 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" role="group" aria-label="Citation preview format">
          <span className="text-xs font-medium text-slate-300">Export Format:</span>
          <button
            type="button"
            aria-pressed={activeFormat === 'bibtex'}
            onClick={() => setActiveFormat('bibtex')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              activeFormat === 'bibtex'
                ? 'border-amber-400/70 bg-amber-400/20 text-amber-100'
                : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
            }`}
          >
            BibTeX
          </button>
          <button
            type="button"
            aria-pressed={activeFormat === 'apa'}
            onClick={() => setActiveFormat('apa')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              activeFormat === 'apa'
                ? 'border-amber-400/70 bg-amber-400/20 text-amber-100'
                : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
            }`}
          >
            APA
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy('bibtex')}
            aria-label="Copy BibTeX citations"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-amber-50 transition hover:bg-white/10"
          >
            {copiedFormat === 'bibtex' ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy BibTeX
          </button>
          <button
            type="button"
            onClick={() => handleDownload('bibtex')}
            aria-label="Download BibTeX file"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-amber-50 transition hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            .bib
          </button>
          <button
            type="button"
            onClick={() => void handleCopy('apa')}
            aria-label="Copy APA citations"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-amber-50 transition hover:bg-white/10"
          >
            {copiedFormat === 'apa' ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy APA
          </button>
          <button
            type="button"
            onClick={() => handleDownload('apa')}
            aria-label="Download APA file"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-amber-50 transition hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            .txt
          </button>
        </div>
      </div>

      <pre className="mt-3 max-h-64 overflow-x-auto overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-white/10 bg-slate-950/80 p-3 text-xs leading-relaxed text-slate-200">
        <code>{previewText}</code>
      </pre>

      <p className="mt-2 min-h-4 text-[11px] text-emerald-200" aria-live="polite">
        {statusMessage}
      </p>
    </div>
  );
}
