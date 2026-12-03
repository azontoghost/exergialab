import type { ModelParameters, WorkspaceTab } from '../types/energy';

export interface GuidedPolicyStory {
  id: string;
  title: string;
  subtitle: string;
  takeaway: string;
  targetTab: WorkspaceTab;
  focusIso: string;
  compareIso?: string;
  pinBaselineFirst?: boolean;
  paramPatch: Partial<ModelParameters>;
  warGamePatch?: {
    hormuzClosurePct: number;
    mineralEmbargoPct: number;
    dunkelflauteStressDays: number;
    recyclingRatePct: number;
    copperOreGradePct: number;
  };
}

export const GUIDED_POLICY_STORIES: GuidedPolicyStory[] = [
  {
    id: 'hormuz_asia_lng',
    title: 'Strait of Hormuz Shock on Asian LNG Importers',
    subtitle: 'Pins 2025 Baseline, triggers maritime chokepoint disruption, and focuses Japan (JPN).',
    takeaway: 'Traces exact DE-ESI displacement vectors across East Asian LNG importers vs. domestic producers.',
    targetTab: 'indices',
    focusIso: 'JPN',
    compareIso: 'NOR',
    pinBaselineFirst: true,
    paramPatch: {
      shockScenario: 'hormuz_disruption',
      w1Fossil: 1.3,
      w2Mineral: 1.0,
      w3Flex: 1.0,
    },
  },
  {
    id: 'ai_datacenter_siting',
    title: '24/7 AI Data Center Siting: Germany vs. Norway',
    subtitle: 'Opens Hourly ERA5 Dispatch under Winter Dunkelflaute to compare marginal vs. average CO₂.',
    takeaway: 'Shows why annual-average grid factors understate 24/7 flat load emissions during windless cold snaps.',
    targetTab: 'hourly',
    focusIso: 'DEU',
    compareIso: 'NOR',
    paramPatch: {
      shockScenario: 'winter_dunkelflaute',
    },
  },
  {
    id: 'mineral_recycling_relief',
    title: 'Copper Ore Decline vs. 60% Closed-Loop Recycling',
    subtitle: 'Opens War-Game Lab with 70% mineral embargo, 0.50% ore grade, and 60% recycling relief.',
    takeaway: 'Demonstrates how circular mineral recovery stabilizes PV/Wind EROI and softens clean-tech embargoes.',
    targetTab: 'wargame',
    focusIso: 'DEU',
    compareIso: 'CHN',
    paramPatch: {
      shockScenario: 'mineral_embargo',
    },
    warGamePatch: {
      hormuzClosurePct: 20,
      mineralEmbargoPct: 70,
      dunkelflauteStressDays: 7,
      recyclingRatePct: 60,
      copperOreGradePct: 0.5,
    },
  },
  {
    id: 'scc_true_cost_shock',
    title: 'High Social Cost of Carbon ($300/t) & True-Cost Shift',
    subtitle: 'Pins Baseline ($185/t) and raises shadow carbon pricing to $300/t with steeper overshoot penalty.',
    takeaway: 'Highlights coal-heavy economies losing SJ-ESI rank when unpriced climate & PM₂.₅ damages are internalized.',
    targetTab: 'indices',
    focusIso: 'IND',
    compareIso: 'FRA',
    pinBaselineFirst: true,
    paramPatch: {
      shockScenario: 'baseline',
      sccUsdPerTonne: 300,
      pm25ShadowUsdPerKg: 210,
      alphaOvershoot: 1.75,
    },
  },
];

export interface WalkthroughStep {
  title: string;
  body: string;
  tip: string;
}

export const FIRST_RUN_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    title: '1. Explore Dual-Era Security & Sustainability',
    body: 'Compare all 250 ISO-3166 territories in the Transition Quadrant or switch to the Interactive World Choropleth Map to spot regional vulnerability clusters.',
    tip: 'Press ⌘K (or Ctrl+K) anywhere to jump straight to any country or command.',
  },
  {
    title: '2. Stress-Test Shocks & Compare Scenarios',
    body: 'Click "Compare Scenario" or save up to 4 custom Scenario Bookmarks to trace displacement vectors from a pinned baseline to any policy shock.',
    tip: 'Monte Carlo 95% rank confidence intervals run smoothly in a background Web Worker.',
  },
  {
    title: '3. Audit Provenance & Thermodynamic Rigor',
    body: 'Click any KPI or indicator badge to inspect its source dataset, vintage year, observation vs. imputation status, and Bayesian credible interval.',
    tip: 'Hover any formula info badge for a plain-English summary alongside the KaTeX math.',
  },
  {
    title: '4. Publish, Share & Teach',
    body: 'Export 300-DPI journal figures, Head-to-Head country cards, live responsive iframe embeds, 2-page Policy Briefs, Sensitivity Sweeps, or Teaching Lab problem sets.',
    tip: 'Your active tab, country, and War-Game sliders sync directly into the shareable URL.',
  },
];

export interface PlainLanguageTerm {
  key: string;
  label: string;
  shortDef: string;
  policyImplication: string;
}

export const PLAIN_LANGUAGE_GLOSSARY: Record<string, PlainLanguageTerm> = {
  deEsi: {
    key: 'deEsi',
    label: 'Dual-Era Energy Security Index (DE-ESI)',
    shortDef: 'Composite 0–1 score combining legacy fossil import resilience, clean-tech critical mineral security, and power grid flexibility via a non-compensatory geometric mean.',
    policyImplication: 'Because it uses a geometric mean, strength in one pillar cannot mask a critical bottleneck in another.',
  },
  sjEsi: {
    key: 'sjEsi',
    label: 'Safe & Just Energy Sustainability Index (SJ-ESI)',
    shortDef: 'Composite 0–1 score combining planetary boundary compliance (climate, PM₂.₅, water, land), universal energy access & affordability, and true-cost externality efficiency.',
    policyImplication: 'Penalizes both ecological overshoot and regressive energy poverty simultaneously.',
  },
  fossilMineralGap: {
    key: 'fossilMineralGap',
    label: 'Fossil–Mineral Security Gap',
    shortDef: 'Difference between fossil fuel supply security and clean-tech mineral security (S_fos − S_min).',
    policyImplication: 'Positive values indicate new clean-tech mineral bottlenecks outweighing fossil exposure; negative values signal acute legacy oil/gas import risk.',
  },
  tTca: {
    key: 'tTca',
    label: 'True-Cost Accounting Efficiency (T_tca)',
    shortDef: 'Ratio of retail electricity price to full societal cost (retail price plus unpriced CO₂, PM₂.₅ mortality, and water scarcity damages).',
    policyImplication: 'A score near 100% means market tariffs reflect full social damages; low scores indicate heavy implicit fossil subsidies.',
  },
  saidi: {
    key: 'saidi',
    label: 'SAIDI (System Average Interruption Duration Index)',
    shortDef: 'Average total hours of power outages experienced per electricity customer in a year.',
    policyImplication: 'Higher SAIDI exponentially decays the grid flexibility pillar, penalizing unreliable networks even with abundant generation.',
  },
  eroi: {
    key: 'eroi',
    label: 'Dynamic System-Level EROI',
    shortDef: 'Energy Return on Investment: useful exergy delivered over a plant’s lifetime divided by direct fuel plus embodied exergy in equipment, storage, and grid expansion.',
    policyImplication: 'Technologies below ~7–10:1 consume a growing share of net societal energy just to build and maintain the energy system itself.',
  },
  mefAef: {
    key: 'mefAef',
    label: 'Marginal (MEF) vs. Annual-Average (AEF) Emissions',
    shortDef: 'MEF measures emissions from the specific power plant ramping up to meet an extra MWh right now; AEF averages all plants over the whole year.',
    policyImplication: 'Siting 24/7 AI data centers or heat pumps using AEF can understate true carbon impact by 30–120% when coal or gas peakers sit on the margin.',
  },
  bayesianCi: {
    key: 'bayesianCi',
    label: 'Bayesian 95% Credible Interval',
    shortDef: 'Posterior range of total primary energy supply after statistically fusing official balances (IEA, UN, Ember) with satellite proxies (VIIRS lights, Sentinel-5P flaring).',
    policyImplication: 'Wider intervals flag informal biomass or statistical reporting gaps where deterministic rankings may be misleading.',
  },
};

export interface IndicatorProvenanceMeta {
  id: string;
  label: string;
  formulaTex: string;
  primarySource: string;
  secondarySources: string;
  vintageYear: string;
  license: string;
  methodologyNote: string;
  updateCadence: string;
}

export const INDICATOR_PROVENANCE: Record<string, IndicatorProvenanceMeta> = {
  deEsi: {
    id: 'deEsi',
    label: 'Dual-Era Energy Security Index (DE-ESI)',
    formulaTex: '\\mathrm{DE\\text{-}ESI} = (S_{\\mathrm{fos}}^{w_1} S_{\\mathrm{min}}^{w_2} S_{\\mathrm{flex}}^{w_3})^{1/(w_1+w_2+w_3)}',
    primarySource: 'UN Comtrade Bilateral Trade + UNCTAD Maritime Chokepoints + World Bank WGI',
    secondarySources: 'Energy Institute Statistical Review, USGS Mineral Commodity Summaries, ENTSO-E / EIA',
    vintageYear: '2024 core · 2025–2026 nowcast',
    license: 'CC-BY-4.0 / Open Government',
    methodologyNote: 'Non-compensatory geometric aggregation across fossil import concentration, clean-tech mineral chokepoints, and hourly adequacy/SAIDI.',
    updateCadence: 'Monthly Zenodo nowcast release',
  },
  sjEsi: {
    id: 'sjEsi',
    label: 'Safe & Just Energy Sustainability Index (SJ-ESI)',
    formulaTex: '\\mathrm{SJ\\text{-}ESI} = (E_{\\mathrm{safe}}^{v_1} J_{\\mathrm{just}}^{v_2} T_{\\mathrm{tca}}^{v_3})^{1/(v_1+v_2+v_3)}',
    primarySource: 'Global Carbon Project + WHO GHO + World Bank WDI / ESMAP Tracking SDG 7',
    secondarySources: 'EDGAR v8 Air Pollutants, Aqueduct Water Stress, Ember Electricity Data',
    vintageYear: '2024 core · 2025 nowcast',
    license: 'CC-BY-4.0',
    methodologyNote: 'Combines Rockström/Earth Commission planetary boundaries, universal access + 10% affordability floor, and true-cost externality ratios.',
    updateCadence: 'Quarterly / Annual benchmark',
  },
  fossilMineralGap: {
    id: 'fossilMineralGap',
    label: 'Fossil–Mineral Security Gap',
    formulaTex: '\\Delta_{\\mathrm{FM}} = S_{\\mathrm{fos}} - S_{\\mathrm{min}}',
    primarySource: 'UN Comtrade HS-6 Bilateral Oil/Gas/Coal & Battery Mineral Flows',
    secondarySources: 'IEA Critical Minerals Market Review, USGS MCS, BACI CEPII',
    vintageYear: '2024 observed trade matrices',
    license: 'Open Research / CC-BY-4.0',
    methodologyNote: 'Quantifies whether a jurisdiction faces greater supply-chain exposure from legacy fossil imports or clean-energy transition minerals.',
    updateCadence: 'Semi-annual trade matrix refresh',
  },
  tTca: {
    id: 'tTca',
    label: 'True-Cost Accounting Efficiency (T_tca)',
    formulaTex: 'T_{\\mathrm{tca}} = P^{\\mathrm{mkt}} / (P^{\\mathrm{mkt}} + \\sum_b \\mathrm{MEF}_b \\tau_b)',
    primarySource: 'IEA / GlobalPetrolPrices Retail Tariffs + EPA/RFF Social Cost of Carbon',
    secondarySources: 'WHO VSLY PM₂.₅ Mortality Factors, Ember Hourly/Annual Grid Factors',
    vintageYear: '2025 tariff & shadow-price calibration',
    license: 'CC-BY-4.0',
    methodologyNote: 'Measures the share of true full-lifecycle electricity cost already internalized in market tariffs.',
    updateCadence: 'Live interactive parameterization',
  },
};
