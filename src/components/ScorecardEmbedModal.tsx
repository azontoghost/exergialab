import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, X } from 'lucide-react';
import {
  buildBibtexCitation,
  buildCountryScorecardSvg,
  buildScorecardEmbedHtml,
  downloadPng300Dpi,
  downloadSvgString,
} from '../engine/publicationExport';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';

interface ScorecardEmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: ComputedCountryResult | undefined;
  mcSummary: MonteCarloCountrySummary | undefined;
  params: ModelParameters;
  shareUrl: string;
}

export function ScorecardEmbedModal({
  isOpen,
  onClose,
  result,
  mcSummary,
  params,
  shareUrl,
}: ScorecardEmbedModalProps) {
  const [copiedMode, setCopiedMode] = useState<'embed' | 'bibtex' | null>(null);
  const dialogRef = useAccessibleModal(isOpen && Boolean(result), onClose);

  const scorecardSvg = useMemo(
    () => (result ? buildCountryScorecardSvg(result, mcSummary, params) : ''),
    [result, mcSummary, params]
  );

  const embedHtml = useMemo(
    () => (result ? buildScorecardEmbedHtml(result, mcSummary, params, shareUrl) : ''),
    [result, mcSummary, params, shareUrl]
  );

  const bibtex = useMemo(() => buildBibtexCitation(params), [params]);

  if (!isOpen || !result) return null;

  const copyText = async (text: string, mode: 'embed' | 'bibtex') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      setCopiedMode(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scorecard-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-5 shadow-lg max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 id="scorecard-modal-title" className="text-base font-bold text-slate-950">
              Country Transition Scorecard Embed — {result.name} ({result.iso3})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Lightweight, self-contained SVG/HTML card for policy briefs, Substack posts, think tanks, and press citations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scorecard modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live Rendered Scorecard Preview (safe data URI img) */}
        <div className="flex justify-center bg-slate-50 border border-slate-200 rounded-md p-4">
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(scorecardSvg)}`}
            alt={`${result.name} Energy Transition Scorecard`}
            className="max-w-full h-auto rounded shadow-xs"
          />
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText(embedHtml, 'embed')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
          >
            {copiedMode === 'embed' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            <span>{copiedMode === 'embed' ? 'Embed HTML Copied' : 'Copy Embed HTML'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadSvgString(`exergialab_scorecard_${result.iso3}_${params.shockScenario}.svg`, scorecardSvg)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download SVG</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadPng300Dpi(`exergialab_scorecard_${result.iso3}_300dpi.png`, scorecardSvg)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download 300-DPI PNG</span>
          </button>

          <button
            type="button"
            onClick={() => copyText(bibtex, 'bibtex')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
          >
            {copiedMode === 'bibtex' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMode === 'bibtex' ? 'BibTeX Copied' : 'Copy BibTeX'}</span>
          </button>
        </div>

        {/* Read-only Embed Code Preview */}
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-700">Standalone HTML Embed Snippet</div>
          <pre className="p-3 bg-slate-950 text-slate-200 rounded-md text-[11px] font-mono overflow-x-auto max-h-36">
            <code>{embedHtml}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
