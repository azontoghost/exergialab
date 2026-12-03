import { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { PLAIN_LANGUAGE_GLOSSARY } from '../data/guidedPresets';

interface InfoTooltipProps {
  termKey: keyof typeof PLAIN_LANGUAGE_GLOSSARY | string;
  align?: 'left' | 'right';
}

/**
 * Plain-language hover/click definition popover positioned beside formal KaTeX
 * equations and KPI labels for policy, press, and interdisciplinary audiences.
 */
export function InfoTooltip({ termKey, align = 'left' }: InfoTooltipProps) {
  const entry = PLAIN_LANGUAGE_GLOSSARY[termKey];
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  if (!entry) return null;

  return (
    <span ref={rootRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={`Plain-language definition of ${entry.label}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-slate-400 hover:text-blue-700 transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={id}
          role="tooltip"
          className={`absolute z-50 top-full mt-1.5 w-72 rounded-md border border-slate-200 bg-white p-3 shadow-lg text-left pointer-events-auto ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="text-xs font-semibold text-slate-950">{entry.label}</div>
          <p className="text-[11px] text-slate-600 leading-relaxed mt-1">{entry.shortDef}</p>
          <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-700 leading-relaxed">
            <span className="font-semibold text-blue-800">Policy meaning: </span>
            {entry.policyImplication}
          </div>
        </div>
      )}
    </span>
  );
}
