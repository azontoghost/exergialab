import {
  Activity,
  ChevronRight,
  Code2,
  FileText,
  GitCompare,
  Layers,
  LayoutGrid,
  Scale,
  Share2,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type {
  ComputedCountryResult,
  CountryEnergyProfile,
  WorkspaceTab,
} from '../types/energy';

interface MobileBriefingViewProps {
  countries: CountryEnergyProfile[];
  results: ComputedCountryResult[];
  selectedCountry: CountryEnergyProfile;
  selectedResult: ComputedCountryResult;
  onSelectIso: (iso3: string) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenNavDrawer: () => void;
  onOpenScorecard: () => void;
  onOpenH2H: () => void;
  onOpenPolicyBrief: () => void;
  onSwitchToFullWorkbench: () => void;
}

const QUICK_LAB_CHIPS: { id: Exclude<WorkspaceTab, 'indices'>; label: string; icon: typeof Zap }[] = [
  { id: 'mrio', label: 'Exergy MRIO', icon: Zap },
  { id: 'hourly', label: 'Hourly Grid', icon: Activity },
  { id: 'harmonizer', label: 'Harmonizer', icon: Scale },
  { id: 'wargame', label: 'War-Game', icon: ShieldAlert },
  { id: 'databank', label: 'Code & Bank', icon: Code2 },
];

/**
 * Streamlined single-column "Country Briefing" mode styled for both the
 * Charcoal Slate + Red dark workspace and the Editorial Cream morning newspaper
 * light format, paired with a touch-friendly navigation drawer.
 */
export function MobileBriefingView({
  countries,
  results,
  selectedCountry,
  selectedResult,
  onSelectIso,
  onSelectTab,
  onOpenNavDrawer,
  onOpenScorecard,
  onOpenH2H,
  onOpenPolicyBrief,
  onSwitchToFullWorkbench,
}: MobileBriefingViewProps) {
  const sortedByDe = [...results].sort((a, b) => b.deEsi - a.deEsi);
  const deRank = sortedByDe.findIndex((r) => r.iso3 === selectedResult.iso3) + 1;
  const sortedBySj = [...results].sort((a, b) => b.sjEsi - a.sjEsi);
  const sjRank = sortedBySj.findIndex((r) => r.iso3 === selectedResult.iso3) + 1;

  const pillars = [
    { label: 'Fossil Supply Security', val: selectedResult.sFossil, color: '#dc2626' },
    { label: 'Critical Mineral Security', val: selectedResult.sMineral, color: '#d97706' },
    { label: 'Grid Flexibility & SAIDI', val: selectedResult.sFlex, color: '#0d9488' },
    { label: 'Planetary Boundary Safe', val: selectedResult.eSafe, color: '#16a34a' },
    { label: 'Energy Justice & Access', val: selectedResult.jJust, color: '#52525b' },
    { label: 'True-Cost Efficiency', val: selectedResult.tTca, color: '#b91c1c' },
  ];
  const weakestPillar = [...pillars].sort((a, b) => a.val - b.val)[0];
  const topMineral = [...selectedCountry.mineralSupply].sort(
    (a, b) => b.idr * b.pipelineShare - a.idr * a.pipelineShare
  )[0];

  return (
    <div className="max-w-xl mx-auto px-4 pt-4 pb-20 space-y-4">
      {/* Semantic Breadcrumb Trail matching JSON-LD BreadcrumbList */}
      <nav
        aria-label="Country breadcrumb"
        className="flex items-center gap-1.5 text-xs text-[#57534e] dark:text-[#a1a1aa] overflow-x-auto no-scrollbar whitespace-nowrap"
      >
        <button
          type="button"
          onClick={onSwitchToFullWorkbench}
          className="hover:text-[#18181b] dark:hover:text-[#ffffff] transition-colors cursor-pointer"
        >
          Indices
        </button>
        <ChevronRight className="w-3 h-3 shrink-0 text-[#78716c] dark:text-[#71717a]" aria-hidden="true" />
        <span>{selectedResult.regionGroup}</span>
        <ChevronRight className="w-3 h-3 shrink-0 text-[#78716c] dark:text-[#71717a]" aria-hidden="true" />
        <span className="font-semibold text-[#18181b] dark:text-[#f5f5f5]" aria-current="page">
          {selectedResult.iso3}
        </span>
      </nav>

      {/* Header + Modules Drawer Trigger */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#b91c1c] dark:text-[#f87171]">
            Country Briefing · {selectedResult.regionGroup}
          </div>
          <h1 className="text-2xl font-bold text-[#18181b] dark:text-[#f5f5f5] font-[var(--font-serif)] leading-tight mt-0.5">
            {selectedResult.name} ({selectedResult.iso3})
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenNavDrawer}
          aria-label="Open module navigation drawer"
          className="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold text-[#18181b] dark:text-[#f5f5f5] bg-[#f4f0e8] dark:bg-[#171719] hover:bg-[#faf7f2] dark:hover:bg-[#222226] border border-black/20 dark:border-white/16 rounded-xl shadow-2xs whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
        >
          <Layers className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171]" aria-hidden="true" />
          <span>Modules</span>
        </button>
      </div>

      {/* Quick Territory Picker (44px+ touch height) */}
      <div>
        <label htmlFor="briefing-country-select" className="sr-only">
          Select economy for mobile briefing
        </label>
        <select
          id="briefing-country-select"
          value={selectedResult.iso3}
          onChange={(e) => onSelectIso(e.target.value)}
          className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-[#faf7f2] dark:bg-[#171719] border border-black/22 dark:border-white/16 rounded-xl font-medium text-[#18181b] dark:text-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
        >
          {[...countries]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name} ({c.iso3}) — {c.regionGroup}
              </option>
            ))}
        </select>
      </div>

      {/* One-Tap Lab Module Switcher Rail */}
      <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="inline-flex items-center gap-2 pb-0.5">
          <button
            type="button"
            onClick={onSwitchToFullWorkbench}
            className="min-h-[40px] px-3 py-2 inline-flex items-center gap-1.5 rounded-lg bg-[#dfd9cf] dark:bg-[#1c1c20] border border-black/18 dark:border-white/14 text-xs font-semibold text-[#18181b] dark:text-[#f5f5f5] whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#d5cec2] dark:hover:bg-[#26262b] transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#b91c1c] dark:text-[#f87171]" aria-hidden="true" />
            <span>Full Indices</span>
          </button>
          {QUICK_LAB_CHIPS.map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onSelectTab(chip.id)}
                className="min-h-[40px] px-3 py-2 inline-flex items-center gap-1.5 rounded-lg bg-[#f4f0e8] dark:bg-[#171719] border border-black/15 dark:border-white/12 text-xs font-medium text-[#2e2b28] dark:text-[#d4d4d8] whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#faf7f2] dark:hover:bg-[#222226] transition-colors"
              >
                <Icon className="w-3.5 h-3.5 text-[#57534e] dark:text-[#a1a1aa]" aria-hidden="true" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary KPI Pair */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#f4f0e8] dark:bg-[#171719] border border-black/16 dark:border-white/11 rounded-xl p-4">
          <div className="text-xs font-medium text-[#57534e] dark:text-[#a1a1aa]">
            DE-ESI Security
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#b91c1c] dark:text-[#f87171] mt-1">
            {selectedResult.deEsi.toFixed(3)}
          </div>
          <div className="text-xs font-mono tabular-nums text-[#44403c] dark:text-[#d4d4d8] mt-1">
            Rank #{deRank} / {results.length}
          </div>
        </div>

        <div className="bg-[#f4f0e8] dark:bg-[#171719] border border-black/16 dark:border-white/11 rounded-xl p-4">
          <div className="text-xs font-medium text-[#57534e] dark:text-[#a1a1aa]">
            SJ-ESI Sustainability
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-400 mt-1">
            {selectedResult.sjEsi.toFixed(3)}
          </div>
          <div className="text-xs font-mono tabular-nums text-[#44403c] dark:text-[#d4d4d8] mt-1">
            Rank #{sjRank} / {results.length}
          </div>
        </div>
      </div>

      {/* Primary Vulnerability Diagnosis */}
      <div className="bg-[#f4f0e8] dark:bg-[#171719] border border-black/16 dark:border-white/11 rounded-xl p-4 space-y-2.5">
        <div className="text-xs font-semibold text-[#44403c] dark:text-[#d4d4d8]">
          Primary Vulnerability Diagnosis
        </div>
        <p className="text-sm text-[#2e2b28] dark:text-[#d4d4d8] leading-relaxed">
          Weakest structural pillar is{' '}
          <strong className="text-[#18181b] dark:text-white">{weakestPillar.label}</strong> (
          <span className="font-mono tabular-nums">{weakestPillar.val.toFixed(3)}</span>).{' '}
          {selectedResult.fossilMineralGap >= 0
            ? 'Clean-tech critical mineral concentration poses a sharper bottleneck than legacy fossil fuel imports.'
            : 'Legacy oil and gas import dependence outweighs critical mineral supply-chain exposure.'}
        </p>
        {topMineral && (
          <div className="text-xs bg-[#ede8df] dark:bg-[#121214] border border-black/14 dark:border-white/10 rounded-lg p-3 font-mono text-[#2e2b28] dark:text-[#d4d4d8]">
            Top mineral risk:{' '}
            <strong className="capitalize text-[#18181b] dark:text-white">
              {topMineral.mineral.replace('_', ' ')}
            </strong>{' '}
            · IDR {(topMineral.idr * 100).toFixed(0)}% ·{' '}
            {topMineral.partners[0]?.chokepointName ?? 'Global Corridor'}
          </div>
        )}
      </div>

      {/* 6-Pillar Compact Bars */}
      <div className="bg-[#f4f0e8] dark:bg-[#171719] border border-black/16 dark:border-white/11 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#44403c] dark:text-[#d4d4d8]">
            6-Pillar Structural Profile
          </div>
          <span className="text-xs font-mono tabular-nums text-[#57534e] dark:text-[#a1a1aa]">
            TPES {selectedResult.bayesianPosteriorEj.toFixed(2)} EJ (±
            {selectedResult.bayesianRelativeUncertaintyPct.toFixed(1)}%)
          </span>
        </div>
        <div className="space-y-2.5">
          {pillars.map((p) => (
            <div key={p.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#2e2b28] dark:text-[#d4d4d8]">{p.label}</span>
                <span className="font-mono tabular-nums font-semibold text-[#18181b] dark:text-[#f5f5f5]">
                  {p.val.toFixed(3)}
                </span>
              </div>
              <div className="h-2 bg-[#dfd9cf] dark:bg-[#27272a] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.round(p.val * 100)}%`, backgroundColor: p.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rapid Share & Policy Action Buttons (48px+ touch targets) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onOpenScorecard}
          className="min-h-[56px] flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-[#b91c1c] dark:bg-[#dc2626] hover:bg-[#991b1b] dark:hover:bg-[#ef4444] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>Share Card</span>
        </button>
        <button
          type="button"
          onClick={onOpenH2H}
          className="min-h-[56px] flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-[#f4f0e8] dark:bg-[#171719] border border-black/20 dark:border-white/15 text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#faf7f2] dark:hover:bg-[#222226] rounded-xl text-xs font-semibold cursor-pointer transition-colors"
        >
          <GitCompare className="w-4 h-4" aria-hidden="true" />
          <span>Compare</span>
        </button>
        <button
          type="button"
          onClick={onOpenPolicyBrief}
          className="min-h-[56px] flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-[#f4f0e8] dark:bg-[#171719] border border-black/20 dark:border-white/15 text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#faf7f2] dark:hover:bg-[#222226] rounded-xl text-xs font-semibold cursor-pointer transition-colors"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Brief / Slides</span>
        </button>
      </div>

      {/* Thumb-Zone Floating Navigation Dock (compact 52px height, never full-screen) */}
      <div className="fixed bottom-3 inset-x-4 z-30 max-w-xl mx-auto pointer-events-none">
        <div className="pointer-events-auto flex items-center justify-between gap-1.5 p-1.5 rounded-2xl bg-[#f4f0e8]/95 dark:bg-[#141416]/95 backdrop-blur-md border border-black/20 dark:border-white/15 shadow-lg shadow-black/15 dark:shadow-black/50">
          <button
            type="button"
            onClick={onOpenNavDrawer}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#b91c1c] dark:bg-[#dc2626] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>Switch Module</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToFullWorkbench}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#e8e3dc] dark:bg-[#222226] text-[#18181b] dark:text-[#f5f5f5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.98] transition-transform"
          >
            <LayoutGrid className="w-4 h-4 text-[#57534e] dark:text-[#a1a1aa]" aria-hidden="true" />
            <span>Full Workbench</span>
          </button>
        </div>
      </div>
    </div>
  );
}
