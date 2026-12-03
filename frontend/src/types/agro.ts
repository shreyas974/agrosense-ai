export type ThemeMode = 'dark' | 'light';
export type StressStatus = 'optimal' | 'moderate' | 'critical';
export type PredictionTab = 'crop' | 'disease' | 'soil' | 'yield';
export type AssistantLanguage = 'en' | 'kn' | 'hi';
export type AvatarVoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface AssistantAction {
  type: 'NONE' | 'SELECT_FIELD' | 'WATER_FIELD' | 'OPEN_DRAWER' | 'NAVIGATE';
  fieldId?: string;
  tab?: PredictionTab;
  path?: string;
}

export interface AssistantResponse {
  replyText: string;
  speechText: string;
  intent: string;
  language: AssistantLanguage;
  action: AssistantAction;
  quickFollowUps: string[];
}

export interface FieldAlert {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
  category: 'moisture' | 'ph' | 'health' | 'pest';
  snoozedUntil: string | null;
}

export interface FieldZone {
  id: string;
  name: string;
  crop: string;
  variety: string;
  areaHa: number;
  status: StressStatus;
  stressIndex: number;
  soilMoistureKpa: number;
  waterSupplyPct: number;
  tempC: number;
  soilPh: number;
  ndvi: number;
  irrigationActive: boolean;
  lastIrrigated: string;
  polygonPoints: string;
  labelPos: { x: number; y: number };
  alert: FieldAlert | null;
}

export interface WeatherSnapshot {
  location: string;
  tempC: number;
  condition: string;
  humidityPct: number;
  windKmh: number;
  precipChancePct: number;
  et0MmDay: number;
  uvIndex: number;
}

export interface ScheduleTask {
  id: string;
  title: string;
  category: 'Irrigation' | 'Pesticide' | 'Soil Analysis' | 'Harvest';
  fieldId: string;
  timeWindow: string;
  completed: boolean;
}

export interface CropDistributionItem {
  crop: string;
  areaHa: number;
  sharePct: number;
  color: string;
}

export interface VisionInsight {
  id: string;
  fieldId: string;
  fieldName: string;
  crop: string;
  diagnosis: string;
  confidencePct: number;
  severity: 'low' | 'moderate' | 'high';
  detectedAt: string;
  recommendedAction: string;
}

export interface FieldsDashboardResponse {
  fields: FieldZone[];
  weather: WeatherSnapshot;
  cropDistribution: CropDistributionItem[];
  visionInsights: VisionInsight[];
  tasks: ScheduleTask[];
  summary: {
    totalAreaHa: number;
    avgStressIndex: number;
    avgMoistureKpa: number;
    activeAlertsCount: number;
    aiSummary: string;
  };
}

export interface GreenhousePlot {
  id: string;
  code: string;
  name: string;
  crop: string;
  stage: string;
  healthPct: number;
  tempC: number;
  humidityPct: number;
  moisturePct: number;
  status: StressStatus;
  gridPos: { col: number; row: number };
}

export interface CriticalAlertItem {
  id: string;
  fieldId: string;
  fieldName: string;
  category: 'moisture' | 'ph' | 'health' | 'pest';
  title: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
}

export interface ResourceSeriesPoint {
  day: string;
  waterLitersK: number;
  fertilizerKg: number;
  targetKg: number;
}

export interface HarvestProgressRow {
  id: string;
  batchCode: string;
  plotName: string;
  crop: string;
  targetKg: number;
  harvestedKg: number;
  progressPct: number;
  grade: 'Grade A' | 'Grade A+' | 'Grade B';
  status: 'Completed' | 'In Progress' | 'Scheduled';
}

export interface OperationsOverviewResponse {
  harvestCompletionPct: number;
  greenhousePlots: GreenhousePlot[];
  criticalAlerts: CriticalAlertItem[];
  resourceSeries: ResourceSeriesPoint[];
  harvestProgress: HarvestProgressRow[];
  tasks: ScheduleTask[];
}

export interface CropPredictInput {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
}

export interface CropPredictResult {
  recommendedCrop: string;
  confidencePct: number;
  season: string;
  waterNeed: string;
  alternatives: Array<{
    crop: string;
    confidencePct: number;
    season: string;
    waterNeed: string;
    idealPh: string;
  }>;
  agronomicNotes: string[];
  modelVersion: string;
}

export interface DiseasePredictResult {
  diagnosis: string;
  detectedCrop: string;
  confidencePct: number;
  severity: 'Low' | 'Moderate' | 'High';
  affectedAreaPct: number;
  symptoms: string;
  treatmentProtocol: string[];
  modelVersion: string;
}

export interface SoilPredictInput {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  organicCarbon: number;
  moistureKpa: number;
  ec: number;
}

export interface SoilPredictResult {
  soilHealthIndex: number;
  fertilityGrade: string;
  nutrientBalance: {
    nitrogenScore: number;
    phosphorusScore: number;
    potassiumScore: number;
    phScore: number;
  };
  amendments: string[];
  modelVersion: string;
}

export interface YieldPredictInput {
  crop: string;
  areaHa: number;
  rainfallMm: number;
  fertilizerKgHa: number;
  avgTempC: number;
  irrigationCoveragePct: number;
}

export interface YieldPredictResult {
  crop: string;
  predictedYieldTonHa: number;
  totalProductionTonnes: number;
  confidenceInterval: string;
  estimatedRevenueUsd: number;
  drivers: Array<{ factor: string; impactPct: number }>;
  modelVersion: string;
}
