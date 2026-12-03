export type WorkspaceTab = 'indices' | 'mrio' | 'hourly' | 'harmonizer' | 'wargame' | 'databank';

export type RegionGroup =
  | 'All'
  | 'Europe'
  | 'Americas'
  | 'Asia-Pacific'
  | 'Africa & MENA';

export type ShockScenarioId =
  | 'baseline'
  | 'hormuz_disruption'
  | 'mineral_embargo'
  | 'winter_dunkelflaute'
  | 'grid_flex_buildout';

export interface BilateralPartner {
  partnerIso: string;
  partnerName: string;
  share: number; // M_{r->s} / M_s in [0, 1]
  chokepointRisk: number; // rho_{r,s} in [0, 1]
  chokepointName: string;
}

export interface FuelSupplyInput {
  carrier: 'oil' | 'gas' | 'coal';
  tpesShare: number; // omega_{s,f,t}
  idr: number; // Import Dependency Ratio in [0, 1]
  partners: BilateralPartner[];
}

export interface MineralSupplyInput {
  mineral: 'lithium' | 'cobalt' | 'copper' | 'polysilicon' | 'rare_earths' | 'graphite';
  pipelineShare: number; // delta_{s,m,t}
  idr: number; // Import Dependency Ratio in [0, 1]
  partners: BilateralPartner[];
}

export interface StressorFootprint {
  co2ePerCapita: number; // tCO2e / cap (safe limit: 2.5)
  pm25PerCapita: number; // kg PM2.5e / cap (safe limit: 1.8)
  soxNoxPerCapita: number; // kg / cap (safe limit: 12.0)
  coolingWaterPerCapita: number; // m3 / cap (safe limit: 180)
  landUsePerCapita: number; // m2 / cap (safe limit: 420)
}

export interface MultiSourceBalance {
  ieaTpesEj: number;
  unEnergyTpesEj: number;
  emberImpliedEj: number;
  viirsSatelliteEj: number;
  sentinelFlaringAdjEj: number;
  informalBiomassShare: number; // 0 to 1
  measurementVariance: number; // base observation uncertainty
}

export interface CountryEnergyProfile {
  iso3: string;
  name: string;
  regionGroup: Exclude<RegionGroup, 'All'>;
  incomeGroup: 'High' | 'Upper-Middle' | 'Lower-Middle';
  year: number;
  populationM: number;
  gdpPerCapitaPpp: number;
  tpesEj: number;
  fossilSupply: FuelSupplyInput[];
  mineralSupply: MineralSupplyInput[];
  // Grid flexibility & reliability
  dispCapacityGw: number;
  storageCapacityGw: number;
  interconnectorGw: number;
  peakLoadGw: number;
  saidiHours: number; // System Average Interruption Duration Index (hrs/yr)
  dunkelflauteShare: number; // fraction of annual hours with wind & solar CF < 5%
  // SJ-ESI variables
  stressors: StressorFootprint;
  electricityAccess: number; // [0, 1]
  cleanCookingAccess: number; // [0, 1]
  affordableHouseholdsShare: number; // share spending <= 10% income on energy
  retailPriceUsdMwh: number; // P^{mkt} ($/MWh)
  avgMefCo2KgMwh: number; // kg CO2e / MWh
  avgMefPm25KgMwh: number; // kg PM2.5 / MWh
  avgMefWaterM3Mwh: number; // m3 / MWh
  // Hourly grid dispatch characteristics
  hourlyBaseLoadGw: number;
  windInstalledGw: number;
  solarInstalledGw: number;
  nuclearHydroBaseloadGw: number;
  coalMarginShare: number; // probability coal sets margin during peak
  latitudeDeg: number;
  meanWindSpeedMs: number;
  peakSolarIrradianceWm2: number;
  // Bayesian balance reconciliation
  balanceSources: MultiSourceBalance;
}

export interface ExergyQualityFactors {
  electricity: number; // phi_elec = 1.00
  oil: number; // phi_oil = 1.06
  gas: number; // phi_gas = 1.04
  coal: number; // phi_coal = 1.03
  highTempHeat: number; // 1 - T0/T (~0.65)
  lowTempHeat: number; // 1 - T0/T (~0.28)
  biomass: number; // 1.05
}

export interface Era5PhysicsParams {
  vCutIn: number; // m/s (default 3.0)
  vRated: number; // m/s (default 12.0)
  vCutOut: number; // m/s (default 25.0)
  gammaT: number; // -0.004 / degC
  noct: number; // 45.0 degC
  performanceRatio: number; // 0.85
  turbineModel: 'Vestas_V112_3MW' | 'IEA_15MW_Offshore' | 'Enercon_E126_7MW';
  pvPanelModel: 'CSi' | 'CdTe' | 'Perovskite_Tandem';
}

export interface ModelParameters {
  // DE-ESI weights & parameters
  w1Fossil: number;
  w2Mineral: number;
  w3Flex: number;
  lambdaFlex: number; // [0.1, 0.9]
  kappaSaidi: number; // [0.005, 0.2]
  // SJ-ESI weights & parameters
  v1Safe: number;
  v2Just: number;
  v3Tca: number;
  alphaOvershoot: number; // [1.0, 2.5]
  muAccess: number; // [0.1, 0.9]
  sccUsdPerTonne: number; // Social Cost of Carbon ($/tCO2)
  pm25ShadowUsdPerKg: number; // PM2.5 mortality shadow price ($/kg)
  waterShadowUsdPerM3: number; // Water scarcity shadow price ($/m3)
  // Exergy & EROI
  exergyFactors: ExergyQualityFactors;
  storageHoursForSolar: number; // 0 to 12h
  gridReinforcementCapexFactor: number; // 0.6 to 1.6x
  // ERA5 Physics
  era5: Era5PhysicsParams;
  // Active Shock Scenario
  shockScenario: ShockScenarioId;
}

export interface ComputedCountryResult {
  iso3: string;
  name: string;
  regionGroup: Exclude<RegionGroup, 'All'>;
  incomeGroup: CountryEnergyProfile['incomeGroup'];
  // DE-ESI Pillars
  rFossilTotal: number;
  sFossil: number;
  rMineralTotal: number;
  sMineral: number;
  phiFlexRatio: number;
  sFlex: number;
  deEsi: number;
  deEsiBaseline: number;
  deEsiDelta: number;
  // SJ-ESI Pillars
  overshootIndex: number;
  eSafe: number;
  accUniversal: number;
  jJust: number;
  externalityUsdMwh: number;
  tTca: number;
  sjEsi: number;
  // Combined Diagnostics
  fossilMineralGap: number; // sFossil - sMineral
  saidiHours: number;
  dunkelflauteShare: number;
  tpesEj: number;
  // Bayesian Harmonized Estimate
  bayesianPosteriorEj: number;
  bayesianCiLowEj: number;
  bayesianCiHighEj: number;
  bayesianRelativeUncertaintyPct: number;
  informalBiomassEj: number;
}

export interface MrioRegionSummary {
  regionCode: string;
  regionName: string;
  territorialExergyEj: number;
  consumptionExergyEj: number;
  netEmbodiedExportEj: number; // positive = net exporter of embodied exergy
  enthalpyFootprintEj: number;
  exergyToEnthalpyRatio: number;
  greenLeakagePct: number;
}

export interface MrioMatrixResult {
  regions: string[];
  regionNames: string[];
  bilateralFlowsEj: number[][]; // [producer r][consumer s]
  leontiefMultiplierAvg: number[];
  summaries: MrioRegionSummary[];
  globalEmbodiedTradeEj: number;
  globalExergyEnthalpyGapPct: number;
}

export interface EroiTechResult {
  id: string;
  name: string;
  category: 'Renewable' | 'Firm Low-Carbon' | 'Fossil';
  capacityFactor: number;
  directEnergyRatio: number;
  embodiedCapexExergyRatio: number;
  embodiedOpexExergyRatio: number;
  eroiEnthalpy: number;
  eroiExergy: number;
  netExergyYieldPct: number; // (1 - 1/EROI) * 100
}

export type LoadAdderType = 'ai_datacenter' | 'ev_smart' | 'green_h2' | 'heat_pump';
export type SeasonProfile = 'winter_dunkelflaute' | 'summer_peak' | 'spring_shoulder' | 'autumn_wind';

export interface HourlyDispatchPoint {
  hour: number;
  label: string;
  windSpeedMs: number;
  irradianceWm2: number;
  tempC: number;
  cfWind: number;
  cfSolar: number;
  baseDemandGw: number;
  addedLoadGw: number;
  windGenGw: number;
  solarGenGw: number;
  baseloadGenGw: number;
  gasGenGw: number;
  coalGenGw: number;
  mefGCo2Kwh: number;
  aefGCo2Kwh: number;
  isDunkelflaute: boolean;
}

export interface HourlySimulationSummary {
  points: HourlyDispatchPoint[];
  meanCfWind: number;
  meanCfSolar: number;
  dunkelflauteHours: number;
  dunkelflauteSharePct: number;
  avgMefGCo2Kwh: number;
  avgAefGCo2Kwh: number;
  addedLoadMwhDay: number;
  addedLoadMarginalTonnesCo2: number;
  addedLoadAverageTonnesCo2: number;
  distortionPct: number; // (Marginal - Average) / Average * 100
}

export interface DatasetCrosswalkItem {
  pillar: 'Exergy MRIO & EROI' | 'DE-ESI Security' | 'SJ-ESI Sustainability' | 'Bayesian Harmonizer';
  variable: string;
  variableTex?: string;
  description: string;
  primaryDatasets: string;
  granularity: string;
  licenseNote: string;
  spatialKey: string;
}

export interface MonteCarloCountrySummary {
  iso3: string;
  name: string;
  regionGroup: Exclude<RegionGroup, 'All'>;
  deEsiMean: number;
  deEsiLow95: number;
  deEsiHigh95: number;
  deRankMedian: number;
  deRankLow95: number;
  deRankHigh95: number;
  deRankIqrLow: number;
  deRankIqrHigh: number;
  sjEsiMean: number;
  sjEsiLow95: number;
  sjEsiHigh95: number;
  sjRankMedian: number;
  sjRankLow95: number;
  sjRankHigh95: number;
  sjRankIqrLow: number;
  sjRankIqrHigh: number;
}

export interface ConservationAuditResult {
  netEmbodiedBalanceResidualEj: number;
  netBalancePassed: boolean;
  spectralRadiusA: number;
  spectralRadiusPassed: boolean;
  leontiefNonNegative: boolean;
  maxFossilTpesSum: number;
  fossilSharePassed: boolean;
  allPassed: boolean;
}

export interface LiveEconomyRow {
  iso3_code: string;
  country_name: string;
  region_group: string;
  year: number;
  population: number | null;
  is_sovereign_tier: number;
  observed_indicator_share: number;
  saidi_source: string;
  hbs_source: string;
  de_esi: number;
  s_fossil: number;
  s_mineral: number;
  s_flex: number;
  sj_esi: number;
  e_safe: number;
  j_just: number;
  t_tca: number;
  fossil_idr: number;
  ren_share: number;
  vre_share: number;
  saidi_est_hours: number;
  mef_elec_g_kwh: number;
  cf_wind_mean: number;
  cf_solar_mean: number;
  dunkelflaute_share: number;
  bayesian_post_ej: number;
  bayesian_ci95_low_ej: number;
  bayesian_ci95_high_ej: number;
  informal_biomass_gap_ej: number;
  rel_uncertainty_pct: number;
}

export interface LiveEmpiricalBundle {
  metadata: {
    economies_total: number;
    sovereign_tier_count: number;
    mrio_regions: number;
    era5_zones: number;
    bayesian: {
      n_country_years: number;
      n_economies: number;
      n_channels: number;
      max_rhat: number;
      mean_rel_uncertainty_pct: number;
    };
  };
  economies: LiveEconomyRow[];
  mrio_regional: {
    region_iso3: string;
    territorial_exergy_ej: number;
    consumption_exergy_ej: number;
    net_exergy_exports_ej: number;
    embodied_import_share: number;
  }[];
  sda_decomposition: {
    region_iso3: string;
    exergy_cons_2005_ej: number;
    exergy_cons_2024_ej: number;
    delta_total_ej: number;
    delta_intensity_ej: number;
    delta_structure_ej: number;
    delta_demand_ej: number;
  }[];
  eroi_summary: {
    technology: string;
    capacity_factor: number;
    eroi_point_of_use: number;
    eroi_dynamic: number;
    net_exergy_yield: number;
    lit_eroi_low: number;
    lit_eroi_high: number;
    lit_source: string;
  }[];
  mineral_eroi_feedback: {
    technology: string;
    copper_ore_grade_pct: number;
    recycling_rate: number;
    eroi_point_of_use: number;
    eroi_grid_buffered: number;
    net_exergy_yield: number;
    virgin_mineral_import_relief: number;
  }[];
  hourly_marginal: {
    iso3_code: string;
    region_id: string;
    annual_avg_ef_g_kwh: number | null;
    hourly_marginal_ef_g_kwh: number;
    binned_slope_mef_g_kwh: number;
    marginal_premium_pct: number | null;
    vre_surplus_hour_share: number;
  }[];
  load_shock_counterfactuals: {
    iso3_code: string;
    load_archetype: string;
    annual_avg_ef_g_kwh: number | null;
    true_marginal_ef_g_kwh: number;
    distortion_pct: number | null;
    delta_tco2_per_gwh: number | null;
  }[];
  chokepoints: {
    chokepoint: string;
    category: string;
    corridor_count: number;
    total_flow_musd: number;
    mean_chokepoint_risk: number;
    mean_combined_risk: number;
  }[];
  event_study_2022: {
    year: number;
    estimate: number;
    std_error: number;
    ci95_low: number;
    ci95_high: number;
    p_value: number;
  }[];
  sunab_carbon_pricing: {
    rel_year: number;
    estimate: number;
    std_error: number;
    ci95_low: number;
    ci95_high: number;
    p_value: number;
    overall_att: number;
    overall_att_se: number;
    overall_att_p: number;
  }[];
}


