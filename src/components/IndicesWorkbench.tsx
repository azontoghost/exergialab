import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeftRight,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  GitCompare,
  GitCompareArrows,
  Globe,
  GraduationCap,
  Link2,
  Pin,
  RotateCcw,
  ScatterChart,
  Search,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Upload,
} from 'lucide-react';
import { SHOCK_SCENARIOS } from '../data/globalEnergyDataset';
import type { GuidedPolicyStory } from '../data/guidedPresets';
import {
  ACADEMIC_WIDTH_PRESETS,
  EDITORIAL_REGION_COLORS,
  renderAllEditorialFigures,
} from '../engine/editorialFigureRenderer';
import type { SavedScenarioBookmark } from '../engine/portfolioStorage';
import {
  downloadPng300Dpi,
  downloadSvgString,
} from '../engine/publicationExport';
import { useChartTheme } from '../hooks/useChartTheme';
import type { MonteCarloDrawsMode } from '../hooks/useMonteCarloWorker';
import type {
  ComputedCountryResult,
  CountryEnergyProfile,
  LiveEconomyRow,
  ModelParameters,
  MonteCarloCountrySummary,
  RegionGroup,
  ShockScenarioId,
} from '../types/energy';
import { GuidedStoriesBar } from './GuidedStoriesBar';
import { InfoTooltip } from './InfoTooltip';
import { MathFormula, toSciTex } from './MathFormula';
import { MonteCarloRankChart } from './MonteCarloRankChart';
import { ProvenancePopover } from './ProvenancePopover';
import { PublicationExportModal } from './PublicationExportModal';
import { QuadrantVectorPlot, REGION_SHAPE_MAP } from './QuadrantVectorPlot';
import { ScenarioBookmarksBar } from './ScenarioBookmarksBar';
import { WorldChoroplethMap } from './WorldChoroplethMap';

interface IndicesWorkbenchProps {
  countries: CountryEnergyProfile[];
  customCount: number;
  params: ModelParameters;
  results: ComputedCountryResult[];
  mcSummaries: MonteCarloCountrySummary[];
  mcDraws: MonteCarloDrawsMode;
  onChangeMcDraws: (draws: MonteCarloDrawsMode) => void;
  mcComputing: boolean;
  mcDurationMs: number | null;
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
  regionFilter: RegionGroup;
  onChangeRegionFilter: (rg: RegionGroup) => void;
  onUpdateParams: (updater: (prev: ModelParameters) => ModelParameters) => void;
  onLoadParams: (params: ModelParameters) => void;
  onResetParams: () => void;
  compareEnabled: boolean;
  baselineParams: ModelParameters | null;
  baselineResults: ComputedCountryResult[] | null;
  baselineLabel: string;
  shareUrl: string;
  activeStoryId: string | null;
  onApplyStory: (story: GuidedPolicyStory) => void;
  bookmarks: SavedScenarioBookmark[];
  onChangeBookmarks: (next: SavedScenarioBookmark[]) => void;
  liveEconomyMap?: Map<string, LiveEconomyRow>;
  onToggleCompare: () => void;
  onPinBaseline: () => void;
  onSwapScenarios: () => void;
  onOpenCsvUpload: () => void;
  onOpenScorecard: () => void;
  onOpenH2H: () => void;
  onOpenPolicyBrief: () => void;
  onOpenSweeper: () => void;
  onOpenTeachingLab: () => void;
  onEnableMobileBriefing?: () => void;
}

type SortField = 'deEsi' | 'sjEsi' | 'sFossil' | 'sMineral' | 'sFlex' | 'eSafe' | 'jJust' | 'tTca';

const REGION_FILTERS: RegionGroup[] = ['All', 'Europe', 'Americas', 'Asia-Pacific', 'Africa & MENA'];

const REGION_COLOR_MAP: Record<Exclude<RegionGroup, 'All'>, string> = EDITORIAL_REGION_COLORS;

export function IndicesWorkbench({
  countries,
  customCount,
  params,
  results,
  mcSummaries,
  mcDraws,
  onChangeMcDraws,
  mcComputing,
  mcDurationMs,
  selectedIso,
  onSelectIso,
  regionFilter,
  onChangeRegionFilter,
  onUpdateParams,
  onLoadParams,
  onResetParams,
  compareEnabled,
  baselineParams,
  baselineResults,
  baselineLabel,
  shareUrl,
  activeStoryId,
  onApplyStory,
  bookmarks,
  onChangeBookmarks,
  liveEconomyMap,
  onToggleCompare,
  onPinBaseline,
  onSwapScenarios,
  onOpenCsvUpload,
  onOpenScorecard,
  onOpenH2H,
  onOpenPolicyBrief,
  onOpenSweeper,
  onOpenTeachingLab,
  onEnableMobileBriefing,
}: IndicesWorkbenchProps) {
  const ct = useChartTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('deEsi');
  const [sortDesc, setSortDesc] = useState(true);
  const [showFormulas, setShowFormulas] = useState(false);
  const [showMonteCarlo, setShowMonteCarlo] = useState(true);
  const [visualMode, setVisualMode] = useState<'quadrant' | 'map'>('map');
  const [copiedLink, setCopiedLink] = useState(false);
  const [pageSize, setPageSize] = useState<number>(25);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [pubStudioOpen, setPubStudioOpen] = useState<boolean>(false);
  const [mobileRailOpen, setMobileRailOpen] = useState<boolean>(false);

  const quadrantSvgRef = useRef<SVGSVGElement | null>(null);

  const baselineMap = useMemo(() => {
    const map = new Map<string, ComputedCountryResult>();
    if (baselineResults) {
      for (const r of baselineResults) map.set(r.iso3, r);
    }
    return map;
  }, [baselineResults]);

  const mcMap = useMemo(() => {
    const map = new Map<string, MonteCarloCountrySummary>();
    for (const m of mcSummaries) map.set(m.iso3, m);
    return map;
  }, [mcSummaries]);

  const selectedResult = useMemo(
    () => results.find((r) => r.iso3 === selectedIso) ?? results[0],
    [results, selectedIso]
  );

  const selectedBaseline = useMemo(
    () => (compareEnabled ? baselineMap.get(selectedIso) ?? null : null),
    [compareEnabled, baselineMap, selectedIso]
  );

  const selectedProfile = useMemo(
    () => countries.find((c) => c.iso3 === selectedIso) ?? countries[0],
    [countries, selectedIso]
  );

  const selectedMc = mcMap.get(selectedIso);

  const regionCounts = useMemo(() => {
    const counts: Record<RegionGroup, number> = {
      All: results.length,
      Europe: 0,
      Americas: 0,
      'Asia-Pacific': 0,
      'Africa & MENA': 0,
    };
    for (const r of results) counts[r.regionGroup] += 1;
    return counts;
  }, [results]);

  const sortedCountriesAlpha = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries]
  );

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results
      .filter((r) => (regionFilter === 'All' ? true : r.regionGroup === regionFilter))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.iso3.toLowerCase().includes(q))
      .sort((a, b) => (sortDesc ? b[sortField] - a[sortField] : a[sortField] - b[sortField]));
  }, [results, regionFilter, searchQuery, sortField, sortDesc]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const paginatedResults = useMemo(() => {
    if (pageSize === 0) return filteredResults;
    const start = safePageIndex * pageSize;
    return filteredResults.slice(start, start + pageSize);
  }, [filteredResults, pageSize, safePageIndex]);

  const filteredMc = useMemo(() => {
    const ids = new Set(filteredResults.map((r) => r.iso3));
    return mcSummaries.filter((m) => ids.has(m.iso3));
  }, [filteredResults, mcSummaries]);

  const radarData = useMemo(() => {
    if (!selectedResult) return [];
    return [
      {
        pillar: 'Fossil Security',
        score: Number((selectedResult.sFossil * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.sFossil * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
      {
        pillar: 'Mineral Security',
        score: Number((selectedResult.sMineral * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.sMineral * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
      {
        pillar: 'Grid Flexibility',
        score: Number((selectedResult.sFlex * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.sFlex * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
      {
        pillar: 'Safe Boundary',
        score: Number((selectedResult.eSafe * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.eSafe * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
      {
        pillar: 'Energy Justice',
        score: Number((selectedResult.jJust * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.jJust * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
      {
        pillar: 'True-Cost Eff.',
        score: Number((selectedResult.tTca * 100).toFixed(1)),
        baseline: selectedBaseline ? Number((selectedBaseline.tTca * 100).toFixed(1)) : undefined,
        fullMark: 100,
      },
    ];
  }, [selectedResult, selectedBaseline]);

  const differentialData = useMemo(() => {
    if (!compareEnabled || !baselineResults) return [];
    const ranked = filteredResults
      .map((r) => {
        const b = baselineMap.get(r.iso3);
        const dDe = b ? Number(((r.deEsi - b.deEsi) * 100).toFixed(2)) : 0;
        const dSj = b ? Number(((r.sjEsi - b.sjEsi) * 100).toFixed(2)) : 0;
        return {
          iso3: r.iso3,
          name: r.name,
          deltaDePts: dDe,
          deltaSjPts: dSj,
          absMax: Math.max(Math.abs(dDe), Math.abs(dSj)),
        };
      })
      .sort((a, b) => b.absMax - a.absMax);
    if (ranked.length <= 24) return ranked;
    const top = ranked.slice(0, 24);
    if (!top.some((x) => x.iso3 === selectedIso)) {
      const sel = ranked.find((x) => x.iso3 === selectedIso);
      if (sel) return [...top.slice(0, 23), sel];
    }
    return top;
  }, [compareEnabled, baselineResults, filteredResults, baselineMap, selectedIso]);

  const hasParameterDivergence = useMemo(() => {
    if (!compareEnabled || !baselineParams) return false;
    return JSON.stringify(params) !== JSON.stringify(baselineParams);
  }, [compareEnabled, baselineParams, params]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDesc((prev) => !prev);
    } else {
      setSortField(field);
      setSortDesc(true);
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      window.history.replaceState(null, '', shareUrl);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const renderQuickEditorialQuadrant = () => {
    const doubleColPreset =
      ACADEMIC_WIDTH_PRESETS.find((p) => p.id === 'nature_double') ?? ACADEMIC_WIDTH_PRESETS[3];
    const figs = renderAllEditorialFigures({
      activeResults: filteredResults,
      allResults: results,
      baselineResults,
      mcSummaries: filteredMc,
      params,
      selectedIso,
      compareEnabled,
      baselineLabel,
      regionFilter,
      preset: doubleColPreset,
    });
    return figs[0];
  };

  const handleExportQuadrantSvg = () => {
    const fig1 = renderQuickEditorialQuadrant();
    if (!fig1) return;
    downloadSvgString(`${fig1.filenameBase}.svg`, fig1.svg);
  };

  const handleExportQuadrantPng = async () => {
    const fig1 = renderQuickEditorialQuadrant();
    if (!fig1) return;
    await downloadPng300Dpi(`${fig1.filenameBase}_300dpi.png`, fig1.svg, fig1.px300W);
  };

  const activeShock = SHOCK_SCENARIOS[params.shockScenario];
  const diffDeSelected =
    selectedBaseline && selectedResult ? selectedResult.deEsi - selectedBaseline.deEsi : null;
  const diffSjSelected =
    selectedBaseline && selectedResult ? selectedResult.sjEsi - selectedBaseline.sjEsi : null;
  const diffGapSelected =
    selectedBaseline && selectedResult
      ? selectedResult.fossilMineralGap - selectedBaseline.fossilMineralGap
      : null;
  const diffTcaSelected =
    selectedBaseline && selectedResult ? (selectedResult.tTca - selectedBaseline.tTca) * 100 : null;

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Page Title & Primary Scenario Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            {results.length} ISO-3166 Countries &amp; Territories · Dual-Era Energy Security (DE-ESI) · Safe &amp; Just Sustainability (SJ-ESI)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Global Energy Security &amp; Sustainability Calibration Workbench
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleCompare}
            aria-pressed={compareEnabled}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compareEnabled
                ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>{compareEnabled ? 'Compare Scenario: On' : 'Compare Scenario'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Scenario URL Copied' : 'Share Scenario URL'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCsvUpload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{customCount > 0 ? `Custom CSV (${customCount})` : 'Upload CSV'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenH2H}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare 2 Countries</span>
          </button>

          <button
            type="button"
            onClick={onOpenPolicyBrief}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Brief &amp; Slides</span>
          </button>

          <button
            type="button"
            onClick={() => setPubStudioOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#b91c1c] dark:text-[#f87171] bg-[#f4f0e8] dark:bg-[#1c1c20] hover:bg-[#ede8df] dark:hover:bg-[#26262b] border border-[#b91c1c]/40 dark:border-[#f87171]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Figure Studio</span>
          </button>

          {onEnableMobileBriefing && (
            <button
              type="button"
              onClick={onEnableMobileBriefing}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Briefing Mode</span>
            </button>
          )}
        </div>
      </div>

      {/* Guided Policy Stories & Interactive First-Run Walkthrough */}
      <GuidedStoriesBar activeStoryId={activeStoryId} onApplyStory={onApplyStory} />

      {/* Shock Scenario Segmented Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Geopolitical and policy shock scenarios"
          className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md"
        >
          {(Object.keys(SHOCK_SCENARIOS) as ShockScenarioId[]).map((sid) => {
            const sc = SHOCK_SCENARIOS[sid];
            const isActive = params.shockScenario === sid;
            return (
              <button
                key={sid}
                type="button"
                aria-pressed={isActive}
                onClick={() => onUpdateParams((p) => ({ ...p, shockScenario: sid }))}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenSweeper}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sweep Panel</span>
          </button>
          <button
            type="button"
            onClick={onOpenTeachingLab}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Teaching Lab</span>
          </button>
          <button
            type="button"
            aria-pressed={showMonteCarlo}
            onClick={() => setShowMonteCarlo((s) => !s)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showMonteCarlo ? 'Hide Rank CI' : 'Show Rank CI'}
          </button>
          <button
            type="button"
            onClick={onOpenScorecard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Share / Embed {selectedResult?.iso3}</span>
          </button>
        </div>
      </div>

      {/* Saved Scenario Bookmarks & Multi-Scenario Matrix */}
      <ScenarioBookmarksBar
        bookmarks={bookmarks}
        onChangeBookmarks={onChangeBookmarks}
        currentParams={params}
        onLoadParams={onLoadParams}
        countries={countries}
        selectedIso={selectedIso}
      />

      {/* Compare Scenario Control Strip */}
      {compareEnabled && (
        <section className="bg-white border border-slate-300 rounded-lg px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-slate-950">
              Scenario Overlay Active · Displacement Vectors Linked from Pinned Baseline to Active Parameters
            </div>
            <div className="text-slate-600 font-mono">
              Baseline (Hollow): <span className="text-slate-900">{baselineLabel}</span> · Active (Solid):{' '}
              <span className="text-blue-700 font-semibold">
                {activeShock.shortLabel} (SCC ${params.sccUsdPerTonne}/t,{' '}
                <MathFormula
                  tex={`\\mathbf{w} = (${params.w1Fossil.toFixed(1)},\\,${params.w2Mineral.toFixed(1)},\\,${params.w3Flex.toFixed(1)})`}
                />
                )
              </span>
              {!hasParameterDivergence && (
                <span className="font-sans text-amber-700 ml-2">
                  — Change a shock preset or slider to draw displacement arrows.
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPinBaseline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pin className="w-3.5 h-3.5" />
              <span>Save Current as Baseline</span>
            </button>
            <button
              type="button"
              onClick={onSwapScenarios}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Swap A / B</span>
            </button>
          </div>
        </section>
      )}

      {/* Main Asymmetric Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-[330px_1fr] gap-6 items-start">
        {/* Left Calibration Parameter Rail (Collapsible on < xl, Sticky on xl+) */}
        <aside
          aria-label="Model calibration parameters"
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <SlidersHorizontal className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{compareEnabled ? 'Active Scenario (B)' : 'Model Calibration'}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onResetParams}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                aria-expanded={mobileRailOpen}
                aria-controls="indices-calibration-sliders"
                onClick={() => setMobileRailOpen((o) => !o)}
                className="xl:hidden inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
              >
                <span>{mobileRailOpen ? 'Hide' : 'Tune'}</span>
                {mobileRailOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-md p-3">
            <div className="font-semibold text-slate-900 mb-1">{activeShock.label}</div>
            <div>{activeShock.summary}</div>
          </div>

          <div
            id="indices-calibration-sliders"
            className={`${mobileRailOpen ? 'block' : 'hidden'} xl:block space-y-5`}
          >
            <div className="space-y-3.5">
              <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
                DE-ESI Pillar Weights &amp; Grid Parameters
              </h2>

            <SliderControl
              label={
                <>
                  Fossil Weight (<MathFormula tex="w_1" />)
                </>
              }
              value={params.w1Fossil}
              baselineValue={compareEnabled ? baselineParams?.w1Fossil : undefined}
              min={0.2}
              max={2.0}
              step={0.1}
              display={params.w1Fossil.toFixed(1)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, w1Fossil: v }))}
            />
            <SliderControl
              label={
                <>
                  Critical Mineral Weight (<MathFormula tex="w_2" />)
                </>
              }
              value={params.w2Mineral}
              baselineValue={compareEnabled ? baselineParams?.w2Mineral : undefined}
              min={0.2}
              max={2.0}
              step={0.1}
              display={params.w2Mineral.toFixed(1)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, w2Mineral: v }))}
            />
            <SliderControl
              label={
                <>
                  Grid Flexibility Weight (<MathFormula tex="w_3" />)
                </>
              }
              value={params.w3Flex}
              baselineValue={compareEnabled ? baselineParams?.w3Flex : undefined}
              min={0.2}
              max={2.0}
              step={0.1}
              display={params.w3Flex.toFixed(1)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, w3Flex: v }))}
            />
            <SliderControl
              label={
                <>
                  Adequacy vs Outage Split (<MathFormula tex="\lambda" />)
                </>
              }
              value={params.lambdaFlex}
              baselineValue={compareEnabled ? baselineParams?.lambdaFlex : undefined}
              min={0.1}
              max={0.9}
              step={0.05}
              display={params.lambdaFlex.toFixed(2)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, lambdaFlex: v }))}
            />
            <SliderControl
              label={
                <>
                  SAIDI Outage Decay (<MathFormula tex="\kappa" />)
                </>
              }
              value={params.kappaSaidi}
              baselineValue={compareEnabled ? baselineParams?.kappaSaidi : undefined}
              min={0.01}
              max={0.15}
              step={0.005}
              display={params.kappaSaidi.toFixed(3)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, kappaSaidi: v }))}
            />
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3.5">
            <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
              SJ-ESI Boundary &amp; True-Cost Pricing
            </h2>

            <SliderControl
              label={
                <>
                  Overshoot Penalty Exponent (<MathFormula tex="\alpha" />)
                </>
              }
              value={params.alphaOvershoot}
              baselineValue={compareEnabled ? baselineParams?.alphaOvershoot : undefined}
              min={1.0}
              max={2.4}
              step={0.05}
              display={params.alphaOvershoot.toFixed(2)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, alphaOvershoot: v }))}
            />
            <SliderControl
              label={
                <>
                  Access vs Affordability (<MathFormula tex="\mu" />)
                </>
              }
              value={params.muAccess}
              baselineValue={compareEnabled ? baselineParams?.muAccess : undefined}
              min={0.2}
              max={0.85}
              step={0.05}
              display={params.muAccess.toFixed(2)}
              onChange={(v) => onUpdateParams((p) => ({ ...p, muAccess: v }))}
            />
            <SliderControl
              label={
                <>
                  Social Cost of Carbon (<MathFormula tex="\tau_{\mathrm{CO}_2}" />)
                </>
              }
              value={params.sccUsdPerTonne}
              baselineValue={compareEnabled ? baselineParams?.sccUsdPerTonne : undefined}
              min={50}
              max={400}
              step={5}
              display={`$${params.sccUsdPerTonne}/t`}
              onChange={(v) => onUpdateParams((p) => ({ ...p, sccUsdPerTonne: v }))}
            />
            <SliderControl
              label={
                <>
                  <MathFormula tex="\mathrm{PM}_{2.5}" /> Mortality VSLY (<MathFormula tex="\tau_{\mathrm{PM}}" />)
                </>
              }
              value={params.pm25ShadowUsdPerKg}
              baselineValue={compareEnabled ? baselineParams?.pm25ShadowUsdPerKg : undefined}
              min={40}
              max={300}
              step={5}
              display={`$${params.pm25ShadowUsdPerKg}/kg`}
              onChange={(v) => onUpdateParams((p) => ({ ...p, pm25ShadowUsdPerKg: v }))}
            />
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              aria-expanded={showFormulas}
              aria-controls="indices-equations-panel"
              onClick={() => setShowFormulas((s) => !s)}
              className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              {showFormulas ? 'Hide Mathematical Equations' : 'Inspect Mathematical Equations'}
            </button>
          </div>
          </div>
        </aside>

        {/* Right Main Viewport Stage */}
        <div className="space-y-6 min-w-0">
          {/* Selected Economy 4-Column Precision KPI Strip */}
          {selectedResult && (
            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="text-lg font-bold text-slate-950">{selectedResult.name}</h2>
                  <span className="text-xs font-mono text-slate-500">
                    {selectedResult.iso3} · {selectedResult.regionGroup} · TPES {selectedResult.tpesEj.toFixed(2)} EJ
                    {selectedMc && ` · DE Rank #${selectedMc.deRankMedian}/${results.length} [${selectedMc.deRankLow95}–${selectedMc.deRankHigh95}]`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 hidden sm:inline-flex">
                    Peak {selectedProfile.peakLoadGw.toFixed(2)} GW · SAIDI {selectedResult.saidiHours.toFixed(2)} h/yr
                    <InfoTooltip termKey="saidi" align="right" />
                  </span>
                  <select
                    aria-label="Quick select country or territory"
                    value={selectedIso}
                    onChange={(e) => onSelectIso(e.target.value)}
                    className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 font-medium focus:outline-none focus:border-blue-600 focus:bg-white max-w-[220px]"
                  >
                    {sortedCountriesAlpha.map((c) => (
                      <option key={c.iso3} value={c.iso3}>
                        {c.name} ({c.iso3})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                <KpiCell
                  label={
                    <span className="inline-flex items-center gap-1">
                      <span>Dual-Era Security (DE-ESI)</span>
                      <InfoTooltip termKey="deEsi" align="left" />
                    </span>
                  }
                  value={selectedResult.deEsi.toFixed(3)}
                  unit="/ 1.000"
                  delta={
                    compareEnabled && diffDeSelected !== null
                      ? `${diffDeSelected >= 0 ? '+' : ''}${(diffDeSelected * 100).toFixed(2)} pts vs pinned (${selectedBaseline?.deEsi.toFixed(3)})`
                      : selectedMc
                        ? `95% CI [${selectedMc.deEsiLow95.toFixed(3)}–${selectedMc.deEsiHigh95.toFixed(3)}]`
                        : `Fossil ${selectedResult.sFossil.toFixed(2)} · Mineral ${selectedResult.sMineral.toFixed(2)}`
                  }
                  deltaTone={
                    compareEnabled && diffDeSelected !== null
                      ? Math.abs(diffDeSelected) < 0.0005
                        ? 'neutral'
                        : diffDeSelected > 0
                          ? 'positive'
                          : 'negative'
                      : 'neutral'
                  }
                  provenance={
                    <ProvenancePopover
                      indicatorId="deEsi"
                      countryResult={selectedResult}
                      liveRow={liveEconomyMap?.get(selectedResult.iso3)}
                      align="left"
                    />
                  }
                />
                <KpiCell
                  label={
                    <span className="inline-flex items-center gap-1">
                      <span>Safe &amp; Just Index (SJ-ESI)</span>
                      <InfoTooltip termKey="sjEsi" align="left" />
                    </span>
                  }
                  value={selectedResult.sjEsi.toFixed(3)}
                  unit="/ 1.000"
                  delta={
                    compareEnabled && diffSjSelected !== null
                      ? `${diffSjSelected >= 0 ? '+' : ''}${(diffSjSelected * 100).toFixed(2)} pts vs pinned (${selectedBaseline?.sjEsi.toFixed(3)})`
                      : selectedMc
                        ? `Rank #${selectedMc.sjRankMedian} [${selectedMc.sjRankLow95}–${selectedMc.sjRankHigh95}]`
                        : `Safe ${selectedResult.eSafe.toFixed(2)} · Justice ${selectedResult.jJust.toFixed(2)}`
                  }
                  deltaTone={
                    compareEnabled && diffSjSelected !== null
                      ? Math.abs(diffSjSelected) < 0.0005
                        ? 'neutral'
                        : diffSjSelected > 0
                          ? 'positive'
                          : 'negative'
                      : 'neutral'
                  }
                  provenance={
                    <ProvenancePopover
                      indicatorId="sjEsi"
                      countryResult={selectedResult}
                      liveRow={liveEconomyMap?.get(selectedResult.iso3)}
                      align="left"
                    />
                  }
                />
                <KpiCell
                  label={
                    <span className="inline-flex items-center gap-1">
                      <span>Fossil–Mineral Security Gap</span>
                      <InfoTooltip termKey="fossilMineralGap" align="right" />
                    </span>
                  }
                  value={`${selectedResult.fossilMineralGap >= 0 ? '+' : ''}${selectedResult.fossilMineralGap.toFixed(3)}`}
                  unit={<MathFormula tex="S_{\mathrm{fos}} - S_{\mathrm{min}}" />}
                  delta={
                    compareEnabled && diffGapSelected !== null
                      ? `Δ ${diffGapSelected >= 0 ? '+' : ''}${diffGapSelected.toFixed(3)} vs pinned`
                      : selectedResult.fossilMineralGap > 0.05
                        ? 'Clean-tech mineral bottleneck'
                        : selectedResult.fossilMineralGap < -0.05
                          ? 'Legacy fossil import exposure'
                          : 'Balanced transition risk'
                  }
                  deltaTone={Math.abs(selectedResult.fossilMineralGap) > 0.15 ? 'warning' : 'neutral'}
                  provenance={
                    <ProvenancePopover
                      indicatorId="fossilMineralGap"
                      countryResult={selectedResult}
                      liveRow={liveEconomyMap?.get(selectedResult.iso3)}
                      align="right"
                    />
                  }
                />
                <KpiCell
                  label={
                    <span className="inline-flex items-center gap-1">
                      <span>
                        True-Cost Efficiency (<MathFormula tex="T_{\mathrm{tca}}" />)
                      </span>
                      <InfoTooltip termKey="tTca" align="right" />
                    </span>
                  }
                  value={`${(selectedResult.tTca * 100).toFixed(1)}`}
                  unit="%"
                  delta={
                    compareEnabled && diffTcaSelected !== null
                      ? `${diffTcaSelected >= 0 ? '+' : ''}${diffTcaSelected.toFixed(1)} pp vs pinned · Ext $${selectedResult.externalityUsdMwh.toFixed(0)}/MWh`
                      : `Unpriced ext. $${selectedResult.externalityUsdMwh.toFixed(1)} / MWh`
                  }
                  deltaTone={
                    compareEnabled && diffTcaSelected !== null
                      ? Math.abs(diffTcaSelected) < 0.05
                        ? 'neutral'
                        : diffTcaSelected > 0
                          ? 'positive'
                          : 'negative'
                      : selectedResult.tTca < 0.55
                        ? 'negative'
                        : 'positive'
                  }
                  provenance={
                    <ProvenancePopover
                      indicatorId="tTca"
                      countryResult={selectedResult}
                      liveRow={liveEconomyMap?.get(selectedResult.iso3)}
                      align="right"
                    />
                  }
                />
              </div>
            </section>
          )}

          {/* Optional Live Equation Specification Panel */}
          {showFormulas && selectedResult && (
            <section
              id="indices-equations-panel"
              aria-label="Live parameterized scientific equations"
              className="bg-slate-900 text-slate-100 rounded-lg p-5 text-xs leading-relaxed space-y-3 border border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="text-slate-200 font-semibold text-xs">
                  Live Parameterized Scientific Equations — {selectedResult.name} ({selectedResult.iso3})
                </div>
                <div className="text-[11px] text-slate-400">
                  Non-compensatory geometric aggregation · Live substitution
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
                <div className="space-y-2.5 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-sky-400">
                    Dual-Era Energy Security Index (DE-ESI)
                  </div>
                  <div className="text-sky-300">
                    <MathFormula
                      display
                      tex={`\\mathrm{DE\\text{-}ESI} = \\left(S_{\\mathrm{fos}}^{${params.w1Fossil.toFixed(1)}} \\cdot S_{\\mathrm{min}}^{${params.w2Mineral.toFixed(1)}} \\cdot S_{\\mathrm{flex}}^{${params.w3Flex.toFixed(1)}}\\right)^{\\!\\frac{1}{${(params.w1Fossil + params.w2Mineral + params.w3Flex).toFixed(1)}}} = ${selectedResult.deEsi.toFixed(4)}`}
                    />
                  </div>
                  <div className="text-slate-200 space-y-1.5 border-t border-slate-800/80 pt-2.5">
                    <MathFormula
                      display
                      tex={`S_{\\mathrm{fos}} = \\exp\\!\\left(-\\sum_{f} \\omega_f \\,\\mathrm{IDR}_f \\sum_{p} s_{f,p}^2 (1 + \\rho_{f,p})\\right) = e^{-${selectedResult.rFossilTotal.toFixed(3)}} = ${selectedResult.sFossil.toFixed(4)}`}
                    />
                    <MathFormula
                      display
                      tex={`S_{\\mathrm{min}} = \\exp\\!\\left(-\\sum_{m} \\omega_m \\,\\mathrm{IDR}_m \\sum_{p} s_{m,p}^2 (1 + \\rho_{m,p})\\right) = e^{-${selectedResult.rMineralTotal.toFixed(3)}} = ${selectedResult.sMineral.toFixed(4)}`}
                    />
                    <MathFormula
                      display
                      tex={`S_{\\mathrm{flex}} = \\Phi_{\\mathrm{flex}}^{\\lambda}\\,\\exp\\!\\left(-\\kappa\\,\\mathrm{SAIDI}\\right)^{1-\\lambda} = (${selectedResult.phiFlexRatio.toFixed(3)})^{${params.lambdaFlex.toFixed(2)}} \\cdot e^{-(${toSciTex(params.kappaSaidi, 2)})(${selectedResult.saidiHours.toFixed(2)}) \\cdot ${(1 - params.lambdaFlex).toFixed(2)}} = ${selectedResult.sFlex.toFixed(4)}`}
                    />
                  </div>
                </div>

                <div className="space-y-2.5 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                    Safe &amp; Just Energy Sustainability Index (SJ-ESI)
                  </div>
                  <div className="text-emerald-300">
                    <MathFormula
                      display
                      tex={`\\mathrm{SJ\\text{-}ESI} = \\left(E_{\\mathrm{safe}}^{${params.v1Safe.toFixed(1)}} \\cdot J_{\\mathrm{just}}^{${params.v2Just.toFixed(1)}} \\cdot T_{\\mathrm{tca}}^{${params.v3Tca.toFixed(1)}}\\right)^{\\!\\frac{1}{${(params.v1Safe + params.v2Just + params.v3Tca).toFixed(1)}}} = ${selectedResult.sjEsi.toFixed(4)}`}
                    />
                  </div>
                  <div className="text-slate-200 space-y-1.5 border-t border-slate-800/80 pt-2.5">
                    <MathFormula
                      display
                      tex={`E_{\\mathrm{safe}} = \\exp\\!\\left(-\\frac{1}{N_b}\\sum_{b=1}^{N_b}\\gamma_b\\left[\\max\\!\\left(0,\\frac{x_b - L_b}{L_b}\\right)\\right]^{\\alpha}\\right) = e^{-${selectedResult.overshootIndex.toFixed(3)}} = ${selectedResult.eSafe.toFixed(4)}\\;\\;(\\alpha = ${params.alphaOvershoot.toFixed(2)})`}
                    />
                    <MathFormula
                      display
                      tex={`J_{\\mathrm{just}} = \\mathrm{Acc}^{\\mu}\\cdot\\mathrm{Aff}^{1-\\mu} = (${selectedResult.accUniversal.toFixed(3)})^{${params.muAccess.toFixed(2)}} \\cdot (${selectedProfile.affordableHouseholdsShare.toFixed(2)})^{${(1 - params.muAccess).toFixed(2)}} = ${selectedResult.jJust.toFixed(4)}`}
                    />
                    <MathFormula
                      display
                      tex={`T_{\\mathrm{tca}} = \\frac{P^{\\mathrm{mkt}}}{P^{\\mathrm{mkt}} + \\sum_b \\mathrm{MEF}_b\\,\\tau_b} = \\frac{\\$${selectedProfile.retailPriceUsdMwh}}{\\$${selectedProfile.retailPriceUsdMwh} + \\$${selectedResult.externalityUsdMwh.toFixed(1)}} = ${selectedResult.tTca.toFixed(4)}`}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Dual Visualization Row: Focal Vector Quadrant + 6-Pillar Spider Calibration */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.48fr_1fr] gap-6 items-stretch">
            {/* Quadrant Vector Plot / Interactive Choropleth World Map */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    {visualMode === 'quadrant'
                      ? `Transition Security vs. Sustainability Quadrant${compareEnabled ? ' (Displacement Vectors)' : ''}`
                      : 'Interactive Global Choropleth Map (250 Territories)'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {visualMode === 'quadrant'
                      ? compareEnabled
                        ? 'Solid vectors = security gain · Dashed vectors = security loss from Pinned Baseline to Active Scenario.'
                        : 'Colorblind-safe regional shapes. Click any economy to inspect pillars or export 180mm figures.'
                      : 'Toggle index metric or regional viewport zoom to identify geopolitical and sustainability vulnerability clusters.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <div
                    role="group"
                    aria-label="Visualization view mode"
                    className="inline-flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200"
                  >
                    <button
                      type="button"
                      aria-pressed={visualMode === 'map'}
                      onClick={() => setVisualMode('map')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        visualMode === 'map'
                          ? 'bg-white text-slate-950 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <Globe className="w-3 h-3" aria-hidden="true" />
                      <span>World Map</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={visualMode === 'quadrant'}
                      onClick={() => setVisualMode('quadrant')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        visualMode === 'quadrant'
                          ? 'bg-white text-slate-950 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <ScatterChart className="w-3 h-3" aria-hidden="true" />
                      <span>Quadrant</span>
                    </button>
                  </div>

                  {visualMode === 'quadrant' && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportQuadrantSvg}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportQuadrantPng}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>300-DPI</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {visualMode === 'quadrant' ? (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 mb-2">
                    {compareEnabled && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-2.5 h-2.5 rounded-full border border-dashed border-slate-500 bg-white inline-block" />
                        <span>Solid = Gain · Dashed = Loss</span>
                      </span>
                    )}
                    {(['Europe', 'Americas', 'Asia-Pacific', 'Africa & MENA'] as const).map((rg) => {
                      const shape = REGION_SHAPE_MAP[rg];
                      const color = REGION_COLOR_MAP[rg];
                      return (
                        <span key={rg} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
                            {shape === 'circle' && <circle cx="6" cy="6" r="4.5" fill={color} />}
                            {shape === 'triangle' && <polygon points="6,1 11,10.5 1,10.5" fill={color} />}
                            {shape === 'diamond' && <polygon points="6,1 11,6 6,11 1,6" fill={color} />}
                            {shape === 'square' && <rect x="1.8" y="1.8" width="8.4" height="8.4" rx="1" fill={color} />}
                          </svg>
                          <span>{rg}</span>
                        </span>
                      );
                    })}
                  </div>

                  <QuadrantVectorPlot
                    svgRef={quadrantSvgRef}
                    activeResults={filteredResults}
                    baselineResults={baselineResults}
                    compareEnabled={compareEnabled}
                    selectedIso={selectedIso}
                    onSelectIso={onSelectIso}
                  />
                </>
              ) : (
                <WorldChoroplethMap
                  results={results}
                  selectedIso={selectedIso}
                  onSelectIso={onSelectIso}
                />
              )}
            </section>

            {/* 6-Pillar Spider Calibration Chart */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="mb-2">
                <h2 className="text-sm font-semibold text-slate-950">
                  6-Pillar Structural Calibration — {selectedResult?.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {compareEnabled
                    ? 'Overlaid comparison: dashed slate baseline vs. solid cobalt active scenario (0–100 scale).'
                    : 'Normalized sub-index profile (0–100 scale) highlighting non-compensatory bottlenecks.'}
                </p>
              </div>

              <div className="h-[290px] sm:h-[305px] w-full flex-1 [&_.recharts-surface]:overflow-visible">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <RadarChart
                    cx="50%"
                    cy="50%"
                    outerRadius="63%"
                    margin={{ top: 20, right: 44, bottom: 20, left: 44 }}
                    data={radarData}
                  >
                    <PolarGrid stroke={ct.polarGridStroke} />
                    <PolarAngleAxis
                      dataKey="pillar"
                      tick={(props: {
                        x?: number | string;
                        y?: number | string;
                        cx?: number | string;
                        cy?: number | string;
                        payload?: { value?: string };
                      }) => {
                        const x = Number(props.x ?? 0);
                        const y = Number(props.y ?? 0);
                        const cx = Number(props.cx ?? 0);
                        const cy = Number(props.cy ?? 0);
                        const raw = String(props.payload?.value ?? '');
                        const dx = x - cx;
                        const dy = y - cy;
                        const isTop = dy < -10 && Math.abs(dx) < 12;
                        const isBottom = dy > 10 && Math.abs(dx) < 12;
                        const lines =
                          !isTop && !isBottom && raw.includes(' ')
                            ? raw.split(' ')
                            : [raw];
                        const anchor: 'start' | 'middle' | 'end' =
                          isTop || isBottom ? 'middle' : dx > 0 ? 'start' : 'end';
                        const offsetX = isTop || isBottom ? 0 : dx > 0 ? 6 : -6;
                        const startY = isTop
                          ? y - 6
                          : isBottom
                            ? y + 12
                            : y - (lines.length > 1 ? 4 : 0);

                        return (
                          <text
                            x={x + offsetX}
                            y={startY}
                            textAnchor={anchor}
                            fill={ct.polarAngleFill}
                            fontSize={10.5}
                            fontWeight={500}
                            fontFamily="Public Sans, sans-serif"
                          >
                            {lines.map((word, idx) => (
                              <tspan
                                key={word + idx}
                                x={x + offsetX}
                                dy={idx === 0 ? 0 : 12}
                              >
                                {word}
                              </tspan>
                            ))}
                          </text>
                        );
                      }}
                    />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: ct.polarRadiusFill, fontFamily: 'IBM Plex Mono' }}
                    />
                    {compareEnabled && selectedBaseline && (
                      <Radar
                        name="Pinned Baseline"
                        dataKey="baseline"
                        stroke={ct.isDark ? '#94a3b8' : '#64748b'}
                        strokeDasharray="4 3"
                        fill={ct.isDark ? '#94a3b8' : '#64748b'}
                        fillOpacity={0.14}
                        strokeWidth={1.8}
                      />
                    )}
                    <Radar
                      name={compareEnabled ? 'Active Scenario' : selectedResult?.name ?? 'Selected'}
                      dataKey="score"
                      stroke={ct.isDark ? '#60a5fa' : '#1d4ed8'}
                      fill={ct.isDark ? '#60a5fa' : '#1d4ed8'}
                      fillOpacity={0.22}
                      strokeWidth={2}
                    />
                    {compareEnabled && <Legend wrapperStyle={ct.legendStyle} />}
                    <Tooltip
                      formatter={(val, name) => [`${Number(val ?? 0).toFixed(1)} / 100`, String(name ?? '')]}
                      contentStyle={ct.tooltipStyle}
                      labelStyle={ct.tooltipLabelStyle}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-3 mt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-800 mb-1.5">
                  Primary Clean-Tech Mineral Chokepoints ({selectedProfile.iso3})
                </div>
                <div className="space-y-1 text-xs font-mono tabular-nums text-slate-600">
                  {selectedProfile.mineralSupply.slice(0, 3).map((m) => {
                    const top = m.partners[0];
                    return (
                      <div key={m.mineral} className="flex items-center justify-between">
                        <span className="capitalize font-sans text-slate-700">
                          {m.mineral.replace('_', ' ')} (IDR {(m.idr * 100).toFixed(0)}%)
                        </span>
                        <span>
                          {top.partnerName} {(top.share * 100).toFixed(0)}% ·{' '}
                          <MathFormula tex={`\\rho = ${top.chokepointRisk.toFixed(2)}`} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Differential Policy Shock Impact Chart (Compare Mode) */}
          {compareEnabled && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    Differential Policy Shock Impact (Active minus Pinned Baseline, in Index Points)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quantifies exact <MathFormula tex="\Delta\,\mathrm{DE\text{-}ESI}" /> and{' '}
                    <MathFormula tex="\Delta\,\mathrm{SJ\text{-}ESI}" /> shifts (
                    <MathFormula tex="\times 10^{2}" /> pts) across economies, ranked by largest magnitude of change.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Positive (+) = Gain · Negative (−) = Vulnerability / Penalty
                </span>
              </div>

              <div className="h-[225px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={differentialData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={ct.gridStroke} vertical={false} />
                    <XAxis
                      dataKey="iso3"
                      tick={{ fontSize: 11, fill: ct.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                      stroke={ct.axisStroke}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: ct.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                      stroke={ct.axisStroke}
                      unit=" pts"
                    />
                    <ReferenceLine y={0} stroke={ct.zeroLineStroke} />
                    <Tooltip
                      formatter={(val, name) => {
                        const n = Number(val ?? 0);
                        return [`${n >= 0 ? '+' : ''}${n.toFixed(2)} pts`, String(name ?? '')];
                      }}
                      contentStyle={ct.tooltipStyle}
                      labelStyle={ct.tooltipLabelStyle}
                    />
                    <Legend wrapperStyle={ct.legendStyle} />
                    <Bar
                      dataKey="deltaDePts"
                      name="Δ DE-ESI (Security)"
                      fill={ct.isDark ? '#60a5fa' : '#1d4ed8'}
                      radius={[2, 2, 0, 0]}
                    />
                    <Bar
                      dataKey="deltaSjPts"
                      name="Δ SJ-ESI (Sustainability)"
                      fill={ct.isDark ? '#2dd4bf' : '#0f766e'}
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Monte Carlo Sensitivity & 95% Rank Confidence Interval Fan Chart */}
          {showMonteCarlo && (
            <MonteCarloRankChart
              mcSummaries={filteredMc}
              params={params}
              selectedIso={selectedIso}
              onSelectIso={onSelectIso}
              draws={mcDraws}
              onChangeDraws={onChangeMcDraws}
              isComputing={mcComputing}
              durationMs={mcDurationMs}
            />
          )}

          {/* High-Density Global Panel Table with Monte Carlo 95% Rank CIs */}
          <section aria-label="Global economy index panel" className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filter economies by region"
                className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md"
              >
                {REGION_FILTERS.map((rg) => (
                  <button
                    key={rg}
                    type="button"
                    aria-pressed={regionFilter === rg}
                    onClick={() => {
                      onChangeRegionFilter(rg);
                      setPageIndex(0);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      regionFilter === rg
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {rg} ({regionCounts[rg]})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label={`Search ${results.length} countries and territories`}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPageIndex(0);
                    }}
                    placeholder={`Search ${results.length} countries & territories...`}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPageIndex(0);
                  }}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700 font-medium focus:outline-none focus:border-blue-600"
                >
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                  <option value={0}>All ({filteredResults.length})</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Economy / Territory</th>
                    <SortableHeader label="DE-ESI" ariaLabel="Sort by Dual-Era Energy Security Index (DE-ESI)" field="deEsi" active={sortField} desc={sortDesc} onSort={handleSort} />
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">DE Rank [95% CI]</th>
                    <SortableHeader label={<MathFormula tex="S_{\mathrm{fos}}" />} ariaLabel="Sort by Fossil Supply Security (S_fos)" field="sFossil" active={sortField} desc={sortDesc} onSort={handleSort} />
                    <SortableHeader label={<MathFormula tex="S_{\mathrm{min}}" />} ariaLabel="Sort by Critical Mineral Security (S_min)" field="sMineral" active={sortField} desc={sortDesc} onSort={handleSort} />
                    <SortableHeader label={<MathFormula tex="S_{\mathrm{flex}}" />} ariaLabel="Sort by Grid Flexibility Security (S_flex)" field="sFlex" active={sortField} desc={sortDesc} onSort={handleSort} />
                    <SortableHeader label="SJ-ESI" ariaLabel="Sort by Safe and Just Energy Sustainability Index (SJ-ESI)" field="sjEsi" active={sortField} desc={sortDesc} onSort={handleSort} />
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">SJ Rank [95% CI]</th>
                    <SortableHeader label={<MathFormula tex="T_{\mathrm{tca}}" />} ariaLabel="Sort by True-Cost Affordability (T_tca)" field="tTca" active={sortField} desc={sortDesc} onSort={handleSort} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedResults.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        No economies match the current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedResults.map((row) => {
                      const isSelected = row.iso3 === selectedIso;
                      const pinned = compareEnabled ? baselineMap.get(row.iso3) : null;
                      const mc = mcMap.get(row.iso3);
                      const dDe = pinned ? row.deEsi - pinned.deEsi : row.deEsiDelta;
                      const dSj = pinned ? row.sjEsi - pinned.sjEsi : 0;
                      const showDeDelta = compareEnabled ? pinned !== null : params.shockScenario !== 'baseline';

                      return (
                        <tr
                          key={row.iso3}
                          tabIndex={0}
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => onSelectIso(row.iso3)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectIso(row.iso3);
                            }
                          }}
                          className={`transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-950">{row.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {row.iso3} · {row.regionGroup}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-950 whitespace-nowrap">
                            {row.deEsi.toFixed(3)}
                            {showDeDelta && Math.abs(dDe) >= 0.0005 && (
                              <span
                                className={`ml-1.5 text-[11px] font-normal ${
                                  dDe >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                ({dDe >= 0 ? '+' : ''}
                                {(dDe * 100).toFixed(1)})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {mc ? `#${mc.deRankMedian} [${mc.deRankLow95}–${mc.deRankHigh95}]` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {row.sFossil.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {row.sMineral.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {row.sFlex.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-800 whitespace-nowrap">
                            {row.sjEsi.toFixed(3)}
                            {compareEnabled && pinned && Math.abs(dSj) >= 0.0005 && (
                              <span
                                className={`ml-1.5 text-[11px] font-normal ${
                                  dSj >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                ({dSj >= 0 ? '+' : ''}
                                {(dSj * 100).toFixed(1)})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {mc ? `#${mc.sjRankMedian} [${mc.sjRankLow95}–${mc.sjRankHigh95}]` : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.tTca.toFixed(3)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {pageSize > 0 && filteredResults.length > pageSize && (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="font-mono tabular-nums">
                  Showing {safePageIndex * pageSize + 1}–{Math.min((safePageIndex + 1) * pageSize, filteredResults.length)} of {filteredResults.length} territories
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePageIndex === 0}
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="font-mono tabular-nums px-2">
                    Page {safePageIndex + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePageIndex >= totalPages - 1}
                    onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <PublicationExportModal
        isOpen={pubStudioOpen}
        onClose={() => setPubStudioOpen(false)}
        activeResults={filteredResults}
        allResults={results}
        baselineResults={baselineResults}
        mcSummaries={filteredMc}
        params={params}
        selectedIso={selectedIso}
        compareEnabled={compareEnabled}
        baselineLabel={baselineLabel}
        regionFilter={regionFilter}
      />
    </div>
  );
}

function SliderControl({
  label,
  value,
  baselineValue,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: ReactNode;
  value: number;
  baselineValue?: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  const sliderId = useId();
  const changed = baselineValue !== undefined && Math.abs(value - baselineValue) > 1e-6;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <label htmlFor={sliderId} className="text-slate-700 truncate cursor-pointer">
          {label}
        </label>
        <span className="font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
          {display}
          {changed && (
            <span className="text-[11px] text-slate-500 ml-1">
              (base {baselineValue >= 20 ? `$${baselineValue}` : baselineValue.toFixed(2)})
            </span>
          )}
        </span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full sci-slider"
      />
    </div>
  );
}

function KpiCell({
  label,
  value,
  unit,
  delta,
  deltaTone,
  provenance,
}: {
  label: ReactNode;
  value: string;
  unit: ReactNode;
  delta: string;
  deltaTone: 'neutral' | 'positive' | 'negative' | 'warning';
  provenance?: ReactNode;
}) {
  const toneClass =
    deltaTone === 'positive'
      ? 'text-emerald-700'
      : deltaTone === 'negative'
        ? 'text-rose-700'
        : deltaTone === 'warning'
          ? 'text-amber-700'
          : 'text-slate-600';

  return (
    <div className="space-y-1">
      <div className="text-xs text-slate-600 font-medium">{label}</div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-bold font-mono tabular-nums text-slate-950">{value}</span>
        <span className="text-xs font-mono text-slate-500">{unit}</span>
      </div>
      <div className={`text-xs font-mono tabular-nums ${toneClass}`}>{delta}</div>
      {provenance && <div className="pt-0.5">{provenance}</div>}
    </div>
  );
}

function SortableHeader({
  label,
  ariaLabel,
  field,
  active,
  desc,
  onSort,
}: {
  label: ReactNode;
  ariaLabel: string;
  field: SortField;
  active: SortField;
  desc: boolean;
  onSort: (f: SortField) => void;
}) {
  const isActive = active === field;
  return (
    <th
      aria-sort={isActive ? (desc ? 'descending' : 'ascending') : 'none'}
      className="py-2.5 px-3 text-right whitespace-nowrap"
    >
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
          isActive ? 'text-blue-700' : 'text-slate-700 hover:text-slate-950'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown className={`w-3 h-3 ${isActive ? 'opacity-100' : 'opacity-45'}`} aria-hidden="true" />
      </button>
    </th>
  );
}
