import { apiFetch } from '../lib/apiFetch';
import { useEffect, useState } from 'react';
import type { LiveKanmaniStats } from '../components/landing/HeroSpatialStack';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export const DEFAULT_KANMANI_STATS: LiveKanmaniStats = {
  qAcc: '97.1%',
  cAcc: '97.1%',
  pca4LrAcc: '96.6%',
  pca4MlpAcc: '96.1%',
  n: 207,
  qParams: 84,
  qDepth: 24,
  qGates: 48,
  qLatencyMs: '15.3',
};

export function useKanmaniStats(): LiveKanmaniStats {
  const [stats, setStats] = useState<LiveKanmaniStats>(DEFAULT_KANMANI_STATS);

  useEffect(() => {
    let active = true;
    apiFetch(`${API_BASE}/v1/training-metrics`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!active || !m) return;
        const qa = m.quantum?.selectedModel?.test?.accuracy;
        const ca = m.classical?.fullCnnLr?.test?.accuracy;
        const lr = m.classical?.pca4Logistic?.test?.accuracy;
        const mlp = m.classical?.pca4Mlp?.test?.accuracy;
        const n = m.dataset?.totals?.test;
        const specs = m.quantum?.circuitSpecs;
        const lat = m.quantum?.selectedModel?.circuitLatency?.meanMs;
        if (typeof qa === 'number' && typeof ca === 'number') {
          setStats({
            qAcc: `${(qa * 100).toFixed(1)}%`,
            cAcc: `${(ca * 100).toFixed(1)}%`,
            pca4LrAcc: typeof lr === 'number' ? `${(lr * 100).toFixed(1)}%` : DEFAULT_KANMANI_STATS.pca4LrAcc,
            pca4MlpAcc: typeof mlp === 'number' ? `${(mlp * 100).toFixed(1)}%` : DEFAULT_KANMANI_STATS.pca4MlpAcc,
            n: typeof n === 'number' ? n : DEFAULT_KANMANI_STATS.n,
            qParams:
              (specs?.trainableQuantumParams ?? 48) + (specs?.trainableReadoutParams ?? 36),
            qDepth: specs?.circuitDepth ?? DEFAULT_KANMANI_STATS.qDepth,
            qGates: specs?.numGates ?? DEFAULT_KANMANI_STATS.qGates,
            qLatencyMs: typeof lat === 'number' ? lat.toFixed(1) : DEFAULT_KANMANI_STATS.qLatencyMs,
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return stats;
}

