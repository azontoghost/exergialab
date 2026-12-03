import { useMemo, useState } from 'react';
import { Check, Copy, Download, GitCompare, Link2, X } from 'lucide-react';
import { downloadPng300Dpi, downloadSvgString } from '../engine/publicationExport';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type { ComputedCountryResult, ModelParameters } from '../types/energy';

interface CompareCountriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  results: ComputedCountryResult[];
  params: ModelParameters;
  isoA: string;
  isoB: string;
  onChangeIsoA: (iso: string) => void;
  onChangeIsoB: (iso: string) => void;
}

function xmlEsc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildH2HComparisonSvg(
  a: ComputedCountryResult,
  b: ComputedCountryResult,
  params: ModelParameters
): string {
  const pillars = [
    { label: 'Fossil Security (S_fos)', va: a.sFossil, vb: b.sFossil },
    { label: 'Mineral Security (S_min)', va: a.sMineral, vb: b.sMineral },
    { label: 'Grid Flexibility (S_flex)', va: a.sFlex, vb: b.sFlex },
    { label: 'Planetary Safe (E_safe)', va: a.eSafe, vb: b.eSafe },
    { label: 'Energy Justice (J_just)', va: a.jJust, vb: b.jJust },
    { label: 'True-Cost Eff. (T_tca)', va: a.tTca, vb: b.tTca },
  ];

  const rowsSvg = pillars
    .map((p, idx) => {
      const y = 178 + idx * 32;
      const wA = Math.round(Math.max(0.02, Math.min(1, p.va)) * 180);
      const wB = Math.round(Math.max(0.02, Math.min(1, p.vb)) * 180);
      const diff = (p.va - p.vb) * 100;
      const diffTxt = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`;
      return `
        <text x="340" y="${y + 12}" text-anchor="middle" font-family="Public Sans, system-ui, sans-serif" font-size="11" fill="#334155" font-weight="600">${xmlEsc(p.label)}</text>
        <rect x="${240 - wA}" y="${y + 2}" width="${wA}" height="12" rx="2" fill="#1d4e89" />
        <text x="${234 - wA}" y="${y + 12}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#0f172a" font-weight="600">${p.va.toFixed(2)}</text>
        <rect x="440" y="${y + 2}" width="${wB}" height="12" rx="2" fill="#0f766e" />
        <text x="${446 + wB}" y="${y + 12}" text-anchor="start" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#0f172a" font-weight="600">${p.vb.toFixed(2)}</text>
        <text x="660" y="${y + 12}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="${diff >= 0 ? '#1d4e89' : '#0f766e'}">${diffTxt}</text>
      `;
    })
    .join('\n');

  const scenLabel = params.shockScenario.replace(/_/g, ' ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="415" viewBox="0 0 680 415">
  <rect width="680" height="415" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="0" y="0" width="680" height="6" fill="#b08d57"/>
  <text x="24" y="34" font-family="Public Sans, system-ui, sans-serif" font-size="10.5" font-weight="700" letter-spacing="1.4" fill="#9a7332">EXERGIALAB HEAD-TO-HEAD TRANSITION COMPARISON</text>
  <text x="656" y="34" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" fill="#64748b">Scenario: ${xmlEsc(scenLabel)} · SCC $${params.sccUsdPerTonne}/t</text>

  <rect x="24" y="48" width="304" height="98" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="38" y="72" font-family="Newsreader, Georgia, serif" font-size="19" font-weight="700" fill="#1d4e89">${xmlEsc(a.name)} (${xmlEsc(a.iso3)})</text>
  <text x="38" y="92" font-family="IBM Plex Mono, monospace" font-size="11" fill="#475569">${xmlEsc(a.regionGroup)} · TPES ${a.bayesianPosteriorEj.toFixed(2)} EJ</text>
  <text x="38" y="128" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="700" fill="#0f172a">DE-ESI ${a.deEsi.toFixed(3)}   ·   SJ-ESI ${a.sjEsi.toFixed(3)}</text>

  <rect x="352" y="48" width="304" height="98" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="366" y="72" font-family="Newsreader, Georgia, serif" font-size="19" font-weight="700" fill="#0f766e">${xmlEsc(b.name)} (${xmlEsc(b.iso3)})</text>
  <text x="366" y="92" font-family="IBM Plex Mono, monospace" font-size="11" fill="#475569">${xmlEsc(b.regionGroup)} · TPES ${b.bayesianPosteriorEj.toFixed(2)} EJ</text>
  <text x="366" y="128" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="700" fill="#0f172a">DE-ESI ${b.deEsi.toFixed(3)}   ·   SJ-ESI ${b.sjEsi.toFixed(3)}</text>

  <text x="340" y="104" text-anchor="middle" font-family="Public Sans, system-ui, sans-serif" font-size="12" font-weight="700" fill="#64748b">VS</text>
  <line x1="24" y1="162" x2="656" y2="162" stroke="#e2e8f0" stroke-width="1"/>
  ${rowsSvg}
  <line x1="24" y1="376" x2="656" y2="376" stroke="#e2e8f0" stroke-width="1"/>
  <text x="24" y="398" font-family="Public Sans, system-ui, sans-serif" font-size="10" fill="#64748b">Source: ExergiaLab Global Energy Security &amp; Sustainability Workbench · DOI 10.5281/zenodo.exergialab.2026</text>
</svg>`;
}

export function CompareCountriesModal({
  isOpen,
  onClose,
  results,
  params,
  isoA,
  isoB,
  onChangeIsoA,
  onChangeIsoB,
}: CompareCountriesModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  const sortedResults = useMemo(
    () => [...results].sort((a, b) => a.name.localeCompare(b.name)),
    [results]
  );

  const countryA = useMemo(
    () => results.find((r) => r.iso3 === isoA) ?? results[0],
    [results, isoA]
  );
  const countryB = useMemo(
    () =>
      results.find((r) => r.iso3 === isoB) ??
      results.find((r) => r.iso3 !== countryA?.iso3) ??
      results[0],
    [results, isoB, countryA]
  );

  const svgStr = useMemo(
    () => (countryA && countryB ? buildH2HComparisonSvg(countryA, countryB, params) : ''),
    [countryA, countryB, params]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined' || !countryA || !countryB) return '';
    return `${window.location.origin}/country/${encodeURIComponent(countryA.iso3)}?vs=${encodeURIComponent(countryB.iso3)}&s=${encodeURIComponent(params.shockScenario)}`;
  }, [countryA, countryB, params.shockScenario]);

  if (!isOpen || !countryA || !countryB) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="h2h-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Head-to-Head Comparison Card</span>
            </div>
            <h2 id="h2h-modal-title" className="text-base font-bold text-slate-950 mt-0.5">
              Compare Any Two Territories ({results.length} Available, incl. Custom CSVs)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Country Pair Selectors + Popular Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="h2h-iso-a" className="block text-xs font-medium text-slate-600 mb-1">
              Economy A (Blue)
            </label>
            <select
              id="h2h-iso-a"
              value={countryA.iso3}
              onChange={(e) => onChangeIsoA(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-950 font-medium"
            >
              {sortedResults.map((r) => (
                <option key={r.iso3} value={r.iso3}>
                  {r.name} ({r.iso3}) — DE {r.deEsi.toFixed(2)} · SJ {r.sjEsi.toFixed(2)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="h2h-iso-b" className="block text-xs font-medium text-slate-600 mb-1">
              Economy B (Teal)
            </label>
            <select
              id="h2h-iso-b"
              value={countryB.iso3}
              onChange={(e) => onChangeIsoB(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-950 font-medium"
            >
              {sortedResults.map((r) => (
                <option key={r.iso3} value={r.iso3}>
                  {r.name} ({r.iso3}) — DE {r.deEsi.toFixed(2)} · SJ {r.sjEsi.toFixed(2)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* One-Click Classic Matchups */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500">Quick pairs:</span>
          {[
            ['DEU', 'FRA', 'Germany vs France'],
            ['IND', 'CHN', 'India vs China'],
            ['USA', 'NOR', 'USA vs Norway'],
            ['JPN', 'KOR', 'Japan vs S. Korea'],
          ].map(([a, b, lbl]) => (
            <button
              key={lbl}
              type="button"
              onClick={() => {
                onChangeIsoA(a);
                onChangeIsoB(b);
              }}
              className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Shareable SVG Preview */}
        <div className="flex justify-center bg-slate-50 border border-slate-200 rounded-md p-3">
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`}
            alt={`${countryA.name} vs ${countryB.name} Head-to-Head Comparison`}
            className="max-w-full h-auto rounded shadow-xs"
          />
        </div>

        {/* Export & Share Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Comparison URL Copied' : 'Copy Social Share URL'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadSvgString(
                  `exergialab_h2h_${countryA.iso3}_vs_${countryB.iso3}.svg`,
                  svgStr
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadPng300Dpi(
                  `exergialab_h2h_${countryA.iso3}_vs_${countryB.iso3}_300dpi.png`,
                  svgStr
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>300-DPI PNG</span>
            </button>
          </div>
          <div className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
            <Copy className="w-3 h-3" aria-hidden="true" />
            <span>Unfurls OG card on X / LinkedIn / Substack</span>
          </div>
        </div>
      </div>
    </div>
  );
}
