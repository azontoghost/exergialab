import { useRef, type KeyboardEvent } from 'react';
import { Layers, Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { WorkspaceTab } from '../types/energy';

interface HeaderProps {
  activeTab: WorkspaceTab;
  mobileBriefingMode?: boolean;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenMobileDrawer?: () => void;
  onOpenExport: () => void;
  onOpenReproduce: () => void;
  onOpenCommandPalette: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'indices', label: 'Indices' },
  { id: 'mrio', label: 'Exergy MRIO' },
  { id: 'hourly', label: 'Hourly Grid' },
  { id: 'harmonizer', label: 'Harmonizer' },
  { id: 'wargame', label: 'War-Game & Live Data' },
  { id: 'databank', label: 'Code & Bank' },
];

export function Header({
  activeTab,
  mobileBriefingMode = false,
  onSelectTab,
  onOpenMobileDrawer,
  onOpenExport,
  onOpenReproduce,
  onOpenCommandPalette,
}: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % NAV_ITEMS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = NAV_ITEMS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetItem = NAV_ITEMS[nextIndex];
      onSelectTab(targetItem.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#e8e3dc]/95 dark:bg-[#0f0f0f]/95 backdrop-blur-md border-b border-black/15 dark:border-white/10 transition-colors">
      {/* Editorial newspaper / high-fidelity crimson masthead rule */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#18181b] dark:from-[#dc2626] dark:via-[#ef4444] dark:to-[#27272a]"
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
        {/* Brand Emblem & Editorial Serif Wordmark + Mobile Drawer Trigger */}
        <div className="order-1 flex items-center gap-2 shrink-0">
          {onOpenMobileDrawer && (
            <button
              type="button"
              onClick={onOpenMobileDrawer}
              aria-label="Open module navigation drawer"
              title="Switch indices and lab modules"
              className="md:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-black/20 dark:border-white/15 bg-[#f4f0e8] dark:bg-[#171719] text-[#18181b] dark:text-[#f5f5f5] hover:bg-[#faf7f2] dark:hover:bg-[#222226] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
            >
              <Layers className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('indices')}
            aria-label="ExergiaLab home — switch to Indices workbench"
            className="flex items-center gap-2.5 min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer group rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-md border border-black/20 dark:border-white/15 bg-[#f4f0e8] dark:bg-[#171719] flex items-center justify-center shadow-2xs group-hover:border-[#b91c1c] dark:group-hover:border-[#ef4444] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
                <polygon
                  points="12,3 20,17 4,17"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  className="text-[#18181b] dark:text-[#f5f5f5]"
                />
                <circle
                  cx="12"
                  cy="13"
                  r="2.2"
                  fill="currentColor"
                  className="text-[#b91c1c] dark:text-[#ef4444]"
                />
                <line
                  x1="7"
                  y1="20"
                  x2="17"
                  y2="20"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="text-[#b91c1c] dark:text-[#f87171]"
                />
              </svg>
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-[21px] sm:text-[22px] leading-none font-semibold tracking-tight text-[#18181b] dark:text-[#f5f5f5] font-[var(--font-serif)]">
                ExergiaLab
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium rounded border border-[#b91c1c]/30 dark:border-[#f87171]/35 bg-[#b91c1c]/8 dark:bg-[#dc2626]/15 text-[#b91c1c] dark:text-[#fca5a5]">
                v1.1.2
              </span>
            </span>
          </button>
        </div>

        {/* Navigation Rail (Roving Tablist — collapses on narrow phones in Briefing Mode to keep header single-row) */}
        <nav
          aria-label="Primary research modules"
          className={`order-3 lg:order-2 w-full lg:w-auto overflow-x-auto no-scrollbar ${
            mobileBriefingMode ? 'hidden md:block' : ''
          }`}
        >
          <div
            role="tablist"
            aria-orientation="horizontal"
            className="inline-flex min-w-full lg:min-w-0 items-center gap-1 px-1.5 py-1 rounded-lg border border-black/15 dark:border-white/10 bg-[#dfd9cf]/90 dark:bg-[#151518]"
          >
            {NAV_ITEMS.map((item, idx) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`tab-${item.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls="active-module-panel"
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => onSelectTab(item.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative px-3 py-1.5 min-h-[34px] text-[13px] font-medium rounded-md whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                    isActive
                      ? 'bg-[#faf7f2] dark:bg-[#222226] text-[#b91c1c] dark:text-[#f87171] shadow-2xs font-semibold'
                      : 'text-[#3f3a36] dark:text-[#b4b4bc] hover:text-[#18181b] dark:hover:text-[#ffffff] hover:bg-[#f4f0e8]/80 dark:hover:bg-white/5'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[5px] h-[2px] rounded-full bg-[#b91c1c] dark:bg-[#ef4444]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Actions + Theme Switcher */}
        <div className="order-2 lg:order-3 shrink-0 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette (Command+K or Ctrl+K)"
            title="Jump to territory or command (⌘K / Ctrl+K)"
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-2 text-xs font-medium text-[#2e2b28] dark:text-[#d4d4d8] bg-[#f4f0e8] dark:bg-[#171719] hover:bg-[#faf7f2] dark:hover:bg-[#222226] border border-black/18 dark:border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            <Search className="w-3.5 h-3.5 text-[#57534e] dark:text-[#a1a1aa]" aria-hidden="true" />
            <kbd className="hidden sm:inline-block font-mono text-[10px] text-[#57534e] dark:text-[#a1a1aa]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to Editorial Cream Light Mode' : 'Switch to Charcoal Slate Dark Mode'}
            title={isDark ? 'Switch to Editorial Cream (Light)' : 'Switch to Charcoal Slate (Dark)'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-2 text-xs font-medium text-[#2e2b28] dark:text-[#d4d4d8] bg-[#f4f0e8] dark:bg-[#171719] hover:bg-[#faf7f2] dark:hover:bg-[#222226] border border-black/18 dark:border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-[#f87171]" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#b91c1c]" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">{isDark ? 'Cream' : 'Slate'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenReproduce}
            className="min-h-[38px] px-2.5 sm:px-3 py-2 text-xs font-semibold text-[#18181b] dark:text-[#e4e4e7] bg-[#f4f0e8] dark:bg-[#171719] hover:bg-[#faf7f2] dark:hover:bg-[#222226] border border-black/22 dark:border-white/16 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            <span className="hidden sm:inline">Reproduce Code</span>
            <span className="sm:hidden">Code</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="min-h-[38px] px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] hover:bg-[#991b1b] dark:bg-[#dc2626] dark:hover:bg-[#ef4444] border border-transparent rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
          >
            <span className="hidden sm:inline">Export Databank</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </div>
    </header>
  );
}
