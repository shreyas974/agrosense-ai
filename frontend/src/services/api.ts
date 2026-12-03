import {
  MOCK_FIELDS_DASHBOARD,
  MOCK_OPERATIONS_OVERVIEW,
  mockAssistantQuery,
  mockPredictCrop,
  mockPredictDisease,
  mockPredictSoil,
  mockPredictYield,
} from '../data/mockData';
import {
  AssistantLanguage,
  AssistantResponse,
  CropPredictInput,
  CropPredictResult,
  DiseasePredictResult,
  FieldZone,
  FieldsDashboardResponse,
  OperationsOverviewResponse,
  ScheduleTask,
  SoilPredictInput,
  SoilPredictResult,
  WeatherSnapshot,
  YieldPredictInput,
  YieldPredictResult,
} from '../types/agro';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${API_BASE}${url}`, { ...init, signal: controller.signal });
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

export async function fetchFieldsDashboard(): Promise<{ data: FieldsDashboardResponse; online: boolean }> {
  try {
    const data = await requestJson<FieldsDashboardResponse>('/api/fields');
    return { data, online: true };
  } catch {
    return { data: structuredClone(MOCK_FIELDS_DASHBOARD), online: false };
  }
}

export async function fetchOperationsOverview(): Promise<{ data: OperationsOverviewResponse; online: boolean }> {
  try {
    const data = await requestJson<OperationsOverviewResponse>('/api/operations/overview');
    return { data, online: true };
  } catch {
    return { data: structuredClone(MOCK_OPERATIONS_OVERVIEW), online: false };
  }
}

export async function triggerFieldWateringApi(fieldId: string): Promise<{ field?: FieldZone; online: boolean }> {
  try {
    const res = await requestJson<{ field: FieldZone }>(`/api/fields/${fieldId}/water`, { method: 'POST' });
    return { field: res.field, online: true };
  } catch {
    return { online: false };
  }
}

export async function snoozeFieldAlertApi(fieldId: string, minutes = 120): Promise<{ field?: FieldZone; online: boolean }> {
  try {
    const res = await requestJson<{ field: FieldZone }>(`/api/fields/${fieldId}/alerts/snooze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minutes }),
    });
    return { field: res.field, online: true };
  } catch {
    return { online: false };
  }
}

export async function toggleTaskApi(taskId: string): Promise<{ task?: ScheduleTask; online: boolean }> {
  try {
    const res = await requestJson<{ task: ScheduleTask }>(`/api/operations/tasks/${taskId}/toggle`, {
      method: 'PATCH',
    });
    return { task: res.task, online: true };
  } catch {
    return { online: false };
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

export async function queryAssistantApi(params: {
  transcript: string;
  language: AssistantLanguage;
  fields: FieldZone[];
  weather: WeatherSnapshot;
}): Promise<{ result: AssistantResponse; online: boolean }> {
  try {
    const result = await requestJson<AssistantResponse>('/api/assistant/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: params.transcript,
        language: params.language,
      }),
    });
    return { result, online: true };
  } catch {
    return {
      result: mockAssistantQuery(params.transcript, params.language, params.fields, params.weather),
      online: false,
    };
  }
}
