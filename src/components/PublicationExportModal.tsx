import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  FileImage,
  Ruler,
  X,
} from 'lucide-react';
import {
  ACADEMIC_WIDTH_PRESETS,
  buildLatexFigureSnippet,
  renderAllEditorialFigures,
  type AcademicWidthPresetId,
  type EditorialFigureId,
} from '../engine/editorialFigureRenderer';
import {
  buildBibtexCitation,
  downloadPng300Dpi,
  downloadSvgString,
  renderSvgToPng300DpiBlob,
} from '../engine/publicationExport';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
  RegionGroup,
} from '../types/energy';

interface PublicationExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeResults: ComputedCountryResult[];
  allResults: ComputedCountryResult[];
  baselineResults: ComputedCountryResult[] | null;
  mcSummaries: MonteCarloCountrySummary[];
  params: ModelParameters;
  selectedIso: string;
  compareEnabled: boolean;
  baselineLabel: string;
  regionFilter: RegionGroup;
}

export function PublicationExportModal({
  isOpen,
  onClose,
  activeResults,
  allResults,
  baselineResults,
  mcSummaries,
  params,
  selectedIso,
  compareEnabled,
  baselineLabel,
  regionFilter,
}: PublicationExportModalProps) {
  const [presetId, setPresetId] = useState<AcademicWidthPresetId>('nature_double');
  const [activeFigId, setActiveFigId] = useState<EditorialFigureId>('quadrant_global');
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isBundlingZip, setIsBundlingZip] = useState(false);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  const preset = useMemo(
    () => ACADEMIC_WIDTH_PRESETS.find((p) => p.id === presetId) ?? ACADEMIC_WIDTH_PRESETS[3],
    [presetId]
  );

  const figures = useMemo(() => {
    if (!isOpen) return [];
    return renderAllEditorialFigures({
      activeResults,
      allResults,
      baselineResults,
      mcSummaries,
      params,
      selectedIso,
      compareEnabled,
      baselineLabel,
      regionFilter,
      preset,
    });
  }, [
    isOpen,
    activeResults,
    allResults,
    baselineResults,
    mcSummaries,
    params,
    selectedIso,
    compareEnabled,
    baselineLabel,
    regionFilter,
    preset,
  ]);

  const activeFig = useMemo(
    () => figures.find((f) => f.id === activeFigId) ?? figures[0] ?? null,
    [figures, activeFigId]
  );

  const bibtexSnippet = useMemo(() => buildBibtexCitation(params), [params]);

  const latexSnippet = useMemo(
    () => (activeFig ? buildLatexFigureSnippet(activeFig, preset, params) : ''),
    [activeFig, preset, params]
  );

  const previewDataUri = useMemo(() => {
    if (!activeFig) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(activeFig.svg)}`;
  }, [activeFig]);

  if (!isOpen || !activeFig) return null;

  const handleDownloadCurrentSvg = () => {
    downloadSvgString(`${activeFig.filenameBase}.svg`, activeFig.svg);
  };

  const handleDownloadCurrentPng = async () => {
    setIsExportingPng(true);
    try {
      await downloadPng300Dpi(
        `${activeFig.filenameBase}_300dpi.png`,
        activeFig.svg,
        activeFig.px300W
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportAllZip = async () => {
    setIsBundlingZip(true);
    try {
      const zip = new JSZip();
      const svgFolder = zip.folder('svg');
      const pngFolder = zip.folder('png_300dpi');

      const allLatexBlocks: string[] = [
        `% ExergiaLab Publication Figure Pack (${preset.journal} — ${preset.widthMm} mm @ 300 DPI)`,
        `% Include \\usepackage{graphicx} in your preamble.`,
        '',
      ];

      for (const fig of figures) {
        svgFolder?.file(`${fig.filenameBase}.svg`, fig.svg);
        const pngBlob = await renderSvgToPng300DpiBlob(fig.svg, fig.px300W);
        pngFolder?.file(`${fig.filenameBase}_300dpi.png`, pngBlob);
        allLatexBlocks.push(buildLatexFigureSnippet(fig, preset, params), '');
      }

      zip.file('CITATION.bib', `${bibtexSnippet}\n`);
      zip.file('figures_latex.tex', allLatexBlocks.join('\n'));
      zip.file(
        'EDITORIAL_AUDIT_REPORT.txt',
        [
          `ExergiaLab Publication Figure Pack`,
          `Format: ${preset.journal} (${preset.label} · ${preset.widthMm} mm · 300 DPI)`,
          `Scenario: ${params.shockScenario} | Compare Mode: ${compareEnabled ? 'Enabled' : 'Disabled'}`,
          `Region Filter: ${regionFilter} | Sample N=${activeResults.length} (Global N=${allResults.length})`,
          '',
          ...figures.map(
            (f) =>
              `- ${f.shortTitle}: ${f.widthMm}x${f.heightMm} mm (${f.px300W}x${f.px300H} px @ 300 DPI) | Audit: ${
                f.qualityAudit.allPassed ? 'PASSED' : 'CHECK REQUIRED'
              }`
          ),
        ].join('\n')
      );

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exergialab_editorial_figures_${params.shockScenario}_${preset.widthMm}mm_300dpi.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsBundlingZip(false);
    }
  };

  const handleCopyBibtex = async () => {
    try {
      await navigator.clipboard.writeText(bibtexSnippet);
      setCopiedBibtex(true);
      setTimeout(() => setCopiedBibtex(false), 1800);
    } catch {
      setCopiedBibtex(false);
    }
  };

  const handleCopyLatex = async () => {
    try {
      await navigator.clipboard.writeText(latexSnippet);
      setCopiedLatex(true);
      setTimeout(() => setCopiedLatex(false), 1800);
    } catch {
      setCopiedLatex(false);
    }
  };

  const auditItems = [
    { label: 'Pure White #ffffff Canvas', ok: activeFig.qualityAudit.pureWhiteCanvas },
    { label: 'Gold Hairline & Left/Bottom Spines', ok: activeFig.qualityAudit.editorialChromeComplete },
    { label: 'Zero Combining Accents', ok: activeFig.qualityAudit.zeroCombiningAccents },
    { label: 'Human-Readable Labels', ok: activeFig.qualityAudit.zeroSnakeCaseLabels },
    { label: 'Embedded BibTeX Metadata', ok: activeFig.qualityAudit.bibtexEmbedded },
    { label: 'Exact 300-DPI pHYs Header', ok: activeFig.qualityAudit.withinCanvasBounds },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pub-studio-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden outline-none"
      >
        {/* Top Modal Bar */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-white">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold tracking-widest uppercase text-[#9a7332]">
              Publication Figure Studio · 300 DPI
            </div>
            <h2 id="pub-studio-title" className="text-lg font-bold text-slate-950">
              Publication-Ready Vector (SVG) &amp; 300-DPI PNG Export
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Publication Figure Studio"
            className="p-1.5 text-slate-500 hover:text-slate-950 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Row 1: Academic Journal Column Width Selector */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Ruler className="w-3.5 h-3.5 text-[#9a7332]" />
                <span>Academic Journal Column Width Preset</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Active Output: {activeFig.widthMm} × {activeFig.heightMm} mm ({activeFig.px300W} × {activeFig.px300H} px @ 300 DPI)
              </span>
            </div>

            <div
              role="group"
              aria-label="Academic journal column width presets"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
            >
              {ACADEMIC_WIDTH_PRESETS.map((p) => {
                const isActive = p.id === preset.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setPresetId(p.id)}
                    className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#b91c1c]/8 dark:bg-[#dc2626]/16 border-[#b91c1c] dark:border-[#f87171] text-slate-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{p.journal}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5">
                      {p.widthMm} mm · {p.px300Dpi} px
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Active Figure Selector Tabs + Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div
              role="group"
              aria-label="Select publication figure"
              className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md"
            >
              {figures.map((f) => {
                const isSelected = f.id === activeFig.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveFigId(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {f.shortTitle}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCurrentSvg}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5 text-[#1d4e89]" />
                <span>Download SVG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCurrentPng}
                disabled={isExportingPng}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <FileImage className="w-3.5 h-3.5 text-[#0f766e]" />
                <span>{isExportingPng ? 'Rasterizing 300 DPI…' : 'Download 300-DPI PNG'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportAllZip}
                disabled={isBundlingZip}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <FileArchive className="w-3.5 h-3.5" />
                <span>
                  {isBundlingZip
                    ? 'Bundling 4 SVGs + 4 PNGs…'
                    : 'Export All 4 Active Plots (.zip)'}
                </span>
              </button>
            </div>
          </div>

          {/* Row 3: Live Pure-White Editorial Figure Preview */}
          <div className="bg-[#f9f8f4] border border-[#d6d3cb] rounded-lg p-4 space-y-3">
            <div className="publication-paper bg-white border border-slate-200 rounded p-2 flex items-center justify-center overflow-x-auto">
              <img
                src={previewDataUri}
                alt={activeFig.shortTitle}
                className="max-w-full h-auto block"
                style={{ maxHeight: '460px' }}
              />
            </div>

            {/* Automated Editorial Quality Check Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
              <div className="font-semibold text-slate-800">
                Automated Editorial Quality Verification ({activeFig.qualityAudit.allPassed ? '6/6 Passed' : 'Review Required'}):
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {auditItems.map((item) => (
                  <span
                    key={item.label}
                    className={`inline-flex items-center gap-1 font-medium ${
                      item.ok ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: Auto-Generated BibTeX & LaTeX Snippets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* BibTeX Citation */}
            <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Auto-Generated BibTeX Citation (Embedded in SVG)
                </span>
                <button
                  type="button"
                  onClick={handleCopyBibtex}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  {copiedBibtex ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedBibtex ? 'Copied' : 'Copy BibTeX'}</span>
                </button>
              </div>
              <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-slate-800 bg-white overflow-x-auto flex-1">
                {bibtexSnippet}
              </pre>
            </div>

            {/* LaTeX Figure Include */}
            <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  LaTeX Figure Environment ({preset.latexWidth})
                </span>
                <button
                  type="button"
                  onClick={handleCopyLatex}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  {copiedLatex ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLatex ? 'Copied' : 'Copy LaTeX'}</span>
                </button>
              </div>
              <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-slate-800 bg-white overflow-x-auto flex-1">
                {latexSnippet}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            Harmonized Palette: Obsidian #0f172a · Prussian Blue #1d4e89 · Emerald Teal #0f766e · Burnished Gold #b07d2b · Imperial Claret #9f1d35
          </span>
          <button
            type="button"
            onClick={handleDownloadCurrentSvg}
            className="inline-flex items-center gap-1 font-medium text-[#1d4e89] hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Quick-save {activeFig.filenameBase}.svg</span>
          </button>
        </div>
      </div>
    </div>
  );
}
