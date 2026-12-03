import { useLayoutEffect, useRef } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  /** LaTeX mathematical expression */
  tex: string;
  /** Render in display (block) mode instead of inline mode */
  display?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Optional accessible label describing the mathematical expression */
  ariaLabel?: string;
}

/**
 * Renders publication-grade scientific mathematical notation using KaTeX.
 * Uses `katex.render` directly with `trust: false` (no raw HTML injection).
 */
export function MathFormula({
  tex,
  display = false,
  className = '',
  ariaLabel,
}: MathFormulaProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      katex.render(tex, el, {
        displayMode: display,
        throwOnError: false,
        strict: false,
        trust: false,
        output: 'htmlAndMathml',
      });
    } catch {
      el.textContent = tex;
    }
  }, [tex, display]);

  return (
    <span
      ref={containerRef}
      aria-label={ariaLabel}
      className={`${display ? 'block overflow-x-auto py-0.5' : 'inline-block align-baseline'} math-formula ${className}`}
    />
  );
}

/**
 * Formats a finite number into LaTeX base-10 scientific notation: m \times 10^{e}.
 * Ideal for small residuals, tolerance bounds, and physical rate constants.
 */
export function toSciTex(value: number, sigFigs = 2): string {
  if (!Number.isFinite(value)) return '\\text{NaN}';
  if (value === 0) return `0.${'0'.repeat(Math.max(0, sigFigs))} \\times 10^{0}`;
  const expStr = value.toExponential(sigFigs);
  const [mantissa, expPart] = expStr.split('e');
  const exponent = parseInt(expPart, 10);
  return `${mantissa} \\times 10^{${exponent}}`;
}

/**
 * Formats numbers using standard base-10 scientific notation when magnitude is
 * very small (< 0.01) or large (>= 1000), otherwise fixed decimal precision.
 */
export function toCompactSciTex(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return '\\text{NaN}';
  const abs = Math.abs(value);
  if (abs === 0) return (0).toFixed(decimals);
  if (abs < 1e-2 || abs >= 1e4) {
    return toSciTex(value, 2);
  }
  return value.toFixed(decimals);
}
