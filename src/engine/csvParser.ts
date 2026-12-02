import type { CountryEnergyProfile, RegionGroup } from '../types/energy';

export const CUSTOM_CSV_TEMPLATE = `iso3,name,region_group,tpes_ej,fossil_idr,fossil_hhi_risk,mineral_idr,mineral_hhi_risk,disp_gw,stor_gw,inter_gw,peak_gw,saidi_hours,dunkelflaute_share,co2_pc,pm25_pc,elec_access,clean_cooking,affordable_hh,retail_usd_mwh,mef_co2_kg_mwh
US-TX,Texas (ERCOT),Americas,14.8,0.08,0.22,0.88,0.64,74.0,11.5,1.2,85.4,4.2,0.036,16.4,2.8,1.00,1.00,0.86,142,465
US-CA,California (CAISO),Americas,8.1,0.52,0.38,0.92,0.72,38.0,14.2,11.8,52.0,2.8,0.024,9.2,2.4,1.00,1.00,0.82,298,315
DE-BY,Bavaria (DE-BY),Europe,1.95,0.94,0.46,0.96,0.82,9.2,3.4,5.1,14.6,0.28,0.092,7.1,1.9,1.00,1.00,0.89,325,395
ZA-GP,Gauteng Grid,Africa & MENA,1.62,0.42,0.44,0.98,0.89,8.4,0.9,2.1,12.2,36.0,0.019,6.8,5.1,0.94,0.91,0.68,144,880`;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeRegion(raw: string): Exclude<RegionGroup, 'All'> {
  const s = raw.trim().toLowerCase();
  if (s.includes('eu')) return 'Europe';
  if (s.includes('amer') || s.includes('us') || s.includes('lat')) return 'Americas';
  if (s.includes('asia') || s.includes('pac')) return 'Asia-Pacific';
  return 'Africa & MENA';
}

export interface CsvParseResult {
  profiles: CountryEnergyProfile[];
  errors: string[];
}

export function parseCustomCountryCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { profiles: [], errors: ['CSV must contain a header row and at least one data row.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  const required = ['iso3', 'name', 'disp_gw', 'peak_gw', 'retail_usd_mwh'];
  const missing = required.filter((r) => idx(r) === -1);
  if (missing.length > 0) {
    return {
      profiles: [],
      errors: [`Missing required columns: ${missing.join(', ')}. Download the template CSV for exact headers.`],
    };
  }

  const profiles: CountryEnergyProfile[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const getStr = (k: string, fb: string) => {
      const pos = idx(k);
      return pos >= 0 && cols[pos] ? cols[pos] : fb;
    };
    const getNum = (k: string, fb: number) => {
      const pos = idx(k);
      if (pos < 0 || !cols[pos]) return fb;
      const n = Number(cols[pos]);
      return Number.isFinite(n) ? n : fb;
    };

    const iso3 = getStr('iso3', `CUS${i}`).toUpperCase().slice(0, 8);
    const name = getStr('name', `Custom Region ${i}`);
    const regionGroup = normalizeRegion(getStr('region_group', 'Europe'));

    const tpesEj = Math.max(0.05, getNum('tpes_ej', 2.5));
    const fossilIdr = clamp(getNum('fossil_idr', 0.65), 0, 1);
    const fossilHhi = clamp(getNum('fossil_hhi_risk', 0.45), 0.05, 1.4);
    const mineralIdr = clamp(getNum('mineral_idr', 0.9), 0, 1);
    const mineralHhi = clamp(getNum('mineral_hhi_risk', 0.72), 0.05, 1.4);

    const dispGw = Math.max(0.1, getNum('disp_gw', 15));
    const storGw = Math.max(0, getNum('stor_gw', 2.5));
    const interGw = Math.max(0, getNum('inter_gw', 3.0));
    const peakGw = Math.max(0.2, getNum('peak_gw', 18));
    const saidiHours = Math.max(0.05, getNum('saidi_hours', 2.5));
    const dunkelflauteShare = clamp(getNum('dunkelflaute_share', 0.045), 0.005, 0.35);

    const co2Pc = Math.max(0.2, getNum('co2_pc', 6.5));
    const pm25Pc = Math.max(0.3, getNum('pm25_pc', 2.2));
    const elecAccess = clamp(getNum('elec_access', 0.99), 0.1, 1);
    const cleanCooking = clamp(getNum('clean_cooking', 0.96), 0.1, 1);
    const affordableHh = clamp(getNum('affordable_hh', 0.85), 0.1, 1);
    const retailUsdMwh = Math.max(20, getNum('retail_usd_mwh', 180));
    const mefCo2KgMwh = Math.max(15, getNum('mef_co2_kg_mwh', 420));

    // Reconstruct partner shares to reproduce the user's specified HHI risk cleanly
    const partnerRiskF = clamp(fossilHhi - 0.15, 0.05, 0.95);
    const partnerRiskM = clamp(mineralHhi - 0.15, 0.05, 0.95);

    profiles.push({
      iso3,
      name,
      regionGroup,
      incomeGroup: retailUsdMwh > 160 ? 'High' : 'Upper-Middle',
      year: 2025,
      populationM: 18.0,
      gdpPerCapitaPpp: 44000,
      tpesEj,
      fossilSupply: [
        {
          carrier: 'oil',
          tpesShare: 0.42,
          idr: fossilIdr,
          partners: [
            { partnerIso: 'EXT1', partnerName: 'Primary Supplier', share: 0.65, chokepointRisk: partnerRiskF, chokepointName: 'Maritime Corridor' },
            { partnerIso: 'EXT2', partnerName: 'Secondary Supplier', share: 0.35, chokepointRisk: partnerRiskF * 0.7, chokepointName: 'Regional Transit' },
          ],
        },
        {
          carrier: 'gas',
          tpesShare: 0.28,
          idr: fossilIdr * 0.9,
          partners: [
            { partnerIso: 'EXT1', partnerName: 'Primary LNG/Pipe', share: 0.62, chokepointRisk: partnerRiskF, chokepointName: 'LNG / Pipeline' },
            { partnerIso: 'EXT2', partnerName: 'Spot Market', share: 0.38, chokepointRisk: partnerRiskF * 0.6, chokepointName: 'Regional Grid' },
          ],
        },
      ],
      mineralSupply: [
        {
          mineral: 'polysilicon',
          pipelineShare: 0.4,
          idr: mineralIdr,
          partners: [
            { partnerIso: 'CHN', partnerName: 'Dominant Refiner', share: 0.78, chokepointRisk: partnerRiskM, chokepointName: 'Malacca / Pacific' },
            { partnerIso: 'OTH', partnerName: 'Diversified Supply', share: 0.22, chokepointRisk: partnerRiskM * 0.5, chokepointName: 'Direct Trade' },
          ],
        },
        {
          mineral: 'lithium',
          pipelineShare: 0.35,
          idr: mineralIdr,
          partners: [
            { partnerIso: 'CHL', partnerName: 'Primary Brine/Refiner', share: 0.68, chokepointRisk: partnerRiskM * 0.85, chokepointName: 'Panama / Pacific' },
            { partnerIso: 'AUS', partnerName: 'Secondary Spodumene', share: 0.32, chokepointRisk: partnerRiskM * 0.6, chokepointName: 'Ocean Freight' },
          ],
        },
        {
          mineral: 'copper',
          pipelineShare: 0.25,
          idr: mineralIdr * 0.85,
          partners: [
            { partnerIso: 'CHL', partnerName: 'Primary Smelter', share: 0.58, chokepointRisk: partnerRiskM * 0.7, chokepointName: 'Pacific' },
            { partnerIso: 'PER', partnerName: 'Secondary Concentrator', share: 0.42, chokepointRisk: partnerRiskM * 0.65, chokepointName: 'Pacific' },
          ],
        },
      ],
      dispCapacityGw: dispGw,
      storageCapacityGw: storGw,
      interconnectorGw: interGw,
      peakLoadGw: peakGw,
      saidiHours,
      dunkelflauteShare,
      stressors: {
        co2ePerCapita: co2Pc,
        pm25PerCapita: pm25Pc,
        soxNoxPerCapita: pm25Pc * 5.2,
        coolingWaterPerCapita: 165,
        landUsePerCapita: 380,
      },
      electricityAccess: elecAccess,
      cleanCookingAccess: cleanCooking,
      affordableHouseholdsShare: affordableHh,
      retailPriceUsdMwh: retailUsdMwh,
      avgMefCo2KgMwh: mefCo2KgMwh,
      avgMefPm25KgMwh: (mefCo2KgMwh / 1000) * 0.16,
      avgMefWaterM3Mwh: 1.55,
      hourlyBaseLoadGw: peakGw * 0.68,
      windInstalledGw: peakGw * 0.35,
      solarInstalledGw: peakGw * 0.42,
      nuclearHydroBaseloadGw: peakGw * 0.18,
      coalMarginShare: clamp((mefCo2KgMwh - 320) / 600, 0, 0.85),
      latitudeDeg: 38,
      meanWindSpeedMs: 7.5,
      peakSolarIrradianceWm2: 880,
      balanceSources: {
        ieaTpesEj: tpesEj,
        unEnergyTpesEj: tpesEj * 0.98,
        emberImpliedEj: tpesEj * 1.02,
        viirsSatelliteEj: tpesEj * 1.04,
        sentinelFlaringAdjEj: tpesEj * 1.01,
        informalBiomassShare: 0.04,
        measurementVariance: 0.032,
      },
    });
  }

  return { profiles, errors };
}
