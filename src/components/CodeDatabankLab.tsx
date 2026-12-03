import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText, FolderArchive, Table } from 'lucide-react';
import {
  buildPolyglotFiles,
  downloadPolyglotBundleZip,
  generateCsvDatabank,
  triggerTextDownload,
  type GeneratedPipelineFile,
} from '../engine/codeGenerator';
import { generateLatexBooktabsTable } from '../engine/publicationExport';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';
import { MathFormula } from './MathFormula';

interface CodeDatabankLabProps {
  params: ModelParameters;
  results: ComputedCountryResult[];
  mcSummaries: MonteCarloCountrySummary[];
}

type LangFilter = 'All' | GeneratedPipelineFile['language'];

const LANG_FILTERS: LangFilter[] = [
  'All',
  'Streamlit',
  'Python',
  'R',
  'Stata',
  'CI & Tests',
  'Packages',
  'Pipeline',
];

export function CodeDatabankLab({ params, results, mcSummaries }: CodeDatabankLabProps) {
  const files = useMemo(() => buildPolyglotFiles(params), [params]);
  const [langFilter, setLangFilter] = useState<LangFilter>('All');
  const [selectedFileId, setSelectedFileId] = useState<string>('streamlit_app');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'databank'>('code');
  const [showAllRows, setShowAllRows] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  const visibleFiles = useMemo(
    () => (langFilter === 'All' ? files : files.filter((f) => f.language === langFilter)),
    [files, langFilter]
  );

  const activeFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? files[0],
    [files, selectedFileId]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback if clipboard blocked in sandbox
      setCopied(false);
    }
  };

  const handleDownloadCurrent = () => {
    const baseName = activeFile.path.split('/').pop() ?? 'script.txt';
    triggerTextDownload(baseName, activeFile.content);
  };

  const handleDownloadCsv = () => {
    const csv = generateCsvDatabank(results);
    triggerTextDownload(`exergialab_databank_2025_${params.shockScenario}.csv`, csv, 'text/csv');
  };

  const handleDownloadJson = () => {
    const payload = JSON.stringify(
      { generatedAt: new Date().toISOString(), parameters: params, records: results },
      null,
      2
    );
    triggerTextDownload(
      `exergialab_databank_2025_${params.shockScenario}.json`,
      payload,
      'application/json'
    );
  };

  const handleDownloadLatex = () => {
    const mcMap = new Map<string, MonteCarloCountrySummary>();
    for (const m of mcSummaries) mcMap.set(m.iso3, m);
    const tex = generateLatexBooktabsTable(results, mcMap, params);
    triggerTextDownload(
      `table_exergialab_indices_${params.shockScenario}.tex`,
      tex,
      'application/x-tex'
    );
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      await downloadPolyglotBundleZip(params, results, mcSummaries);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Polyglot Architecture (Python + R + Stata) · CI Conservation Tests · Zenodo Monthly Nowcasts · PyPI / CRAN / SSC Packages
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Databank-as-Code Studio &amp; Polyglot Replication Generator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadLatex}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>LaTeX Table (.tex)</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isZipping}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>{isZipping ? 'Packaging...' : 'Download Full Repo (.zip)'}</span>
          </button>
        </div>
      </div>

      {/* Polyglot Architecture Flow Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs font-mono text-blue-700 font-semibold">Layer 1 · Python</div>
          <div className="text-sm font-semibold text-slate-950">Ingestion, ERA5 Physics &amp; Exergy MRIO</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            polars · pyarrow · scipy.sparse · pymrio · atlite · xarray. Writes zstd Parquet tables to data/interim/.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs font-mono text-teal-700 font-semibold">Layer 2 · R</div>
          <div className="text-sm font-semibold text-slate-950">Bayesian Assimilation &amp; Chokepoint Graphs</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            cmdstanr · brms · arrow · igraph · fixest. Produces 95% credible intervals and trade centrality scores.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs font-mono text-amber-700 font-semibold">Layer 3 · Stata</div>
          <div className="text-sm font-semibold text-slate-950">Causal Econometrics &amp; esibank.ado</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            reghdfe · xtdcce2 · did_multiplegt_dyn · custom .ado package ready for applied energy economics journals.
          </p>
        </div>
      </section>

      {/* Mode Switch: Polyglot Code Viewer vs Generated Databank Table Preview */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
          <button
            type="button"
            onClick={() => setViewMode('code')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              viewMode === 'code' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Polyglot Source Scripts ({files.length} files)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('databank')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              viewMode === 'databank' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Generated Databank Preview ({results.length} rows × 25 cols)</span>
          </button>
        </div>

        <div className="text-xs font-mono text-slate-500 hidden sm:block">
          Synced parameters:{' '}
          <MathFormula
            tex={`\\mathbf{w} = (${params.w1Fossil.toFixed(1)},\\,${params.w2Mineral.toFixed(1)},\\,${params.w3Flex.toFixed(1)})`}
          />{' '}
          · <MathFormula tex={`\\tau_{\\mathrm{CO}_2} = \\$${params.sccUsdPerTonne}\\,\\mathrm{t}^{-1}`} /> · ERA5 {params.era5.turbineModel}
        </div>
      </div>

      {viewMode === 'code' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6 items-start">
          {/* File Explorer Sidebar */}
          <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1">
              {LANG_FILTERS.map((lf) => (
                <button
                  key={lf}
                  type="button"
                  onClick={() => setLangFilter(lf)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    langFilter === lf
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {lf}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-100">
              {visibleFiles.map((file) => {
                const isSelected = file.id === activeFile.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedFileId(file.id)}
                    className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${isSelected ? 'text-blue-800' : 'text-slate-900'}`}>
                        {file.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{file.language}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                      {file.path}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Code Display Stage */}
          <section className="bg-slate-950 text-slate-100 rounded-lg border border-slate-800 overflow-hidden min-w-0">
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-mono font-semibold text-white truncate">
                  {activeFile.path}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {activeFile.description}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCurrent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-600 rounded transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download File</span>
                </button>
              </div>
            </div>

            <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto max-h-[580px] text-slate-200">
              <code>{activeFile.content}</code>
            </pre>
          </section>
        </div>
      ) : (
        /* Generated Harmonized Databank Preview Table */
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-slate-800">
              data/processed/exergialab_databank_2025.csv (Parquet-aligned flat schema)
            </span>
            <span className="text-slate-500">
              Scenario: {params.shockScenario} · Ready for pandas/polars, arrow::read_parquet, or Stata import delimited
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3">iso3</th>
                  <th className="py-2 px-3">de_esi</th>
                  <th className="py-2 px-3">s_fossil</th>
                  <th className="py-2 px-3">s_mineral</th>
                  <th className="py-2 px-3">s_flex</th>
                  <th className="py-2 px-3">sj_esi</th>
                  <th className="py-2 px-3">e_safe</th>
                  <th className="py-2 px-3">j_just</th>
                  <th className="py-2 px-3">t_tca</th>
                  <th className="py-2 px-3">ext_usd_mwh</th>
                  <th className="py-2 px-3">bayes_post_ej</th>
                  <th className="py-2 px-3">ci95_low</th>
                  <th className="py-2 px-3">ci95_high</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(showAllRows ? results : results.slice(0, 40)).map((r) => (
                  <tr key={r.iso3} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-950">{r.iso3}</td>
                    <td className="py-2 px-3 text-blue-800 font-semibold">{r.deEsi.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.sFossil.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.sMineral.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.sFlex.toFixed(4)}</td>
                    <td className="py-2 px-3 text-emerald-800 font-semibold">{r.sjEsi.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.eSafe.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.jJust.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.tTca.toFixed(4)}</td>
                    <td className="py-2 px-3">{r.externalityUsdMwh.toFixed(1)}</td>
                    <td className="py-2 px-3">{r.bayesianPosteriorEj.toFixed(2)}</td>
                    <td className="py-2 px-3 text-slate-500">{r.bayesianCiLowEj.toFixed(2)}</td>
                    <td className="py-2 px-3 text-slate-500">{r.bayesianCiHighEj.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {results.length > 40 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span className="font-mono">
                Previewing {showAllRows ? results.length : 40} of {results.length} economies &amp; territories (CSV/JSON/ZIP exports always include all {results.length} rows)
              </span>
              <button
                type="button"
                onClick={() => setShowAllRows((s) => !s)}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 font-medium text-slate-800 cursor-pointer"
              >
                {showAllRows ? 'Show First 40' : `Show All ${results.length} Rows`}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
