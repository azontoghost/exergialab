import { useMemo, useState, type RefObject } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { numericIdToIso3 } from '../data/isoNumericMap';
import { useChartTheme } from '../hooks/useChartTheme';
import type { ComputedCountryResult } from '../types/energy';

export type ChoroplethMetric = 'deEsi' | 'sjEsi' | 'fossilMineralGap' | 'bayesianUnc';
type MapViewport = 'World' | 'Europe' | 'Americas' | 'Asia-Pacific' | 'Africa & MENA';

interface WorldChoroplethMapProps {
  svgRef?: RefObject<SVGSVGElement | null>;
  results: ComputedCountryResult[];
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
}

const WIDTH = 680;
const HEIGHT = 340;

const VIEWPORTS: Record<MapViewport, string> = {
  World: `0 0 ${WIDTH} ${HEIGHT}`,
  Europe: '285 28 155 110',
  Americas: '48 25 250 285',
  'Asia-Pacific': '400 50 265 245',
  'Africa & MENA': '270 112 220 190',
};

// Colorblind-safe Cividis-inspired sequential scale (low -> high)
const SEQ_PALETTE = ['#3b2f63', '#2e5578', '#257a85', '#4fa07b', '#a8c256', '#e6d658'];
// Colorblind-safe diverging scale for Fossil-Mineral Gap (-0.35 -> +0.35)
const DIV_PALETTE = ['#8c1d40', '#c75a6b', '#e6c3a5', '#90c2b8', '#2a8c82', '#0f5c5c'];
// Sequential reverse (low uncertainty = teal, high uncertainty = amber/claret)
const UNC_PALETTE = ['#1b6b6b', '#4d9685', '#99ba88', '#e3c068', '#d47c45', '#9f1d35'];

function samplePalette(palette: string[], t: number): string {
  const clamped = Math.max(0, Math.min(0.9999, t));
  const idx = Math.floor(clamped * palette.length);
  return palette[idx];
}

function getMetricValue(r: ComputedCountryResult, metric: ChoroplethMetric): number {
  if (metric === 'deEsi') return r.deEsi;
  if (metric === 'sjEsi') return r.sjEsi;
  if (metric === 'fossilMineralGap') return r.fossilMineralGap;
  return r.bayesianRelativeUncertaintyPct;
}

function getFillColor(val: number, metric: ChoroplethMetric): string {
  if (metric === 'deEsi') {
    return samplePalette(SEQ_PALETTE, (val - 0.32) / 0.58);
  }
  if (metric === 'sjEsi') {
    return samplePalette(SEQ_PALETTE, (val - 0.30) / 0.56);
  }
  if (metric === 'fossilMineralGap') {
    return samplePalette(DIV_PALETTE, (val + 0.35) / 0.70);
  }
  return samplePalette(UNC_PALETTE, (val - 2) / 26);
}

const METRIC_META: Record<
  ChoroplethMetric,
  { label: string; minLabel: string; maxLabel: string; palette: string[]; format: (v: number) => string }
> = {
  deEsi: {
    label: 'DE-ESI Security',
    minLabel: '0.32 (Vulnerable)',
    maxLabel: '0.90 (Resilient)',
    palette: SEQ_PALETTE,
    format: (v) => v.toFixed(3),
  },
  sjEsi: {
    label: 'SJ-ESI Sustainability',
    minLabel: '0.30 (Overshoot)',
    maxLabel: '0.86 (Safe & Just)',
    palette: SEQ_PALETTE,
    format: (v) => v.toFixed(3),
  },
  fossilMineralGap: {
    label: 'Fossil − Mineral Gap',
    minLabel: '−0.35 (Fossil Risk)',
    maxLabel: '+0.35 (Mineral Risk)',
    palette: DIV_PALETTE,
    format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(3)}`,
  },
  bayesianUnc: {
    label: 'Bayesian 95% CI Width',
    minLabel: '±2% (Tight)',
    maxLabel: '±28% (Informal Gap)',
    palette: UNC_PALETTE,
    format: (v) => `±${v.toFixed(1)}%`,
  },
};

export function WorldChoroplethMap({
  svgRef,
  results,
  selectedIso,
  onSelectIso,
}: WorldChoroplethMapProps) {
  const chartTheme = useChartTheme();
  const [metric, setMetric] = useState<ChoroplethMetric>('deEsi');
  const [viewport, setViewport] = useState<MapViewport>('World');
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const resultMap = useMemo(() => {
    const m = new Map<string, ComputedCountryResult>();
    for (const r of results) m.set(r.iso3, r);
    return m;
  }, [results]);

  const geoPaths = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    const fc = feature(topo, topo.objects.countries);
    const projection = geoNaturalEarth1().fitExtent(
      [
        [8, 10],
        [WIDTH - 8, HEIGHT - 14],
      ],
      fc
    );
    const pathGen = geoPath(projection);

    return fc.features
      .map((feat) => {
        const d = pathGen(feat);
        if (!d) return null;
        const iso3 = numericIdToIso3(feat.id);
        // Skip Antarctica (ATA / 010) to keep map focus on inhabited energy economies
        if (iso3 === 'ATA') return null;
        return {
          key: String(feat.id ?? Math.random()),
          iso3,
          fallbackName: (feat.properties as { name?: string } | null)?.name ?? 'Territory',
          d,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, []);

  const hoveredResult = hoveredIso ? resultMap.get(hoveredIso) ?? null : null;
  const meta = METRIC_META[metric];

  return (
    <div className="space-y-2.5">
      {/* Compact Map Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div role="group" aria-label="Choropleth metric" className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-md">
          {(Object.keys(METRIC_META) as ChoroplethMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={metric === m}
              onClick={() => setMetric(m)}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                metric === m ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {METRIC_META[m].label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Map region zoom" className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
          {(Object.keys(VIEWPORTS) as MapViewport[]).map((vp) => (
            <button
              key={vp}
              type="button"
              aria-pressed={viewport === vp}
              onClick={() => setViewport(vp)}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                viewport === vp ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {vp === 'Africa & MENA' ? 'Africa/MENA' : vp}
            </button>
          ))}
        </div>
      </div>

      {/* Choropleth SVG Canvas */}
      <div className="relative w-full rounded-md border border-slate-200 overflow-hidden" style={{ backgroundColor: chartTheme.surfaceBg }}>
        <svg
          ref={svgRef}
          viewBox={VIEWPORTS[viewport]}
          className="w-full h-[305px] select-none transition-all duration-300"
          role="group"
          aria-label={`Interactive Global Choropleth Map showing ${meta.label} across ${results.length} territories`}
        >
          {geoPaths.map((poly) => {
            const datum = poly.iso3 ? resultMap.get(poly.iso3) : undefined;
            const isSelected = poly.iso3 === selectedIso;
            const isHovered = poly.iso3 === hoveredIso;
            const val = datum ? getMetricValue(datum, metric) : null;
            const fill =
              val !== null
                ? getFillColor(val, metric)
                : chartTheme.isDark
                  ? '#242429'
                  : '#d8d1c5';

            return (
              <path
                key={poly.key}
                d={poly.d}
                fill={fill}
                fillOpacity={datum ? (isSelected || isHovered ? 1 : 0.9) : 0.6}
                stroke={
                  isSelected
                    ? chartTheme.isDark
                      ? '#f5f5f5'
                      : '#18181b'
                    : isHovered
                      ? chartTheme.isDark
                        ? '#f87171'
                        : '#b91c1c'
                      : chartTheme.isDark
                        ? '#0f0f0f'
                        : '#f4f0e8'
                }
                strokeWidth={isSelected ? 1.5 : isHovered ? 1.1 : 0.45}
                tabIndex={datum && val !== null ? 0 : undefined}
                role={datum && val !== null ? 'button' : undefined}
                aria-hidden={datum && val !== null ? undefined : true}
                aria-pressed={datum && val !== null ? isSelected : undefined}
                aria-label={
                  datum && val !== null
                    ? `${datum.name} (${datum.iso3}): ${meta.label} ${meta.format(val)}`
                    : undefined
                }
                onClick={() => {
                  if (poly.iso3 && datum) onSelectIso(poly.iso3);
                }}
                onKeyDown={(e) => {
                  if (datum && poly.iso3 && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectIso(poly.iso3);
                  }
                }}
                onMouseEnter={() => {
                  if (poly.iso3 && datum) setHoveredIso(poly.iso3);
                }}
                onMouseLeave={() => setHoveredIso(null)}
                onFocus={() => {
                  if (poly.iso3 && datum) setHoveredIso(poly.iso3);
                }}
                onBlur={() => setHoveredIso(null)}
                className={datum ? 'cursor-pointer outline-none transition-opacity' : ''}
              />
            );
          })}
        </svg>

        {/* Floating Country Readout */}
        {hoveredResult && (
          <div className="pointer-events-none absolute top-2 right-2 bg-white/95 border border-slate-300 rounded-md px-3 py-2 shadow-sm text-xs max-w-[245px]">
            <div className="font-semibold text-slate-950">
              {hoveredResult.name} ({hoveredResult.iso3})
            </div>
            <div className="text-[11px] text-slate-500">{hoveredResult.regionGroup}</div>
            <div className="font-mono tabular-nums text-slate-800 mt-1 space-y-0.5 text-[11px]">
              <div>
                DE-ESI: <strong>{hoveredResult.deEsi.toFixed(3)}</strong> · SJ-ESI:{' '}
                <strong>{hoveredResult.sjEsi.toFixed(3)}</strong>
              </div>
              <div>
                Fossil {hoveredResult.sFossil.toFixed(2)} · Min {hoveredResult.sMineral.toFixed(2)} · Flex{' '}
                {hoveredResult.sFlex.toFixed(2)}
              </div>
              <div>
                Bayesian CI: ±{hoveredResult.bayesianRelativeUncertaintyPct.toFixed(1)}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Colorblind-safe Quantitative Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex items-center gap-2">
          <span className="font-mono">{meta.minLabel}</span>
          <div className="flex items-center h-2.5 w-36 rounded-xs overflow-hidden border border-slate-300">
            {meta.palette.map((hex) => (
              <span key={hex} className="flex-1 h-full" style={{ backgroundColor: hex }} />
            ))}
          </div>
          <span className="font-mono">{meta.maxLabel}</span>
        </div>
        <span className="text-slate-500">
          Colorblind-safe Cividis/Teal-Claret ramp · Click any territory to inspect
        </span>
      </div>
    </div>
  );
}
