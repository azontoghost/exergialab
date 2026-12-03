import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, Globe, Share2, X } from 'lucide-react';
import {
  buildBibtexCitation,
  buildCountryScorecardSvg,
  buildScorecardEmbedHtml,
  downloadPng300Dpi,
  downloadSvgString,
} from '../engine/publicationExport';
import { buildLiveEmbedIframeUrl } from '../engine/urlState';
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

type EmbedTab = 'iframe' | 'social' | 'static';

export function ScorecardEmbedModal({
  isOpen,
  onClose,
  result,
  mcSummary,
  params,
  shareUrl,
}: ScorecardEmbedModalProps) {
  const [activeTab, setActiveTab] = useState<EmbedTab>('iframe');
  const [copiedMode, setCopiedMode] = useState<'iframe' | 'social' | 'embed' | 'bibtex' | null>(null);
  const dialogRef = useAccessibleModal(isOpen && Boolean(result), onClose);

  const scorecardSvg = useMemo(
    () => (result ? buildCountryScorecardSvg(result, mcSummary, params) : ''),
    [result, mcSummary, params]
  );

  const embedHtml = useMemo(
    () => (result ? buildScorecardEmbedHtml(result, mcSummary, params, shareUrl) : ''),
    [result, mcSummary, params, shareUrl]
  );

  const iframeUrl = useMemo(
    () => (result ? buildLiveEmbedIframeUrl(result.iso3, params.shockScenario) : ''),
    [result, params.shockScenario]
  );

  const iframeSnippet = useMemo(() => {
    if (!result) return '';
    return `<iframe src="${iframeUrl}" title="ExergiaLab Live Scorecard — ${result.name} (${result.iso3})" width="100%" height="360" style="max-width:560px;border:0;border-radius:10px;overflow:hidden;" loading="lazy"></iframe>`;
  }, [result, iframeUrl]);

  const countryOgShareUrl = useMemo(() => {
    if (typeof window === 'undefined' || !result) return shareUrl;
    return `${window.location.origin}/country/${encodeURIComponent(result.iso3)}?s=${encodeURIComponent(params.shockScenario)}`;
  }, [result, params.shockScenario, shareUrl]);

  const ogImageUrl = useMemo(() => {
    if (typeof window === 'undefined' || !result) return '';
    return `${window.location.origin}/og/${encodeURIComponent(result.iso3)}.svg?scenario=${encodeURIComponent(params.shockScenario)}`;
  }, [result, params.shockScenario]);

  const bibtex = useMemo(() => buildBibtexCitation(params), [params]);

  if (!isOpen || !result) return null;

  const copyText = async (text: string, mode: 'iframe' | 'social' | 'embed' | 'bibtex') => {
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
              Share &amp; Embed Scorecard — {result.name} ({result.iso3})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Live interactive iframes with Zenodo DOI attribution, OpenGraph social cards, and publication SVG/PNG downloads.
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

        {/* Mode Switcher */}
        <div role="tablist" aria-label="Scorecard distribution format" className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
          {(
            [
              ['iframe', 'Live Interactive Iframe'],
              ['social', 'Social OG Card (/country/:iso)'],
              ['static', 'Static SVG / HTML / BibTeX'],
            ] as const
          ).map(([tabId, lbl]) => (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              onClick={() => setActiveTab(tabId)}
              className={`flex-1 py-1.5 px-2.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tabId ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {activeTab === 'iframe' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-semibold text-slate-800">Responsive Journalist &amp; Think-Tank Widget</span>
                <span className="font-mono">Includes live scenario dropdown + Zenodo DOI</span>
              </div>
              <div className="flex justify-center">
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(scorecardSvg)}`}
                  alt={`${result.name} Live Scorecard Preview`}
                  className="max-w-full h-auto rounded shadow-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Responsive &lt;iframe&gt; Embed Code</span>
                <button
                  type="button"
                  onClick={() => copyText(iframeSnippet, 'iframe')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                >
                  {copiedMode === 'iframe' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                  <span>{copiedMode === 'iframe' ? 'Iframe Copied' : 'Copy Iframe Snippet'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-950 text-slate-200 rounded-md text-[11px] font-mono overflow-x-auto">
                <code>{iframeSnippet}</code>
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'social' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Globe className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                <span>Server-Rendered OpenGraph Card Preview (X, LinkedIn, Substack, Bluesky)</span>
              </div>
              {ogImageUrl && (
                <img
                  src={ogImageUrl}
                  alt={`OpenGraph social preview card for ${result.name}`}
                  className="w-full h-auto rounded border border-slate-200 bg-slate-900"
                />
              )}
              <div className="text-[11px] font-mono text-slate-600 break-all bg-white border border-slate-200 rounded px-2.5 py-1.5">
                {countryOgShareUrl}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(countryOgShareUrl, 'social')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                {copiedMode === 'social' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedMode === 'social' ? 'Social Link Copied' : 'Copy Shareable Country URL'}</span>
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
          </div>
        )}

        {activeTab === 'static' && (
          <div className="space-y-4">
            <div className="flex justify-center bg-slate-50 border border-slate-200 rounded-md p-4">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(scorecardSvg)}`}
                alt={`${result.name} Energy Transition Scorecard`}
                className="max-w-full h-auto rounded shadow-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(embedHtml, 'embed')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                {copiedMode === 'embed' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                <span>{copiedMode === 'embed' ? 'Embed HTML Copied' : 'Copy Static HTML'}</span>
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

            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-700">Standalone HTML Embed Snippet</div>
              <pre className="p-3 bg-slate-950 text-slate-200 rounded-md text-[11px] font-mono overflow-x-auto max-h-32">
                <code>{embedHtml}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
