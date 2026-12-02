import { useMemo, useState } from 'react';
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenExport={() => setExportOpen(true)}
        onOpenReproduce={() => setReproduceOpen(true)}
      />

      <main className="flex-1">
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

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            ExergiaLab · Open-Access Energy Security, Exergy MRIO &amp; Sustainability Research Workbench
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('harmonizer')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Dataset Crosswalk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('databank')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Python · R · Stata · CI &amp; Packages
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Download Replication Bundle
            </button>
          </div>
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
