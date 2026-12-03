import { useEffect, useRef, useState } from 'react';
import { runMonteCarloSensitivity } from '../engine/mathEngine';
import type {
  CountryEnergyProfile,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';
import type {
  MonteCarloWorkerRequest,
  MonteCarloWorkerResponse,
} from '../workers/monteCarlo.worker';

export type MonteCarloDrawsMode = 250 | 1000;

export interface UseMonteCarloWorkerResult {
  summaries: MonteCarloCountrySummary[];
  isComputing: boolean;
  durationMs: number | null;
  draws: MonteCarloDrawsMode;
  setDraws: (draws: MonteCarloDrawsMode) => void;
  workerActive: boolean;
}

/**
 * Offloads 250-draw (Fast) or 1,000-draw (Publication Precision) Monte Carlo sensitivity
 * propagation into a dedicated Web Worker with request-ID deduplication so rapid slider
 * drags remain locked at 60 fps. Gracefully falls back to synchronous calculation when
 * Workers are unavailable.
 */
export function useMonteCarloWorker(
  countries: CountryEnergyProfile[],
  params: ModelParameters,
  initialDraws: MonteCarloDrawsMode = 250
): UseMonteCarloWorkerResult {
  const [draws, setDraws] = useState<MonteCarloDrawsMode>(initialDraws);
  const [summaries, setSummaries] = useState<MonteCarloCountrySummary[]>(() =>
    // Seed initial render immediately so first paint has zero layout shift
    runMonteCarloSensitivity(countries, params, Math.min(initialDraws, 120))
  );
  const [isComputing, setIsComputing] = useState(false);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [workerActive, setWorkerActive] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (typeof Worker === 'undefined') {
      setWorkerActive(false);
      return;
    }

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/monteCarlo.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
      setWorkerActive(true);

      worker.onmessage = (event: MessageEvent<MonteCarloWorkerResponse>) => {
        const data = event.data;
        if (data.requestId !== requestIdRef.current) return;
        setSummaries(data.summaries);
        setDurationMs(data.durationMs);
        setIsComputing(false);
      };

      worker.onerror = () => {
        setWorkerActive(false);
        setIsComputing(false);
      };
    } catch {
      setWorkerActive(false);
    }

    return () => {
      if (worker) {
        worker.terminate();
      }
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const nextId = ++requestIdRef.current;
    const worker = workerRef.current;

    if (worker) {
      setIsComputing(true);
      const timer = window.setTimeout(() => {
        if (requestIdRef.current !== nextId) return;
        const payload: MonteCarloWorkerRequest = {
          requestId: nextId,
          countries,
          params,
          draws,
        };
        worker.postMessage(payload);
      }, 45);
      return () => window.clearTimeout(timer);
    }

    // Synchronous fallback (e.g., SSR or restricted sandbox)
    const timer = window.setTimeout(() => {
      if (requestIdRef.current !== nextId) return;
      const t0 = performance.now();
      const result = runMonteCarloSensitivity(countries, params, draws);
      setSummaries(result);
      setDurationMs(Math.round(performance.now() - t0));
      setIsComputing(false);
    }, 30);

    return () => window.clearTimeout(timer);
  }, [countries, params, draws]);

  return {
    summaries,
    isComputing,
    durationMs,
    draws,
    setDraws,
    workerActive,
  };
}
