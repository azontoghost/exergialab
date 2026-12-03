import { useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  buildPublicationSvg,
  downloadPng300Dpi,
  downloadSvgString,
} from '../engine/publicationExport';
import type { MonteCarloDrawsMode } from '../hooks/useMonteCarloWorker';
import type { ModelParameters, MonteCarloCountrySummary } from '../types/energy';

interface MonteCarloRankChartProps {
  mcSummaries: MonteCarloCountrySummary[];
  params: ModelParameters;
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
  draws?: MonteCarloDrawsMode;
  onChangeDraws?: (draws: MonteCarloDrawsMode) => void;
  isComputing?: boolean;
  durationMs?: number | null;
}

export function MonteCarloRankChart({
  mcSummaries,
  params,
  selectedIso,
  onSelectIso,
  draws = 250,
  onChangeDraws,
  isComputing = false,
  durationMs = null,
}: MonteCarloRankChartProps) {
  const [metric, setMetric] = useState<'de' | 'sj'>('de');
  const [sliceMode, setSliceMode] = useState<'top25' | 'around' | 'bottom25' | 'all'>('top25');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const nTotal = mcSummaries.length;
  const sorted = useMemo(() => {
    return [...mcSummaries].sort((a, b) =>
      metric === 'de'
        ? a.deRankMedian - b.deRankMedian || b.deEsiMean - a.deEsiMean
        : a.sjRankMedian - b.sjRankMedian || b.sjEsiMean - a.sjEsiMean
    );
  }, [mcSummaries, metric]);

  const maxGlobalRank = useMemo(() => {
    let maxR = Math.max(1, nTotal);
    for (const m of mcSummaries) {
      const hi = metric === 'de' ? m.deRankHigh95 : m.sjRankHigh95;
      if (hi > maxR) maxR = hi;
    }
    return maxR;
  }, [mcSummaries, metric, nTotal]);

  const visibleRows = useMemo(() => {
    if (nTotal <= 28 || sliceMode === 'all') return sorted;
    if (sliceMode === 'top25') {
      const top = sorted.slice(0, 25);
      const sel = sorted.find((m) => m.iso3 === selectedIso);
      if (sel && !top.some((m) => m.iso3 === selectedIso)) {
        return [...top, sel];
      }
      return top;
    }
    if (sliceMode === 'bottom25') {
      const bot = sorted.slice(-25);
      const sel = sorted.find((m) => m.iso3 === selectedIso);
      if (sel && !bot.some((m) => m.iso3 === selectedIso)) {
        return [sel, ...bot];
      }
      return bot;
    }
    // Around selected (+/- 12 neighbors)
    const idx = sorted.findIndex((m) => m.iso3 === selectedIso);
    const center = idx >= 0 ? idx : 0;
    const start = Math.max(0, Math.min(sorted.length - 25, center - 12));
    return sorted.slice(start, start + 25);
  }, [sorted, nTotal, sliceMode, selectedIso]);

  const rowH = 23;
  const pad = { top: 26, right: 122, bottom: 28, left: 148 };
  const width = 800;
  const height = pad.top + pad.bottom + Math.max(1, visibleRows.length) * rowH;
  const plotW = width - pad.left - pad.right;

  const scaleRankX = (rank: number) => {
    if (maxGlobalRank <= 1) return pad.left + plotW / 2;
    return pad.left + ((rank - 1) / (maxGlobalRank - 1)) * plotW;
  };

  const rankTicks = useMemo(() => {
    if (maxGlobalRank <= 20) {
      return Array.from({ length: maxGlobalRank }, (_, i) => i + 1).filter(
        (r) => r === 1 || r === maxGlobalRank || r % 2 === 1
      );
    }
    const step = maxGlobalRank > 150 ? 25 : maxGlobalRank > 60 ? 10 : 5;
    const ticks = [1];
    for (let r = step; r < maxGlobalRank; r += step) ticks.push(r);
    if (ticks[ticks.length - 1] !== maxGlobalRank) ticks.push(maxGlobalRank);
    return ticks;
  }, [maxGlobalRank]);

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const label = metric === 'de' ? 'DE-ESI' : 'SJ-ESI';
    const svgStr = buildPublicationSvg(
      svgRef.current,
      `${label} Monte Carlo Rank Confidence Intervals (N=${draws.toLocaleString()} Draws)`,
      `Showing ${visibleRows.length} of ${nTotal} territories · 50% IQR band & 95% CI whisker`,
      params
    );
    downloadSvgString(`exergialab_mc_rank_ci_${metric}_${draws}_${params.shockScenario}.svg`, svgStr);
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    const label = metric === 'de' ? 'DE-ESI' : 'SJ-ESI';
    const svgStr = buildPublicationSvg(
      svgRef.current,
      `${label} Monte Carlo Rank Confidence Intervals (N=${draws.toLocaleString()} Draws)`,
      `Showing ${visibleRows.length} of ${nTotal} territories · 50% IQR band & 95% CI whisker`,
      params
    );
    await downloadPng300Dpi(`exergialab_mc_rank_ci_${metric}_${draws}_300dpi.png`, svgStr);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-950">
            Monte Carlo Sensitivity &amp; 95% Rank Confidence Intervals (N = {draws.toLocaleString()} Draws · {nTotal} Territories)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Offloaded to a dedicated Web Worker. Propagates Bayesian balance uncertainty, mineral chokepoint variance, and SAIDI volatility through the geometric mean.
            {isComputing
              ? ' Updating draws…'
              : durationMs !== null
                ? ` Computed in ${durationMs} ms.`
                : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onChangeDraws && (
            <div
              role="group"
              aria-label="Monte Carlo precision draws"
              className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-md"
            >
              <button
                type="button"
                aria-pressed={draws === 250}
                onClick={() => onChangeDraws(250)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  draws === 250 ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Fast (250)
              </button>
              <button
                type="button"
                aria-pressed={draws === 1000}
                onClick={() => onChangeDraws(1000)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  draws === 1000 ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Publication (1,000)
              </button>
            </div>
          )}

          {nTotal > 28 && (
            <div
              role="group"
              aria-label="Rank slice view"
              className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-md"
            >
              {(
                [
                  ['top25', 'Top 25'],
                  ['around', 'Around Selected'],
                  ['bottom25', 'Bottom 25'],
                  ['all', `All (${nTotal})`],
                ] as const
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={sliceMode === mode}
                  onClick={() => setSliceMode(mode)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    sliceMode === mode ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          <div
            role="group"
            aria-label="Rank index metric"
            className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md"
          >
            <button
              type="button"
              aria-pressed={metric === 'de'}
              onClick={() => setMetric('de')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                metric === 'de' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              DE-ESI Ranks
            </button>
            <button
              type="button"
              aria-pressed={metric === 'sj'}
              onClick={() => setMetric('sj')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                metric === 'sj' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              SJ-ESI Ranks
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>300-DPI PNG</span>
          </button>
        </div>
      </div>

      <div className={`overflow-x-auto ${sliceMode === 'all' && nTotal > 35 ? 'max-h-[520px] overflow-y-auto' : ''}`}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[640px] select-none"
          role="group"
          aria-label="Monte Carlo 95% Rank Confidence Interval Whisker Chart"
        >
          {/* Spaced Rank Vertical Gridlines */}
          {rankTicks.map((rank) => {
            const x = scaleRankX(rank);
            return (
              <g key={`rk-${rank}`}>
                <line
                  x1={x}
                  y1={pad.top - 6}
                  x2={x}
                  y2={height - pad.bottom}
                  stroke="#f1f5f9"
                  strokeWidth={1}
                  className="svg-gridline"
                />
                <text
                  x={x}
                  y={pad.top - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748b"
                  className="svg-tick-text"
                >
                  #{rank}
                </text>
              </g>
            );
          })}

          {visibleRows.map((item, idx) => {
            const y = pad.top + idx * rowH + rowH / 2;
            const med = metric === 'de' ? item.deRankMedian : item.sjRankMedian;
            const lo95 = metric === 'de' ? item.deRankLow95 : item.sjRankLow95;
            const hi95 = metric === 'de' ? item.deRankHigh95 : item.sjRankHigh95;
            const iqrLo = metric === 'de' ? item.deRankIqrLow : item.sjRankIqrLow;
            const iqrHi = metric === 'de' ? item.deRankIqrHigh : item.sjRankIqrHigh;
            const scoreMean = metric === 'de' ? item.deEsiMean : item.sjEsiMean;

            const isSelected = item.iso3 === selectedIso;
            const accent = metric === 'de' ? '#1d4ed8' : '#0f766e';
            const displayName = item.name.length > 22 ? `${item.name.slice(0, 21)}…` : item.name;

            return (
              <g
                key={item.iso3}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`${item.name} (${item.iso3}): ${metric === 'de' ? 'DE-ESI' : 'SJ-ESI'} median rank #${med}, 95% confidence interval #${lo95} to #${hi95}, mean score ${scoreMean.toFixed(3)}`}
                onClick={() => onSelectIso(item.iso3)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectIso(item.iso3);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {isSelected && (
                  <rect
                    x={4}
                    y={y - rowH / 2 + 1}
                    width={width - 8}
                    height={rowH - 2}
                    rx={3}
                    fill="#eff6ff"
                    className="svg-selected-row"
                  />
                )}
                <text
                  x={pad.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10.5"
                  fontWeight={isSelected ? '600' : '400'}
                  fill={isSelected ? '#0f172a' : '#334155'}
                  className={isSelected ? 'svg-label-strong' : 'svg-label'}
                >
                  {displayName}
                </text>

                {/* 95% CI Whisker Line */}
                <line
                  x1={scaleRankX(lo95)}
                  y1={y}
                  x2={scaleRankX(hi95)}
                  y2={y}
                  stroke={accent}
                  strokeOpacity={0.55}
                  strokeWidth={1.6}
                />
                {/* Whisker End Caps */}
                <line
                  x1={scaleRankX(lo95)}
                  y1={y - 4}
                  x2={scaleRankX(lo95)}
                  y2={y + 4}
                  stroke={accent}
                  strokeWidth={1.5}
                />
                <line
                  x1={scaleRankX(hi95)}
                  y1={y - 4}
                  x2={scaleRankX(hi95)}
                  y2={y + 4}
                  stroke={accent}
                  strokeWidth={1.5}
                />

                {/* 50% IQR Fan Band */}
                <rect
                  x={scaleRankX(iqrLo)}
                  y={y - 4.5}
                  width={Math.max(4, scaleRankX(iqrHi) - scaleRankX(iqrLo))}
                  height={9}
                  rx={2}
                  fill={accent}
                  fillOpacity={0.28}
                />

                {/* Median Rank Dot */}
                <circle
                  cx={scaleRankX(med)}
                  cy={y}
                  r={4}
                  fill={accent}
                  stroke="#ffffff"
                  strokeWidth={1.2}
                  className="svg-median-dot"
                />

                {/* Right Tabular Readout */}
                <text
                  x={width - pad.right + 10}
                  y={y + 3.5}
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#334155"
                  className="svg-label"
                >
                  #{med} [{lo95}–{hi95}] · {scoreMean.toFixed(2)}
                </text>
              </g>
            );
          })}

          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="10.5"
            fill="#64748b"
            className="svg-tick-text"
          >
            Global Rank Position out of {maxGlobalRank} (Dot = Median · Shaded Bar = 50% IQR · Whiskers = 95% CI)
          </text>
        </svg>
      </div>
    </section>
  );
}
