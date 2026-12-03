/// <reference lib="webworker" />
import { runMonteCarloSensitivity } from '../engine/mathEngine';
import type { CountryEnergyProfile, ModelParameters, MonteCarloCountrySummary } from '../types/energy';

export interface MonteCarloWorkerRequest {
  requestId: number;
  countries: CountryEnergyProfile[];
  params: ModelParameters;
  draws: number;
}

export interface MonteCarloWorkerResponse {
  requestId: number;
  summaries: MonteCarloCountrySummary[];
  durationMs: number;
  draws: number;
}

self.onmessage = (event: MessageEvent<MonteCarloWorkerRequest>) => {
  const { requestId, countries, params, draws } = event.data;
  const t0 = performance.now();
  const summaries = runMonteCarloSensitivity(countries, params, draws);
  const durationMs = Math.round(performance.now() - t0);

  const response: MonteCarloWorkerResponse = {
    requestId,
    summaries,
    durationMs,
    draws,
  };
  self.postMessage(response);
};
