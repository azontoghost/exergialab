import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  GitCompare,
  Globe,
  Moon,
  Search,
  Share2,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { ComputedCountryResult, WorkspaceTab } from '../types/energy';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  results: ComputedCountryResult[];
  onSelectIso: (iso3: string) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onToggleCompareBaseline: () => void;
  compareEnabled: boolean;
  onOpenH2H: () => void;
  onOpenScorecard: () => void;
  onOpenPolicyBrief: () => void;
  onOpenSweeper: () => void;
  onOpenTeachingLab: () => void;
  onOpenCsvUpload: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Actions' | 'Modules' | 'Territories';
  label: string;
  subtitle: string;
  keywords: string;
  onExecute: () => void;
}

export function CommandPalette({
  open,
  onClose,
  results,
  onSelectIso,
  onSelectTab,
  onToggleCompareBaseline,
  compareEnabled,
  onOpenH2H,
  onOpenScorecard,
  onOpenPolicyBrief,
  onOpenSweeper,
  onOpenTeachingLab,
  onOpenCsvUpload,
}: CommandPaletteProps) {
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to Light Editorial Theme' : 'Switch to Dark Observatory Theme',
        subtitle: 'Toggle light/dark palette across charts and tables',
        keywords: 'theme dark light mode appearance',
        onExecute: toggleTheme,
      },
      {
        id: 'act-h2h',
        group: 'Actions',
        label: 'Compare Two Countries (Head-to-Head Card)',
        subtitle: 'Side-by-side 6-pillar comparison & shareable graphic',
        keywords: 'compare head to head versus vs card',
        onExecute: onOpenH2H,
      },
      {
        id: 'act-pin',
        group: 'Actions',
        label: compareEnabled ? 'Unpin Scenario Comparison Baseline' : 'Pin Current Scenario as Baseline',
        subtitle: 'Trace directional displacement vectors in Transition Quadrant',
        keywords: 'pin baseline compare scenario vector',
        onExecute: onToggleCompareBaseline,
      },
      {
        id: 'act-brief',
        group: 'Actions',
        label: 'Generate 2-Page Policy Brief & Slide Deck',
        subtitle: 'Export Markdown, printable HTML brief, or 5-slide presentation zip',
        keywords: 'policy brief pdf slides powerpoint report',
        onExecute: onOpenPolicyBrief,
      },
      {
        id: 'act-sweeper',
        group: 'Actions',
        label: 'Open Batch Scenario Sensitivity Sweeper',
        subtitle: 'Sweep SCC, PM2.5, or weights to tidy panel CSV/JSON',
        keywords: 'sweep sensitivity batch scc panel csv stata',
        onExecute: onOpenSweeper,
      },
      {
        id: 'act-scorecard',
        group: 'Actions',
        label: 'Share Scorecard, Live Iframe Embed & OG Card',
        subtitle: 'Copy /country/:iso link, responsive iframe, SVG, or BibTeX',
        keywords: 'share scorecard embed iframe og social svg',
        onExecute: onOpenScorecard,
      },
      {
        id: 'act-teaching',
        group: 'Actions',
        label: 'Open Teaching Lab Mode (Classroom Problem Sets)',
        subtitle: 'Download graduate assignments, rubrics & starter scripts',
        keywords: 'teaching lab classroom syllabus assignment course',
        onExecute: onOpenTeachingLab,
      },
      {
        id: 'act-csv',
        group: 'Actions',
        label: 'Upload or Restore Custom Portfolio CSV (IndexedDB)',
        subtitle: 'Add subnational states, cities, or corporate portfolios',
        keywords: 'upload csv custom portfolio subnational indexeddb',
        onExecute: onOpenCsvUpload,
      },
    ];

    const modules: PaletteItem[] = [
      {
        id: 'tab-indices',
        group: 'Modules',
        label: 'Go to Indices & Shocks Workbench',
        subtitle: 'DE-ESI, SJ-ESI, World Map, Quadrant & Monte Carlo',
        keywords: 'indices shocks map quadrant monte carlo',
        onExecute: () => onSelectTab('indices'),
      },
      {
        id: 'tab-mrio',
        group: 'Modules',
        label: 'Go to Exergy MRIO & EROI Lab',
        subtitle: 'Leontief inversion, Carnot quality & dynamic EROI',
        keywords: 'mrio exergy eroi leontief carnot',
        onExecute: () => onSelectTab('mrio'),
      },
      {
        id: 'tab-hourly',
        group: 'Modules',
        label: 'Go to Hourly ERA5 Grid Lab',
        subtitle: 'MEF vs AEF carbon distortion & Dunkelflaute dispatch',
        keywords: 'hourly era5 mef aef dunkelflaute ai data center',
        onExecute: () => onSelectTab('hourly'),
      },
      {
        id: 'tab-harmonizer',
        group: 'Modules',
        label: 'Go to Bayesian Harmonizer & Open-Data Crosswalk',
        subtitle: 'Multi-source satellite reconciliation & 95% credible intervals',
        keywords: 'bayesian harmonizer viirs sentinel crosswalk',
        onExecute: () => onSelectTab('harmonizer'),
      },
      {
        id: 'tab-wargame',
        group: 'Modules',
        label: 'Go to War-Game & Causal Policy Lab',
        subtitle: 'Chokepoint stress-tester, recycling EROI & event study DiD',
        keywords: 'wargame causal event study sda hormuz',
        onExecute: () => onSelectTab('wargame'),
      },
      {
        id: 'tab-databank',
        group: 'Modules',
        label: 'Go to Polyglot Code & Public REST API Explorer',
        subtitle: 'Python, R, Stata replication scripts & /api/v1 endpoints',
        keywords: 'code python r stata api rest json databank',
        onExecute: () => onSelectTab('databank'),
      },
    ];

    const territories: PaletteItem[] = results.map((r) => ({
      id: `iso-${r.iso3}`,
      group: 'Territories',
      label: `${r.name} (${r.iso3})`,
      subtitle: `${r.regionGroup} · DE-ESI ${r.deEsi.toFixed(3)} · SJ-ESI ${r.sjEsi.toFixed(3)}`,
      keywords: `${r.name} ${r.iso3} ${r.regionGroup}`,
      onExecute: () => onSelectIso(r.iso3),
    }));

    return [...actions, ...modules, ...territories];
  }, [
    theme,
    toggleTheme,
    compareEnabled,
    onToggleCompareBaseline,
    onOpenH2H,
    onOpenPolicyBrief,
    onOpenSweeper,
    onOpenScorecard,
    onOpenTeachingLab,
    onOpenCsvUpload,
    onSelectTab,
    onSelectIso,
    results,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show top actions + modules + 8 flagship territories by default
      return [
        ...allItems.filter((i) => i.group === 'Actions'),
        ...allItems.filter((i) => i.group === 'Modules'),
        ...allItems.filter((i) => i.group === 'Territories').slice(0, 8),
      ];
    }
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 36);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const runItem = (item: PaletteItem) => {
    onClose();
    item.onExecute();
  };

  const renderIcon = (item: PaletteItem) => {
    if (item.id === 'act-theme') {
      return theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />;
    }
    if (item.id === 'act-h2h') return <GitCompare className="w-3.5 h-3.5" />;
    if (item.id === 'act-brief') return <FileText className="w-3.5 h-3.5" />;
    if (item.id === 'act-sweeper') return <SlidersHorizontal className="w-3.5 h-3.5" />;
    if (item.id === 'act-scorecard') return <Share2 className="w-3.5 h-3.5" />;
    if (item.id === 'act-teaching') return <BookOpen className="w-3.5 h-3.5" />;
    if (item.id === 'act-csv') return <Upload className="w-3.5 h-3.5" />;
    if (item.group === 'Territories') return <Globe className="w-3.5 h-3.5" />;
    return <ArrowRight className="w-3.5 h-3.5" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label="Command palette search"
            aria-expanded="true"
            aria-controls="command-palette-listbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                runItem(filtered[activeIdx]);
              }
            }}
            placeholder="Jump to any of 250 territories (e.g., NOR, Japan), switch module, or run action..."
            className="w-full text-sm bg-transparent text-slate-950 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul
          id="command-palette-listbox"
          role="listbox"
          className="max-h-[58vh] overflow-y-auto divide-y divide-slate-100 py-1"
        >
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-slate-500">
              No matching territory or action for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => runItem(item)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      active ? 'bg-blue-50 text-slate-950' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`shrink-0 ${
                          active ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      >
                        {renderIcon(item)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.label}</div>
                        <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
                      {item.group}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>↑↓ Navigate · ↵ Select · Esc Close</span>
          <span className="font-mono">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
