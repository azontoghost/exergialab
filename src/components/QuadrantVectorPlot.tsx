import { useMemo, useState, type RefObject } from 'react';
import { useChartTheme } from '../hooks/useChartTheme';
import type { ComputedCountryResult, RegionGroup } from '../types/energy';

interface QuadrantVectorPlotProps {
  svgRef: RefObject<SVGSVGElement | null>;
  activeResults: ComputedCountryResult[];
  baselineResults: ComputedCountryResult[] | null;
  compareEnabled: boolean;
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
}

export const REGION_COLOR_MAP: Record<Exclude<RegionGroup, 'All'>, string> = {
  Europe: '#1d4e89',
  Americas: '#0f766e',
  'Asia-Pacific': '#b07d2b',
  'Africa & MENA': '#9f1d35',
};

export const REGION_SHAPE_MAP: Record<
  Exclude<RegionGroup, 'All'>,
  'circle' | 'triangle' | 'diamond' | 'square'
> = {
  Europe: 'circle',
  Americas: 'triangle',
  'Asia-Pacific': 'diamond',
  'Africa & MENA': 'square',
};

const WIDTH = 680;
const HEIGHT = 340;
const PAD = { top: 18, right: 24, bottom: 44, left: 52 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

const X_MIN = 0.25;
const X_MAX = 1.0;
const Y_MIN = 0.25;
const Y_MAX = 0.95;

function scaleX(val: number): number {
  const clamped = Math.max(X_MIN, Math.min(X_MAX, val));
  return PAD.left + ((clamped - X_MIN) / (X_MAX - X_MIN)) * PLOT_W;
}

function scaleY(val: number): number {
  const clamped = Math.max(Y_MIN, Math.min(Y_MAX, val));
  return PAD.top + PLOT_H - ((clamped - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;
}

function bubbleR(tpesEj: number, isDense: boolean): number {
  if (isDense) {
    return Math.max(3.2, Math.min(10.5, 2.8 + Math.sqrt(Math.max(0.05, tpesEj)) * 0.56));
  }
  return Math.max(5.5, Math.min(13.5, 4.2 + Math.sqrt(Math.max(0.5, tpesEj)) * 0.72));
}

const LANDMARK_ISOS = new Set([
  'DEU', 'NOR', 'USA', 'CHN', 'JPN', 'IND', 'FRA', 'GBR', 'KOR', 'BRA',
  'AUS', 'POL', 'CHL', 'ZAF', 'NGA', 'KEN', 'IDN', 'MAR', 'SAU', 'CAN', 'SGP',
]);

/**
 * Renders distinct geometric shapes per world region so every point remains unambiguous
 * under deuteranopia, protanopia, and grayscale journal printing.
 */
function RegionalMarkerShape({
  shape,
  cx,
  cy,
  r,
  fill,
  fillOpacity,
  stroke,
  strokeWidth,
  className,
}: {
  shape: 'circle' | 'triangle' | 'diamond' | 'square';
  cx: number;
  cy: number;
  r: number;
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  className?: string;
}) {
  if (shape === 'circle') {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        className={className}
      />
    );
  }
  if (shape === 'square') {
    const s = r * 1.65;
    return (
      <rect
        x={cx - s / 2}
        y={cy - s / 2}
        width={s}
        height={s}
        rx={1.2}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        className={className}
      />
    );
  }
  if (shape === 'diamond') {
    const d = r * 1.24;
    const pts = `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`;
    return (
      <polygon
        points={pts}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        className={className}
      />
    );
  }
  // Upward triangle (Americas)
  const h = r * 1.25;
  const w = r * 1.18;
  const pts = `${cx},${cy - h} ${cx + w},${cy + h * 0.82} ${cx - w},${cy + h * 0.82}`;
  return (
    <polygon
      points={pts}
      fill={fill}
      fillOpacity={fillOpacity}
      stroke={stroke}
      strokeWidth={strokeWidth}
      className={className}
    />
  );
}

export function QuadrantVectorPlot({
  svgRef,
  activeResults,
  baselineResults,
  compareEnabled,
  selectedIso,
  onSelectIso,
}: QuadrantVectorPlotProps) {
  const chartTheme = useChartTheme();
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const isDense = activeResults.length > 36;

  const baselineMap = useMemo(() => {
    const m = new Map<string, ComputedCountryResult>();
    if (baselineResults) {
      for (const r of baselineResults) m.set(r.iso3, r);
    }
    return m;
  }, [baselineResults]);

  const visibleVectorIsos = useMemo(() => {
    if (!compareEnabled || !baselineResults) return new Set<string>();
    if (!isDense) return new Set(activeResults.map((r) => r.iso3));
    const scored = activeResults
      .map((r) => {
        const b = baselineMap.get(r.iso3);
        const dist = b ? Math.hypot(r.deEsi - b.deEsi, r.sjEsi - b.sjEsi) : 0;
        return { iso3: r.iso3, dist };
      })
      .sort((a, b) => b.dist - a.dist);
    const keep = new Set<string>([selectedIso]);
    if (hoveredIso) keep.add(hoveredIso);
    for (const iso of LANDMARK_ISOS) keep.add(iso);
    for (const s of scored.slice(0, 22)) keep.add(s.iso3);
    return keep;
  }, [compareEnabled, baselineResults, isDense, activeResults, baselineMap, selectedIso, hoveredIso]);

  const hoveredItem = useMemo(
    () => (hoveredIso ? activeResults.find((r) => r.iso3 === hoveredIso) ?? null : null),
    [hoveredIso, activeResults]
  );
  const hoveredBase = hoveredIso ? baselineMap.get(hoveredIso) ?? null : null;

  const xTicks = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const yTicks = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

  const orderedResults = useMemo(() => {
    return [...activeResults].sort((a, b) => {
      const rank = (r: ComputedCountryResult) =>
        r.iso3 === hoveredIso ? 3 : r.iso3 === selectedIso ? 2 : LANDMARK_ISOS.has(r.iso3) ? 1 : 0;
      return rank(a) - rank(b);
    });
  }, [activeResults, hoveredIso, selectedIso]);

  return (
    <div className="relative w-full">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-[320px] select-none"
        role="group"
        aria-label="DE-ESI vs SJ-ESI Transition Quadrant with colorblind-safe regional shapes and displacement vectors"
      >
        <defs>
          <marker
            id="vec-arrow-gain"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#0f766e" />
          </marker>
          <marker
            id="vec-arrow-loss"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#9f1d35" />
          </marker>
          <marker
            id="vec-arrow-neutral"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" />
          </marker>
        </defs>

        {/* Plot Area (Top and Right Spines Removed) */}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={PLOT_W}
          height={PLOT_H}
          fill={chartTheme.surfaceBg}
          className="svg-plot-bg"
        />

        {/* Gridlines & X-Axis Ticks */}
        {xTicks.map((t) => {
          const x = scaleX(t);
          return (
            <g key={`x-${t}`}>
              <line
                x1={x}
                y1={PAD.top}
                x2={x}
                y2={PAD.top + PLOT_H}
                stroke={chartTheme.gridStroke}
                strokeWidth={0.85}
                className="svg-gridline"
              />
              <text
                x={x}
                y={PAD.top + PLOT_H + 16}
                textAnchor="middle"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill={chartTheme.axisTickFill}
                className="svg-tick-text"
              >
                {t.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Gridlines & Y-Axis Ticks */}
        {yTicks.map((t) => {
          const y = scaleY(t);
          return (
            <g key={`y-${t}`}>
              <line
                x1={PAD.left}
                y1={y}
                x2={PAD.left + PLOT_W}
                y2={y}
                stroke={chartTheme.gridStroke}
                strokeWidth={0.85}
                className="svg-gridline"
              />
              <text
                x={PAD.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill={chartTheme.axisTickFill}
                className="svg-tick-text"
              >
                {t.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Reference Quadrant Thresholds */}
        <line
          x1={scaleX(0.65)}
          y1={PAD.top}
          x2={scaleX(0.65)}
          y2={PAD.top + PLOT_H}
          stroke={chartTheme.referenceStroke}
          strokeWidth={1}
          strokeOpacity={0.78}
          strokeDasharray="4 4"
        />
        <line
          x1={PAD.left}
          y1={scaleY(0.6)}
          x2={PAD.left + PLOT_W}
          y2={scaleY(0.6)}
          stroke={chartTheme.referenceStroke}
          strokeWidth={1}
          strokeOpacity={0.78}
          strokeDasharray="4 4"
        />

        {/* Left & Bottom Spines */}
        <line
          x1={PAD.left}
          y1={PAD.top}
          x2={PAD.left}
          y2={PAD.top + PLOT_H}
          stroke={chartTheme.axisStroke}
          strokeWidth={1.15}
          className="svg-axis-line"
        />
        <line
          x1={PAD.left}
          y1={PAD.top + PLOT_H}
          x2={PAD.left + PLOT_W}
          y2={PAD.top + PLOT_H}
          stroke={chartTheme.axisStroke}
          strokeWidth={1.15}
          className="svg-axis-line"
        />

        {/* Quadrant Labels */}
        <text
          x={PAD.left + PLOT_W - 6}
          y={PAD.top + 13}
          textAnchor="end"
          fontSize="9.5"
          fill={chartTheme.referenceStroke}
          fontStyle="italic"
        >
          Secure &amp; Sustainable Frontier ({activeResults.length} territories)
        </text>
        <text
          x={PAD.left + 6}
          y={PAD.top + PLOT_H - 6}
          textAnchor="start"
          fontSize="9.5"
          fill={chartTheme.axisTickFill}
          fontStyle="italic"
          className="svg-label"
        >
          Dual Vulnerability Zone
        </text>

        {/* Axis Titles */}
        <text
          x={PAD.left + PLOT_W / 2}
          y={HEIGHT - 8}
          textAnchor="middle"
          fontSize="11"
          fill={chartTheme.axisTitleFill}
          className="svg-axis-title"
        >
          Dual-Era Energy Security Index (DE-ESI)
        </text>
        <text
          x={14}
          y={PAD.top + PLOT_H / 2}
          textAnchor="middle"
          fontSize="11"
          fill={chartTheme.axisTitleFill}
          className="svg-axis-title"
          transform={`rotate(-90 14 ${PAD.top + PLOT_H / 2})`}
        >
          SJ-ESI Sustainability
        </text>

        {/* 1. Directional Displacement Vectors (Gain = Solid, Loss = Dashed for Grayscale/Colorblind clarity) */}
        {compareEnabled &&
          baselineResults &&
          orderedResults.map((r) => {
            if (!visibleVectorIsos.has(r.iso3)) return null;
            const b = baselineMap.get(r.iso3);
            if (!b) return null;
            const x1 = scaleX(b.deEsi);
            const y1 = scaleY(b.sjEsi);
            const x2 = scaleX(r.deEsi);
            const y2 = scaleY(r.sjEsi);
            const dx = x2 - x1;
            const dy = y2 - y1;
            const dist = Math.hypot(dx, dy);
            if (dist < 2.5) return null;

            const targetR = bubbleR(r.tpesEj, isDense) + 2.5;
            const shrink = Math.max(0, (dist - targetR) / dist);
            const ex = x1 + dx * shrink;
            const ey = y1 + dy * shrink;

            const netDelta = r.deEsi - b.deEsi + (r.sjEsi - b.sjEsi);
            const isGain = netDelta > 0.002;
            const isLoss = netDelta < -0.002;
            const strokeColor = isGain ? '#0f766e' : isLoss ? '#9f1d35' : '#475569';
            const dashPattern = isLoss ? '4 2.5' : isGain ? undefined : '2 2';
            const markerId = isGain
              ? 'url(#vec-arrow-gain)'
              : isLoss
                ? 'url(#vec-arrow-loss)'
                : 'url(#vec-arrow-neutral)';
            const isEmphasized = hoveredIso === r.iso3 || selectedIso === r.iso3;

            return (
              <g key={`vec-${r.iso3}`}>
                <circle
                  cx={x1}
                  cy={y1}
                  r={bubbleR(b.tpesEj, isDense) * 0.8}
                  fill={chartTheme.surfaceBg}
                  fillOpacity={0.85}
                  stroke="#64748b"
                  strokeWidth={1.1}
                  strokeDasharray="2.5 2"
                  className="svg-selected-dot"
                />
                <line
                  x1={x1}
                  y1={y1}
                  x2={ex}
                  y2={ey}
                  stroke={strokeColor}
                  strokeWidth={isEmphasized ? 2.2 : 1.35}
                  strokeOpacity={isEmphasized ? 0.96 : 0.7}
                  strokeDasharray={dashPattern}
                  markerEnd={markerId}
                />
              </g>
            );
          })}

        {/* 2. Active Scenario Markers (Color + Shape Redundancy) & Smart ISO3 Labels */}
        {orderedResults.map((r) => {
          const cx = scaleX(r.deEsi);
          const cy = scaleY(r.sjEsi);
          const rad = bubbleR(r.tpesEj, isDense);
          const color = REGION_COLOR_MAP[r.regionGroup];
          const shape = REGION_SHAPE_MAP[r.regionGroup];
          const isSelected = r.iso3 === selectedIso;
          const isHovered = r.iso3 === hoveredIso;
          const showLabel = !isDense || isSelected || isHovered || LANDMARK_ISOS.has(r.iso3);

          return (
            <g
              key={r.iso3}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${r.name} (${r.iso3}, ${r.regionGroup}): DE-ESI ${r.deEsi.toFixed(3)}, SJ-ESI ${r.sjEsi.toFixed(3)}`}
              onClick={() => onSelectIso(r.iso3)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectIso(r.iso3);
                }
              }}
              onMouseEnter={() => setHoveredIso(r.iso3)}
              onMouseLeave={() => setHoveredIso(null)}
              onFocus={() => setHoveredIso(r.iso3)}
              onBlur={() => setHoveredIso(null)}
              className="cursor-pointer outline-none"
            >
              {(isSelected || isHovered) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={rad + 4.5}
                  fill="none"
                  stroke={isSelected ? (chartTheme.isDark ? '#f8fafc' : '#0f172a') : '#2563eb'}
                  strokeWidth={isSelected ? 1.6 : 1.4}
                  strokeDasharray={isSelected ? undefined : '2.5 2'}
                  className="svg-selected-ring"
                />
              )}
              <RegionalMarkerShape
                shape={shape}
                cx={cx}
                cy={cy}
                r={rad}
                fill={isSelected ? chartTheme.surfaceBg : color}
                fillOpacity={isSelected ? 1 : isHovered ? 0.98 : isDense ? 0.72 : 0.86}
                stroke={isSelected ? color : chartTheme.surfaceBg}
                strokeWidth={isSelected ? 2.4 : isDense && !isHovered ? 0.8 : 1.5}
                className={isSelected ? 'svg-selected-dot' : 'svg-dot'}
              />
              {showLabel && (
                <text
                  x={cx + rad + 3.5}
                  y={cy + 3}
                  fontSize={isSelected || isHovered ? '10' : '8.5'}
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={isSelected || isHovered ? '600' : '500'}
                  fill={isSelected || isHovered ? chartTheme.axisTitleFill : chartTheme.axisTickFill}
                  paintOrder="stroke"
                  stroke={chartTheme.surfaceBg}
                  strokeWidth={2.5}
                  className={isSelected || isHovered ? 'svg-iso-label-strong' : 'svg-iso-label'}
                >
                  {r.iso3}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Compact Floating Coordinate HUD on Hover */}
      {hoveredItem && (
        <div className="pointer-events-none absolute top-2 right-2 bg-white/95 border border-slate-300 rounded-md px-3 py-2 shadow-sm text-xs max-w-[260px]">
          <div className="font-semibold text-slate-950">
            {hoveredItem.name} ({hoveredItem.iso3})
          </div>
          <div className="text-[10px] text-slate-500">
            {hoveredItem.regionGroup} ({REGION_SHAPE_MAP[hoveredItem.regionGroup]})
          </div>
          <div className="font-mono tabular-nums text-slate-700 mt-1 space-y-0.5 text-[11px]">
            <div>
              DE-ESI: {hoveredItem.deEsi.toFixed(3)} · SJ-ESI: {hoveredItem.sjEsi.toFixed(3)}
            </div>
            {compareEnabled && hoveredBase && (
              <div className="text-blue-700 font-semibold">
                Δ Vector: DE {hoveredItem.deEsi - hoveredBase.deEsi >= 0 ? '+' : ''}
                {((hoveredItem.deEsi - hoveredBase.deEsi) * 100).toFixed(2)} · SJ{' '}
                {hoveredItem.sjEsi - hoveredBase.sjEsi >= 0 ? '+' : ''}
                {((hoveredItem.sjEsi - hoveredBase.sjEsi) * 100).toFixed(2)} pts
              </div>
            )}
            <div>
              Fossil {hoveredItem.sFossil.toFixed(2)} · Min {hoveredItem.sMineral.toFixed(2)} · Flex{' '}
              {hoveredItem.sFlex.toFixed(2)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
