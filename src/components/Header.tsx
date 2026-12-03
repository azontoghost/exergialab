import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { WorkspaceTab } from '../types/energy';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenExport: () => void;
  onOpenReproduce: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'indices', label: 'Indices' },
  { id: 'mrio', label: 'Exergy MRIO' },
  { id: 'hourly', label: 'Hourly Grid' },
  { id: 'harmonizer', label: 'Harmonizer' },
  { id: 'wargame', label: 'War-Game & Live Data' },
  { id: 'databank', label: 'Code & Bank' },
];

export function Header({ activeTab, onSelectTab, onOpenExport, onOpenReproduce }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 bg-white/88 dark:bg-[#0c1220]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 transition-colors">
      {/* Architectural masthead accent rule */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#1b4b8a] via-[#b08d57] to-[#0f766e]"
      />

      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Emblem & Editorial Serif Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('indices')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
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
            <span className="text-[21px] leading-none font-semibold tracking-tight text-slate-950 dark:text-slate-100 font-[var(--font-serif)]">
              ExergiaLab
            </span>
            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium rounded border border-[#d6d3cb] dark:border-[#b08d57]/35 bg-[#f9f8f4] dark:bg-[#162135] text-[#8a6428] dark:text-[#d4af6a]">
              v1.1.2
            </span>
          </span>
        </button>

        {/* Navigation Rail */}
        <nav
          aria-label="Primary research modules"
          className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-slate-200/85 dark:border-slate-800/90 bg-slate-50/85 dark:bg-[#101829]/85 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative px-3 py-1.5 text-[13px] font-medium rounded-md whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  isActive
                    ? 'bg-white dark:bg-[#19243b] text-[#1b4b8a] dark:text-[#93c5fd] shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-white/5'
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
        </nav>

        {/* Actions + Theme Switcher */}
        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-[#f9f8f4] dark:bg-[#151f33] hover:bg-slate-100 dark:hover:bg-[#1c2942] border border-[#d6d3cb] dark:border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-[#d4af6a]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#1b4b8a]" />
            )}
            <span className="hidden xl:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenReproduce}
            className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#141e31] hover:bg-slate-50 dark:hover:bg-[#1b2840] border border-slate-300 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Reproduce Code
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1b4b8a] hover:bg-[#163d73] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] border border-transparent rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Export Databank
          </button>
        </div>
      </div>
    </header>
  );
}
