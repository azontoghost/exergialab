import { DEFAULT_MODEL_PARAMETERS } from '../data/globalEnergyDataset';
import type { ModelParameters, RegionGroup, ShockScenarioId, WorkspaceTab } from '../types/energy';

const VALID_SHOCKS = new Set<ShockScenarioId>([
  'baseline',
  'hormuz_disruption',
  'mineral_embargo',
  'winter_dunkelflaute',
  'grid_flex_buildout',
]);

const VALID_TABS = new Set<WorkspaceTab>([
  'indices',
  'mrio',
  'hourly',
  'harmonizer',
  'wargame',
  'databank',
]);

const VALID_REGIONS = new Set<RegionGroup>([
  'All',
  'Europe',
  'Americas',
  'Asia-Pacific',
  'Africa & MENA',
]);

export interface WarGameUrlState {
  hormuzClosurePct: number;
  mineralEmbargoPct: number;
  dunkelflauteStressDays: number;
  recyclingRatePct: number;
  copperOreGradePct: number;
}

export const DEFAULT_WARGAME_STATE: WarGameUrlState = {
  hormuzClosurePct: 0,
  mineralEmbargoPct: 0,
  dunkelflauteStressDays: 0,
  recyclingRatePct: 20,
  copperOreGradePct: 0.65,
};

function numParam(sp: URLSearchParams, key: string, fallback: number, min: number, max: number): number {
  const raw = sp.get(key);
  if (raw === null) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function encodeParamsShort(p: ModelParameters, prefix = ''): Record<string, string> {
  return {
    [`${prefix}s`]: p.shockScenario,
    [`${prefix}w1`]: p.w1Fossil.toFixed(2),
    [`${prefix}w2`]: p.w2Mineral.toFixed(2),
    [`${prefix}w3`]: p.w3Flex.toFixed(2),
    [`${prefix}lam`]: p.lambdaFlex.toFixed(2),
    [`${prefix}kap`]: p.kappaSaidi.toFixed(3),
    [`${prefix}alp`]: p.alphaOvershoot.toFixed(2),
    [`${prefix}mu`]: p.muAccess.toFixed(2),
    [`${prefix}scc`]: String(Math.round(p.sccUsdPerTonne)),
    [`${prefix}pm`]: String(Math.round(p.pm25ShadowUsdPerKg)),
  };
}

function decodeParamsShort(sp: URLSearchParams, prefix = ''): ModelParameters {
  const d = DEFAULT_MODEL_PARAMETERS;
  const rawShock = (sp.get(`${prefix}s`) ?? (prefix === '' ? sp.get('scenario') : null)) as ShockScenarioId | null;
  const shockScenario = rawShock && VALID_SHOCKS.has(rawShock) ? rawShock : d.shockScenario;

  return {
    ...d,
    exergyFactors: { ...d.exergyFactors },
    era5: { ...d.era5 },
    shockScenario,
    w1Fossil: numParam(sp, `${prefix}w1`, d.w1Fossil, 0.2, 2.0),
    w2Mineral: numParam(sp, `${prefix}w2`, d.w2Mineral, 0.2, 2.0),
    w3Flex: numParam(sp, `${prefix}w3`, d.w3Flex, 0.2, 2.0),
    lambdaFlex: numParam(sp, `${prefix}lam`, d.lambdaFlex, 0.1, 0.9),
    kappaSaidi: numParam(sp, `${prefix}kap`, d.kappaSaidi, 0.01, 0.15),
    alphaOvershoot: numParam(sp, `${prefix}alp`, d.alphaOvershoot, 1.0, 2.4),
    muAccess: numParam(sp, `${prefix}mu`, d.muAccess, 0.2, 0.85),
    sccUsdPerTonne: numParam(sp, `${prefix}scc`, d.sccUsdPerTonne, 50, 400),
    pm25ShadowUsdPerKg: numParam(sp, `${prefix}pm`, d.pm25ShadowUsdPerKg, 40, 300),
  };
}

export interface DecodedUrlScenario {
  hasUrlScenario: boolean;
  isEmbedScorecard: boolean;
  activeTab: WorkspaceTab;
  regionFilter: RegionGroup;
  params: ModelParameters;
  selectedIso: string;
  compareIso: string | null;
  compareEnabled: boolean;
  baselineParams: ModelParameters | null;
  warGame: WarGameUrlState;
}

export function decodeScenarioFromUrl(): DecodedUrlScenario {
  if (typeof window === 'undefined') {
    return {
      hasUrlScenario: false,
      isEmbedScorecard: false,
      activeTab: 'indices',
      regionFilter: 'All',
      params: DEFAULT_MODEL_PARAMETERS,
      selectedIso: 'DEU',
      compareIso: null,
      compareEnabled: false,
      baselineParams: null,
      warGame: { ...DEFAULT_WARGAME_STATE },
    };
  }

  const pathname = window.location.pathname;
  const embedMatch = pathname.match(/^\/embed\/scorecard\/([A-Za-z0-9_-]{2,8})\/?$/i);
  const countryMatch = pathname.match(/^\/country\/([A-Za-z0-9_-]{2,8})\/?$/i);
  const pathIso = (embedMatch?.[1] ?? countryMatch?.[1])?.toUpperCase() ?? null;
  const isEmbedScorecard = Boolean(embedMatch);

  const sp = new URLSearchParams(window.location.search);
  const rawTab = sp.get('tab') as WorkspaceTab | null;
  const activeTab: WorkspaceTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'indices';

  const rawRegion = sp.get('region') as RegionGroup | null;
  const regionFilter: RegionGroup = rawRegion && VALID_REGIONS.has(rawRegion) ? rawRegion : 'All';

  const hasUrlScenario =
    sp.has('s') || sp.has('scenario') || sp.has('scc') || sp.has('w1') || sp.has('cmp') || Boolean(pathIso);

  const params = hasUrlScenario ? decodeParamsShort(sp, '') : DEFAULT_MODEL_PARAMETERS;
  const compareEnabled = sp.get('cmp') === '1';
  const baselineParams = compareEnabled ? decodeParamsShort(sp, 'b_') : null;
  const selectedIso = pathIso ?? (sp.get('iso')?.toUpperCase() || 'DEU');
  const compareIso = sp.get('vs')?.toUpperCase() || null;

  const warGame: WarGameUrlState = {
    hormuzClosurePct: numParam(sp, 'wg_h', DEFAULT_WARGAME_STATE.hormuzClosurePct, 0, 100),
    mineralEmbargoPct: numParam(sp, 'wg_m', DEFAULT_WARGAME_STATE.mineralEmbargoPct, 0, 100),
    dunkelflauteStressDays: numParam(sp, 'wg_d', DEFAULT_WARGAME_STATE.dunkelflauteStressDays, 0, 21),
    recyclingRatePct: numParam(sp, 'wg_r', DEFAULT_WARGAME_STATE.recyclingRatePct, 0, 80),
    copperOreGradePct: numParam(sp, 'wg_g', DEFAULT_WARGAME_STATE.copperOreGradePct, 0.4, 1.0),
  };

  return {
    hasUrlScenario,
    isEmbedScorecard,
    activeTab,
    regionFilter,
    params,
    selectedIso,
    compareIso,
    compareEnabled,
    baselineParams,
    warGame,
  };
}

export interface FullWorkspaceUrlOptions {
  activeTab?: WorkspaceTab;
  regionFilter?: RegionGroup;
  warGame?: WarGameUrlState;
  compareIso?: string | null;
  useCountryPath?: boolean;
}

export function buildShareableScenarioUrl(
  params: ModelParameters,
  selectedIso: string,
  compareEnabled: boolean,
  baselineParams: ModelParameters | null,
  options?: FullWorkspaceUrlOptions
): string {
  const sp = new URLSearchParams();
  if (!options?.useCountryPath) {
    sp.set('iso', selectedIso);
  }
  if (options?.activeTab && options.activeTab !== 'indices') {
    sp.set('tab', options.activeTab);
  }
  if (options?.regionFilter && options.regionFilter !== 'All') {
    sp.set('region', options.regionFilter);
  }
  if (options?.compareIso) {
    sp.set('vs', options.compareIso);
  }

  const activeEntries = encodeParamsShort(params, '');
  for (const [k, v] of Object.entries(activeEntries)) {
    sp.set(k, v);
  }

  if (compareEnabled && baselineParams) {
    sp.set('cmp', '1');
    const baseEntries = encodeParamsShort(baselineParams, 'b_');
    for (const [k, v] of Object.entries(baseEntries)) {
      sp.set(k, v);
    }
  }

  if (options?.warGame) {
    const wg = options.warGame;
    if (
      wg.hormuzClosurePct !== DEFAULT_WARGAME_STATE.hormuzClosurePct ||
      wg.mineralEmbargoPct !== DEFAULT_WARGAME_STATE.mineralEmbargoPct ||
      wg.dunkelflauteStressDays !== DEFAULT_WARGAME_STATE.dunkelflauteStressDays ||
      wg.recyclingRatePct !== DEFAULT_WARGAME_STATE.recyclingRatePct ||
      Math.abs(wg.copperOreGradePct - DEFAULT_WARGAME_STATE.copperOreGradePct) > 0.001
    ) {
      sp.set('wg_h', String(wg.hormuzClosurePct));
      sp.set('wg_m', String(wg.mineralEmbargoPct));
      sp.set('wg_d', String(wg.dunkelflauteStressDays));
      sp.set('wg_r', String(wg.recyclingRatePct));
      sp.set('wg_g', wg.copperOreGradePct.toFixed(2));
    }
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://exergialab.org';
  const basePath = options?.useCountryPath
    ? `/country/${encodeURIComponent(selectedIso)}`
    : typeof window !== 'undefined'
      ? window.location.pathname.startsWith('/country/') || window.location.pathname.startsWith('/embed/')
        ? '/'
        : window.location.pathname
      : '/';

  return `${origin}${basePath}?${sp.toString()}`;
}

export function buildLiveEmbedIframeUrl(selectedIso: string, scenario: ShockScenarioId): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://exergialab.org';
  return `${origin}/embed/scorecard/${encodeURIComponent(selectedIso)}?scenario=${encodeURIComponent(scenario)}`;
}
