import { useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Download, Layers, Trash2, Upload } from 'lucide-react';
import { computeAllCountries } from '../engine/mathEngine';
import { triggerTextDownload } from '../engine/codeGenerator';
import {
  createScenarioBookmark,
  type SavedScenarioBookmark,
} from '../engine/portfolioStorage';
import type { CountryEnergyProfile, ModelParameters } from '../types/energy';

interface ScenarioBookmarksBarProps {
  bookmarks: SavedScenarioBookmark[];
  onChangeBookmarks: (next: SavedScenarioBookmark[]) => void;
  currentParams: ModelParameters;
  onLoadParams: (params: ModelParameters) => void;
  countries: CountryEnergyProfile[];
  selectedIso: string;
}

export function ScenarioBookmarksBar({
  bookmarks,
  onChangeBookmarks,
  currentParams,
  onLoadParams,
  countries,
  selectedIso,
}: ScenarioBookmarksBarProps) {
  const [nameInput, setNameInput] = useState('');
  const [showMatrix, setShowMatrix] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    const label =
      nameInput.trim() ||
      `${currentParams.shockScenario.replace(/_/g, ' ')} ($${currentParams.sccUsdPerTonne}/t)`;
    const entry = createScenarioBookmark(label, currentParams);
    onChangeBookmarks([entry, ...bookmarks].slice(0, 6));
    setNameInput('');
  };

  const handleDelete = (id: string) => {
    onChangeBookmarks(bookmarks.filter((b) => b.id !== id));
  };

  const handleExportJson = () => {
    triggerTextDownload(
      'exergialab_saved_scenarios.json',
      JSON.stringify(bookmarks, null, 2),
      'application/json'
    );
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) return;
        const valid = parsed
          .filter(
            (item): item is SavedScenarioBookmark =>
              Boolean(item) && typeof item.name === 'string' && Boolean(item.params)
          )
          .slice(0, 6);
        if (valid.length > 0) {
          onChangeBookmarks(valid);
        }
      } catch {
        // Ignore malformed JSON silently
      }
    };
    reader.readAsText(file);
  };

  // Evaluate selected economy across current calibration + all saved bookmarks
  const matrixRows = useMemo(() => {
    if (!showMatrix || bookmarks.length === 0) return [];
    const scenarios = [
      { id: '__active__', name: 'Current Calibration', params: currentParams },
      ...bookmarks.slice(0, 4),
    ];

    return scenarios.map((sc) => {
      const computed = computeAllCountries(countries, sc.params);
      const sortedDe = [...computed].sort((a, b) => b.deEsi - a.deEsi);
      const row = computed.find((r) => r.iso3 === selectedIso) ?? computed[0];
      const rank = sortedDe.findIndex((r) => r.iso3 === row.iso3) + 1;
      return {
        id: sc.id,
        name: sc.name,
        shock: sc.params.shockScenario,
        scc: sc.params.sccUsdPerTonne,
        deEsi: row.deEsi,
        sjEsi: row.sjEsi,
        sFossil: row.sFossil,
        sMineral: row.sMineral,
        sFlex: row.sFlex,
        tTca: row.tTca,
        rank,
      };
    });
  }, [showMatrix, bookmarks, currentParams, countries, selectedIso]);

  return (
    <section
      aria-label="Saved scenario bookmarks and multi-scenario matrix"
      className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-900">Saved Scenarios</span>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              aria-label="Name for saved scenario bookmark"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="Name current calibration..."
              className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded text-slate-900 placeholder:text-slate-400 w-44 focus:outline-none focus:border-blue-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {bookmarks.length > 0 && (
            <>
              <button
                type="button"
                aria-pressed={showMatrix}
                onClick={() => setShowMatrix((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer whitespace-nowrap ${
                  showMatrix
                    ? 'bg-blue-50 border-blue-600 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showMatrix ? 'Hide Matrix' : `Compare Matrix (${bookmarks.length})`}</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
                title="Export saved scenarios as shareable JSON"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>JSON</span>
              </button>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded cursor-pointer"
            title="Import scenario bookmarks JSON"
          >
            <Upload className="w-3 h-3" aria-hidden="true" />
            <span>Import</span>
          </button>
        </div>
      </div>

      {/* Saved Bookmark Chips */}
      {bookmarks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {bookmarks.map((bm) => (
            <div
              key={bm.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs"
            >
              <button
                type="button"
                onClick={() => onLoadParams(bm.params)}
                className="font-medium text-slate-800 hover:text-blue-700 cursor-pointer"
              >
                {bm.name}
              </button>
              <span className="font-mono text-[10px] text-slate-500">
                SCC ${bm.params.sccUsdPerTonne}
              </span>
              <button
                type="button"
                onClick={() => handleDelete(bm.id)}
                aria-label={`Delete saved scenario ${bm.name}`}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Multi-Scenario Matrix for Selected Economy */}
      {showMatrix && matrixRows.length > 0 && (
        <div className="overflow-x-auto pt-2 border-t border-slate-100">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="text-slate-500 border-b border-slate-200">
                <th className="py-1.5 pr-3 font-semibold">Scenario ({selectedIso})</th>
                <th className="py-1.5 px-2 text-right font-semibold">DE-ESI</th>
                <th className="py-1.5 px-2 text-right font-semibold">Rank</th>
                <th className="py-1.5 px-2 text-right font-semibold">SJ-ESI</th>
                <th className="py-1.5 px-2 text-right font-semibold">S_fos</th>
                <th className="py-1.5 px-2 text-right font-semibold">S_min</th>
                <th className="py-1.5 px-2 text-right font-semibold">S_flex</th>
                <th className="py-1.5 pl-2 text-right font-semibold">T_tca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {matrixRows.map((row) => (
                <tr key={row.id} className={row.id === '__active__' ? 'bg-blue-50/50 font-semibold' : ''}>
                  <td className="py-1.5 pr-3 font-sans text-slate-900">{row.name}</td>
                  <td className="py-1.5 px-2 text-right text-blue-700">{row.deEsi.toFixed(3)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">#{row.rank}</td>
                  <td className="py-1.5 px-2 text-right text-emerald-700">{row.sjEsi.toFixed(3)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{row.sFossil.toFixed(2)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{row.sMineral.toFixed(2)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700">{row.sFlex.toFixed(2)}</td>
                  <td className="py-1.5 pl-2 text-right text-slate-700">{row.tTca.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
