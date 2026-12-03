import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_MODEL_PARAMETERS, GLOBAL_COUNTRIES } from '../src/data/globalEnergyDataset';
import {
  computeAllCountries,
  computeBayesianHarmonizer,
  computeConservationAudit,
  computeDynamicEroi,
  computeExergyMrio,
  runMonteCarloSensitivity,
  simulateHourlyEra5Grid,
  solarPvCf,
  windPowerCurve,
} from '../src/engine/mathEngine';
import type { LiveEmpiricalBundle } from '../src/types/energy';

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

console.log('ExergiaLab Numerical Parity & Conservation Law Test Suite');

test('1. Exact thermodynamic & Leontief conservation laws pass', () => {
  const audit = computeConservationAudit(GLOBAL_COUNTRIES, DEFAULT_MODEL_PARAMETERS);
  assert.equal(audit.allPassed, true, 'All conservation checks must pass');
  assert.ok(
    audit.netEmbodiedBalanceResidualEj < 1e-9,
    `Global net embodied exergy residual ${audit.netEmbodiedBalanceResidualEj} must be < 1e-9 EJ`
  );
  assert.ok(
    audit.spectralRadiusA < 1.0 && audit.spectralRadiusA > 0,
    `Spectral radius ${audit.spectralRadiusA} must lie in (0, 1)`
  );
  assert.equal(audit.leontiefNonNegative, true, 'Hawkins-Simon condition L >= 0 must hold');
  assert.ok(audit.maxFossilTpesSum <= 1.0001, 'Fossil TPES shares must sum <= 1');
});

test('2. DE-ESI & SJ-ESI bounds and non-compensatory weighted geometric mean identity', () => {
  const results = computeAllCountries(GLOBAL_COUNTRIES, DEFAULT_MODEL_PARAMETERS);
  assert.ok(results.length >= 240, `Expected >= 240 territories, found ${results.length}`);

  const wSum =
    DEFAULT_MODEL_PARAMETERS.w1Fossil +
    DEFAULT_MODEL_PARAMETERS.w2Mineral +
    DEFAULT_MODEL_PARAMETERS.w3Flex;
  const vSum =
    DEFAULT_MODEL_PARAMETERS.v1Safe +
    DEFAULT_MODEL_PARAMETERS.v2Just +
    DEFAULT_MODEL_PARAMETERS.v3Tca;

  for (const r of results) {
    assert.ok(r.deEsi > 0 && r.deEsi <= 1, `${r.iso3} DE-ESI out of (0,1]: ${r.deEsi}`);
    assert.ok(r.sjEsi > 0 && r.sjEsi <= 1, `${r.iso3} SJ-ESI out of (0,1]: ${r.sjEsi}`);

    const expectedDe =
      Math.pow(r.sFossil, DEFAULT_MODEL_PARAMETERS.w1Fossil / wSum) *
      Math.pow(r.sMineral, DEFAULT_MODEL_PARAMETERS.w2Mineral / wSum) *
      Math.pow(r.sFlex, DEFAULT_MODEL_PARAMETERS.w3Flex / wSum);
    const expectedSj =
      Math.pow(r.eSafe, DEFAULT_MODEL_PARAMETERS.v1Safe / vSum) *
      Math.pow(r.jJust, DEFAULT_MODEL_PARAMETERS.v2Just / vSum) *
      Math.pow(r.tTca, DEFAULT_MODEL_PARAMETERS.v3Tca / vSum);

    assert.ok(Math.abs(r.deEsi - expectedDe) < 1e-9, `${r.iso3} DE-ESI geometric mean mismatch`);
    assert.ok(Math.abs(r.sjEsi - expectedSj) < 1e-9, `${r.iso3} SJ-ESI geometric mean mismatch`);

    assert.ok(
      r.bayesianCiLowEj <= r.bayesianPosteriorEj && r.bayesianPosteriorEj <= r.bayesianCiHighEj,
      `${r.iso3} Bayesian CI ordering violated`
    );
  }
});

test('3. Shock monotonicity: Hormuz disruption penalizes or maintains DE-ESI, Grid Flex improves DE-ESI', () => {
  const base = computeAllCountries(GLOBAL_COUNTRIES, {
    ...DEFAULT_MODEL_PARAMETERS,
    shockScenario: 'baseline',
  });
  const hormuz = computeAllCountries(GLOBAL_COUNTRIES, {
    ...DEFAULT_MODEL_PARAMETERS,
    shockScenario: 'hormuz_disruption',
  });
  const flex = computeAllCountries(GLOBAL_COUNTRIES, {
    ...DEFAULT_MODEL_PARAMETERS,
    shockScenario: 'grid_flex_buildout',
  });

  const baseMap = new Map(base.map((r) => [r.iso3, r]));
  const jpnHormuz = hormuz.find((r) => r.iso3 === 'JPN');
  const jpnBase = baseMap.get('JPN');
  assert.ok(jpnHormuz && jpnBase, 'JPN must exist in catalog');
  assert.ok(
    jpnHormuz.deEsi < jpnBase.deEsi,
    'Hormuz disruption must strictly decrease JPN DE-ESI'
  );

  for (const r of flex) {
    const b = baseMap.get(r.iso3)!;
    assert.ok(
      r.sFlex >= b.sFlex - 1e-9,
      `Grid flex buildout must not lower S_flex for ${r.iso3}`
    );
  }
});

test('4. Exergy MRIO & Dynamic EROI physical bounds', () => {
  const mrioEx = computeExergyMrio(DEFAULT_MODEL_PARAMETERS, true);
  const netSum = mrioEx.summaries.reduce((acc, s) => acc + s.netEmbodiedExportEj, 0);
  assert.ok(Math.abs(netSum) < 1e-9, `MRIO net embodied exports sum ${netSum} != 0`);

  const eroiList = computeDynamicEroi(DEFAULT_MODEL_PARAMETERS, 0.21, 0.36);
  const solarUnbuffered = eroiList.find((e) => e.id === 'solar_pv')!;
  const solarBess = eroiList.find((e) => e.id === 'solar_bess')!;
  assert.ok(
    solarBess.eroiExergy < solarUnbuffered.eroiExergy,
    'Adding BESS storage must lower system EROI relative to unbuffered PV'
  );
  for (const item of eroiList) {
    assert.ok(item.eroiExergy > 1 && Number.isFinite(item.eroiExergy));
  }
});

test('5. ERA5 Wind/Solar physics curves & hourly dispatch conservation', () => {
  assert.equal(windPowerCurve(2.0, DEFAULT_MODEL_PARAMETERS.era5), 0);
  assert.equal(windPowerCurve(15.0, DEFAULT_MODEL_PARAMETERS.era5), 1);
  assert.equal(windPowerCurve(28.0, DEFAULT_MODEL_PARAMETERS.era5), 0);
  assert.equal(solarPvCf(0, 20, DEFAULT_MODEL_PARAMETERS.era5), 0);
  assert.ok(
    solarPvCf(800, 40, DEFAULT_MODEL_PARAMETERS.era5) <
      solarPvCf(800, 15, DEFAULT_MODEL_PARAMETERS.era5),
    'PV thermal derating must reduce CF at higher ambient temperature'
  );

  const deu = GLOBAL_COUNTRIES.find((c) => c.iso3 === 'DEU')!;
  const sim = simulateHourlyEra5Grid(deu, 'winter_dunkelflaute', 'ai_datacenter', 250, DEFAULT_MODEL_PARAMETERS);
  assert.equal(sim.points.length, 24);
  for (const pt of sim.points) {
    const supply = pt.windGenGw + pt.solarGenGw + pt.baseloadGenGw + pt.gasGenGw + pt.coalGenGw;
    const demand = pt.baseDemandGw + pt.addedLoadGw;
    assert.ok(
      Math.abs(supply - demand) < 0.08,
      `Hourly supply (${supply}) must balance demand (${demand}) at ${pt.label}`
    );
  }
});

test('6. Deterministic Monte Carlo & Bayesian Harmonizer reproducibility', () => {
  const subset = GLOBAL_COUNTRIES.slice(0, 20);
  const runA = runMonteCarloSensitivity(subset, DEFAULT_MODEL_PARAMETERS, 60);
  const runB = runMonteCarloSensitivity(subset, DEFAULT_MODEL_PARAMETERS, 60);
  assert.deepEqual(runA, runB, 'Seeded Monte Carlo draws must be bitwise reproducible');

  for (const c of subset) {
    const b = computeBayesianHarmonizer(c);
    assert.ok(b.ciLowEj < b.posteriorMeanEj && b.posteriorMeanEj < b.ciHighEj);
  }
});

test('7. Python/R/Stata live JSON bundle parity check (public/data/exergialab_live.json)', () => {
  const livePath = path.resolve(process.cwd(), 'public', 'data', 'exergialab_live.json');
  assert.ok(fs.existsSync(livePath), 'public/data/exergialab_live.json must exist');
  const bundle = JSON.parse(fs.readFileSync(livePath, 'utf-8')) as LiveEmpiricalBundle;
  assert.ok(bundle.economies.length >= 200, 'Live empirical bundle must contain >= 200 economies');
  assert.ok(
    bundle.metadata.bayesian.max_rhat <= 1.05,
    `Bayesian MCMC R-hat ${bundle.metadata.bayesian.max_rhat} must converge (<= 1.05)`
  );

  for (const row of bundle.economies) {
    assert.ok(row.de_esi >= 0 && row.de_esi <= 1, `Live ${row.iso3_code} DE-ESI out of [0,1]`);
    assert.ok(row.sj_esi >= 0 && row.sj_esi <= 1, `Live ${row.iso3_code} SJ-ESI out of [0,1]`);
    assert.ok(
      row.bayesian_ci95_low_ej <= row.bayesian_post_ej + 1e-6 &&
        row.bayesian_post_ej <= row.bayesian_ci95_high_ej + 1e-6,
      `Live ${row.iso3_code} Bayesian 95% CI violated`
    );
  }
});

console.log(`\nAll ${passed} ExergiaLab parity & conservation tests passed.`);
