import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { CodeDatabankLab } from './components/CodeDatabankLab';
import { CsvUploadModal } from './components/CsvUploadModal';
import { ExergyMrioLab } from './components/ExergyMrioLab';
import { ExportModal } from './components/ExportModal';
import { HarmonizerLab } from './components/HarmonizerLab';
import { Header } from './components/Header';
import { HourlyGridLab } from './components/HourlyGridLab';
import { IndicesWorkbench } from './components/IndicesWorkbench';
import { ReproduceDrawer } from './components/ReproduceDrawer';
import { ScorecardEmbedModal } from './components/ScorecardEmbedModal';
import { WarGameLab } from './components/WarGameLab';
import {
  DEFAULT_MODEL_PARAMETERS,
  GLOBAL_COUNTRIES,
  SHOCK_SCENARIOS,
} from './data/globalEnergyDataset';
import {
  computeAllCountries,
  computeConservationAudit,
  runMonteCarloSensitivity,
} from './engine/mathEngine';
import { buildShareableScenarioUrl, decodeScenarioFromUrl } from './engine/urlState';
import type { CountryEnergyProfile, ModelParameters, WorkspaceTab } from './types/energy';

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

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('indices');
  const [params, setParams] = useState<ModelParameters>(initialUrl.params);
  const [selectedIso, setSelectedIso] = useState<string>(initialUrl.selectedIso);
  const [customProfiles, setCustomProfiles] = useState<CountryEnergyProfile[]>([]);

  const [exportOpen, setExportOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [reproduceOpen, setReproduceOpen] = useState(false);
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

  const mcSummaries = useMemo(
    () => runMonteCarloSensitivity(allCountries, params, 250),
    [allCountries, params]
  );

  const conservationAudit = useMemo(
    () => computeConservationAudit(allCountries, params),
    [allCountries, params]
  );

  const shareUrl = useMemo(
    () => buildShareableScenarioUrl(params, selectedIso, compareEnabled, baselineParams),
    [params, selectedIso, compareEnabled, baselineParams]
  );

  const selectedResult = useMemo(
    () => computedResults.find((r) => r.iso3 === selectedIso) ?? computedResults[0],
    [computedResults, selectedIso]
  );

  const selectedMc = useMemo(
    () => mcSummaries.find((m) => m.iso3 === selectedIso),
    [mcSummaries, selectedIso]
  );

  const handleResetParams = () => {
    setParams(DEFAULT_MODEL_PARAMETERS);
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-[#1b4b8a] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {`Active module: ${activeModuleTitle[activeTab]}. Selected territory: ${selectedResult?.name ?? selectedIso}. Scenario: ${SHOCK_SCENARIOS[params.shockScenario].shortLabel}.${compareEnabled ? ` Comparing against ${baselineLabel}.` : ''}`}
      </div>

      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenExport={() => setExportOpen(true)}
        onOpenReproduce={() => setReproduceOpen(true)}
      />

      <main
        id="main-content"
        tabIndex={-1}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="flex-1 outline-none"
      >
        {activeTab === 'indices' && (
          <IndicesWorkbench
            countries={allCountries}
            customCount={customProfiles.length}
            params={params}
            results={computedResults}
            mcSummaries={mcSummaries}
            selectedIso={selectedIso}
            onSelectIso={setSelectedIso}
            onUpdateParams={setParams}
            onResetParams={handleResetParams}
            compareEnabled={compareEnabled}
            baselineParams={baselineParams}
            baselineResults={baselineResults}
            baselineLabel={baselineLabel}
            shareUrl={shareUrl}
            onToggleCompare={handleToggleCompare}
            onPinBaseline={handlePinCurrentAsBaseline}
            onSwapScenarios={handleSwapScenarios}
            onOpenCsvUpload={() => setCsvModalOpen(true)}
            onOpenScorecard={() => setScorecardOpen(true)}
          />
        )}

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
          />
        )}

        {activeTab === 'databank' && (
          <CodeDatabankLab
            params={params}
            results={computedResults}
            mcSummaries={mcSummaries}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0c1220]/90 backdrop-blur-xs mt-12 transition-colors">
        <div className="max-w-[1440px] mx-auto px-6 py-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-[var(--font-serif)] text-sm font-semibold text-slate-900 dark:text-slate-100">
                ExergiaLab
              </span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
              <span className="text-slate-700 dark:text-slate-300">
                Samuel Asumadu Sarkodie · Independent Researcher
              </span>
              <a
                href={ZENODO_DOI_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6d3cb] dark:border-[#b08d57]/35 bg-[#f9f8f4] dark:bg-[#151e30] font-mono text-[11px] text-[#78551f] dark:text-[#e2c07d] hover:border-[#b08d57] transition-colors"
              >
                <span>DOI: 10.5281/zenodo.24768655</span>
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleCopyCitation}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1b2840] transition-colors cursor-pointer"
              >
                {copiedCitation ? (
                  <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                )}
                <span>{copiedCitation ? 'Citation Copied' : 'Copy Citation'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Open-Access Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch &amp; Safe-Just Sustainability Workbench
            </p>
          </div>
          <nav aria-label="Footer quick links" className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('harmonizer')}
              className="py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Dataset Crosswalk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('databank')}
              className="py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Python · R · Stata · CI &amp; Packages
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Download Replication Bundle
            </button>
          </nav>
        </div>
      </footer>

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
    </div>
  );
}
