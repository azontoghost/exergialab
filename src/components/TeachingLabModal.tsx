import { useState } from 'react';
import JSZip from 'jszip';
import { BookOpen, Check, Download, Lock, X } from 'lucide-react';
import { DEFAULT_MODEL_PARAMETERS } from '../data/globalEnergyDataset';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type { ModelParameters, WorkspaceTab } from '../types/energy';

interface TeachingLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadPreset: (params: ModelParameters, tab: WorkspaceTab, focusIso: string) => void;
}

interface ClassroomProblemSet {
  id: string;
  code: string;
  title: string;
  level: string;
  targetTab: WorkspaceTab;
  focusIso: string;
  lockedParams: ModelParameters;
  objectives: string[];
  deliverables: string;
  starterPython: string;
  starterR: string;
  starterStata: string;
}

const PROBLEM_SETS: ClassroomProblemSet[] = [
  {
    id: 'ps1_chokepoints',
    code: 'PS-01',
    title: 'Dual-Era Security & Chokepoint Elasticity',
    level: 'Graduate Energy Economics · Week 3',
    targetTab: 'indices',
    focusIso: 'JPN',
    lockedParams: {
      ...DEFAULT_MODEL_PARAMETERS,
      shockScenario: 'hormuz_disruption',
      w1Fossil: 1.25,
      w2Mineral: 1.0,
      w3Flex: 1.0,
    },
    objectives: [
      'Derive the non-compensatory elasticity of DE-ESI with respect to maritime chokepoint risk ρ.',
      'Quantify the DE-ESI rank shift for JPN, KOR, DEU, and NOR under a Strait of Hormuz closure.',
      'Explain why geometric aggregation prevents domestic grid flexibility from masking acute LNG import exposure.',
    ],
    deliverables: '2-page econometric memo + Monte Carlo rank-CI figure + replication script.',
    starterPython: `import pandas as pd\nimport requests\n\n# Fetch live ExergiaLab rankings via REST API\nr = requests.get("http://localhost:3000/api/v1/rankings?tier=sovereign&limit=50").json()\ndf = pd.DataFrame(r["data"])\nprint(df[["iso3_code", "de_esi", "s_fossil", "s_mineral", "s_flex"]].head(10))\n# TODO: Simulate Hormuz delta on s_fossil and recompute geometric mean DE-ESI\n`,
    starterR: `library(jsonlite)\nlibrary(dplyr)\n\ndf <- fromJSON("http://localhost:3000/api/v1/rankings?tier=sovereign&limit=50")$data\ndf %>% select(iso3_code, de_esi, s_fossil, s_mineral, s_flex) %>% head(10) %>% print()\n# TODO: Compute non-compensatory DE-ESI elasticity across fossil IDR quartiles\n`,
    starterStata: `* ExergiaLab PS-01 Starter Do-File\n* Load exported CSV from ExergiaLab Sensitivity Sweeper\nimport delimited "exergialab_sweep_w1Fossil.csv", clear\nxtset iso3 sweep_value\nsummarize de_esi s_fossil s_mineral s_flex\n`,
  },
  {
    id: 'ps2_exergy_mrio',
    code: 'PS-02',
    title: 'Carnot Exergy MRIO & Dynamic EROI Boundary Analysis',
    level: 'Industrial Ecology & Thermodynamics · Week 6',
    targetTab: 'mrio',
    focusIso: 'DEU',
    lockedParams: {
      ...DEFAULT_MODEL_PARAMETERS,
      storageHoursForSolar: 6,
      gridReinforcementCapexFactor: 1.25,
    },
    objectives: [
      'Verify Hawkins–Simon non-negativity and global net embodied exergy conservation (Σ NetExp = 0).',
      'Compare raw enthalpy vs. Carnot exergy footprints for EU-27 and China.',
      'Evaluate how 6h LFP storage and declining copper ore grades alter system-level Solar PV EROI.',
    ],
    deliverables: 'Leontief inversion verification notebook + Green-Energy Leakage policy note.',
    starterPython: `import numpy as np\n\n# Verify Hawkins-Simon & spectral radius rho(A) < 1\n# Load ExergiaLab MRIO outputs from /pipeline/src/python/03_exergy_mrio_eroi.py\nprint("PS-02 Exergy MRIO starter ready.")\n`,
    starterR: `# PS-02 Exergy MRIO & Dynamic EROI Starter\n# Inspect exergy-to-enthalpy divergence and net yield (1 - 1/EROI)\n`,
    starterStata: `* PS-02 Stata Do-File: Structural Decomposition of Embodied Exergy\n`,
  },
  {
    id: 'ps3_hourly_mef',
    code: 'PS-03',
    title: 'Hourly ERA5 Marginal Carbon vs. True-Cost Pricing',
    level: 'Climate Policy & Power Markets · Week 9',
    targetTab: 'hourly',
    focusIso: 'DEU',
    lockedParams: {
      ...DEFAULT_MODEL_PARAMETERS,
      shockScenario: 'winter_dunkelflaute',
      sccUsdPerTonne: 250,
      pm25ShadowUsdPerKg: 190,
    },
    objectives: [
      'Measure the percentage distortion between hourly MEF and annual AEF for a 250 MW 24/7 AI data center.',
      'Contrast siting in Germany (DEU) vs. Norway (NOR) during a Winter Dunkelflaute.',
      'Calculate the implied tariff adjustment required to raise T_tca above 0.85 at SCC = $250/tCO₂.',
    ],
    deliverables: '24-hour dispatch comparison chart + policy siting recommendation.',
    starterPython: `# PS-03 Hourly ERA5 Marginal Carbon Starter\n# Compare MEF vs AEF for 24/7 AI load vs flexible Green H2 electrolyzers\n`,
    starterR: `# PS-03 Hourly ERA5 Marginal Carbon Starter (R)\n`,
    starterStata: `* PS-03 Stata Do-File: True-Cost Accounting Sensitivity\n`,
  },
];

export function TeachingLabModal({ isOpen, onClose, onLoadPreset }: TeachingLabModalProps) {
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  if (!isOpen) return null;

  const handleDownloadPack = async (ps: ClassroomProblemSet) => {
    setDownloadingId(ps.id);
    try {
      const zip = new JSZip();
      const assignmentMd = `# ${ps.code}: ${ps.title}\n**Course Level:** ${ps.level}\n\n## Learning Objectives\n${ps.objectives.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\n## Required Deliverables\n${ps.deliverables}\n\n## Locked Parameter Calibration\n\`\`\`json\n${JSON.stringify(ps.lockedParams, null, 2)}\n\`\`\`\n`;
      const rubricMd = `# Grading Rubric — ${ps.code}: ${ps.title}\n\n| Criterion | Weight | Full Credit Standard |\n|---|---:|---|\n| Quantitative Parity & Conservation Checks | 35% | Matches locked ExergiaLab parameter outputs within 1e-4 tolerance |\n| Empirical Diagnosis & Chart Quality | 35% | Clear colorblind-safe figures with 95% confidence intervals |\n| Policy Interpretation & Limitations | 30% | Distinguishes marginal vs average effects and data uncertainty |\n`;

      zip.file('ASSIGNMENT.md', assignmentMd);
      zip.file('GRADING_RUBRIC.md', rubricMd);
      zip.file('locked_params.json', JSON.stringify(ps.lockedParams, null, 2));
      zip.file('starter_python.py', ps.starterPython);
      zip.file('starter_r.R', ps.starterR);
      zip.file('starter_stata.do', ps.starterStata);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exergialab_teaching_${ps.id}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="teaching-lab-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Teaching Lab Mode · Graduate Energy Economics &amp; Policy</span>
            </div>
            <h2 id="teaching-lab-title" className="text-base font-bold text-slate-950 mt-0.5">
              Classroom Problem Sets, Locked Presets, Rubrics &amp; Starter Scripts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teaching lab modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {PROBLEM_SETS.map((ps) => (
            <article
              key={ps.id}
              className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono font-semibold text-blue-700">
                    {ps.code} · {ps.level}
                  </div>
                  <h3 className="text-sm font-bold text-slate-950 mt-0.5">{ps.title}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadPreset(ps.lockedParams, ps.targetTab, ps.focusIso);
                      setLoadedId(ps.id);
                      setTimeout(() => {
                        setLoadedId(null);
                        onClose();
                      }, 500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                  >
                    {loadedId === ps.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>{loadedId === ps.id ? 'Preset Loaded' : 'Load Locked Preset'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === ps.id}
                    onClick={() => handleDownloadPack(ps)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingId === ps.id ? 'Bundling…' : 'Problem Set (.zip)'}</span>
                  </button>
                </div>
              </div>

              <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                {ps.objectives.map((obj) => (
                  <li key={obj}>{obj}</li>
                ))}
              </ul>

              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70 flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="text-slate-700">Deliverables:</strong> {ps.deliverables}
                </span>
                <span className="font-mono">Includes: ASSIGNMENT.md, RUBRIC.md, Python/R/Stata starters</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
