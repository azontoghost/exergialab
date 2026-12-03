import { useState, type ChangeEvent } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import { CUSTOM_CSV_TEMPLATE, parseCustomCountryCsv } from '../engine/csvParser';
import { triggerTextDownload } from '../engine/codeGenerator';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type { CountryEnergyProfile } from '../types/energy';

interface CsvUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  customProfiles: CountryEnergyProfile[];
  onApplyProfiles: (profiles: CountryEnergyProfile[]) => void;
  onClearProfiles: () => void;
}

export function CsvUploadModal({
  isOpen,
  onClose,
  customProfiles,
  onApplyProfiles,
  onClearProfiles,
}: CsvUploadModalProps) {
  const [csvText, setCsvText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  if (!isOpen) return null;

  const processCsv = (raw: string) => {
    const parsed = parseCustomCountryCsv(raw);
    if (parsed.errors.length > 0) {
      setErrorMsg(parsed.errors.join(' '));
      setSuccessMsg(null);
      return;
    }
    onApplyProfiles(parsed.profiles);
    setErrorMsg(null);
    setSuccessMsg(`Scored ${parsed.profiles.length} custom economies/zones live in DE-ESI & SJ-ESI.`);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setCsvText(content);
      processCsv(content);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setCsvText(CUSTOM_CSV_TEMPLATE);
    processCsv(CUSTOM_CSV_TEMPLATE);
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
        className="bg-white border border-slate-200 rounded-lg max-w-xl w-full p-6 space-y-4 shadow-lg outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 id="csv-upload-title" className="text-base font-bold text-slate-950">
              Custom Subnational / Firm-Level CSV Scorer
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Upload bidding zones, provinces, or utility portfolios to score DE-ESI, SJ-ESI, and Monte Carlo rank CIs immediately without editing code.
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

        <div className="space-y-1.5">
          <label htmlFor="csv-paste-area" className="block text-xs font-medium text-slate-700">
            Or paste CSV rows directly:
          </label>
          <textarea
            id="csv-paste-area"
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="iso3,name,region_group,tpes_ej,fossil_idr,...,disp_gw,peak_gw,retail_usd_mwh,mef_co2_kg_mwh"
            className="w-full p-2.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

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
                <span>Clear Custom Rows</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => processCsv(csvText)}
              disabled={!csvText.trim()}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md cursor-pointer"
            >
              Score Pasted CSV
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
