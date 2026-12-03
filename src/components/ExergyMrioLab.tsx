import { useId, useMemo, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useChartTheme } from '../hooks/useChartTheme';
import { computeDynamicEroi, computeExergyMrio } from '../engine/mathEngine';
import type { ConservationAuditResult, ModelParameters } from '../types/energy';
import { InfoTooltip } from './InfoTooltip';
import { MathFormula, toSciTex } from './MathFormula';

interface ExergyMrioLabProps {
  params: ModelParameters;
  audit: ConservationAuditResult;
  onUpdateParams: (updater: (prev: ModelParameters) => ModelParameters) => void;
}

export function ExergyMrioLab({ params, audit, onUpdateParams }: ExergyMrioLabProps) {
  const chartTheme = useChartTheme();
  const isDark = chartTheme.isDark;
  const [useExergyWeighting, setUseExergyWeighting] = useState(true);
  const [solarCf, setSolarCf] = useState(0.21);
  const [windCf, setWindCf] = useState(0.36);
  const [hoveredCell, setHoveredCell] = useState<{ r: number; s: number } | null>(null);
  const [showEquations, setShowEquations] = useState(false);

  const mrio = useMemo(
    () => computeExergyMrio(params, useExergyWeighting),
    [params, useExergyWeighting]
  );

  const eroiList = useMemo(
    () => computeDynamicEroi(params, solarCf, windCf),
    [params, solarCf, windCf]
  );

  const maxBilateralOffDiag = useMemo(() => {
    let maxVal = 0.1;
    mrio.bilateralFlowsEj.forEach((row, r) =>
      row.forEach((val, s) => {
        if (r !== s && val > maxVal) maxVal = val;
      })
    );
    return maxVal;
  }, [mrio]);

  const maxBilateralDiag = useMemo(() => {
    let maxVal = 1;
    mrio.bilateralFlowsEj.forEach((row, r) => {
      if (row[r] > maxVal) maxVal = row[r];
    });
    return maxVal;
  }, [mrio]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Leontief Matrix Inversion <MathFormula tex="\mathbf{L}_t = (\mathbf{I} - \mathbf{A}_t)^{-1}" /> · Carnot Quality Weighting{' '}
            <MathFormula tex="\varphi_f" /> · Dynamic System-Level <MathFormula tex="\mathrm{EROI}" />
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Exergy-Weighted Embodied Energy MRIO &amp; Net Energy Engine
          </h1>
        </div>

        {/* Accounting Basis Segmented Switch */}
        <div
          role="group"
          aria-label="Thermodynamic accounting basis"
          className="flex items-center gap-1 bg-slate-100 p-1 rounded-md self-start lg:self-auto"
        >
          <button
            type="button"
            aria-pressed={useExergyWeighting}
            onClick={() => setUseExergyWeighting(true)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              useExergyWeighting
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Exergy-Weighted (Useful Work <MathFormula tex="\varphi_f" />)
          </button>
          <button
            type="button"
            aria-pressed={!useExergyWeighting}
            onClick={() => setUseExergyWeighting(false)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !useExergyWeighting
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Raw Enthalpy (Legacy Joule-Sum)
          </button>
        </div>
      </div>

      {/* Live Conservation-Law & Reconciliation Audit Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
          <div>
            <h2 className="text-xs font-semibold text-slate-950">
              Automated Conservation-Law &amp; Reconciliation Audit (pytest / testthat CI Invariants)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified continuously against the active Carnot quality factors <MathFormula tex="\varphi_f" /> and global technical-coefficient matrix{' '}
              <MathFormula tex="\mathbf{A}_t" />.
            </p>
          </div>
          <span
            className={`text-xs font-mono font-semibold ${
              audit.allPassed ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {audit.allPassed ? '✓ All 4 Invariants Verified' : '✖ Conservation Violation Detected'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1">
            <div className="text-slate-500">Global Net Embodied Exergy</div>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-semibold text-slate-950">
                <MathFormula
                  tex={`\\left|\\sum_{r}\\mathrm{NetExp}_r\\right| = ${toSciTex(audit.netEmbodiedBalanceResidualEj, 2)}\\;\\mathrm{EJ}`}
                />
              </span>
              <span className={`font-mono ${audit.netBalancePassed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}`}>
                {audit.netBalancePassed ? '✓ PASS' : '✖ FAIL'}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-slate-500">
              Leontief Spectral Radius <MathFormula tex="\rho(\mathbf{A})" />
            </div>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-semibold text-slate-950">
                <MathFormula tex={`\\rho(\\mathbf{A}) = ${audit.spectralRadiusA.toFixed(4)} < 1.0`} />
              </span>
              <span className={`font-mono ${audit.spectralRadiusPassed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}`}>
                {audit.spectralRadiusPassed ? '✓ PASS' : '✖ FAIL'}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-slate-500">Hawkins–Simon Condition</div>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-semibold text-slate-950">
                <MathFormula tex="\mathbf{L} = (\mathbf{I} - \mathbf{A})^{-1} \ge \mathbf{0}" />
              </span>
              <span className={`font-mono ${audit.leontiefNonNegative ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}`}>
                {audit.leontiefNonNegative ? '✓ PASS' : '✖ FAIL'}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-slate-500">Fossil Carrier Share Bound</div>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-semibold text-slate-950">
                <MathFormula tex={`\\max_{i}\\sum_{f}\\omega_{i,f} = ${audit.maxFossilTpesSum.toFixed(3)} \\le 1.0`} />
              </span>
              <span className={`font-mono ${audit.fossilSharePassed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}`}>
                {audit.fossilSharePassed ? '✓ PASS' : '✖ FAIL'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Left Thermodynamic Controls + Right Bilateral MRIO & EROI */}
      <div className="grid grid-cols-1 xl:grid-cols-[330px_1fr] gap-6 items-start">
        {/* Left Thermodynamic & Capex Control Column */}
        <aside
          aria-label="Thermodynamic and EROI parameters"
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-950">
              Carnot Exergy Quality Factors (<MathFormula tex="\varphi_f" />)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Weight raw fuel carriers by thermodynamic work potential before computing{' '}
              <MathFormula tex="\mathbf{X}^{\mathrm{emb}} = \operatorname{diag}(\mathbf{q}_t)\,\mathbf{L}_t\,\operatorname{diag}(\mathbf{y}_t)" />.
            </p>
          </div>

          <div className="space-y-3">
            <ParamSlider
              label={
                <>
                  Electricity (<MathFormula tex="\varphi_{\mathrm{elec}}" />)
                </>
              }
              value={params.exergyFactors.electricity}
              min={0.9}
              max={1.05}
              step={0.01}
              display={params.exergyFactors.electricity.toFixed(2)}
              onChange={(v) =>
                onUpdateParams((p) => ({
                  ...p,
                  exergyFactors: { ...p.exergyFactors, electricity: v },
                }))
              }
            />
            <ParamSlider
              label={
                <>
                  Crude Oil / Fuels (<MathFormula tex="\varphi_{\mathrm{oil}}" />)
                </>
              }
              value={params.exergyFactors.oil}
              min={0.95}
              max={1.1}
              step={0.01}
              display={params.exergyFactors.oil.toFixed(2)}
              onChange={(v) =>
                onUpdateParams((p) => ({
                  ...p,
                  exergyFactors: { ...p.exergyFactors, oil: v },
                }))
              }
            />
            <ParamSlider
              label={
                <>
                  High-Temp Process Heat (<MathFormula tex="1 - T_0/T" />)
                </>
              }
              value={params.exergyFactors.highTempHeat}
              min={0.35}
              max={0.85}
              step={0.02}
              display={params.exergyFactors.highTempHeat.toFixed(2)}
              onChange={(v) =>
                onUpdateParams((p) => ({
                  ...p,
                  exergyFactors: { ...p.exergyFactors, highTempHeat: v },
                }))
              }
            />
            <ParamSlider
              label={
                <>
                  Low-Temp Space Heat (<MathFormula tex="1 - T_0/T" />)
                </>
              }
              value={params.exergyFactors.lowTempHeat}
              min={0.12}
              max={0.5}
              step={0.02}
              display={params.exergyFactors.lowTempHeat.toFixed(2)}
              onChange={(v) =>
                onUpdateParams((p) => ({
                  ...p,
                  exergyFactors: { ...p.exergyFactors, lowTempHeat: v },
                }))
              }
            />
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h2 className="text-sm font-semibold text-slate-950">
              Dynamic EROI System Boundary
            </h2>
            <ParamSlider
              label="ERA5 Solar Capacity Factor"
              value={solarCf}
              min={0.11}
              max={0.32}
              step={0.01}
              display={`${(solarCf * 100).toFixed(0)}%`}
              onChange={setSolarCf}
            />
            <ParamSlider
              label="ERA5 Onshore Wind CF"
              value={windCf}
              min={0.18}
              max={0.52}
              step={0.01}
              display={`${(windCf * 100).toFixed(0)}%`}
              onChange={setWindCf}
            />
            <ParamSlider
              label="PV Firming LFP Storage Duration"
              value={params.storageHoursForSolar}
              min={0}
              max={12}
              step={1}
              display={`${params.storageHoursForSolar} h`}
              onChange={(v) => onUpdateParams((p) => ({ ...p, storageHoursForSolar: v }))}
            />
            <ParamSlider
              label="Grid Expansion Capex Factor"
              value={params.gridReinforcementCapexFactor}
              min={0.6}
              max={1.6}
              step={0.05}
              display={`${params.gridReinforcementCapexFactor.toFixed(2)}×`}
              onChange={(v) => onUpdateParams((p) => ({ ...p, gridReinforcementCapexFactor: v }))}
            />
          </div>

          {/* Summary KPI Box */}
          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Global Embodied Trade</span>
              <span className="font-mono tabular-nums font-semibold text-slate-950">
                {mrio.globalEmbodiedTradeEj.toFixed(1)} EJ/yr
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Exergy vs. Enthalpy Shift</span>
              <span className="font-mono tabular-nums font-semibold text-blue-700">
                {mrio.globalExergyEnthalpyGapPct >= 0 ? '+' : ''}
                {mrio.globalExergyEnthalpyGapPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              aria-expanded={showEquations}
              aria-controls="mrio-equations-panel"
              onClick={() => setShowEquations((s) => !s)}
              className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              {showEquations ? 'Hide Thermodynamic Equations' : 'Inspect Thermodynamic Equations'}
            </button>
          </div>
        </aside>

        {/* Right Visualization Stage */}
        <div className="space-y-6 min-w-0">
          {showEquations && (
            <section
              id="mrio-equations-panel"
              aria-label="Carnot Exergy MRIO and EROI equations"
              className="bg-slate-900 text-slate-100 rounded-lg p-5 text-xs space-y-3 border border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="text-slate-200 font-semibold">
                  Carnot Exergy MRIO &amp; Dynamic System-Level EROI Formulation
                </div>
                <div className="text-[11px] text-slate-400">
                  Live thermodynamic weights · <MathFormula tex={`\\varphi_{\\mathrm{elec}}=${params.exergyFactors.electricity.toFixed(2)},\\;\\varphi_{\\mathrm{oil}}=${params.exergyFactors.oil.toFixed(2)}`} />
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-sky-400">
                    Exergy-Weighted Leontief MRIO
                  </div>
                  <MathFormula
                    display
                    tex={`\\mathbf{q}_t = \\sum_{f} \\varphi_f\\,\\mathbf{e}_{f,t}, \\qquad \\varphi_{\\mathrm{heat}} = 1 - \\frac{T_0}{T}`}
                  />
                  <MathFormula
                    display
                    tex={`\\mathbf{L}_t = (\\mathbf{I} - \\mathbf{A}_t)^{-1}, \\qquad \\mathbf{X}^{\\mathrm{emb}}_t = \\operatorname{diag}(\\mathbf{q}_t)\\,\\mathbf{L}_t\\,\\operatorname{diag}(\\mathbf{y}_t)`}
                  />
                </div>
                <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                    Dynamic System-Level EROI &amp; Net Yield
                  </div>
                  <MathFormula
                    display
                    tex={`\\mathrm{EROI}_{r,g,t} = \\frac{E^{\\mathrm{out}}_{r,g,t}}{E^{\\mathrm{dir}}_{r,g,t} + \\mathbf{q}_t^{\\top}\\mathbf{L}_t\\left(\\mathbf{k}^{\\mathrm{capex}}_{r,g,t} + \\mathbf{o}^{\\mathrm{opex}}_{r,g,t}\\right)}`}
                  />
                  <MathFormula
                    display
                    tex={`\\eta^{\\mathrm{net}}_{r,g,t} = 1 - \\mathrm{EROI}_{r,g,t}^{-1}, \\qquad \\mathrm{Leakage}_r = \\frac{X^{\\mathrm{cons}}_r - X^{\\mathrm{terr}}_r}{X^{\\mathrm{terr}}_r} \\times 10^{2}\\%`}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Bilateral Embodied Exergy Flow Heatmap + Green Leakage Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
            {/* Exact Matrix Heatmap */}
            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    Bilateral {useExergyWeighting ? 'Embodied Exergy' : 'Raw Enthalpy'} Matrix{' '}
                    <MathFormula tex="\mathbf{X}^{\mathrm{emb}}" /> (<MathFormula tex="\mathrm{EJ\,yr^{-1}}" />)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rows = Producing Region (<MathFormula tex="r" />) · Columns = Consuming Final Demand Region (<MathFormula tex="s" />). Hover cells for exact flow.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1 text-xs font-mono tabular-nums">
                  <thead>
                    <tr>
                      <th className="text-left text-[11px] font-sans font-medium text-slate-500 p-1">
                        Prod \ Cons
                      </th>
                      {mrio.regions.map((code) => (
                        <th key={code} className="text-center text-[11px] font-semibold text-slate-700 p-1">
                          {code}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {mrio.bilateralFlowsEj.map((row, r) => (
                      <tr key={mrio.regions[r]}>
                        <td className="text-left font-semibold text-slate-800 pr-2 py-1">
                          {mrio.regions[r]}
                        </td>
                        {row.map((val, s) => {
                          const isDiag = r === s;
                          const intensity = isDiag
                            ? Math.min(1, val / maxBilateralDiag)
                            : Math.min(1, val / maxBilateralOffDiag);
                          const bgColor = isDark
                            ? isDiag
                              ? `rgba(148, 163, 184, ${0.18 + intensity * 0.28})`
                              : `rgba(59, 130, 246, ${0.14 + intensity * 0.64})`
                            : isDiag
                              ? `rgba(15, 23, 42, ${0.1 + intensity * 0.24})`
                              : `rgba(29, 78, 216, ${0.07 + intensity * 0.72})`;
                          const textColor = isDark
                            ? '#f8fafc'
                            : !isDiag && intensity > 0.48
                              ? '#ffffff'
                              : '#0f172a';
                          const isHovered = hoveredCell?.r === r && hoveredCell?.s === s;
                          return (
                            <td
                              key={`${r}-${s}`}
                              tabIndex={0}
                              aria-label={`Flow from ${mrio.regions[r]} to ${mrio.regions[s]}: ${val.toFixed(2)} exajoules (${isDiag ? 'domestic supply chain' : 'cross-border embodied flow'})`}
                              onMouseEnter={() => setHoveredCell({ r, s })}
                              onMouseLeave={() => setHoveredCell(null)}
                              onFocus={() => setHoveredCell({ r, s })}
                              onBlur={() => setHoveredCell(null)}
                              style={{ backgroundColor: bgColor, color: textColor }}
                              className={`text-center py-2 px-1.5 rounded-xs cursor-crosshair transition-transform ${
                                isHovered ? 'ring-2 ring-[#b91c1c] dark:ring-[#f87171]' : ''
                              }`}
                            >
                              {val.toFixed(1)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-mono">
                {hoveredCell ? (
                  <span>
                    Flow {mrio.regions[hoveredCell.r]} → {mrio.regions[hoveredCell.s]}:{' '}
                    <strong className="text-slate-950">
                      {mrio.bilateralFlowsEj[hoveredCell.r][hoveredCell.s].toFixed(2)} EJ
                    </strong>{' '}
                    ({hoveredCell.r === hoveredCell.s ? 'Domestic supply chain' : 'Cross-border embodied flow'})
                  </span>
                ) : (
                  <span className="font-sans text-slate-500">
                    Off-diagonal blue cells highlight cross-border embodied exergy trade; dark diagonal shows domestic supply chains.
                  </span>
                )}
              </div>
            </section>

            {/* Net Green-Energy Leakage Bar Chart */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-950">
                  Net Embodied Exergy Balance &amp; Green-Energy Leakage
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Territorial minus Consumption footprint (EJ). Negative values indicate net energy outsourcing.
                </p>
              </div>

              <div className="h-[250px] w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mrio.summaries}
                    layout="vertical"
                    margin={{ top: 4, right: 20, bottom: 8, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                      unit=" EJ"
                    />
                    <YAxis
                      type="category"
                      dataKey="regionCode"
                      width={46}
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 11, fill: chartTheme.axisTitleFill, fontFamily: 'IBM Plex Mono' }}
                    />
                    <ReferenceLine x={0} stroke={chartTheme.zeroLineStroke} />
                    <Tooltip
                      formatter={(val) => {
                        const num = Number(val ?? 0);
                        return [`${num >= 0 ? '+' : ''}${num.toFixed(2)} EJ`, 'Net Export'];
                      }}
                      contentStyle={chartTheme.tooltipStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                    />
                    <Bar dataKey="netEmbodiedExportEj" radius={[2, 2, 2, 2]}>
                      {mrio.summaries.map((entry) => (
                        <Cell
                          key={entry.regionCode}
                          fill={entry.netEmbodiedExportEj >= 0 ? '#0f766e' : '#be123c'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                {mrio.summaries.slice(0, 3).map((s) => (
                  <div key={s.regionCode}>
                    <div className="text-slate-500 font-sans">{s.regionCode} Leakage</div>
                    <div className={s.greenLeakagePct > 0 ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                      {s.greenLeakagePct >= 0 ? '+' : ''}
                      {s.greenLeakagePct.toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Dynamic System-Level EROI Comparison */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-950 flex items-center gap-1.5">
                  <span>
                    Dynamic System-Level EROI &amp; Net Exergy Yield Ratio (
                    <MathFormula tex="\eta^{\mathrm{net}} = 1 - \mathrm{EROI}^{-1}" />)
                  </span>
                  <InfoTooltip termKey="eroi" />
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Incorporates amortized upstream embodied exergy of PV, {params.storageHoursForSolar}h LFP batteries, grid steel, and operational fuel extraction.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-500">
                Solar CF {(solarCf * 100).toFixed(0)}% · Wind CF {(windCf * 100).toFixed(0)}% · Capex {params.gridReinforcementCapexFactor.toFixed(2)}×
              </div>
            </div>

            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eroiList} margin={{ top: 10, right: 20, bottom: 24, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke={chartTheme.axisStroke}
                    tick={{ fontSize: 10.5, fill: chartTheme.axisTickFill }}
                    interval={0}
                    angle={-14}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis
                    stroke={chartTheme.axisStroke}
                    tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                    label={{
                      value: 'EROI Ratio (Out / In)',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: chartTheme.axisTitleFill },
                    }}
                  />
                  <Tooltip
                    formatter={(val, name) => [`${Number(val ?? 0).toFixed(1)}:1`, String(name ?? '')]}
                    contentStyle={chartTheme.tooltipStyle}
                    labelStyle={chartTheme.tooltipLabelStyle}
                  />
                  <Legend wrapperStyle={chartTheme.legendStyle} />
                  <Bar dataKey="eroiExergy" name="Exergy-Weighted System EROI" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="eroiEnthalpy" name="Legacy Enthalpy EROI" fill={isDark ? '#475569' : '#cbd5e1'} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Compact EROI Tabular Breakdown */}
            <div className="overflow-x-auto border-t border-slate-200 pt-3">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="py-2 pr-3 font-semibold">Technology</th>
                    <th className="py-2 px-3 text-right font-semibold">Cap. Factor</th>
                    <th className="py-2 px-3 text-right font-semibold">Capex Exergy Share</th>
                    <th className="py-2 px-3 text-right font-semibold">Opex Exergy Share</th>
                    <th className="py-2 px-3 text-right font-semibold">Exergy EROI</th>
                    <th className="py-2 pl-3 text-right font-semibold">
                      Net Yield <MathFormula tex="\eta^{\mathrm{net}}" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {eroiList.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-sans font-medium text-slate-900">
                        {row.name}
                        <span className="text-slate-500 font-normal ml-2">· {row.category}</span>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">{(row.capacityFactor * 100).toFixed(0)}%</td>
                      <td className="py-2 px-3 text-right text-slate-700">{(row.embodiedCapexExergyRatio * 100).toFixed(2)}%</td>
                      <td className="py-2 px-3 text-right text-slate-700">{(row.embodiedOpexExergyRatio * 100).toFixed(2)}%</td>
                      <td className="py-2 px-3 text-right font-semibold text-blue-800">{row.eroiExergy.toFixed(1)}:1</td>
                      <td className="py-2 pl-3 text-right font-semibold text-emerald-700">{row.netExergyYieldPct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const sliderId = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <label htmlFor={sliderId} className="text-slate-700 cursor-pointer">
          {label}
        </label>
        <span className="font-mono tabular-nums font-medium text-slate-900">{display}</span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full sci-slider"
      />
    </div>
  );
}
