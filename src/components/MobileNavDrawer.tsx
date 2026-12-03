import { useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  Activity,
  ChevronRight,
  Code2,
  Database,
  FileText,
  GitCompare,
  Globe,
  Scale,
  Share2,
  ShieldAlert,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import type { ComputedCountryResult, WorkspaceTab } from '../types/energy';

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: WorkspaceTab;
  mobileBriefingMode: boolean;
  selectedResult?: ComputedCountryResult;
  onSelectBriefing: () => void;
  onSelectFullIndices: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenScorecard: () => void;
  onOpenH2H: () => void;
  onOpenPolicyBrief: () => void;
}

const LAB_MODULES: {
  id: Exclude<WorkspaceTab, 'indices'>;
  label: string;
  subtitle: string;
  icon: typeof Zap;
}[] = [
  {
    id: 'mrio',
    label: 'Exergy MRIO & EROI',
    subtitle: 'Carnot Leontief inverse & dynamic net exergy',
    icon: Zap,
  },
  {
    id: 'hourly',
    label: 'Hourly Grid (ERA5)',
    subtitle: 'Marginal emissions, wind/solar CF & Dunkelflaute',
    icon: Activity,
  },
  {
    id: 'harmonizer',
    label: 'Bayesian Harmonizer',
    subtitle: 'Multi-source energy balance & 95% credible intervals',
    icon: Scale,
  },
  {
    id: 'wargame',
    label: 'War-Game & Live Data',
    subtitle: 'Chokepoint stress tests & mineral embargo scenarios',
    icon: ShieldAlert,
  },
  {
    id: 'databank',
    label: 'Code & Databank',
    subtitle: 'Python, R, Stata replication scripts & REST API',
    icon: Code2,
  },
];

/**
 * Partial-height bottom sheet (mobile) / compact side drawer (sm+) allowing
 * effortless thumb-friendly switching between Country Briefing, Full Indices,
 * and all five scientific lab modules without taking over the full screen.
 */
export function MobileNavDrawer({
  isOpen,
  onClose,
  activeTab,
  mobileBriefingMode,
  selectedResult,
  onSelectBriefing,
  onSelectFullIndices,
  onSelectTab,
  onOpenScorecard,
  onOpenH2H,
  onOpenPolicyBrief,
}: MobileNavDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setDragOffsetY(0);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) return;
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0) {
      setDragOffsetY(Math.min(delta, 220));
    }
  };

  const handleTouchEnd = () => {
    if (dragOffsetY > 72) {
      onClose();
    } else {
      setDragOffsetY(0);
    }
    touchStartYRef.current = null;
  };

  const isBriefingActive = activeTab === 'indices' && mobileBriefingMode;
  const isFullIndicesActive = activeTab === 'indices' && !mobileBriefingMode;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-start"
      role="dialog"
      aria-modal="true"
      aria-label="Switch indices and lab modules"
    >
      {/* Dimmed backdrop keeping briefing context visible above/beside drawer */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer panel: compact bottom sheet on phones, compact side drawer on sm+ */}
      <div
        style={dragOffsetY > 0 ? { transform: `translateY(${dragOffsetY}px)` } : undefined}
        className="relative z-10 w-full sm:w-[352px] sm:max-w-[86vw] max-h-[80vh] sm:max-h-full bg-[#f4f0e8] dark:bg-[#141416] border-t sm:border-t-0 sm:border-r border-black/18 dark:border-white/12 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col overflow-hidden transition-transform duration-200 ease-out"
      >
        {/* Tactile Swipe-to-Dismiss Handle (mobile bottom-sheet affordance) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex flex-col items-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
        >
          <span
            aria-hidden="true"
            className="w-10 h-1.5 rounded-full bg-black/25 dark:bg-white/25"
          />
        </div>

        {/* Drawer Header + Active Territory Context */}
        <div className="px-4 py-3 border-b border-black/15 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#57534e] dark:text-[#a1a1aa]">
              <Database className="w-3.5 h-3.5 text-[#b91c1c] dark:text-[#f87171] shrink-0" aria-hidden="true" />
              <span>Workbench Navigation</span>
            </div>
            {selectedResult && (
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#18181b] dark:text-[#f5f5f5] truncate">
                <span className="font-semibold truncate">{selectedResult.name}</span>
                <span aria-hidden="true" className="text-[#78716c] dark:text-[#71717a]">·</span>
                <span className="font-mono tabular-nums text-[#b91c1c] dark:text-[#f87171] shrink-0">
                  DE {selectedResult.deEsi.toFixed(2)}
                </span>
                <span aria-hidden="true" className="text-[#78716c] dark:text-[#71717a]">/</span>
                <span className="font-mono tabular-nums text-emerald-800 dark:text-emerald-400 shrink-0">
                  SJ {selectedResult.sjEsi.toFixed(2)}
                </span>
              </div>
            )}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation drawer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#44403c] dark:text-[#d4d4d8] hover:bg-black/8 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
          {/* Group 1: Energy Indices Views */}
          <div>
            <div className="px-1.5 pb-1.5 text-[11px] font-semibold tracking-wide text-[#57534e] dark:text-[#a1a1aa]">
              Energy Indices
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  onSelectBriefing();
                  onClose();
                }}
                aria-current={isBriefingActive ? 'page' : undefined}
                className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                  isBriefingActive
                    ? 'bg-[#b91c1c]/10 dark:bg-[#dc2626]/18 border-[#b91c1c]/35 dark:border-[#f87171]/40 text-[#b91c1c] dark:text-[#fca5a5]'
                    : 'bg-[#faf7f2] dark:bg-[#1a1a1d] border-black/14 dark:border-white/10 text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#ede8df] dark:hover:bg-[#232327]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isBriefingActive
                      ? 'bg-[#b91c1c] dark:bg-[#dc2626] text-white'
                      : 'bg-[#e8e3dc] dark:bg-[#26262b] text-[#44403c] dark:text-[#d4d4d8]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight">
                    Country Briefing
                  </span>
                  <span className="block text-xs text-[#57534e] dark:text-[#a1a1aa] truncate mt-0.5">
                    Single-column KPI summary &amp; vulnerability diagnosis
                  </span>
                </span>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    isBriefingActive ? 'text-[#b91c1c] dark:text-[#f87171]' : 'text-[#78716c] dark:text-[#71717a]'
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectFullIndices();
                  onClose();
                }}
                aria-current={isFullIndicesActive ? 'page' : undefined}
                className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                  isFullIndicesActive
                    ? 'bg-[#b91c1c]/10 dark:bg-[#dc2626]/18 border-[#b91c1c]/35 dark:border-[#f87171]/40 text-[#b91c1c] dark:text-[#fca5a5]'
                    : 'bg-[#faf7f2] dark:bg-[#1a1a1d] border-black/14 dark:border-white/10 text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#ede8df] dark:hover:bg-[#232327]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isFullIndicesActive
                      ? 'bg-[#b91c1c] dark:bg-[#dc2626] text-white'
                      : 'bg-[#e8e3dc] dark:bg-[#26262b] text-[#44403c] dark:text-[#d4d4d8]'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight">
                    Full Indices Workbench
                  </span>
                  <span className="block text-xs text-[#57534e] dark:text-[#a1a1aa] truncate mt-0.5">
                    World map, transition quadrant &amp; Monte Carlo ranks
                  </span>
                </span>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    isFullIndicesActive ? 'text-[#b91c1c] dark:text-[#f87171]' : 'text-[#78716c] dark:text-[#71717a]'
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Group 2: Scientific Lab Modules */}
          <div>
            <div className="px-1.5 pb-1.5 text-[11px] font-semibold tracking-wide text-[#57534e] dark:text-[#a1a1aa]">
              Research Lab Modules
            </div>
            <div className="space-y-1.5">
              {LAB_MODULES.map((mod) => {
                const Icon = mod.icon;
                const isActive = activeTab === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(mod.id);
                      onClose();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                      isActive
                        ? 'bg-[#b91c1c]/10 dark:bg-[#dc2626]/18 border-[#b91c1c]/35 dark:border-[#f87171]/40 text-[#b91c1c] dark:text-[#fca5a5]'
                        : 'bg-[#faf7f2] dark:bg-[#1a1a1d] border-black/14 dark:border-white/10 text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#ede8df] dark:hover:bg-[#232327]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-[#b91c1c] dark:bg-[#dc2626] text-white'
                          : 'bg-[#e8e3dc] dark:bg-[#26262b] text-[#44403c] dark:text-[#d4d4d8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight">
                        {mod.label}
                      </span>
                      <span className="block text-xs text-[#57534e] dark:text-[#a1a1aa] truncate mt-0.5">
                        {mod.subtitle}
                      </span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#b91c1c] dark:text-[#f87171]' : 'text-[#78716c] dark:text-[#71717a]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fixed Quick-Action Footer inside Drawer */}
        <div className="px-3.5 py-3 border-t border-black/15 dark:border-white/10 bg-[#e8e3dc] dark:bg-[#0f0f0f] grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenH2H();
            }}
            className="min-h-[44px] px-2 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#1a1a1d] border border-black/18 dark:border-white/14 text-xs font-semibold text-[#18181b] dark:text-[#e4e4e7] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[#f4f0e8] dark:hover:bg-[#26262b] transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPolicyBrief();
            }}
            className="min-h-[44px] px-2 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#1a1a1d] border border-black/18 dark:border-white/14 text-xs font-semibold text-[#18181b] dark:text-[#e4e4e7] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[#f4f0e8] dark:hover:bg-[#26262b] transition-colors"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Brief</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenScorecard();
            }}
            className="min-h-[44px] px-2 py-2 rounded-lg bg-[#b91c1c] dark:bg-[#dc2626] text-xs font-semibold text-white flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[#991b1b] dark:hover:bg-[#ef4444] transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  );
}
