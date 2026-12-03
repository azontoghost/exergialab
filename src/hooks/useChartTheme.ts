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
 * Unified dark (Charcoal Slate + Red) and light (Editorial Cream + Red + Charcoal)
 * tokens for all Recharts and SVG visualizations.
 */
export function useChartTheme(): ChartThemeTokens {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return useMemo<ChartThemeTokens>(
    () => ({
      isDark,
      gridStroke: isDark ? '#27272a' : '#d6cfc3',
      axisStroke: isDark ? '#52525b' : '#78716c',
      axisTickFill: isDark ? '#d4d4d8' : '#2e2b28',
      axisTitleFill: isDark ? '#f5f5f5' : '#18181b',
      referenceStroke: isDark ? '#ef4444' : '#b91c1c',
      zeroLineStroke: isDark ? '#a1a1aa' : '#44403c',
      tooltipStyle: {
        backgroundColor: isDark ? '#171719' : '#faf7f2',
        borderColor: isDark ? '#3f3f46' : '#c4bcb0',
        color: isDark ? '#f5f5f5' : '#18181b',
        fontSize: 12,
        borderRadius: 6,
        fontFamily: 'IBM Plex Mono, monospace',
        boxShadow: isDark
          ? '0 10px 26px rgba(0, 0, 0, 0.72)'
          : '0 6px 18px rgba(24, 24, 27, 0.1)',
      },
      tooltipLabelStyle: {
        color: isDark ? '#ffffff' : '#18181b',
        fontWeight: 600,
      },
      legendStyle: {
        fontSize: 11,
        color: isDark ? '#e4e4e7' : '#2e2b28',
      },
      polarGridStroke: isDark ? '#323238' : '#cfc7ba',
      polarAngleFill: isDark ? '#e4e4e7' : '#2e2b28',
      polarRadiusFill: isDark ? '#a1a1aa' : '#57534e',
      surfaceBg: isDark ? '#131315' : '#f4f0e8',
      dunkelflauteFill: isDark ? '#991b1b' : '#fecaca',
      dunkelflauteOpacity: isDark ? 0.34 : 0.45,
    }),
    [isDark]
  );
}
