import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { CodeDatabankLab } from './components/CodeDatabankLab';
import { CommandPalette } from './components/CommandPalette';
import { CompareCountriesModal } from './components/CompareCountriesModal';
import { CsvUploadModal } from './components/CsvUploadModal';
import { EmbeddedScorecardView } from './components/EmbeddedScorecardView';
import { ExergyMrioLab } from './components/ExergyMrioLab';
import { ExportModal } from './components/ExportModal';
import { HarmonizerLab } from './components/HarmonizerLab';
import { Header } from './components/Header';
import { HourlyGridLab } from './components/HourlyGridLab';
import { IndicesWorkbench } from './components/IndicesWorkbench';
import { MobileBriefingView } from './components/MobileBriefingView';
import { MobileNavDrawer } from './components/MobileNavDrawer';
import { PolicyBriefModal } from './components/PolicyBriefModal';
import { ReproduceDrawer } from './components/ReproduceDrawer';
import { ScorecardEmbedModal } from './components/ScorecardEmbedModal';
import { SensitivitySweeperModal } from './components/SensitivitySweeperModal';
import { TeachingLabModal } from './components/TeachingLabModal';
import { WarGameLab } from './components/WarGameLab';
import {
  DEFAULT_MODEL_PARAMETERS,
  GLOBAL_COUNTRIES,
  SHOCK_SCENARIOS,
} from './data/globalEnergyDataset';
import type { GuidedPolicyStory } from './data/guidedPresets';
import {
  computeAllCountries,
  computeConservationAudit,
} from './engine/mathEngine';
import {
  listStoredPortfolios,
  loadScenarioBookmarks,
  persistScenarioBookmarks,
  type SavedScenarioBookmark,
} from './engine/portfolioStorage';
import {
  buildShareableScenarioUrl,
  decodeScenarioFromUrl,
  type WarGameUrlState,
} from './engine/urlState';
import { useCountrySeo } from './hooks/useCountrySeo';
import { useMonteCarloWorker } from './hooks/useMonteCarloWorker';
import type {
  CountryEnergyProfile,
  LiveEconomyRow,
  LiveEmpiricalBundle,
  ModelParameters,
  RegionGroup,
  WorkspaceTab,
} from './types/energy';

function cloneParams(p: ModelParameters): ModelParameters {
  return {
    ...p,
    exergyFactors: { ...p.exergyFactors },
    era5: { ...p.era5 },
  };
}

const ZENODO_DOI_URL = 'https://doi.org/10.5281/zenodo.24768655';
const APA_CITATION =
  'Sarkodie, S. A. (2026). ExergiaLab: Polyglot Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch, and Safe-Just Sustainability Framework (v1.1.2-code) (Version v1.1.2-code) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.24768655';

export default function App() {
  const initialUrl = useMemo(() => decodeScenarioFromUrl(), []);

  // Lightweight responsive iframe embed mode (`/embed/scorecard/:iso`)
  if (initialUrl.isEmbedScorecard) {
    return (
      <EmbeddedScorecardView
        initialIso={initialUrl.selectedIso}
        initialParams={initialUrl.params}
      />
    );
  }

  return <ExergiaLabWorkspace initialUrl={initialUrl} />;
}

function ExergiaLabWorkspace({
  initialUrl,
}: {
  initialUrl: ReturnType<typeof decodeScenarioFromUrl>;
}) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialUrl.activeTab);
  const [regionFilter, setRegionFilter] = useState<RegionGroup>(initialUrl.regionFilter);
  const [params, setParams] = useState<ModelParameters>(initialUrl.params);
  const [selectedIso, setSelectedIso] = useState<string>(initialUrl.selectedIso);
  const [compareIso, setCompareIso] = useState<string>(
    initialUrl.compareIso ?? (initialUrl.selectedIso === 'FRA' ? 'DEU' : 'FRA')
  );
  const [warGameState, setWarGameState] = useState<WarGameUrlState>(initialUrl.warGame);
  const [customProfiles, setCustomProfiles] = useState<CountryEnergyProfile[]>([]);
  const [bookmarks, setBookmarks] = useState<SavedScenarioBookmark[]>(() =>
    loadScenarioBookmarks()
  );
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [liveEconomyMap, setLiveEconomyMap] = useState<Map<string, LiveEconomyRow>>(
    () => new Map()
  );

  // Mobile Briefing Mode defaults on for narrow phone viewports without explicit URL scenario
  const [mobileBriefingMode, setMobileBriefingMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 && !initialUrl.hasUrlScenario && initialUrl.activeTab === 'indices';
  });

  // Modals & Drawers
  const [exportOpen, setExportOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [reproduceOpen, setReproduceOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [h2hOpen, setH2hOpen] = useState<boolean>(Boolean(initialUrl.compareIso));
  const [policyBriefOpen, setPolicyBriefOpen] = useState(false);
  const [sweeperOpen, setSweeperOpen] = useState(false);
  const [teachingLabOpen, setTeachingLabOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [copiedCitation, setCopiedCitation] = useState(false);

  // Compare Scenario state: pinned baseline parameters overlaid against live active parameters
  const [compareEnabled, setCompareEnabled] = useState<boolean>(initialUrl.compareEnabled);
  const [baselineParams, setBaselineParams] = useState<ModelParameters | null>(
    initialUrl.baselineParams
  );
  const [baselineLabel, setBaselineLabel] = useState<string>(() =>
    initialUrl.baselineParams
      ? `${SHOCK_SCENARIOS[initialUrl.baselineParams.shockScenario].shortLabel} (SCC $${initialUrl.baselineParams.sccUsdPerTonne}/t)`
      : '2025 Baseline Calibration'
  );

  // Global ⌘K / Ctrl+K keyboard shortcut for Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto-restore latest custom CSV portfolio from IndexedDB & fetch live provenance map
  useEffect(() => {
    let active = true;
    listStoredPortfolios()
      .then((records) => {
        if (active && records.length > 0 && records[0].profiles.length > 0) {
          setCustomProfiles(records[0].profiles);
        }
      })
      .catch(() => {
        // IndexedDB unavailable
      });

    fetch('/data/exergialab_live.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((bundle: LiveEmpiricalBundle | null) => {
        if (!active || !bundle?.economies) return;
        const map = new Map<string, LiveEconomyRow>();
        for (const row of bundle.economies) {
          map.set(row.iso3_code, row);
        }
        setLiveEconomyMap(map);
      })
      .catch(() => {
        // Offline or unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist Scenario Bookmarks to localStorage
  const handleChangeBookmarks = useCallback((next: SavedScenarioBookmark[]) => {
    setBookmarks(next);
    persistScenarioBookmarks(next);
  }, []);

  const allCountries = useMemo(
    () => [...GLOBAL_COUNTRIES, ...customProfiles],
    [customProfiles]
  );

  const computedResults = useMemo(
    () => computeAllCountries(allCountries, params),
    [allCountries, params]
  );

  const baselineResults = useMemo(
    () => (baselineParams ? computeAllCountries(allCountries, baselineParams) : null),
    [allCountries, baselineParams]
  );

  // Offloaded Web Worker Monte Carlo Sensitivity (250 Fast / 1,000 Publication Precision)
  const {
    summaries: mcSummaries,
    isComputing: mcComputing,
    durationMs: mcDurationMs,
    draws: mcDraws,
    setDraws: setMcDraws,
  } = useMonteCarloWorker(allCountries, params, 250);

  const conservationAudit = useMemo(
    () => computeConservationAudit(allCountries, params),
    [allCountries, params]
  );

  const shareUrl = useMemo(
    () =>
      buildShareableScenarioUrl(params, selectedIso, compareEnabled, baselineParams, {
        activeTab,
        regionFilter,
        warGame: warGameState,
        compareIso: h2hOpen ? compareIso : null,
      }),
    [
      params,
      selectedIso,
      compareEnabled,
      baselineParams,
      activeTab,
      regionFilter,
      warGameState,
      h2hOpen,
      compareIso,
    ]
  );

  const selectedResult = useMemo(
    () => computedResults.find((r) => r.iso3 === selectedIso) ?? computedResults[0],
    [computedResults, selectedIso]
  );

  const selectedCountry = useMemo(
    () => allCountries.find((c) => c.iso3 === selectedIso) ?? allCountries[0],
    [allCountries, selectedIso]
  );

  const selectedMc = useMemo(
    () => mcSummaries.find((m) => m.iso3 === selectedIso),
    [mcSummaries, selectedIso]
  );

  const compareResult = useMemo(
    () => (h2hOpen ? computedResults.find((r) => r.iso3 === compareIso) ?? null : null),
    [h2hOpen, computedResults, compareIso]
  );

  useCountrySeo({
    selectedResult,
    allResults: computedResults,
    activeTab,
    params,
    compareResult,
  });

  const handleResetParams = () => {
    setParams(DEFAULT_MODEL_PARAMETERS);
    setActiveStoryId(null);
  };

  const handleToggleCompare = () => {
    if (!compareEnabled) {
      if (!baselineParams) {
        setBaselineParams(cloneParams(params));
        setBaselineLabel(
          `${SHOCK_SCENARIOS[params.shockScenario].shortLabel} (SCC $${params.sccUsdPerTonne}/t)`
        );
      }
      setCompareEnabled(true);
    } else {
      setCompareEnabled(false);
    }
  };

  const handlePinCurrentAsBaseline = () => {
    setBaselineParams(cloneParams(params));
    setBaselineLabel(
      `${SHOCK_SCENARIOS[params.shockScenario].shortLabel} (SCC $${params.sccUsdPerTonne}/t)`
    );
    setCompareEnabled(true);
  };

  const handleSwapScenarios = () => {
    if (!baselineParams) return;
    const prevActive = cloneParams(params);
    const prevBaseline = cloneParams(baselineParams);
    setParams(prevBaseline);
    setBaselineParams(prevActive);
    setBaselineLabel(
      `${SHOCK_SCENARIOS[prevActive.shockScenario].shortLabel} (SCC $${prevActive.sccUsdPerTonne}/t)`
    );
  };

  const handleApplyGuidedStory = (story: GuidedPolicyStory) => {
    setActiveStoryId(story.id);
    if (story.pinBaselineFirst) {
      const base = cloneParams(DEFAULT_MODEL_PARAMETERS);
      setBaselineParams(base);
      setBaselineLabel('2025 Baseline Calibration (SCC $185/t)');
      setCompareEnabled(true);
    }
    setParams({
      ...cloneParams(DEFAULT_MODEL_PARAMETERS),
      ...story.paramPatch,
    });
    if (story.warGamePatch) {
      setWarGameState({ ...story.warGamePatch });
    }
    setSelectedIso(story.focusIso);
    if (story.compareIso) {
      setCompareIso(story.compareIso);
    }
    setActiveTab(story.targetTab);
    setMobileBriefingMode(false);
  };

  const handleLoadTeachingPreset = (
    lockedParams: ModelParameters,
    tab: WorkspaceTab,
    focusIso: string
  ) => {
    setParams(cloneParams(lockedParams));
    setSelectedIso(focusIso);
    setActiveTab(tab);
    setMobileBriefingMode(false);
  };

  const handleApplyCustomCsv = (profiles: CountryEnergyProfile[]) => {
    setCustomProfiles(profiles);
    if (profiles.length > 0) {
      setSelectedIso(profiles[0].iso3);
    }
  };

  const handleClearCustomCsv = () => {
    setCustomProfiles([]);
    if (!GLOBAL_COUNTRIES.some((c) => c.iso3 === selectedIso)) {
      setSelectedIso('DEU');
    }
  };

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(APA_CITATION);
      setCopiedCitation(true);
      setTimeout(() => setCopiedCitation(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const activeModuleTitle: Record<WorkspaceTab, string> = {
    indices: 'Indices Workbench',
    mrio: 'Exergy MRIO & Dynamic EROI Lab',
    hourly: 'Hourly Grid Marginal Dispatch Lab',
    harmonizer: 'Bayesian Energy Balance Harmonizer',
    wargame: 'Geopolitical War-Game & Live Data Lab',
    databank: 'Polyglot Code & Databank Lab',
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-[#b91c1c] dark:focus:bg-[#dc2626] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {`Active module: ${activeModuleTitle[activeTab]}. Selected territory: ${selectedResult?.name ?? selectedIso}. Scenario: ${SHOCK_SCENARIOS[params.shockScenario].shortLabel}.${compareEnabled ? ` Comparing against ${baselineLabel}.` : ''}`}
      </div>

      <Header
        activeTab={activeTab}
        mobileBriefingMode={mobileBriefingMode}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'indices') setMobileBriefingMode(false);
        }}
        onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenReproduce={() => setReproduceOpen(true)}
        onOpenCommandPalette={() => setCommandOpen(true)}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 outline-none"
      >
        <div
          id="active-module-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
        >
        {activeTab === 'indices' && mobileBriefingMode && selectedCountry && selectedResult ? (
          <MobileBriefingView
            countries={allCountries}
            results={computedResults}
            selectedCountry={selectedCountry}
            selectedResult={selectedResult}
            onSelectIso={setSelectedIso}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              if (tab !== 'indices') setMobileBriefingMode(false);
            }}
            onOpenNavDrawer={() => setMobileDrawerOpen(true)}
            onOpenScorecard={() => setScorecardOpen(true)}
            onOpenH2H={() => setH2hOpen(true)}
            onOpenPolicyBrief={() => setPolicyBriefOpen(true)}
            onSwitchToFullWorkbench={() => setMobileBriefingMode(false)}
          />
        ) : activeTab === 'indices' ? (
          <IndicesWorkbench
            countries={allCountries}
            customCount={customProfiles.length}
            params={params}
            results={computedResults}
            mcSummaries={mcSummaries}
            mcDraws={mcDraws}
            onChangeMcDraws={setMcDraws}
            mcComputing={mcComputing}
            mcDurationMs={mcDurationMs}
            selectedIso={selectedIso}
            onSelectIso={setSelectedIso}
            regionFilter={regionFilter}
            onChangeRegionFilter={setRegionFilter}
            onUpdateParams={setParams}
            onLoadParams={(loaded) => setParams(cloneParams(loaded))}
            onResetParams={handleResetParams}
            compareEnabled={compareEnabled}
            baselineParams={baselineParams}
            baselineResults={baselineResults}
            baselineLabel={baselineLabel}
            shareUrl={shareUrl}
            activeStoryId={activeStoryId}
            onApplyStory={handleApplyGuidedStory}
            bookmarks={bookmarks}
            onChangeBookmarks={handleChangeBookmarks}
            liveEconomyMap={liveEconomyMap}
            onToggleCompare={handleToggleCompare}
            onPinBaseline={handlePinCurrentAsBaseline}
            onSwapScenarios={handleSwapScenarios}
            onOpenCsvUpload={() => setCsvModalOpen(true)}
            onOpenScorecard={() => setScorecardOpen(true)}
            onOpenH2H={() => setH2hOpen(true)}
            onOpenPolicyBrief={() => setPolicyBriefOpen(true)}
            onOpenSweeper={() => setSweeperOpen(true)}
            onOpenTeachingLab={() => setTeachingLabOpen(true)}
            onEnableMobileBriefing={() => setMobileBriefingMode(true)}
          />
        ) : null}

        {activeTab === 'mrio' && (
          <ExergyMrioLab
            params={params}
            audit={conservationAudit}
            onUpdateParams={setParams}
          />
        )}

        {activeTab === 'hourly' && (
          <HourlyGridLab
            countries={allCountries}
            params={params}
            selectedIso={selectedIso}
            onSelectIso={setSelectedIso}
            onUpdateParams={setParams}
          />
        )}

        {activeTab === 'harmonizer' && (
          <HarmonizerLab
            countries={allCountries}
            results={computedResults}
            selectedIso={selectedIso}
            onSelectIso={setSelectedIso}
          />
        )}

        {activeTab === 'wargame' && (
          <WarGameLab
            selectedIso={selectedIso}
            onSelectIso={setSelectedIso}
            onOpenScorecard={() => setScorecardOpen(true)}
            warGameState={warGameState}
            onChangeWarGameState={setWarGameState}
          />
        )}

        {activeTab === 'databank' && (
          <CodeDatabankLab
            params={params}
            results={computedResults}
            mcSummaries={mcSummaries}
          />
        )}
        </div>
      </main>

      <footer className="border-t border-black/15 dark:border-white/10 bg-[#e8e3dc]/95 dark:bg-[#0f0f0f]/95 backdrop-blur-xs mt-12 transition-colors">
        <div className="max-w-[1440px] mx-auto px-6 py-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-[#44403c] dark:text-[#d4d4d8]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-[var(--font-serif)] text-sm font-semibold text-[#18181b] dark:text-[#f5f5f5]">
                ExergiaLab
              </span>
              <span aria-hidden="true" className="text-[#78716c] dark:text-[#71717a]">·</span>
              <span className="text-[#2e2b28] dark:text-[#e4e4e7]">
                Samuel Asumadu Sarkodie · El99Link Research and Technologies LTD, Kumasi, Ghana
              </span>
              <a
                href={ZENODO_DOI_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#b91c1c]/30 dark:border-[#f87171]/35 bg-[#f4f0e8] dark:bg-[#171719] font-mono text-[11px] text-[#b91c1c] dark:text-[#fca5a5] hover:border-[#b91c1c] dark:hover:border-[#ef4444] transition-colors"
              >
                <span>DOI: 10.5281/zenodo.24768655</span>
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleCopyCitation}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-black/20 dark:border-white/15 bg-[#f4f0e8] dark:bg-[#171719] text-[#18181b] dark:text-[#e4e4e7] hover:bg-[#faf7f2] dark:hover:bg-[#222226] transition-colors cursor-pointer"
              >
                {copiedCitation ? (
                  <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3 text-[#57534e] dark:text-[#a1a1aa]" aria-hidden="true" />
                )}
                <span>{copiedCitation ? 'Citation Copied' : 'Copy Citation'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#57534e] dark:text-[#a1a1aa]">
              Open-Access Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch &amp; Safe-Just Sustainability Workbench
            </p>
          </div>
          <nav aria-label="Footer quick links" className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setTeachingLabOpen(true)}
              className="py-1 text-[#2e2b28] dark:text-[#d4d4d8] hover:text-[#b91c1c] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              Teaching Lab
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('harmonizer')}
              className="py-1 text-[#2e2b28] dark:text-[#d4d4d8] hover:text-[#b91c1c] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              Dataset Crosswalk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('databank')}
              className="py-1 text-[#2e2b28] dark:text-[#d4d4d8] hover:text-[#b91c1c] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              REST API · Python · R · Stata
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="py-1 text-[#2e2b28] dark:text-[#d4d4d8] hover:text-[#b91c1c] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              Download Replication Bundle
            </button>
          </nav>
        </div>
      </footer>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        results={computedResults}
        onSelectIso={(iso) => {
          setSelectedIso(iso);
        }}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'indices') setMobileBriefingMode(false);
        }}
        onToggleCompareBaseline={handleToggleCompare}
        compareEnabled={compareEnabled}
        onOpenH2H={() => setH2hOpen(true)}
        onOpenScorecard={() => setScorecardOpen(true)}
        onOpenPolicyBrief={() => setPolicyBriefOpen(true)}
        onOpenSweeper={() => setSweeperOpen(true)}
        onOpenTeachingLab={() => setTeachingLabOpen(true)}
        onOpenCsvUpload={() => setCsvModalOpen(true)}
      />

      <CompareCountriesModal
        isOpen={h2hOpen}
        onClose={() => setH2hOpen(false)}
        results={computedResults}
        params={params}
        isoA={selectedIso}
        isoB={compareIso}
        onChangeIsoA={setSelectedIso}
        onChangeIsoB={setCompareIso}
      />

      <PolicyBriefModal
        isOpen={policyBriefOpen}
        onClose={() => setPolicyBriefOpen(false)}
        country={selectedCountry}
        result={selectedResult}
        mcSummary={selectedMc}
        allResults={computedResults}
        params={params}
      />

      <SensitivitySweeperModal
        isOpen={sweeperOpen}
        onClose={() => setSweeperOpen(false)}
        countries={allCountries}
        params={params}
        selectedIso={selectedIso}
      />

      <TeachingLabModal
        isOpen={teachingLabOpen}
        onClose={() => setTeachingLabOpen(false)}
        onLoadPreset={handleLoadTeachingPreset}
      />

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        params={params}
        results={computedResults}
        mcSummaries={mcSummaries}
      />

      <CsvUploadModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        customProfiles={customProfiles}
        onApplyProfiles={handleApplyCustomCsv}
        onClearProfiles={handleClearCustomCsv}
      />

      <ScorecardEmbedModal
        isOpen={scorecardOpen}
        onClose={() => setScorecardOpen(false)}
        result={selectedResult}
        mcSummary={selectedMc}
        params={params}
        shareUrl={shareUrl}
      />

      <ReproduceDrawer
        isOpen={reproduceOpen}
        onClose={() => setReproduceOpen(false)}
        selectedIso={selectedIso}
        params={params}
      />

      <MobileNavDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        activeTab={activeTab}
        mobileBriefingMode={mobileBriefingMode}
        selectedResult={selectedResult}
        onSelectBriefing={() => {
          setActiveTab('indices');
          setMobileBriefingMode(true);
        }}
        onSelectFullIndices={() => {
          setActiveTab('indices');
          setMobileBriefingMode(false);
        }}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'indices') setMobileBriefingMode(false);
        }}
        onOpenScorecard={() => setScorecardOpen(true)}
        onOpenH2H={() => setH2hOpen(true)}
        onOpenPolicyBrief={() => setPolicyBriefOpen(true)}
      />
    </div>
  );
}
