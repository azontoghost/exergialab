import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText, FolderArchive, X } from 'lucide-react';
import {
  buildPolyglotFiles,
  downloadPolyglotBundleZip,
  generateCsvDatabank,
  triggerTextDownload,
} from '../engine/codeGenerator';
import { buildBibtexCitation, generateLatexBooktabsTable } from '../engine/publicationExport';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  params: ModelParameters;
  results: ComputedCountryResult[];
  mcSummaries: MonteCarloCountrySummary[];
}

export function ExportModal({
  isOpen,
  onClose,
  params,
  results,
  mcSummaries,
}: ExportModalProps) {
  const [busy, setBusy] = useState(false);
  const [copiedBib, setCopiedBib] = useState(false);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  const mcMap = useMemo(() => {
    const map = new Map<string, MonteCarloCountrySummary>();
    for (const m of mcSummaries) map.set(m.iso3, m);
    return map;
  }, [mcSummaries]);

  if (!isOpen) return null;

  const handleZip = async () => {
    setBusy(true);
    try {
      await downloadPolyglotBundleZip(params, results, mcSummaries);
    } finally {
      setBusy(false);
    }
  };

  const handleCsv = () => {
    triggerTextDownload(
      `exergialab_databank_2025_${params.shockScenario}.csv`,
      generateCsvDatabank(results),
      'text/csv'
    );
  };

  const handleLatex = () => {
    const tex = generateLatexBooktabsTable(results, mcMap, params);
    triggerTextDownload(`table_exergialab_${params.shockScenario}.tex`, tex, 'application/x-tex');
  };

  const handleCopyBibtex = async () => {
    try {
      await navigator.clipboard.writeText(buildBibtexCitation(params));
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    } catch {
      setCopiedBib(false);
    }
  };

  const handleStataAdo = () => {
    const ado = buildPolyglotFiles(params).find((f) => f.id === 'stata_ado');
    if (ado) triggerTextDownload('esibank.ado', ado.content);
  };

  const handleEra5Py = () => {
    const py = buildPolyglotFiles(params).find((f) => f.id === 'py_era5');
    if (py) triggerTextDownload('02_era5_renewable_cf.py', py.content);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-lg outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-slate-950">
              Export Harmonized Databank &amp; Replication Pack
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Synced to current weights, shadow prices, ERA5 physics constants, Monte Carlo rank CIs, and scenario ({params.shockScenario}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleZip}
            disabled={busy}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white rounded-md text-left transition-colors cursor-pointer"
          >
            <div>
              <div className="text-xs font-semibold">
                {busy ? 'Building Replication Archive...' : 'One-Command Polyglot Replication Pack (.zip)'}
              </div>
              <div className="text-[11px] text-blue-100 mt-0.5">
                Python + R + Stata (.do/.ado/.sthlp) + Streamlit + pytest/testthat + GitHub Actions Zenodo CI + LaTeX + Notebook + PyPI/CRAN/SSC scaffolds
              </div>
            </div>
            <FolderArchive className="w-4 h-4 shrink-0" />
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleLatex}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-md text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">LaTeX Booktabs Table</div>
                <div className="text-[11px] font-mono text-slate-500">With 95% Rank CIs (.tex)</div>
              </div>
              <FileText className="w-4 h-4 text-slate-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleCopyBibtex}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-md text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  {copiedBib ? 'BibTeX Copied' : 'Copy BibTeX Citation'}
                </div>
                <div className="text-[11px] font-mono text-slate-500">Zenodo dataset entry</div>
              </div>
              {copiedBib ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCsv}
            className="w-full flex items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 rounded-md text-left transition-colors cursor-pointer"
          >
            <div>
              <div className="text-xs font-semibold">Harmonized Panel Databank (.csv)</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {results.length} economies × 25 columns (DE-ESI, SJ-ESI, pillars, Bayesian 95% CI)
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-500 shrink-0" />
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleEra5Py}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">ERA5 Python Script</div>
                <div className="text-[11px] font-mono text-slate-500">02_era5_renewable_cf.py</div>
              </div>
              <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleStataAdo}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">Stata SSC Package</div>
                <div className="text-[11px] font-mono text-slate-500">esibank.ado</div>
              </div>
              <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
