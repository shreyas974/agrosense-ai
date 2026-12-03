import { apiFetch } from '../lib/apiFetch';
import {
  mockPredictCrop,
  mockPredictDisease,
  mockPredictSoil,
  mockPredictYield,
} from '../data/mockData';
import {
  CropPredictInput,
  CropPredictResult,
  DiseasePredictResult,
  SoilPredictInput,
  SoilPredictResult,
  YieldPredictInput,
  YieldPredictResult,
} from '../types/agro';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await apiFetch(`${API_BASE}${url}`, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    await requestJson('/api/health');
    return true;
  } catch {
    return false;
  }
}

export async function predictCropApi(input: CropPredictInput): Promise<{ result: CropPredictResult; online: boolean }> {
  try {
    const result = await requestJson<CropPredictResult>('/api/predict/crop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return { result, online: true };
  } catch {
    return { result: mockPredictCrop(input), online: false };
  }
}

export async function predictDiseaseApi(params: {
  file?: File | null;
  presetId?: string;
}): Promise<{ result: DiseasePredictResult; online: boolean }> {
  try {
    const formData = new FormData();
    if (params.file) formData.append('file', params.file);
    if (params.presetId) formData.append('presetId', params.presetId);
    const result = await requestJson<DiseasePredictResult>('/api/predict/disease', {
      method: 'POST',
      body: formData,
    });
    return { result, online: true };
  } catch {
    return {
      result: mockPredictDisease(`${params.presetId ?? ''} ${params.file?.name ?? ''}`),
      online: false,
    };
  }
}

export async function predictSoilApi(input: SoilPredictInput): Promise<{ result: SoilPredictResult; online: boolean }> {
  try {
    const result = await requestJson<SoilPredictResult>('/api/predict/soil', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return { result, online: true };
  } catch {
    return { result: mockPredictSoil(input), online: false };
  }
}

export async function predictYieldApi(input: YieldPredictInput): Promise<{ result: YieldPredictResult; online: boolean }> {
  try {
    const result = await requestJson<YieldPredictResult>('/api/predict/yield', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return { result, online: true };
  } catch {
    return { result: mockPredictYield(input), online: false };
  }
}
