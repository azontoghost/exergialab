import type { CountryEnergyProfile, ModelParameters } from '../types/energy';

// ---------------------------------------------------------------------------
// 1. Saved Scenario Bookmarks (localStorage + shareable JSON)
// ---------------------------------------------------------------------------

export interface SavedScenarioBookmark {
  id: string;
  name: string;
  createdAt: string;
  params: ModelParameters;
}

const BOOKMARKS_KEY = 'exergialab-scenario-bookmarks-v1';

function cloneParams(p: ModelParameters): ModelParameters {
  return {
    ...p,
    exergyFactors: { ...p.exergyFactors },
    era5: { ...p.era5 },
  };
}

export function loadScenarioBookmarks(): SavedScenarioBookmark[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedScenarioBookmark =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Boolean(item.params)
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function persistScenarioBookmarks(bookmarks: SavedScenarioBookmark[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks.slice(0, 8)));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function createScenarioBookmark(
  name: string,
  params: ModelParameters
): SavedScenarioBookmark {
  return {
    id: `sc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, 60) || 'Custom Scenario',
    createdAt: new Date().toISOString(),
    params: cloneParams(params),
  };
}

// ---------------------------------------------------------------------------
// 2. Persistent Custom Portfolio Workspace (IndexedDB)
// ---------------------------------------------------------------------------

export interface StoredPortfolioRecord {
  id: string;
  name: string;
  updatedAt: string;
  rowCount: number;
  rawCsv: string;
  profiles: CountryEnergyProfile[];
}

const IDB_NAME = 'exergialab_workspace_db';
const IDB_VERSION = 1;
const STORE_NAME = 'custom_portfolios';

function openPortfolioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function listStoredPortfolios(): Promise<StoredPortfolioRecord[]> {
  try {
    const db = await openPortfolioDb();
    return await new Promise<StoredPortfolioRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredPortfolioRecord[]) ?? [];
        rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to list portfolios'));
    });
  } catch {
    return [];
  }
}

export async function saveStoredPortfolio(record: StoredPortfolioRecord): Promise<void> {
  try {
    const db = await openPortfolioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save portfolio'));
    });
  } catch {
    // Gracefully degrade when IndexedDB is restricted in private browsing
  }
}

export async function deleteStoredPortfolio(id: string): Promise<void> {
  try {
    const db = await openPortfolioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete portfolio'));
    });
  } catch {
    // Gracefully degrade
  }
}
