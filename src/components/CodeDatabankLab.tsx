import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, Copy, Download, FileCode2, FileText, FolderArchive, Globe, Play, Table, WrapText } from 'lucide-react';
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

const API_ENDPOINTS = [
  {
    id: 'rankings',
    method: 'GET',
    path: '/api/v1/rankings?tier=sovereign&metric=de_esi&limit=10',
    desc: 'Top sovereign-tier economies ranked by DE-ESI, SJ-ESI, or pillar with Bayesian 95% CIs.',
  },
  {
    id: 'country',
    method: 'GET',
    path: '/api/v1/economies/DEU',
    desc: 'Full harmonized profile for a single ISO-3 economy including ERA5 hourly marginal & counterfactuals.',
  },
  {
    id: 'economies',
    method: 'GET',
    path: '/api/v1/economies?region=Europe&limit=15',
    desc: 'Queryable collection of all 217 harmonized territories with region and tier filters.',
  },
  {
    id: 'metadata',
    method: 'GET',
    path: '/api/v1/metadata',
    desc: 'Databank vintage, Bayesian MCMC convergence (max R-hat), and endpoint index.',
  },
];

export function CodeDatabankLab({ params, results, mcSummaries }: CodeDatabankLabProps) {
  const files = useMemo(() => buildPolyglotFiles(params), [params]);
  const [langFilter, setLangFilter] = useState<LangFilter>('All');
  const [selectedFileId, setSelectedFileId] = useState<string>('streamlit_app');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'databank' | 'api'>('code');
  const [showAllRows, setShowAllRows] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [selectedEndpoint, setSelectedEndpoint] = useState(API_ENDPOINTS[0].path);
  const [apiResponse, setApiResponse] = useState<string | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);

  const fileBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const apiBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const runLiveApiQuery = async (endpointPath: string) => {
    setSelectedEndpoint(endpointPath);
    setApiLoading(true);
    try {
      const res = await fetch(endpointPath);
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        setApiResponse(JSON.stringify(json, null, 2));
      } catch {
        setApiResponse(text.slice(0, 4000));
      }
    } catch (err) {
      setApiResponse(
        JSON.stringify(
          { error: err instanceof Error ? err.message : 'Request failed' },
          null,
          2
        )
      );
    } finally {
      setApiLoading(false);
    }
  };

  const visibleFiles = useMemo(
    () => (langFilter === 'All' ? files : files.filter((f) => f.language === langFilter)),
    [files, langFilter]
  );

  const activeFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? files[0],
    [files, selectedFileId]
  );

  const activeLineCount = useMemo(
    () => activeFile.content.split('\n').length,
    [activeFile.content]
  );

  const handleFileListKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') nextIdx = (idx + 1) % visibleFiles.length;
    else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + visibleFiles.length) % visibleFiles.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = visibleFiles.length - 1;

    if (nextIdx !== null && visibleFiles[nextIdx]) {
      e.preventDefault();
      setSelectedFileId(visibleFiles[nextIdx].id);
      const targetBtn = fileBtnRefs.current[nextIdx];
      targetBtn?.focus();
      targetBtn?.scrollIntoView({ block: 'nearest' });
    }
  };

  const handleApiListKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') nextIdx = (idx + 1) % API_ENDPOINTS.length;
    else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + API_ENDPOINTS.length) % API_ENDPOINTS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = API_ENDPOINTS.length - 1;

    if (nextIdx !== null && API_ENDPOINTS[nextIdx]) {
      e.preventDefault();
      void runLiveApiQuery(API_ENDPOINTS[nextIdx].path);
      const targetBtn = apiBtnRefs.current[nextIdx];
      targetBtn?.focus();
      targetBtn?.scrollIntoView({ block: 'nearest' });
    }
  };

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

      {/* Mode Switch: Polyglot Code Viewer vs Generated Databank Table vs Public REST API */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Code and databank views"
          className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'code'}
            onClick={() => setViewMode('code')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              viewMode === 'code' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Polyglot Source Scripts ({files.length} files)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'databank'}
            onClick={() => setViewMode('databank')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              viewMode === 'databank' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Table className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Generated Databank ({results.length} rows)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'api'}
            onClick={() => {
              setViewMode('api');
              if (!apiResponse) void runLiveApiQuery(selectedEndpoint);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              viewMode === 'api' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Public REST API (/api/v1)</span>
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
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-stretch lg:h-[clamp(520px,68vh,740px)]">
          {/* File Explorer Sidebar (Equal-height independent scroll pane) */}
          <aside
            aria-label="Polyglot source file explorer"
            className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col min-h-0 max-h-[380px] lg:max-h-none lg:h-full"
          >
            <div
              role="group"
              aria-label="Filter scripts by language"
              className="p-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1 shrink-0"
            >
              {LANG_FILTERS.map((lf) => (
                <button
                  key={lf}
                  type="button"
                  aria-pressed={langFilter === lf}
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

            <nav
              aria-label="Source script list"
              className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100"
            >
              {visibleFiles.map((file, idx) => {
                const isSelected = file.id === activeFile.id;
                return (
                  <button
                    key={file.id}
                    ref={(el) => {
                      fileBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedFileId(file.id)}
                    onKeyDown={(e) => handleFileListKeyDown(e, idx)}
                    className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${isSelected ? 'text-blue-800' : 'text-slate-900'}`}>
                        {file.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">{file.language}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                      {file.path}
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] font-mono text-slate-500 shrink-0">
              <span>
                {visibleFiles.length} of {files.length} files
              </span>
              <span>↑↓ Browse</span>
            </div>
          </aside>

          {/* Code Display Stage (Equal-height independent scroll pane) */}
          <section
            aria-label={`Source code viewer for ${activeFile.path}`}
            className="bg-slate-950 text-slate-100 rounded-lg border border-slate-800 overflow-hidden min-w-0 flex flex-col min-h-0 max-h-[540px] lg:max-h-none lg:h-full"
          >
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-xs font-mono font-semibold text-white truncate">
                  {activeFile.path}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {activeFile.description}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-pressed={wrapLines}
                  onClick={() => setWrapLines((w) => !w)}
                  title="Toggle soft line wrapping for narrow screens and zoom"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    wrapLines
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-200 bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  <WrapText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{wrapLines ? 'Wrapped' : 'Wrap'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCurrent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-600 rounded transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download File</span>
                </button>
              </div>
            </div>

            <pre
              tabIndex={0}
              role="region"
              aria-label={`Code content for ${activeFile.path}, ${activeLineCount} lines`}
              className={`flex-1 min-h-0 p-4 text-xs font-mono leading-relaxed overflow-auto text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-400 ${
                wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
              }`}
            >
              <code>{activeFile.content}</code>
            </pre>

            <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-300 shrink-0">
              <span>
                {activeFile.language} · {activeLineCount} lines
              </span>
              <span aria-live="polite">{copied ? 'Copied to clipboard' : 'Focusable scroll region (Tab + ↑↓)'}</span>
            </div>
          </section>
        </div>
      ) : viewMode === 'databank' ? (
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
      ) : (
        /* Public Read-Only REST / JSON API Explorer (Synchronized Equal-Height Split) */
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-stretch lg:h-[clamp(520px,68vh,740px)]">
          <aside
            aria-label="Public REST API endpoints"
            className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col min-h-0 lg:h-full"
          >
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="text-xs font-semibold text-slate-950">
                Read-Only REST Endpoints (JSON / SVG)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Backed live by harmonized <span className="font-mono">exergialab_live.json</span>. Zero authentication required.
              </p>
            </div>
            <nav
              aria-label="REST API endpoint list"
              className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100"
            >
              {API_ENDPOINTS.map((ep, idx) => {
                const active = selectedEndpoint === ep.path;
                return (
                  <button
                    key={ep.id}
                    ref={(el) => {
                      apiBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => void runLiveApiQuery(ep.path)}
                    onKeyDown={(e) => handleApiListKeyDown(e, idx)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      active ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-blue-700 break-all">
                        {ep.method} {ep.path}
                      </span>
                      <Play className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">{ep.desc}</p>
                  </button>
                );
              })}
            </nav>
            <div className="p-3.5 bg-slate-50 border-t border-slate-200 space-y-2 text-[11px] font-mono text-slate-700 shrink-0 overflow-x-auto">
              <div className="font-sans font-semibold text-slate-800">Quick Client Snippets</div>
              <div>
                <span className="text-slate-500"># Python</span>
                <br />
                <span className="break-all">
                  requests.get(&quot;{typeof window !== 'undefined' ? window.location.origin : ''}{selectedEndpoint}&quot;).json()
                </span>
              </div>
              <div>
                <span className="text-slate-500"># R</span>
                <br />
                <span className="break-all">
                  jsonlite::fromJSON(&quot;{typeof window !== 'undefined' ? window.location.origin : ''}{selectedEndpoint}&quot;)
                </span>
              </div>
            </div>
          </aside>

          <section
            aria-label={`Live JSON response for ${selectedEndpoint}`}
            className="bg-slate-950 text-slate-100 rounded-lg border border-slate-800 overflow-hidden min-w-0 flex flex-col min-h-0 max-h-[520px] lg:max-h-none lg:h-full"
          >
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="text-xs font-mono text-sky-300 truncate">
                GET {selectedEndpoint}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-pressed={wrapLines}
                  onClick={() => setWrapLines((w) => !w)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    wrapLines
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-200 bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  <WrapText className="w-3 h-3" aria-hidden="true" />
                  <span>{wrapLines ? 'Wrapped' : 'Wrap'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runLiveApiQuery(selectedEndpoint)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded cursor-pointer"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>{apiLoading ? 'Querying…' : 'Run Live Query'}</span>
                </button>
              </div>
            </div>
            <pre
              tabIndex={0}
              role="region"
              aria-label={`JSON output for ${selectedEndpoint}`}
              aria-live="polite"
              className={`flex-1 min-h-0 p-4 text-xs font-mono leading-relaxed overflow-auto text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-400 ${
                wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
              }`}
            >
              <code>{apiResponse ?? 'Click any endpoint on the left to inspect its live JSON response.'}</code>
            </pre>
            <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-300 shrink-0">
              <span>Read-Only · JSON / UTF-8</span>
              <span>Focusable scroll region (Tab + ↑↓)</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
