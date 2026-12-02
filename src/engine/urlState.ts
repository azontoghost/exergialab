import { DEFAULT_MODEL_PARAMETERS } from '../data/globalEnergyDataset';
import type { ModelParameters, ShockScenarioId } from '../types/energy';

const VALID_SHOCKS = new Set<ShockScenarioId>([
  'baseline',
  'hormuz_disruption',
  'mineral_embargo',
  'winter_dunkelflaute',
  'grid_flex_buildout',
]);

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
  const rawShock = sp.get(`${prefix}s`) as ShockScenarioId | null;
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
  params: ModelParameters;
  selectedIso: string;
  compareEnabled: boolean;
  baselineParams: ModelParameters | null;
}

export function decodeScenarioFromUrl(): DecodedUrlScenario {
  if (typeof window === 'undefined') {
    return {
      hasUrlScenario: false,
      params: DEFAULT_MODEL_PARAMETERS,
      selectedIso: 'DEU',
      compareEnabled: false,
      baselineParams: null,
    };
  }

  const sp = new URLSearchParams(window.location.search);
  const hasUrlScenario = sp.has('s') || sp.has('scc') || sp.has('w1') || sp.has('cmp');
  if (!hasUrlScenario) {
    return {
      hasUrlScenario: false,
      params: DEFAULT_MODEL_PARAMETERS,
      selectedIso: sp.get('iso') || 'DEU',
      compareEnabled: false,
      baselineParams: null,
    };
  }

  const params = decodeParamsShort(sp, '');
  const compareEnabled = sp.get('cmp') === '1';
  const baselineParams = compareEnabled ? decodeParamsShort(sp, 'b_') : null;
  const selectedIso = sp.get('iso') || 'DEU';

  return {
    hasUrlScenario: true,
    params,
    selectedIso,
    compareEnabled,
    baselineParams,
  };
}

export function buildShareableScenarioUrl(
  params: ModelParameters,
  selectedIso: string,
  compareEnabled: boolean,
  baselineParams: ModelParameters | null
): string {
  const sp = new URLSearchParams();
  sp.set('iso', selectedIso);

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

  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://exergialab.org/';
  return `${base}?${sp.toString()}`;
}
