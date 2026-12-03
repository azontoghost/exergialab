import { useRef, type KeyboardEvent } from 'react';
import { Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { WorkspaceTab } from '../types/energy';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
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
  onSelectTab,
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
    <header className="sticky top-0 z-30 bg-white/92 dark:bg-[#0c1220]/92 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 transition-colors">
      {/* Architectural masthead accent rule */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#1b4b8a] via-[#b08d57] to-[#0f766e]"
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
        {/* Brand Emblem & Editorial Serif Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('indices')}
          aria-label="ExergiaLab home — switch to Indices workbench"
          className="order-1 flex items-center gap-2.5 min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer group rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700/80 bg-[#f9f8f4] dark:bg-[#131d31] flex items-center justify-center shadow-2xs group-hover:border-[#b08d57] transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
              <polygon
                points="12,3 20,17 4,17"
                stroke="currentColor"
                strokeWidth="1.65"
                className="text-[#1b4b8a] dark:text-[#60a5fa]"
              />
              <circle
                cx="12"
                cy="13"
                r="2.1"
                fill="currentColor"
                className="text-[#b08d57] dark:text-[#d4af6a]"
              />
              <line
                x1="7"
                y1="20"
                x2="17"
                y2="20"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-[#0f766e] dark:text-[#34d399]"
              />
            </svg>
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-[20px] sm:text-[21px] leading-none font-semibold tracking-tight text-slate-950 dark:text-slate-100 font-[var(--font-serif)]">
              ExergiaLab
            </span>
            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium rounded border border-[#d6d3cb] dark:border-[#b08d57]/35 bg-[#f9f8f4] dark:bg-[#162135] text-[#78551f] dark:text-[#e2c07d]">
              v1.1.2
            </span>
          </span>
        </button>

        {/* Navigation Rail (Roving Tablist) */}
        <nav
          aria-label="Primary research modules"
          className="order-3 lg:order-2 w-full lg:w-auto overflow-x-auto no-scrollbar"
        >
          <div
            role="tablist"
            aria-orientation="horizontal"
            className="inline-flex min-w-full lg:min-w-0 items-center gap-1 px-1.5 py-1 rounded-lg border border-slate-200/90 dark:border-slate-800/90 bg-slate-50/90 dark:bg-[#101829]/90"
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
                  aria-controls="main-content"
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => onSelectTab(item.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative px-3 py-1.5 min-h-[34px] text-[13px] font-medium rounded-md whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isActive
                      ? 'bg-white dark:bg-[#19243b] text-[#1b4b8a] dark:text-[#93c5fd] shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100 hover:bg-white/70 dark:hover:bg-white/5'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[5px] h-[2px] rounded-full bg-[#b08d57] dark:bg-[#d4af6a]"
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-[#f9f8f4] dark:bg-[#151f33] hover:bg-slate-100 dark:hover:bg-[#1c2942] border border-[#d6d3cb] dark:border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" aria-hidden="true" />
            <kbd className="hidden sm:inline-block font-mono text-[10px] text-slate-500 dark:text-slate-300">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-[#f9f8f4] dark:bg-[#151f33] hover:bg-slate-100 dark:hover:bg-[#1c2942] border border-[#d6d3cb] dark:border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-[#d4af6a]" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#1b4b8a]" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenReproduce}
            className="min-h-[38px] px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#141e31] hover:bg-slate-50 dark:hover:bg-[#1b2840] border border-slate-300 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span className="hidden sm:inline">Reproduce Code</span>
            <span className="sm:hidden">Code</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="min-h-[38px] px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#1b4b8a] hover:bg-[#163d73] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] border border-transparent rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span className="hidden sm:inline">Export Databank</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </div>
    </header>
  );
}

