import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

export interface ChartThemeTokens {
  isDark: boolean;
  gridStroke: string;
  axisStroke: string;
  axisTickFill: string;
  axisTitleFill: string;
  referenceStroke: string;
  zeroLineStroke: string;
  tooltipStyle: {
    backgroundColor: string;
    borderColor: string;
    color: string;
    fontSize: number;
    borderRadius: number;
    fontFamily: string;
    boxShadow: string;
  };
  tooltipLabelStyle: {
    color: string;
    fontWeight: number;
  };
  legendStyle: {
    fontSize: number;
    color: string;
  };
  polarGridStroke: string;
  polarAngleFill: string;
  polarRadiusFill: string;
  surfaceBg: string;
  dunkelflauteFill: string;
  dunkelflauteOpacity: number;
}

/**
 * Unified dark/light theme tokens for all Recharts and SVG data visualizations.
 * Ensures WCAG AA legibility on axes, gridlines, reference lines, and tooltips.
 */
export function useChartTheme(): ChartThemeTokens {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return useMemo<ChartThemeTokens>(
    () => ({
      isDark,
      gridStroke: isDark ? '#253552' : '#e2e8f0',
      axisStroke: isDark ? '#4a6085' : '#94a3b8',
      axisTickFill: isDark ? '#dce4f0' : '#334155',
      axisTitleFill: isDark ? '#f1f5f9' : '#334155',
      referenceStroke: isDark ? '#e6c687' : '#b08d57',
      zeroLineStroke: isDark ? '#b4c4da' : '#475569',
      tooltipStyle: {
        backgroundColor: isDark ? '#0f172a' : '#ffffff',
        borderColor: isDark ? '#475569' : '#cbd5e1',
        color: isDark ? '#f8fafc' : '#0f172a',
        fontSize: 12,
        borderRadius: 6,
        fontFamily: 'IBM Plex Mono, monospace',
        boxShadow: isDark
          ? '0 8px 24px rgba(2, 6, 23, 0.65)'
          : '0 6px 18px rgba(15, 23, 42, 0.08)',
      },
      tooltipLabelStyle: {
        color: isDark ? '#ffffff' : '#0f172a',
        fontWeight: 600,
      },
      legendStyle: {
        fontSize: 11,
        color: isDark ? '#e2e8f0' : '#334155',
      },
      polarGridStroke: isDark ? '#324666' : '#cbd5e1',
      polarAngleFill: isDark ? '#e2e8f0' : '#334155',
      polarRadiusFill: isDark ? '#cbd5e1' : '#64748b',
      surfaceBg: isDark ? '#0d1526' : '#ffffff',
      dunkelflauteFill: isDark ? '#881337' : '#ffe4e6',
      dunkelflauteOpacity: isDark ? 0.36 : 0.55,
    }),
    [isDark]
  );
}
