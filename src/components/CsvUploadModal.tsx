import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { CheckCircle2, Database, Download, Save, Trash2, Upload, X } from 'lucide-react';
import { CUSTOM_CSV_TEMPLATE, parseCustomCountryCsv } from '../engine/csvParser';
import { triggerTextDownload } from '../engine/codeGenerator';
import {
  deleteStoredPortfolio,
  listStoredPortfolios,
  saveStoredPortfolio,
  type StoredPortfolioRecord,
} from '../engine/portfolioStorage';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type { CountryEnergyProfile } from '../types/energy';

interface CsvUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  customProfiles: CountryEnergyProfile[];
  onApplyProfiles: (profiles: CountryEnergyProfile[], portfolioName?: string) => void;
  onClearProfiles: () => void;
}

const REQUIRED_COLUMNS = ['iso3', 'name', 'tpes_ej', 'fossil_idr', 'mineral_idr', 'saidi_hours'];
const OPTIONAL_COLUMNS = ['region_group', 'disp_gw', 'peak_gw', 'retail_usd_mwh', 'mef_co2_kg_mwh'];

export function CsvUploadModal({
  isOpen,
  onClose,
  customProfiles,
  onApplyProfiles,
  onClearProfiles,
}: CsvUploadModalProps) {
  const [csvText, setCsvText] = useState('');
  const [portfolioName, setPortfolioName] = useState('Subnational Utility Portfolio');
  const [savedPortfolios, setSavedPortfolios] = useState<StoredPortfolioRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    listStoredPortfolios().then(setSavedPortfolios);
  }, [isOpen]);

  // Live column-mapping validation preview
  const detectedHeaders = useMemo(() => {
    const firstLine = csvText.trim().split(/\r?\n/)[0] ?? '';
    if (!firstLine) return new Set<string>();
    return new Set(
      firstLine
        .split(',')
        .map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''))
        .filter(Boolean)
    );
  }, [csvText]);

  if (!isOpen) return null;

  const processCsv = async (raw: string, persist = true) => {
    const parsed = parseCustomCountryCsv(raw);
    if (parsed.errors.length > 0) {
      setErrorMsg(parsed.errors.join(' '));
      setSuccessMsg(null);
      return;
    }
    onApplyProfiles(parsed.profiles, portfolioName.trim() || 'Custom Portfolio');
    setErrorMsg(null);

    if (persist) {
      const record: StoredPortfolioRecord = {
        id: `pf_${Date.now().toString(36)}`,
        name: portfolioName.trim() || `Portfolio (${parsed.profiles.length} zones)`,
        updatedAt: new Date().toISOString(),
        rowCount: parsed.profiles.length,
        rawCsv: raw,
        profiles: parsed.profiles,
      };
      await saveStoredPortfolio(record);
      const refreshed = await listStoredPortfolios();
      setSavedPortfolios(refreshed);
      setSuccessMsg(
        `Scored ${parsed.profiles.length} custom economies/zones and saved "${record.name}" in IndexedDB.`
      );
    } else {
      setSuccessMsg(`Scored ${parsed.profiles.length} custom economies/zones live in DE-ESI & SJ-ESI.`);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPortfolioName(file.name.replace(/\.csv$/i, ''));
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setCsvText(content);
      void processCsv(content, true);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setPortfolioName('Sample US/EU Bidding Zones');
    setCsvText(CUSTOM_CSV_TEMPLATE);
    void processCsv(CUSTOM_CSV_TEMPLATE, true);
  };

  const handleLoadStored = (record: StoredPortfolioRecord) => {
    setPortfolioName(record.name);
    setCsvText(record.rawCsv);
    onApplyProfiles(record.profiles, record.name);
    setErrorMsg(null);
    setSuccessMsg(`Restored "${record.name}" (${record.rowCount} rows) from IndexedDB.`);
  };

  const handleDeleteStored = async (id: string) => {
    await deleteStoredPortfolio(id);
    const refreshed = await listStoredPortfolios();
    setSavedPortfolios(refreshed);
  };

  const handleDownloadTemplate = () => {
    triggerTextDownload('exergialab_custom_template.csv', CUSTOM_CSV_TEMPLATE, 'text/csv');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-upload-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-4 shadow-lg max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 id="csv-upload-title" className="text-base font-bold text-slate-950">
              Persistent Custom Portfolio Workspace (IndexedDB + CSV Validator)
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Upload subnational states, bidding zones, or utility portfolios. Validated portfolios persist locally in IndexedDB across browser sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV upload modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Saved IndexedDB Portfolios */}
        {savedPortfolios.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Database className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Saved Workspaces in IndexedDB ({savedPortfolios.length})</span>
            </div>
            <div className="divide-y divide-slate-200/70">
              {savedPortfolios.map((pf) => (
                <div key={pf.id} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleLoadStored(pf)}
                    className="text-left hover:text-blue-700 font-medium text-slate-900 cursor-pointer"
                  >
                    {pf.name}{' '}
                    <span className="font-mono text-[11px] text-slate-500">
                      ({pf.rowCount} zones · {new Date(pf.updatedAt).toLocaleDateString()})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteStored(pf.id)}
                    aria-label={`Delete saved portfolio ${pf.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Choose CSV File</span>
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
          </label>

          <button
            type="button"
            onClick={handleLoadSample}
            className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
          >
            Load Sample Bidding Zones (4)
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV Template</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label htmlFor="portfolio-name-input" className="block font-medium text-slate-700 mb-1">
              Workspace Name (saved in IndexedDB)
            </label>
            <input
              id="portfolio-name-input"
              type="text"
              value={portfolioName}
              onChange={(e) => setPortfolioName(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>
          <div className="flex items-end">
            <div className="text-[11px] text-slate-500">
              Custom rows automatically appear in the Transition Quadrant, World Map, Monte Carlo, and Head-to-Head Compare modal.
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="csv-paste-area" className="block text-xs font-medium text-slate-700">
            Or paste CSV rows directly:
          </label>
          <textarea
            id="csv-paste-area"
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="iso3,name,region_group,tpes_ej,fossil_idr,...,disp_gw,peak_gw,retail_usd_mwh,mef_co2_kg_mwh"
            className="w-full p-2.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        {/* Column-Mapping Validation Strip */}
        {detectedHeaders.size > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 space-y-1.5 text-[11px]">
            <div className="font-semibold text-slate-700">Column-Mapping Validation</div>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {REQUIRED_COLUMNS.map((col) => {
                const ok = detectedHeaders.has(col);
                return (
                  <span
                    key={col}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${
                      ok
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {ok && <CheckCircle2 className="w-3 h-3" />}
                    {col}
                  </span>
                );
              })}
              {OPTIONAL_COLUMNS.map((col) => {
                const ok = detectedHeaders.has(col);
                return (
                  <span
                    key={col}
                    className={`px-1.5 py-0.5 rounded border ${
                      ok
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : 'bg-white text-slate-400 border-slate-200'
                    }`}
                  >
                    {col}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div role="status" className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
            {successMsg}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            Active custom rows: <strong className="font-mono text-slate-900">{customProfiles.length}</strong>
          </div>
          <div className="flex items-center gap-2">
            {customProfiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearProfiles();
                  setSuccessMsg(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Active Rows</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void processCsv(csvText, true)}
              disabled={!csvText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Validate, Score &amp; Save</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
