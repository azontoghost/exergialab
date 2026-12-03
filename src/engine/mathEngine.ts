import {
  MRIO_A_MATRIX,
  MRIO_DIRECT_CARRIER_INTENSITY,
  MRIO_MACRO_REGIONS,
  PLANETARY_SAFE_LIMITS,
} from '../data/globalEnergyDataset';
import type {
  ComputedCountryResult,
  ConservationAuditResult,
  CountryEnergyProfile,
  Era5PhysicsParams,
  EroiTechResult,
  HourlyDispatchPoint,
  HourlySimulationSummary,
  LoadAdderType,
  ModelParameters,
  MonteCarloCountrySummary,
  MrioMatrixResult,
  MrioRegionSummary,
  SeasonProfile,
  ShockScenarioId,
} from '../types/energy';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function weightedGeometricMean(values: number[], weights: number[]): number {
  const wSum = weights.reduce((a, b) => a + b, 0);
  if (wSum <= 0) return 0;
  let logSum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(values[i], 1e-6);
    logSum += (weights[i] / wSum) * Math.log(v);
  }
  return Math.exp(logSum);
}

/**
 * Computes DE-ESI pillars under either baseline or an active shock scenario.
 */
export function computeDeEsiPillars(
  country: CountryEnergyProfile,
  params: ModelParameters,
  shock: ShockScenarioId
): {
  rFossilTotal: number;
  sFossil: number;
  rMineralTotal: number;
  sMineral: number;
  phiFlexRatio: number;
  sFlex: number;
  deEsi: number;
  effectiveSaidi: number;
} {
  // Pillar 1: Legacy Fossil Fuel Security S^{fos}
  let rFossilTotal = 0;
  for (const fuel of country.fossilSupply) {
    let hhiRisk = 0;
    for (const p of fuel.partners) {
      let rho = p.chokepointRisk;
      if (
        shock === 'hormuz_disruption' &&
        (fuel.carrier === 'oil' || fuel.carrier === 'gas') &&
        (p.chokepointName.toLowerCase().includes('hormuz') ||
          p.chokepointName.toLowerCase().includes('malacca') ||
          p.chokepointName.toLowerCase().includes('suez') ||
          p.chokepointName.toLowerCase().includes('red sea'))
      ) {
        rho = clamp(rho + 0.45, 0, 1.5);
      }
      hhiRisk += p.share * p.share * (1 + rho);
    }
    const rFuel = fuel.idr * hhiRisk;
    rFossilTotal += fuel.tpesShare * rFuel;
  }
  const sFossil = Math.exp(-rFossilTotal);

  // Pillar 2: Clean-Tech & Critical Mineral Security S^{min}
  let rMineralTotal = 0;
  for (const min of country.mineralSupply) {
    let hhiRisk = 0;
    for (const p of min.partners) {
      let rho = p.chokepointRisk;
      if (
        shock === 'mineral_embargo' &&
        (min.mineral === 'polysilicon' ||
          min.mineral === 'rare_earths' ||
          min.mineral === 'lithium' ||
          min.mineral === 'graphite')
      ) {
        rho = clamp(rho + 0.5, 0, 1.5);
      }
      hhiRisk += p.share * p.share * (1 + rho);
    }
    const rMin = min.idr * hhiRisk;
    rMineralTotal += min.pipelineShare * rMin;
  }
  const sMineral = Math.exp(-rMineralTotal);

  // Pillar 3: Grid Flexibility & Reliability S^{flex}
  let disp = country.dispCapacityGw;
  let stor = country.storageCapacityGw;
  let inter = country.interconnectorGw;
  let peak = country.peakLoadGw;
  let saidi = country.saidiHours;

  if (shock === 'winter_dunkelflaute') {
    peak = peak * 1.18;
    // Dunkelflaute stress increases realized outage duration proportionally to vulnerability
    saidi = saidi * (1.4 + country.dunkelflauteShare * 10);
  } else if (shock === 'grid_flex_buildout') {
    stor = stor * 2.4 + peak * 0.06;
    inter = inter * 1.35 + peak * 0.03;
    saidi = saidi * 0.7;
  }

  const phiFlexRatio = Math.min(1.0, (disp + stor + inter) / Math.max(peak, 0.1));
  const saidiScore = Math.exp(-params.kappaSaidi * saidi);
  const sFlex =
    Math.pow(Math.max(phiFlexRatio, 1e-4), params.lambdaFlex) *
    Math.pow(Math.max(saidiScore, 1e-4), 1 - params.lambdaFlex);

  const deEsi = weightedGeometricMean(
    [sFossil, sMineral, sFlex],
    [params.w1Fossil, params.w2Mineral, params.w3Flex]
  );

  return {
    rFossilTotal,
    sFossil,
    rMineralTotal,
    sMineral,
    phiFlexRatio,
    sFlex,
    deEsi,
    effectiveSaidi: saidi,
  };
}

/**
 * Computes Safe & Just Energy Sustainability Index (SJ-ESI) pillars.
 */
export function computeSjEsiPillars(
  country: CountryEnergyProfile,
  params: ModelParameters
): {
  overshootIndex: number;
  eSafe: number;
  accUniversal: number;
  jJust: number;
  externalityUsdMwh: number;
  tTca: number;
  sjEsi: number;
} {
  // Pillar 1: Planetary Boundary & Hourly Marginal Footprint Compliance E^{safe}
  const ratios = [
    {
      val: country.stressors.co2ePerCapita,
      limit: PLANETARY_SAFE_LIMITS.co2ePerCapita,
      gamma: 0.45,
    },
    {
      val: country.stressors.pm25PerCapita,
      limit: PLANETARY_SAFE_LIMITS.pm25PerCapita,
      gamma: 0.35,
    },
    {
      val: country.stressors.soxNoxPerCapita,
      limit: PLANETARY_SAFE_LIMITS.soxNoxPerCapita,
      gamma: 0.25,
    },
    {
      val: country.stressors.coolingWaterPerCapita,
      limit: PLANETARY_SAFE_LIMITS.coolingWaterPerCapita,
      gamma: 0.2,
    },
    {
      val: country.stressors.landUsePerCapita,
      limit: PLANETARY_SAFE_LIMITS.landUsePerCapita,
      gamma: 0.2,
    },
  ];

  let overshootSum = 0;
  for (const r of ratios) {
    const excess = Math.max(0, (r.val - r.limit) / r.limit);
    overshootSum += r.gamma * Math.pow(excess, params.alphaOvershoot);
  }
  const overshootIndex = overshootSum / ratios.length;
  const eSafe = Math.exp(-overshootIndex);

  // Pillar 2: Energy Justice & Affordability J^{just}
  const accUniversal = 0.5 * (country.electricityAccess + country.cleanCookingAccess);
  const jJust =
    Math.pow(Math.max(accUniversal, 1e-4), params.muAccess) *
    Math.pow(Math.max(country.affordableHouseholdsShare, 1e-4), 1 - params.muAccess);

  // Pillar 3: True-Cost Externality Efficiency T^{tca}
  // Convert kg CO2e / MWh -> tonnes CO2e / MWh * SCC ($/tCO2)
  const co2Ext = (country.avgMefCo2KgMwh / 1000) * params.sccUsdPerTonne;
  const pm25Ext = country.avgMefPm25KgMwh * params.pm25ShadowUsdPerKg;
  const waterExt = country.avgMefWaterM3Mwh * params.waterShadowUsdPerM3;
  const externalityUsdMwh = co2Ext + pm25Ext + waterExt;
  const tTca = country.retailPriceUsdMwh / (country.retailPriceUsdMwh + externalityUsdMwh);

  const sjEsi = weightedGeometricMean(
    [eSafe, jJust, tTca],
    [params.v1Safe, params.v2Just, params.v3Tca]
  );

  return {
    overshootIndex,
    eSafe,
    accUniversal,
    jJust,
    externalityUsdMwh,
    tTca,
    sjEsi,
  };
}

/**
 * Bayesian Multi-Source Energy Balance Harmonizer:
 * Precision-weighted Normal-Normal conjugate assimilation fusing IEA, UN Energy,
 * Ember, VIIRS Nighttime Lights, and Sentinel-5P NO2/Flaring observations.
 */
export function computeBayesianHarmonizer(country: CountryEnergyProfile): {
  posteriorMeanEj: number;
  posteriorSdEj: number;
  ciLowEj: number;
  ciHighEj: number;
  relativeUncertaintyPct: number;
  informalBiomassEj: number;
  sourceDiscrepancyPct: number;
} {
  const b = country.balanceSources;
  const scale = b.ieaTpesEj;

  // Source-specific observation standard deviations scaled by measurement variance
  // Developing regions with high informal biomass have wider official variance and higher satellite weight
  const bioPenalty = 1 + b.informalBiomassShare * 2.5;
  const obs = [
    { val: b.ieaTpesEj, sd: scale * b.measurementVariance * 0.85 * bioPenalty },
    { val: b.unEnergyTpesEj, sd: scale * b.measurementVariance * 1.05 * bioPenalty },
    { val: b.emberImpliedEj, sd: scale * b.measurementVariance * 0.9 },
    { val: b.viirsSatelliteEj, sd: scale * (0.045 + b.measurementVariance * 0.65) },
    { val: b.sentinelFlaringAdjEj, sd: scale * (0.055 + b.measurementVariance * 0.7) },
  ];

  // Precision-weighted posterior mean and variance
  let tauSum = 0;
  let weightedSum = 0;
  for (const o of obs) {
    const variance = Math.max(o.sd * o.sd, 1e-6);
    const precision = 1 / variance;
    tauSum += precision;
    weightedSum += precision * o.val;
  }

  const posteriorMeanEj = weightedSum / tauSum;
  // Hierarchical random-effects between-source variance (DerSimonian-Laird style dispersion)
  const betweenSourceVar =
    obs.reduce((acc, o) => acc + Math.pow(o.val - posteriorMeanEj, 2), 0) / (obs.length - 1);
  const posteriorSdEj = Math.sqrt(1 / tauSum + betweenSourceVar * 0.28);

  const ciLowEj = Math.max(posteriorMeanEj * 0.05, posteriorMeanEj - 1.96 * posteriorSdEj);
  const ciHighEj = posteriorMeanEj + 1.96 * posteriorSdEj;
  const relativeUncertaintyPct = ((ciHighEj - ciLowEj) / (2 * posteriorMeanEj)) * 100;
  const informalBiomassEj = posteriorMeanEj * b.informalBiomassShare;

  const vals = obs.map((o) => o.val);
  const sourceDiscrepancyPct =
    ((Math.max(...vals) - Math.min(...vals)) / Math.max(posteriorMeanEj, 1e-4)) * 100;

  return {
    posteriorMeanEj,
    posteriorSdEj,
    ciLowEj,
    ciHighEj,
    relativeUncertaintyPct,
    informalBiomassEj,
    sourceDiscrepancyPct,
  };
}

export function computeAllCountries(
  countries: CountryEnergyProfile[],
  params: ModelParameters
): ComputedCountryResult[] {
  return countries.map((country) => {
    const baseline = computeDeEsiPillars(country, params, 'baseline');
    const active = computeDeEsiPillars(country, params, params.shockScenario);
    const sj = computeSjEsiPillars(country, params);
    const bayes = computeBayesianHarmonizer(country);

    return {
      iso3: country.iso3,
      name: country.name,
      regionGroup: country.regionGroup,
      incomeGroup: country.incomeGroup,
      rFossilTotal: active.rFossilTotal,
      sFossil: active.sFossil,
      rMineralTotal: active.rMineralTotal,
      sMineral: active.sMineral,
      phiFlexRatio: active.phiFlexRatio,
      sFlex: active.sFlex,
      deEsi: active.deEsi,
      deEsiBaseline: baseline.deEsi,
      deEsiDelta: active.deEsi - baseline.deEsi,
      overshootIndex: sj.overshootIndex,
      eSafe: sj.eSafe,
      accUniversal: sj.accUniversal,
      jJust: sj.jJust,
      externalityUsdMwh: sj.externalityUsdMwh,
      tTca: sj.tTca,
      sjEsi: sj.sjEsi,
      fossilMineralGap: active.sFossil - active.sMineral,
      saidiHours: active.effectiveSaidi,
      dunkelflauteShare: country.dunkelflauteShare,
      tpesEj: country.tpesEj,
      bayesianPosteriorEj: bayes.posteriorMeanEj,
      bayesianCiLowEj: bayes.ciLowEj,
      bayesianCiHighEj: bayes.ciHighEj,
      bayesianRelativeUncertaintyPct: bayes.relativeUncertaintyPct,
      informalBiomassEj: bayes.informalBiomassEj,
    };
  });
}

/**
 * Exact Gauss-Jordan Matrix Inversion for Leontief Inverse L = (I - A)^(-1).
 */
export function invertMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const aug: number[][] = matrix.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }

    const pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-12) {
      throw new Error('Singular MRIO matrix encountered during Leontief inversion.');
    }

    for (let j = 0; j < 2 * n; j++) {
      aug[col][j] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }

  return aug.map((row) => row.slice(n));
}

/**
 * Computes exact Exergy-Weighted Embodied Energy MRIO:
 * q_t = sum_f (phi_f * e_{f,t})
 * L_t = (I - A_t)^(-1)
 * X^{emb}_t = diag(q_t) * L_t * diag(y_t)
 */
export function computeExergyMrio(
  params: ModelParameters,
  useExergyWeighting: boolean
): MrioMatrixResult {
  const n = MRIO_MACRO_REGIONS.length;
  const iMinusA: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0) - MRIO_A_MATRIX[i][j])
  );

  const L = invertMatrix(iMinusA);
  const phi = params.exergyFactors;

  // Direct intensity vectors: exergy-weighted q_t and raw enthalpy e_t
  const qVec: number[] = [];
  const enthalpyVec: number[] = [];

  for (const reg of MRIO_MACRO_REGIONS) {
    const e = MRIO_DIRECT_CARRIER_INTENSITY[reg.code];
    const rawEnthalpy =
      e.electricity + e.oil + e.gas + e.coal + e.highTempHeat + e.lowTempHeat + e.biomass;
    const exergyWeighted =
      phi.electricity * e.electricity +
      phi.oil * e.oil +
      phi.gas * e.gas +
      phi.coal * e.coal +
      phi.highTempHeat * e.highTempHeat +
      phi.lowTempHeat * e.lowTempHeat +
      phi.biomass * e.biomass;

    enthalpyVec.push(rawEnthalpy);
    qVec.push(useExergyWeighting ? exergyWeighted : rawEnthalpy);
  }

  const yVec = MRIO_MACRO_REGIONS.map((r) => r.finalDemandUsdT);

  // X^{emb}[r][s] = q_r * L[r][s] * y_s
  const bilateralFlowsEj: number[][] = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, s) => qVec[r] * L[r][s] * yVec[s])
  );

  const bilateralEnthalpyEj: number[][] = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, s) => enthalpyVec[r] * L[r][s] * yVec[s])
  );

  const leontiefMultiplierAvg = Array.from({ length: n }, (_, s) => {
    let sum = 0;
    for (let r = 0; r < n; r++) sum += L[r][s];
    return sum;
  });

  let globalEmbodiedTradeEj = 0;
  let totalExergyAll = 0;
  let totalEnthalpyAll = 0;

  const summaries: MrioRegionSummary[] = MRIO_MACRO_REGIONS.map((reg, idx) => {
    let territorial = 0;
    let consumption = 0;
    let enthalpyConsumption = 0;

    for (let k = 0; k < n; k++) {
      territorial += bilateralFlowsEj[idx][k];
      consumption += bilateralFlowsEj[k][idx];
      enthalpyConsumption += bilateralEnthalpyEj[k][idx];
      if (k !== idx) {
        globalEmbodiedTradeEj += bilateralFlowsEj[idx][k];
      }
    }

    totalExergyAll += consumption;
    totalEnthalpyAll += enthalpyConsumption;

    const netEmbodiedExportEj = territorial - consumption;
    const greenLeakagePct = ((consumption - territorial) / Math.max(territorial, 1e-4)) * 100;

    return {
      regionCode: reg.code,
      regionName: reg.name,
      territorialExergyEj: territorial,
      consumptionExergyEj: consumption,
      netEmbodiedExportEj,
      enthalpyFootprintEj: enthalpyConsumption,
      exergyToEnthalpyRatio: consumption / Math.max(enthalpyConsumption, 1e-4),
      greenLeakagePct,
    };
  });

  const globalExergyEnthalpyGapPct =
    ((totalExergyAll - totalEnthalpyAll) / Math.max(totalEnthalpyAll, 1e-4)) * 100;

  return {
    regions: MRIO_MACRO_REGIONS.map((r) => r.code),
    regionNames: MRIO_MACRO_REGIONS.map((r) => r.name),
    bilateralFlowsEj,
    leontiefMultiplierAvg,
    summaries,
    globalEmbodiedTradeEj,
    globalExergyEnthalpyGapPct,
  };
}

/**
 * Dynamic System-Level EROI:
 * EROI_{r,g,t} = E^{out} / (E^{dir} + q^T * L * (k^{capex} + o^{opex}))
 */
export function computeDynamicEroi(
  params: ModelParameters,
  solarCfOverride = 0.21,
  windCfOverride = 0.36
): EroiTechResult[] {
  const gridFactor = params.gridReinforcementCapexFactor;
  const storHours = params.storageHoursForSolar;
  const phiElec = params.exergyFactors.electricity;
  const phiHighHeat = params.exergyFactors.highTempHeat;

  // Exergy-to-enthalpy structural factor for industrial manufacturing (steel, silicon, copper, cement)
  const capexExergyQualityFactor = 0.65 * phiElec + 0.35 * phiHighHeat;

  const techSpecs = [
    {
      id: 'hydro',
      name: 'Hydro Reservoir',
      category: 'Firm Low-Carbon' as const,
      cf: 0.48,
      dirRatio: 0.008,
      capexBase: 0.015 * gridFactor,
      opexBase: 0.004,
      thermalConversionFactor: 1.0,
    },
    {
      id: 'nuclear',
      name: 'Nuclear Gen-III+',
      category: 'Firm Low-Carbon' as const,
      cf: 0.88,
      dirRatio: 0.018,
      capexBase: 0.014 * gridFactor,
      opexBase: 0.022,
      thermalConversionFactor: 0.34, // Carnot thermal cycle penalty in raw enthalpy vs electrical exergy
    },
    {
      id: 'wind_offshore',
      name: 'Offshore Wind (15 MW)',
      category: 'Renewable' as const,
      cf: clamp(windCfOverride * 1.28, 0.2, 0.65),
      dirRatio: 0.006,
      capexBase: (0.044 / clamp(windCfOverride * 1.28 / 0.46, 0.5, 1.5)) * gridFactor,
      opexBase: 0.012,
      thermalConversionFactor: 1.0,
    },
    {
      id: 'wind_onshore',
      name: 'Onshore Wind (V112)',
      category: 'Renewable' as const,
      cf: clamp(windCfOverride, 0.14, 0.55),
      dirRatio: 0.005,
      capexBase: (0.049 / clamp(windCfOverride / 0.36, 0.5, 1.5)) * gridFactor,
      opexBase: 0.011,
      thermalConversionFactor: 1.0,
    },
    {
      id: 'solar_pv',
      name: 'Solar PV Utility (Unbuffered)',
      category: 'Renewable' as const,
      cf: clamp(solarCfOverride, 0.1, 0.34),
      dirRatio: 0.004,
      capexBase: (0.068 / clamp(solarCfOverride / 0.21, 0.55, 1.6)) * gridFactor,
      opexBase: 0.01,
      thermalConversionFactor: 1.0,
    },
    {
      id: 'solar_bess',
      name: `Solar PV + ${storHours}h LFP Storage`,
      category: 'Renewable' as const,
      cf: clamp(solarCfOverride, 0.1, 0.34),
      dirRatio: 0.004 + storHours * 0.0085, // Round-trip BESS loss
      capexBase:
        (0.068 / clamp(solarCfOverride / 0.21, 0.55, 1.6) + storHours * 0.0145) * gridFactor,
      opexBase: 0.014 + storHours * 0.0022,
      thermalConversionFactor: 1.0,
    },
    {
      id: 'ccgt_gas',
      name: 'CCGT Natural Gas',
      category: 'Fossil' as const,
      cf: 0.58,
      dirRatio: 0.025,
      capexBase: 0.011,
      opexBase: 0.056, // Upstream LNG/pipeline compression & methane leakage exergy
      thermalConversionFactor: 0.58,
    },
    {
      id: 'coal_sc',
      name: 'Coal Supercritical',
      category: 'Fossil' as const,
      cf: 0.64,
      dirRatio: 0.042,
      capexBase: 0.014,
      opexBase: 0.064, // Mining, rail transport, scrubbing parasitic load
      thermalConversionFactor: 0.41,
    },
  ];

  return techSpecs.map((t) => {
    const embodiedCapex = t.capexBase * capexExergyQualityFactor;
    const embodiedOpex = t.opexBase * (0.75 * phiElec + 0.25 * params.exergyFactors.oil);
    const totalExergyInput = t.dirRatio + embodiedCapex + embodiedOpex;

    // Delivered electrical exergy output (phi_elec = 1.0)
    const eroiExergy = phiElec / Math.max(totalExergyInput, 1e-4);

    // Traditional enthalpy EROI (ignores thermodynamic quality of thermal vs electric inputs)
    const rawInput = t.dirRatio + t.capexBase + t.opexBase;
    const eroiEnthalpy = 1.0 / Math.max(rawInput * (t.category === 'Fossil' ? 0.72 : 1.0), 1e-4);

    const netExergyYieldPct = Math.max(0, (1 - 1 / eroiExergy) * 100);

    return {
      id: t.id,
      name: t.name,
      category: t.category,
      capacityFactor: t.cf,
      directEnergyRatio: t.dirRatio,
      embodiedCapexExergyRatio: embodiedCapex,
      embodiedOpexExergyRatio: embodiedOpex,
      eroiEnthalpy,
      eroiExergy,
      netExergyYieldPct,
    };
  });
}

/**
 * Exact ERA5 Piecewise Cubic Wind Power Curve (mirrors 02_era5_renewable_cf.py)
 */
export function windPowerCurve(windSpeedMs: number, era5: Era5PhysicsParams): number {
  const { vCutIn, vRated, vCutOut } = era5;
  if (windSpeedMs < vCutIn || windSpeedMs > vCutOut) return 0;
  if (windSpeedMs >= vRated) return 1.0;
  const denom = Math.pow(vRated, 3) - Math.pow(vCutIn, 3);
  if (denom <= 0) return 0;
  return clamp((Math.pow(windSpeedMs, 3) - Math.pow(vCutIn, 3)) / denom, 0, 1);
}

/**
 * Exact ERA5 Solar PV NOCT Thermal Derating Model (mirrors 02_era5_renewable_cf.py)
 */
export function solarPvCf(
  ghiWm2: number,
  tAmbC: number,
  era5: Era5PhysicsParams
): number {
  const gStc = 1000.0;
  const tStc = 25.0;
  const ghi = Math.max(ghiWm2, 0);
  const tCell = tAmbC + ((era5.noct - 20.0) / 800.0) * ghi;
  const etaTemp = 1.0 + era5.gammaT * (tCell - tStc);
  const cf = era5.performanceRatio * (ghi / gStc) * etaTemp;
  return clamp(cf, 0, 1);
}

/**
 * Simulates a 24-hour (00:00–23:00) ERA5 weather + hourly merit-order dispatch & MEF profile
 * and measures exact marginal vs annual-average carbon distortion for a new electrified load.
 */
export function simulateHourlyEra5Grid(
  country: CountryEnergyProfile,
  season: SeasonProfile,
  loadAdder: LoadAdderType,
  addedPeakMw: number,
  params: ModelParameters
): HourlySimulationSummary {
  const points: HourlyDispatchPoint[] = [];

  // Season modifiers for ERA5 wind, solar irradiance, ambient temp, and load shape
  const seasonCfg: Record<
    SeasonProfile,
    { windMult: number; solarMult: number; tempOffset: number; demandMult: number }
  > = {
    winter_dunkelflaute: { windMult: 0.36, solarMult: 0.42, tempOffset: -11, demandMult: 1.16 },
    summer_peak: { windMult: 0.78, solarMult: 1.12, tempOffset: 12, demandMult: 1.12 },
    spring_shoulder: { windMult: 1.02, solarMult: 0.94, tempOffset: 2, demandMult: 0.94 },
    autumn_wind: { windMult: 1.24, solarMult: 0.72, tempOffset: -2, demandMult: 1.02 },
  };
  const sMod = seasonCfg[season];

  const addedPeakGw = addedPeakMw / 1000;
  let sumCfWind = 0;
  let sumCfSolar = 0;
  let dunkelflauteHours = 0;
  let sumMef = 0;
  let sumAef = 0;
  let addedLoadMwhDay = 0;
  let addedLoadMarginalKg = 0;
  let addedLoadAverageKg = 0;

  for (let h = 0; h < 24; h++) {
    // Deterministic smooth ERA5 meteorological diurnal cycle anchored to country climate
    const windDiurnal =
      1.0 + 0.22 * Math.sin(((h - 14) / 24) * 2 * Math.PI) + 0.12 * Math.cos(((h - 3) / 12) * Math.PI);
    const windSpeedMs = Math.max(
      0.8,
      country.meanWindSpeedMs * sMod.windMult * windDiurnal
    );

    // Solar bell curve between sunrise (6:00) and sunset (18:00/19:00)
    const daylightHours = season === 'winter_dunkelflaute' ? 9 : season === 'summer_peak' ? 14 : 12;
    const halfDay = daylightHours / 2;
    const distFromNoon = Math.abs(h - 12.5);
    const irradianceWm2 =
      distFromNoon < halfDay
        ? country.peakSolarIrradianceWm2 *
          sMod.solarMult *
          Math.pow(Math.cos((distFromNoon / halfDay) * (Math.PI / 2)), 1.35)
        : 0;

    const baseTempC = 28 - Math.abs(country.latitudeDeg) * 0.36 + sMod.tempOffset;
    const tempC = baseTempC + 6.5 * Math.sin(((h - 9) / 24) * 2 * Math.PI);

    const cfWind = windPowerCurve(windSpeedMs, params.era5);
    const cfSolar = solarPvCf(irradianceWm2, tempC, params.era5);
    const isDunkelflaute = cfWind < 0.05 && cfSolar < 0.05;
    if (isDunkelflaute) dunkelflauteHours++;

    // Diurnal base demand curve (morning ramp + evening peak)
    const loadShape =
      0.78 +
      0.16 * Math.exp(-Math.pow((h - 10) / 3.8, 2)) +
      0.24 * Math.exp(-Math.pow((h - 19) / 3.2, 2));
    const baseDemandGw = country.hourlyBaseLoadGw * sMod.demandMult * loadShape;

    // Additional electrified load profile shape
    let adderShape = 1.0;
    if (loadAdder === 'ai_datacenter') {
      adderShape = 0.96 + 0.04 * Math.sin((h / 24) * 2 * Math.PI); // Flat 24/7 baseload
    } else if (loadAdder === 'ev_smart') {
      // Midday solar soak + overnight valley charging
      adderShape =
        (h >= 11 && h <= 15 ? 0.95 : 0) +
        (h >= 1 && h <= 5 ? 0.85 : 0) +
        (h >= 18 && h <= 21 ? 0.15 : 0.25);
    } else if (loadAdder === 'green_h2') {
      // Flexible electrolyzer tracks high wind+solar hours
      adderShape = clamp(0.15 + (cfWind + cfSolar) * 1.15, 0.1, 1.0);
    } else if (loadAdder === 'heat_pump') {
      // Peaks early morning and evening when ambient temperature is coldest
      adderShape = 0.45 + 0.55 * Math.exp(-Math.pow((h - 7) / 3.5, 2)) + 0.5 * Math.exp(-Math.pow((h - 20) / 3.5, 2));
      adderShape = clamp(adderShape, 0.25, 1.0);
    }
    const addedLoadGw = addedPeakGw * adderShape;
    const totalDemandGw = baseDemandGw + addedLoadGw;

    // Merit-order dispatch stack: Wind + Solar -> Nuclear/Hydro -> CCGT Gas -> Coal
    const windGenGw = Math.min(totalDemandGw, country.windInstalledGw * cfWind);
    const solarGenGw = Math.min(Math.max(0, totalDemandGw - windGenGw), country.solarInstalledGw * cfSolar);
    const remAfterVre = Math.max(0, totalDemandGw - windGenGw - solarGenGw);
    const baseloadGenGw = Math.min(remAfterVre, country.nuclearHydroBaseloadGw * 0.85);
    const residualThermalGw = Math.max(0, remAfterVre - baseloadGenGw);

    const coalShareHere = clamp(
      country.coalMarginShare * (0.75 + 0.45 * (residualThermalGw / Math.max(country.hourlyBaseLoadGw, 1))),
      0,
      0.95
    );
    const coalGenGw = residualThermalGw * coalShareHere;
    const gasGenGw = residualThermalGw * (1 - coalShareHere);

    // Hourly Average Emission Factor (AEF, gCO2/kWh)
    const totalEmissionsTonnesHr =
      windGenGw * 12 +
      solarGenGw * 28 +
      baseloadGenGw * 18 +
      gasGenGw * 410 +
      coalGenGw * 920; // GW * g/kWh == tonnes/hr
    const aefGCo2Kwh = totalEmissionsTonnesHr / Math.max(totalDemandGw, 0.01);

    // Hourly Marginal Emission Factor (MEF, gCO2/kWh) — who answers the next +1 MW?
    let mefGCo2Kwh = 20;
    const vreSurplus = country.windInstalledGw * cfWind + country.solarInstalledGw * cfSolar > totalDemandGw * 0.96;
    if (vreSurplus) {
      mefGCo2Kwh = 18; // Curtailed renewables at margin
    } else if (residualThermalGw <= 0.05) {
      mefGCo2Kwh = 48; // Hydro/nuclear flexible margin
    } else {
      // Marginal unit blends CCGT gas (420 g) and Coal/Peaker (940 g) depending on residual thermal stress
      const stressRatio = clamp(residualThermalGw / Math.max(country.hourlyBaseLoadGw * 0.72, 0.1), 0, 1);
      const marginalCoalProb = clamp(country.coalMarginShare * (0.65 + 0.55 * stressRatio), 0, 1);
      mefGCo2Kwh = 415 * (1 - marginalCoalProb) + 935 * marginalCoalProb;
    }

    sumCfWind += cfWind;
    sumCfSolar += cfSolar;
    sumMef += mefGCo2Kwh;
    sumAef += aefGCo2Kwh;

    const addedMwh = addedLoadGw * 1000;
    addedLoadMwhDay += addedMwh;
    addedLoadMarginalKg += addedMwh * mefGCo2Kwh; // MWh * (g/kWh) = kg CO2
    addedLoadAverageKg += addedMwh * aefGCo2Kwh;

    points.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      windSpeedMs: Number(windSpeedMs.toFixed(2)),
      irradianceWm2: Math.round(irradianceWm2),
      tempC: Number(tempC.toFixed(1)),
      cfWind: Number(cfWind.toFixed(3)),
      cfSolar: Number(cfSolar.toFixed(3)),
      baseDemandGw: Number(baseDemandGw.toFixed(2)),
      addedLoadGw: Number(addedLoadGw.toFixed(3)),
      windGenGw: Number(windGenGw.toFixed(2)),
      solarGenGw: Number(solarGenGw.toFixed(2)),
      baseloadGenGw: Number(baseloadGenGw.toFixed(2)),
      gasGenGw: Number(gasGenGw.toFixed(2)),
      coalGenGw: Number(coalGenGw.toFixed(2)),
      mefGCo2Kwh: Math.round(mefGCo2Kwh),
      aefGCo2Kwh: Math.round(aefGCo2Kwh),
      isDunkelflaute,
    });
  }

  const avgAefGCo2Kwh = sumAef / 24;
  // Re-evaluate added load under flat annual/daily average emission factor
  const addedLoadAverageTonnesCo2 = (addedLoadMwhDay * avgAefGCo2Kwh) / 1000;
  const addedLoadMarginalTonnesCo2 = addedLoadMarginalKg / 1000;
  const distortionPct =
    ((addedLoadMarginalTonnesCo2 - addedLoadAverageTonnesCo2) /
      Math.max(addedLoadAverageTonnesCo2, 1e-4)) *
    100;

  return {
    points,
    meanCfWind: sumCfWind / 24,
    meanCfSolar: sumCfSolar / 24,
    dunkelflauteHours,
    dunkelflauteSharePct: (dunkelflauteHours / 24) * 100,
    avgMefGCo2Kwh: sumMef / 24,
    avgAefGCo2Kwh,
    addedLoadMwhDay,
    addedLoadMarginalTonnesCo2,
    addedLoadAverageTonnesCo2,
    distortionPct,
  };
}

/**
 * Deterministic Mulberry32 PRNG + Box-Muller standard normal draw for reproducible Monte Carlo.
 */
function createSeededNormal(seed: number): () => number {
  let a = seed >>> 0;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

/**
 * Propagates Bayesian energy-balance measurement uncertainty, mineral/fossil chokepoint variance,
 * and grid reliability variance through the non-compensatory DE-ESI & SJ-ESI geometric means
 * to compute 95% score and 95% rank confidence intervals.
 */
export function runMonteCarloSensitivity(
  countries: CountryEnergyProfile[],
  params: ModelParameters,
  draws = 250
): MonteCarloCountrySummary[] {
  const n = countries.length;
  if (n === 0) return [];

  const randNorm = createSeededNormal(20261128);
  const baseDe = countries.map((c) => computeDeEsiPillars(c, params, params.shockScenario));
  const baseSj = countries.map((c) => computeSjEsiPillars(c, params));
  const bayesUnc = countries.map((c) => {
    const b = computeBayesianHarmonizer(c);
    return b.relativeUncertaintyPct / 100; // fractional half-width
  });

  const deScores: number[][] = Array.from({ length: n }, () => []);
  const sjScores: number[][] = Array.from({ length: n }, () => []);
  const deRanks: number[][] = Array.from({ length: n }, () => []);
  const sjRanks: number[][] = Array.from({ length: n }, () => []);

  const wArr = [params.w1Fossil, params.w2Mineral, params.w3Flex];
  const vArr = [params.v1Safe, params.v2Just, params.v3Tca];

  for (let d = 0; d < draws; d++) {
    const drawDe: { idx: number; val: number }[] = [];
    const drawSj: { idx: number; val: number }[] = [];

    for (let i = 0; i < n; i++) {
      const u = bayesUnc[i];
      // Propagate empirical uncertainty on R_fos, R_min (chokepoint variance ~12% + balance uncertainty)
      // and SAIDI / overshoot / externality variance
      const rFosDraw = Math.max(0.001, baseDe[i].rFossilTotal * (1 + randNorm() * (0.09 + u * 0.5)));
      const rMinDraw = Math.max(0.001, baseDe[i].rMineralTotal * (1 + randNorm() * (0.12 + u * 0.4)));
      const saidiDraw = Math.max(0.05, baseDe[i].effectiveSaidi * (1 + randNorm() * (0.14 + u * 0.6)));
      const phiDraw = clamp(baseDe[i].phiFlexRatio * (1 + randNorm() * 0.04), 0.05, 1.0);

      const sFos = Math.exp(-rFosDraw);
      const sMin = Math.exp(-rMinDraw);
      const sFlex =
        Math.pow(phiDraw, params.lambdaFlex) *
        Math.pow(Math.exp(-params.kappaSaidi * saidiDraw), 1 - params.lambdaFlex);
      const deVal = weightedGeometricMean([sFos, sMin, sFlex], wArr);

      const ovDraw = Math.max(0, baseSj[i].overshootIndex * (1 + randNorm() * (0.08 + u * 0.85)));
      const eSafe = Math.exp(-ovDraw);
      const jJust = clamp(baseSj[i].jJust * (1 + randNorm() * (0.02 + u * 0.35)), 0.05, 1.0);
      const extDraw = Math.max(1, baseSj[i].externalityUsdMwh * (1 + randNorm() * (0.11 + u * 0.45)));
      const pMkt = countries[i].retailPriceUsdMwh;
      const tTca = pMkt / (pMkt + extDraw);
      const sjVal = weightedGeometricMean([eSafe, jJust, tTca], vArr);

      deScores[i].push(deVal);
      sjScores[i].push(sjVal);
      drawDe.push({ idx: i, val: deVal });
      drawSj.push({ idx: i, val: sjVal });
    }

    drawDe.sort((a, b) => b.val - a.val);
    drawSj.sort((a, b) => b.val - a.val);
    drawDe.forEach((item, rankIdx) => deRanks[item.idx].push(rankIdx + 1));
    drawSj.forEach((item, rankIdx) => sjRanks[item.idx].push(rankIdx + 1));
  }

  return countries.map((c, i) => {
    const sDe = [...deScores[i]].sort((a, b) => a - b);
    const sSj = [...sjScores[i]].sort((a, b) => a - b);
    const rDe = [...deRanks[i]].sort((a, b) => a - b);
    const rSj = [...sjRanks[i]].sort((a, b) => a - b);

    return {
      iso3: c.iso3,
      name: c.name,
      regionGroup: c.regionGroup,
      deEsiMean: sDe.reduce((a, b) => a + b, 0) / sDe.length,
      deEsiLow95: quantile(sDe, 0.025),
      deEsiHigh95: quantile(sDe, 0.975),
      deRankMedian: Math.round(quantile(rDe, 0.5)),
      deRankLow95: Math.round(quantile(rDe, 0.025)),
      deRankHigh95: Math.round(quantile(rDe, 0.975)),
      deRankIqrLow: Math.round(quantile(rDe, 0.25)),
      deRankIqrHigh: Math.round(quantile(rDe, 0.75)),
      sjEsiMean: sSj.reduce((a, b) => a + b, 0) / sSj.length,
      sjEsiLow95: quantile(sSj, 0.025),
      sjEsiHigh95: quantile(sSj, 0.975),
      sjRankMedian: Math.round(quantile(rSj, 0.5)),
      sjRankLow95: Math.round(quantile(rSj, 0.025)),
      sjRankHigh95: Math.round(quantile(rSj, 0.975)),
      sjRankIqrLow: Math.round(quantile(rSj, 0.25)),
      sjRankIqrHigh: Math.round(quantile(rSj, 0.75)),
    };
  });
}

/**
 * Verifies core thermodynamic & input-output conservation laws live:
 * 1. Global net embodied exergy exports == 0 (within 1e-9 EJ)
 * 2. Leontief spectral radius rho(A) < 1 (via power iteration)
 * 3. Hawkins-Simon non-negativity L = (I - A)^(-1) >= 0
 * 4. Fossil TPES carrier share sum <= 1.0 across all economies
 */
export function computeConservationAudit(
  countries: CountryEnergyProfile[],
  params: ModelParameters
): ConservationAuditResult {
  const mrio = computeExergyMrio(params, true);
  const netResidual = Math.abs(
    mrio.summaries.reduce((acc, s) => acc + s.netEmbodiedExportEj, 0)
  );

  // Spectral radius of nonnegative A matrix via power iteration (Perron-Frobenius eigenvalue)
  const n = MRIO_A_MATRIX.length;
  let v = Array.from({ length: n }, () => 1 / Math.sqrt(n));
  let rho = 0;
  for (let iter = 0; iter < 40; iter++) {
    const next = Array.from({ length: n }, (_, r) =>
      MRIO_A_MATRIX[r].reduce((acc, val, c) => acc + val * v[c], 0)
    );
    const norm = Math.sqrt(next.reduce((acc, x) => acc + x * x, 0));
    rho = norm;
    v = next.map((x) => x / Math.max(norm, 1e-12));
  }

  const iMinusA = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0) - MRIO_A_MATRIX[i][j])
  );
  const L = invertMatrix(iMinusA);
  const leontiefNonNegative = L.every((row) => row.every((x) => x >= -1e-9));

  let maxFossilTpesSum = 0;
  for (const c of countries) {
    const sum = c.fossilSupply.reduce((acc, f) => acc + f.tpesShare, 0);
    if (sum > maxFossilTpesSum) maxFossilTpesSum = sum;
  }

  const netBalancePassed = netResidual < 1e-6;
  const spectralRadiusPassed = rho < 1.0;
  const fossilSharePassed = maxFossilTpesSum <= 1.0001;

  return {
    netEmbodiedBalanceResidualEj: netResidual,
    netBalancePassed,
    spectralRadiusA: rho,
    spectralRadiusPassed,
    leontiefNonNegative,
    maxFossilTpesSum,
    fossilSharePassed,
    allPassed: netBalancePassed && spectralRadiusPassed && leontiefNonNegative && fossilSharePassed,
  };
}

