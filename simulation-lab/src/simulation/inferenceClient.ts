/**
 * Bounded-timeout HTTP client for the local Python FastAPI inference service
 * (`services/inference`, default http://127.0.0.1:8000).
 *
 * Clearly separates live trained-model responses from offline synthetic fixture mode.
 */

import type { AgreementStatus, KanmaniLang, KanmaniVoice } from './kanmani';

export const DEFAULT_INFERENCE_URL =
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_INFERENCE_URL) ||
  'http://127.0.0.1:8000';

export interface InferenceHealth {
  schemaVersion: string;
  status: 'ok' | 'degraded';
  modelMode: 'trained-plantvillage' | 'fixture-unavailable';
  device: string;
  classicalModelVersion: string | null;
  quantumModelVersion: string | null;
  classes: string[];
  testCatalogCount: number;
  provenance: string;
  limitations: string[];
}

export interface PublicSample {
  sampleId: string;
  cropSpecies: string;
  width: number;
  height: number;
  provenance: string;
}

export interface LiveBranchPrediction {
  modelVersion: string;
  architecture: string;
  predictedClass: string;
  displayNameEn: string;
  displayNameKn: string;
  confidence: number;
  scoreCalibration: 'uncalibrated' | 'calibrated';
  probabilities: Record<string, number>;
  latencyMs: number;
}

export interface LivePredictionResponse {
  schemaVersion: string;
  requestId: string;
  observationId: string;
  plantId: string;
  sampleId: string | null;
  cropSpecies: string;
  modelMode: 'trained-plantvillage' | 'fixture-unavailable';
  modelVersion: string;
  predictedClass: string;
  displayNameEn: string;
  displayNameKn: string;
  confidence: number;
  scoreCalibration: 'uncalibrated' | 'calibrated';
  agreement: AgreementStatus;
  uncertaintyReason: string | null;
  classical: LiveBranchPrediction;
  quantum: LiveBranchPrediction;
  imageQuality: {
    width: number;
    height: number;
    rgbStd: number;
    sharpnessScore: number;
    passed: boolean;
    reason: string | null;
  };
  limitations: string[];
  provenance: string;
  latencyMs: number;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkInferenceHealth(baseUrl = DEFAULT_INFERENCE_URL): Promise<InferenceHealth | null> {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/health`, { method: 'GET' }, 2500);
    if (!res.ok) return null;
    return (await res.json()) as InferenceHealth;
  } catch {
    return null;
  }
}

export async function fetchPublicSamples(baseUrl = DEFAULT_INFERENCE_URL): Promise<PublicSample[]> {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/v1/samples`, { method: 'GET' }, 3000);
    if (!res.ok) return [];
    const data = (await res.json()) as { samples?: PublicSample[] };
    return data.samples ?? [];
  } catch {
    return [];
  }
}

export async function predictSampleById(
  sampleId: string,
  plantId: string,
  lang: KanmaniLang,
  voice: KanmaniVoice,
  baseUrl = DEFAULT_INFERENCE_URL
): Promise<LivePredictionResponse> {
  const res = await fetchWithTimeout(
    `${baseUrl}/v1/predict`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: '1.0',
        observationId: `obs-${plantId}-${Date.now()}`,
        plantId,
        sampleId,
        lang,
        voice,
      }),
    },
    10000
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Inference service returned ${res.status}: ${text}`);
  }
  return (await res.json()) as LivePredictionResponse;
}

export async function predictUploadedImage(
  file: File,
  plantId: string,
  lang: KanmaniLang,
  voice: KanmaniVoice,
  baseUrl = DEFAULT_INFERENCE_URL
): Promise<LivePredictionResponse> {
  const form = new FormData();
  form.append('image', file);
  form.append('observationId', `upload-${plantId}-${Date.now()}`);
  form.append('plantId', plantId);
  form.append('lang', lang);
  form.append('voice', voice);

  const res = await fetchWithTimeout(`${baseUrl}/v1/predict`, { method: 'POST', body: form }, 12000);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Inference service returned ${res.status}: ${text}`);
  }
  return (await res.json()) as LivePredictionResponse;
}

