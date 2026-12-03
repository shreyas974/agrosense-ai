import {
  AssistantLanguage,
  AssistantResponse,
  CropPredictInput,
  CropPredictResult,
  DiseasePredictResult,
  FieldZone,
  FieldsDashboardResponse,
  OperationsOverviewResponse,
  SoilPredictInput,
  SoilPredictResult,
  WeatherSnapshot,
  YieldPredictInput,
  YieldPredictResult,
} from '../types/agro';

export const MOCK_FIELDS_DASHBOARD: FieldsDashboardResponse = {
  weather: {
    location: 'North Valley Estate · Sector 4',
    tempC: 22,
    condition: 'Partly Cloudy',
    humidityPct: 64,
    windKmh: 11,
    precipChancePct: 18,
    et0MmDay: 4.2,
    uvIndex: 5,
  },
  fields: [
    {
      id: 'field-1',
      name: 'Field 1 · North Ridge',
      crop: 'Winter Wheat',
      variety: 'Triticum Hard Red',
      areaHa: 42.5,
      status: 'optimal',
      stressIndex: 18,
      soilMoistureKpa: 28,
      waterSupplyPct: 86,
      tempC: 21,
      soilPh: 6.6,
      ndvi: 0.84,
      irrigationActive: false,
      lastIrrigated: '05:30 AM Today',
      polygonPoints: '7,10 35,8 37,43 9,46',
      labelPos: { x: 22, y: 26 },
      alert: null,
    },
    {
      id: 'field-2',
      name: 'Field 2 · Suncrest Slope',
      crop: 'Hybrid Maize',
      variety: 'Pioneer P1197',
      areaHa: 58.0,
      status: 'critical',
      stressIndex: 79,
      soilMoistureKpa: 64,
      waterSupplyPct: 41,
      tempC: 25,
      soilPh: 5.7,
      ndvi: 0.56,
      irrigationActive: false,
      lastIrrigated: '2 days ago',
      polygonPoints: '38,8 68,11 66,46 39,43',
      labelPos: { x: 52, y: 27 },
      alert: {
        id: 'alert-f2',
        title: 'Severe Moisture Deficit & Acidic Drift',
        severity: 'high',
        message: 'Root-zone tension reached 64 kPa. Immediate drip cycle (18 mm) advised before afternoon heat peak.',
        category: 'moisture',
        snoozedUntil: null,
      },
    },
    {
      id: 'field-3',
      name: 'Field 3 · East Terrace',
      crop: 'Soybean',
      variety: 'Asgrow AG38X8',
      areaHa: 36.2,
      status: 'moderate',
      stressIndex: 47,
      soilMoistureKpa: 43,
      waterSupplyPct: 68,
      tempC: 23,
      soilPh: 6.2,
      ndvi: 0.71,
      irrigationActive: false,
      lastIrrigated: 'Yesterday · 06:15 PM',
      polygonPoints: '71,12 93,15 91,49 69,46',
      labelPos: { x: 81, y: 30 },
      alert: {
        id: 'alert-f3',
        title: 'Early Canopy Leaf Spot Watch',
        severity: 'medium',
        message: 'Drone multispectral pass flagged mild chlorosis along eastern boundary row.',
        category: 'health',
        snoozedUntil: null,
      },
    },
    {
      id: 'field-4',
      name: 'Field 4 · Riverbend Loam',
      crop: 'Heirloom Tomato',
      variety: 'Roma VF-92',
      areaHa: 24.8,
      status: 'optimal',
      stressIndex: 22,
      soilMoistureKpa: 24,
      waterSupplyPct: 91,
      tempC: 22,
      soilPh: 6.5,
      ndvi: 0.87,
      irrigationActive: true,
      lastIrrigated: 'Active Now · Zone B',
      polygonPoints: '9,50 37,47 39,87 11,89',
      labelPos: { x: 24, y: 68 },
      alert: null,
    },
    {
      id: 'field-5',
      name: 'Field 5 · South Basin',
      crop: 'Alfalfa Forage',
      variety: 'Vernal Gold',
      areaHa: 49.4,
      status: 'moderate',
      stressIndex: 54,
      soilMoistureKpa: 49,
      waterSupplyPct: 59,
      tempC: 24,
      soilPh: 5.5,
      ndvi: 0.67,
      irrigationActive: false,
      lastIrrigated: 'Yesterday · 09:00 AM',
      polygonPoints: '40,47 66,50 64,88 41,87',
      labelPos: { x: 53, y: 68 },
      alert: {
        id: 'alert-f5',
        title: 'Low Soil pH Detected (5.5)',
        severity: 'medium',
        message: 'Nutrient lockup risk for phosphorus uptake. Schedule agricultural lime application at 1.2 t/ha.',
        category: 'ph',
        snoozedUntil: null,
      },
    },
    {
      id: 'field-6',
      name: 'Field 6 · West Orchard',
      crop: 'Winter Wheat',
      variety: 'Syngenta SY Monument',
      areaHa: 31.1,
      status: 'optimal',
      stressIndex: 14,
      soilMoistureKpa: 26,
      waterSupplyPct: 88,
      tempC: 21,
      soilPh: 6.8,
      ndvi: 0.89,
      irrigationActive: false,
      lastIrrigated: '04:45 AM Today',
      polygonPoints: '69,50 91,53 89,89 67,88',
      labelPos: { x: 79, y: 70 },
      alert: null,
    },
  ],
  cropDistribution: [
    { crop: 'Winter Wheat', areaHa: 73.6, sharePct: 30, color: '#22C55E' },
    { crop: 'Hybrid Maize', areaHa: 58.0, sharePct: 24, color: '#84CC16' },
    { crop: 'Alfalfa Forage', areaHa: 49.4, sharePct: 20, color: '#10B981' },
    { crop: 'Soybean', areaHa: 36.2, sharePct: 15, color: '#F59E0B' },
    { crop: 'Heirloom Tomato', areaHa: 24.8, sharePct: 11, color: '#38BDF8' },
  ],
  visionInsights: [
    {
      id: 'vis-1',
      fieldId: 'field-3',
      fieldName: 'Field 3 · East Terrace',
      crop: 'Soybean',
      diagnosis: 'Early Frogeye Leaf Spot',
      confidencePct: 93.4,
      severity: 'moderate',
      detectedAt: '24 mins ago',
      recommendedAction: 'Apply Azoxystrobin foliar spray at 0.4 L/ha within 48 hours.',
    },
    {
      id: 'vis-2',
      fieldId: 'field-2',
      fieldName: 'Field 2 · Suncrest Slope',
      crop: 'Hybrid Maize',
      diagnosis: 'Thermal Wilting & N-Deficiency',
      confidencePct: 89.8,
      severity: 'high',
      detectedAt: '1 hr ago',
      recommendedAction: 'Trigger irrigation immediately and schedule side-dress UAN fertigation.',
    },
  ],
  tasks: [
    {
      id: 'task-1',
      title: 'Pulse Drip Irrigation · Field 2 (18 mm)',
      category: 'Irrigation',
      fieldId: 'field-2',
      timeWindow: '08:00 – 09:30',
      completed: false,
    },
    {
      id: 'task-2',
      title: 'Targeted Fungicide Mist · East Terrace',
      category: 'Pesticide',
      fieldId: 'field-3',
      timeWindow: '10:30 – 12:00',
      completed: false,
    },
    {
      id: 'task-3',
      title: 'Composite NPK & pH Core Sample · Field 5',
      category: 'Soil Analysis',
      fieldId: 'field-5',
      timeWindow: '14:00 – 15:15',
      completed: true,
    },
    {
      id: 'task-4',
      title: 'Greenhouse Block B Canopy Pruning',
      category: 'Harvest',
      fieldId: 'field-4',
      timeWindow: '16:30 – 17:45',
      completed: false,
    },
  ],
  summary: {
    totalAreaHa: 242.0,
    avgStressIndex: 39,
    avgMoistureKpa: 39,
    activeAlertsCount: 3,
    aiSummary:
      'Field 2 (Hybrid Maize) shows elevated moisture tension (64 kPa). Triggering a 18 mm drip cycle and inspecting East Terrace Soybean canopy will protect projected estate yield by +6.4%.',
  },
};

export const MOCK_OPERATIONS_OVERVIEW: OperationsOverviewResponse = {
  harvestCompletionPct: 86,
  greenhousePlots: [
    {
      id: 'gh-1',
      code: 'GH-A1',
      name: 'Hydroponic Bay A1',
      crop: 'Cherry Tomato',
      stage: 'Fruiting · Week 9',
      healthPct: 94,
      tempC: 23.4,
      humidityPct: 68,
      moisturePct: 79,
      status: 'optimal',
      gridPos: { col: 1, row: 1 },
    },
    {
      id: 'gh-2',
      code: 'GH-A2',
      name: 'Climate Bay A2',
      crop: 'Sweet Bell Pepper',
      stage: 'Flowering · Week 6',
      healthPct: 72,
      tempC: 26.8,
      humidityPct: 54,
      moisturePct: 52,
      status: 'moderate',
      gridPos: { col: 2, row: 1 },
    },
    {
      id: 'gh-3',
      code: 'GH-B1',
      name: 'Nursery Dome B1',
      crop: 'English Cucumber',
      stage: 'Harvest Peak',
      healthPct: 91,
      tempC: 22.1,
      humidityPct: 74,
      moisturePct: 82,
      status: 'optimal',
      gridPos: { col: 1, row: 2 },
    },
    {
      id: 'gh-4',
      code: 'GH-B2',
      name: 'Substrate Wing B2',
      crop: 'Strawberry Albion',
      stage: 'Ripening · Week 11',
      healthPct: 58,
      tempC: 25.5,
      humidityPct: 81,
      moisturePct: 44,
      status: 'critical',
      gridPos: { col: 2, row: 2 },
    },
  ],
  criticalAlerts: [
    {
      id: 'alert-f2',
      fieldId: 'field-2',
      fieldName: 'Field 2 · Suncrest Slope',
      category: 'moisture',
      title: 'Severe Moisture Deficit (64 kPa)',
      severity: 'high',
      message: 'Root-zone tension critical. Start 18 mm drip irrigation immediately.',
    },
    {
      id: 'alert-f3',
      fieldId: 'field-3',
      fieldName: 'Field 3 · East Terrace',
      category: 'health',
      title: 'Early Canopy Leaf Spot Watch',
      severity: 'medium',
      message: 'Drone pass detected early fungal spotting along eastern rows.',
    },
    {
      id: 'alert-f5',
      fieldId: 'field-5',
      fieldName: 'Field 5 · South Basin',
      category: 'ph',
      title: 'Low Soil pH Detected (5.5)',
      severity: 'medium',
      message: 'Schedule 1.2 t/ha agricultural lime to prevent phosphorus lockup.',
    },
  ],
  resourceSeries: [
    { day: 'Nov 20', waterLitersK: 42, fertilizerKg: 145, targetKg: 150 },
    { day: 'Nov 22', waterLitersK: 39, fertilizerKg: 138, targetKg: 150 },
    { day: 'Nov 24', waterLitersK: 48, fertilizerKg: 162, targetKg: 155 },
    { day: 'Nov 26', waterLitersK: 44, fertilizerKg: 151, targetKg: 155 },
    { day: 'Nov 28', waterLitersK: 37, fertilizerKg: 129, targetKg: 145 },
    { day: 'Nov 30', waterLitersK: 41, fertilizerKg: 140, targetKg: 145 },
    { day: 'Dec 02', waterLitersK: 45, fertilizerKg: 154, targetKg: 150 },
    { day: 'Dec 03', waterLitersK: 38, fertilizerKg: 134, targetKg: 145 },
  ],
  harvestProgress: [
    {
      id: 'hrv-1',
      batchCode: 'B-2041',
      plotName: 'Hydroponic Bay A1',
      crop: 'Cherry Tomato',
      targetKg: 1850,
      harvestedKg: 1720,
      progressPct: 93,
      grade: 'Grade A+',
      status: 'In Progress',
    },
    {
      id: 'hrv-2',
      batchCode: 'B-2042',
      plotName: 'Nursery Dome B1',
      crop: 'English Cucumber',
      targetKg: 2400,
      harvestedKg: 2400,
      progressPct: 100,
      grade: 'Grade A+',
      status: 'Completed',
    },
    {
      id: 'hrv-3',
      batchCode: 'B-2043',
      plotName: 'Riverbend Loam · F4',
      crop: 'Heirloom Tomato',
      targetKg: 4200,
      harvestedKg: 3440,
      progressPct: 82,
      grade: 'Grade A',
      status: 'In Progress',
    },
    {
      id: 'hrv-4',
      batchCode: 'B-2044',
      plotName: 'Substrate Wing B2',
      crop: 'Strawberry Albion',
      targetKg: 960,
      harvestedKg: 662,
      progressPct: 69,
      grade: 'Grade B',
      status: 'In Progress',
    },
  ],
  tasks: MOCK_FIELDS_DASHBOARD.tasks,
};

function rangeScore(val: number, [min, max]: [number, number], scale: number): number {
  if (val >= min && val <= max) {
    const center = (min + max) / 2;
    const halfSpan = Math.max(1, (max - min) / 2);
    return 100 - (Math.abs(val - center) / halfSpan) * 10;
  }
  const dist = val < min ? min - val : val - max;
  return Math.max(12, 90 - (dist / scale) * 100);
}

export function mockPredictCrop(input: CropPredictInput): CropPredictResult {
  const profiles = [
    { name: 'Winter Wheat', n: [70, 110] as [number, number], p: [35, 60] as [number, number], k: [35, 55] as [number, number], temp: [12, 24] as [number, number], humidity: [45, 70] as [number, number], ph: [6.0, 7.2] as [number, number], rainfall: [45, 110] as [number, number], season: 'Rabi / Cool Season', waterNeed: 'Moderate (450–650 mm)' },
    { name: 'Hybrid Maize', n: [90, 140] as [number, number], p: [40, 70] as [number, number], k: [30, 60] as [number, number], temp: [20, 32] as [number, number], humidity: [55, 80] as [number, number], ph: [5.8, 7.0] as [number, number], rainfall: [60, 140] as [number, number], season: 'Kharif / Warm Season', waterNeed: 'High (550–800 mm)' },
    { name: 'Soybean', n: [25, 60] as [number, number], p: [45, 75] as [number, number], k: [40, 70] as [number, number], temp: [20, 30] as [number, number], humidity: [55, 80] as [number, number], ph: [6.0, 6.9] as [number, number], rainfall: [70, 150] as [number, number], season: 'Warm / Nitrogen-Fixing', waterNeed: 'Moderate (450–700 mm)' },
    { name: 'Heirloom Tomato', n: [85, 130] as [number, number], p: [50, 85] as [number, number], k: [60, 110] as [number, number], temp: [18, 28] as [number, number], humidity: [55, 78] as [number, number], ph: [6.0, 6.8] as [number, number], rainfall: [50, 115] as [number, number], season: 'Protected / Spring-Summer', waterNeed: 'Precision Drip (400–600 mm)' },
    { name: 'Paddy Rice', n: [80, 120] as [number, number], p: [35, 60] as [number, number], k: [35, 55] as [number, number], temp: [22, 34] as [number, number], humidity: [75, 95] as [number, number], ph: [5.5, 6.8] as [number, number], rainfall: [160, 280] as [number, number], season: 'Monsoon / Irrigated', waterNeed: 'Very High (1100+ mm)' },
  ];

  const scored = profiles
    .map((p) => ({
      crop: p.name,
      confidencePct: Number(
        Math.min(
          98.6,
          Math.max(
            38,
            rangeScore(input.nitrogen, p.n, 90) * 0.16 +
              rangeScore(input.phosphorus, p.p, 60) * 0.14 +
              rangeScore(input.potassium, p.k, 70) * 0.14 +
              rangeScore(input.temperature, p.temp, 18) * 0.16 +
              rangeScore(input.humidity, p.humidity, 45) * 0.12 +
              rangeScore(input.ph, p.ph, 2.5) * 0.14 +
              rangeScore(input.rainfall, p.rainfall, 160) * 0.14
          )
        ).toFixed(1)
      ),
      season: p.season,
      waterNeed: p.waterNeed,
      idealPh: `${p.ph[0]} – ${p.ph[1]}`,
    }))
    .sort((a, b) => b.confidencePct - a.confidencePct);

  return {
    recommendedCrop: scored[0].crop,
    confidencePct: scored[0].confidencePct,
    season: scored[0].season,
    waterNeed: scored[0].waterNeed,
    alternatives: scored.slice(1, 4),
    agronomicNotes: [
      `Soil pH (${input.ph}) evaluated against ${scored[0].crop} ideal window (${scored[0].idealPh}).`,
      input.nitrogen < 60
        ? 'Basal Nitrogen is slightly low; split-apply UAN during early vegetative growth.'
        : 'Nitrogen supply supports strong early canopy vigor.',
    ],
    modelVersion: 'AgroCrop-RF v2.4 (Local Fallback)',
  };
}

export function mockPredictDisease(hint: string): DiseasePredictResult {
  const lower = hint.toLowerCase();
  if (lower.includes('healthy')) {
    return {
      diagnosis: 'Healthy Leaf Tissue — No Pathogen Detected',
      detectedCrop: 'Winter Wheat / Multi-Crop',
      confidencePct: 97.6,
      severity: 'Low',
      affectedAreaPct: 0,
      symptoms: 'Uniform chlorophyll density and zero necrotic lesions.',
      treatmentProtocol: ['Maintain current fertigation cadence.', 'Continue weekly NDVI scouting.'],
      modelVersion: 'AgroVision-ConvNeXt v3.1 (Local Fallback)',
    };
  }
  if (lower.includes('corn') || lower.includes('maize')) {
    return {
      diagnosis: 'Northern Corn Leaf Blight (Exserohilum turcicum)',
      detectedCrop: 'Hybrid Maize',
      confidencePct: 91.8,
      severity: 'High',
      affectedAreaPct: 37,
      symptoms: 'Elongated tan cigar-shaped necrotic lesions parallel to leaf margins.',
      treatmentProtocol: [
        'Schedule strobilurin + triazole foliar spray across affected rows.',
        'Monitor ear-leaf progression via drone RGB pass every 72 hours.',
      ],
      modelVersion: 'AgroVision-ConvNeXt v3.1 (Local Fallback)',
    };
  }
  return {
    diagnosis: 'Tomato Early Blight (Alternaria solani)',
    detectedCrop: 'Heirloom Tomato',
    confidencePct: 94.2,
    severity: 'Moderate',
    affectedAreaPct: 24,
    symptoms: 'Concentric brown bullseye rings with chlorotic halo on mature lower foliage.',
    treatmentProtocol: [
      'Prune infected lower leaves and sanitize tools between rows.',
      'Apply Copper Oxychloride fungicide on a 7-day protective interval.',
      'Switch to morning root-zone drip irrigation to keep canopy dry overnight.',
    ],
    modelVersion: 'AgroVision-ConvNeXt v3.1 (Local Fallback)',
  };
}

export function mockPredictSoil(input: SoilPredictInput): SoilPredictResult {
  const phScore = rangeScore(input.ph, [6.2, 6.9], 2.2);
  const nScore = rangeScore(input.nitrogen, [75, 120], 80);
  const pScore = rangeScore(input.phosphorus, [40, 70], 50);
  const kScore = rangeScore(input.potassium, [40, 75], 60);
  const ocScore = rangeScore(input.organicCarbon, [1.2, 2.5], 1.5);
  const mScore = rangeScore(input.moistureKpa, [20, 38], 35);
  const ecScore = rangeScore(input.ec, [0.4, 1.4], 1.8);

  const soilHealthIndex = Math.round(
    phScore * 0.2 + nScore * 0.16 + pScore * 0.14 + kScore * 0.14 + ocScore * 0.14 + mScore * 0.12 + ecScore * 0.1
  );

  return {
    soilHealthIndex,
    fertilityGrade: soilHealthIndex >= 82 ? 'Prime Fertility (A)' : soilHealthIndex >= 65 ? 'Balanced (B)' : 'Remediation Needed (C)',
    nutrientBalance: {
      nitrogenScore: Math.round(nScore),
      phosphorusScore: Math.round(pScore),
      potassiumScore: Math.round(kScore),
      phScore: Math.round(phScore),
    },
    amendments: [
      input.ph < 6.0 ? 'Apply 1.1 t/ha calcitic lime to buffer acidic root zone.' : 'Soil pH is well buffered for macro-nutrient uptake.',
      input.moistureKpa > 45 ? 'High moisture tension detected; run 16 mm drip cycle.' : 'Soil moisture tension sits inside optimal root range.',
    ],
    modelVersion: 'AgroSoil-Net v1.9 (Local Fallback)',
  };
}

export function mockPredictYield(input: YieldPredictInput): YieldPredictResult {
  const baseMap: Record<string, { base: number; price: number }> = {
    'Winter Wheat': { base: 6.4, price: 265 },
    'Hybrid Maize': { base: 10.8, price: 215 },
    Soybean: { base: 3.9, price: 460 },
    'Heirloom Tomato': { base: 54.0, price: 620 },
    'Alfalfa Forage': { base: 12.2, price: 195 },
  };
  const ref = baseMap[input.crop] ?? baseMap['Winter Wheat'];
  const rainFactor = Math.min(1.14, Math.max(0.72, 0.8 + (input.rainfallMm / 120) * 0.25));
  const fertFactor = Math.min(1.18, Math.max(0.75, 0.78 + (input.fertilizerKgHa / 180) * 0.3));
  const irrFactor = 0.82 + (input.irrigationCoveragePct / 100) * 0.26;
  const yieldPerHa = Number((ref.base * rainFactor * fertFactor * irrFactor).toFixed(2));
  const totalTonnes = Number((yieldPerHa * input.areaHa).toFixed(1));

  return {
    crop: input.crop,
    predictedYieldTonHa: yieldPerHa,
    totalProductionTonnes: totalTonnes,
    confidenceInterval: `${(yieldPerHa * 0.93).toFixed(2)} – ${(yieldPerHa * 1.07).toFixed(2)} t/ha`,
    estimatedRevenueUsd: Math.round(totalTonnes * ref.price),
    drivers: [
      { factor: 'Irrigation Coverage', impactPct: Math.round((irrFactor - 0.82) * 120) },
      { factor: 'Nitrogen & NPK Input', impactPct: Math.round((fertFactor - 0.75) * 100) },
      { factor: 'Seasonal Precipitation', impactPct: Math.round((rainFactor - 0.72) * 100) },
    ],
    modelVersion: 'AgroYield-XGB v2.8 (Local Fallback)',
  };
}

export function mockAssistantQuery(
  rawTranscript: string,
  language: AssistantLanguage,
  fields: FieldZone[],
  weather: WeatherSnapshot
): AssistantResponse {
  const lower = rawTranscript.trim().toLowerCase();
  const fieldMatch = lower.match(/(?:field|ಕ್ಷೇತ್ರ|खेत)\s*#?\s*([1-6])/i) ?? lower.match(/\b([1-6])\b/);
  const fieldNum = fieldMatch ? Number(fieldMatch[1]) : null;

  const isWaterIntent =
    /(water|irrigate|drip|valve|turn on irrigation|ನೀರು|ನೀರಾವರಿ|पानी|सिंचाई)/i.test(lower);
  const isDiseaseIntent =
    /(disease|leaf|scan|blight|pest|spot|fungus|ರೋಗ|ಎಲೆ|ಕೀಟ|रोग|पत्ती|कीट|बीमारी)/i.test(lower);
  const isWeatherIntent =
    /(weather|rain|temp|humidity|wind|forecast|ಹವಾಮಾನ|ಮಳೆ|ಬಿಸಿಲು|मौसम|बारिश|तापमान)/i.test(lower);
  const isGreenhouseIntent =
    /(greenhouse|operations|harvest|bay|plot|ಹಸಿರುಮನೆ|ಕೊಯ್ಲು|ग्रीनहाउस|कटाई)/i.test(lower);

  if (isWaterIntent && !lower.includes('do i need')) {
    const target =
      (fieldNum ? fields.find((f) => f.id === `field-${fieldNum}`) : undefined) ??
      fields.find((f) => f.status === 'critical') ??
      fields[1];
    const replies: Record<AssistantLanguage, string> = {
      en: `Starting automated 18 mm pulse drip irrigation on ${target.name} (${target.crop}). Moisture tension was ${target.soilMoistureKpa} kPa and is now recovering.`,
      kn: `${target.name} (${target.crop}) ಕ್ಷೇತ್ರಕ್ಕೆ ಸ್ವಯಂಚಾಲಿತ 18 mm ಹನಿ ನೀರಾವರಿ ಪ್ರಾರಂಭಿಸಲಾಗಿದೆ.`,
      hi: `${target.name} (${target.crop}) में 18 mm स्वचालित ड्रिप सिंचाई शुरू कर दी गई है।`,
    };
    return {
      replyText: replies[language],
      speechText: replies[language],
      intent: 'trigger_irrigation',
      language,
      action: { type: 'WATER_FIELD', fieldId: target.id },
      quickFollowUps: ['Check Field 3 moisture', "Today's weather advice"],
    };
  }

  if (fieldNum || /(moisture|tension|need to water|ತೇವಾಂಶ|नमी)/i.test(lower)) {
    const target = fields.find((f) => f.id === `field-${fieldNum ?? 3}`) ?? fields[2];
    const needsWater = target.soilMoistureKpa >= 45;
    const replies: Record<AssistantLanguage, string> = {
      en: `${target.name} (${target.crop}) has soil moisture tension of ${target.soilMoistureKpa} kPa, water supply at ${target.waterSupplyPct}%, soil pH ${target.soilPh}, and Crop Stress Index ${target.stressIndex}/100. ${
        needsWater ? 'Irrigation is recommended today.' : 'Moisture is healthy; no immediate watering needed.'
      }`,
      kn: `${target.name} (${target.crop}) ಮಣ್ಣಿನ ತೇವಾಂಶ ${target.soilMoistureKpa} kPa, ನೀರಿನ ಪೂರೈಕೆ ${target.waterSupplyPct}%, ಒತ್ತಡ ಸೂಚ್ಯಂಕ ${target.stressIndex}/100.`,
      hi: `${target.name} (${target.crop}) की नमी ${target.soilMoistureKpa} kPa, पानी की आपूर्ति ${target.waterSupplyPct}%, और तनाव सूचकांक ${target.stressIndex}/100 है।`,
    };
    return {
      replyText: replies[language],
      speechText: replies[language],
      intent: 'inspect_field',
      language,
      action: { type: 'SELECT_FIELD', fieldId: target.id, path: '/dashboard' },
      quickFollowUps: [`Turn on irrigation for Field ${fieldNum ?? 3}`, 'Open disease scanner'],
    };
  }

  if (isDiseaseIntent) {
    const replies: Record<AssistantLanguage, string> = {
      en: 'Opening the Leaf Vision AI Disease Scanner. Upload a leaf photo or run a crop preset for instant pathology diagnosis and treatment steps.',
      kn: 'ಎಲೆ ರೋಗ ಗುರುತಿಸುವ AI ಸ್ಕ್ಯಾನರ್ ತೆರೆಯಲಾಗುತ್ತಿದೆ.',
      hi: 'पत्ती रोग पहचान AI स्कैनर खोला जा रहा है।',
    };
    return {
      replyText: replies[language],
      speechText: replies[language],
      intent: 'open_disease_scanner',
      language,
      action: { type: 'OPEN_DRAWER', tab: 'disease' },
      quickFollowUps: ['How are my crops today?', "Today's weather advice"],
    };
  }

  if (isWeatherIntent) {
    const replies: Record<AssistantLanguage, string> = {
      en: `Current weather is ${weather.tempC}°C and ${weather.condition}, with ${weather.humidityPct}% humidity, ${weather.windKmh} km/h wind, and ${weather.precipChancePct}% rain chance. Ideal window for morning foliar spraying.`,
      kn: `ಪ್ರಸ್ತುತ ಹವಾಮಾನ ${weather.tempC}°C, ತೇವಾಂಶ ${weather.humidityPct}%, ಮಳೆಯ ಸಾಧ್ಯತೆ ${weather.precipChancePct}% ಇದೆ.`,
      hi: `वर्तमान मौसम ${weather.tempC}°C, नमी ${weather.humidityPct}% और बारिश की संभावना ${weather.precipChancePct}% है।`,
    };
    return {
      replyText: replies[language],
      speechText: replies[language],
      intent: 'weather_advice',
      language,
      action: { type: 'NONE' },
      quickFollowUps: ['Check Field 2 moisture', 'Turn on irrigation'],
    };
  }

  if (isGreenhouseIntent) {
    const replies: Record<AssistantLanguage, string> = {
      en: 'Opening Greenhouse & Bento Operations. Harvest completion is at 86% across active bays.',
      kn: 'ಹಸಿರುಮನೆ ಕಾರ್ಯಾಚರಣೆ ವಿಭಾಗ ತೆರೆಯಲಾಗುತ್ತಿದೆ. ಕೊಯ್ಲು ಪ್ರಗತಿ 86% ಆಗಿದೆ.',
      hi: 'ग्रीनहाउस संचालन डैशबोर्ड खोला जा रहा है। कटाई प्रगति 86% है।',
    };
    return {
      replyText: replies[language],
      speechText: replies[language],
      intent: 'navigate_operations',
      language,
      action: { type: 'NAVIGATE', path: '/operations' },
      quickFollowUps: ['How are my crops today?'],
    };
  }

  const criticalCount = fields.filter((f) => f.status === 'critical').length;
  const avgStress = Math.round(fields.reduce((s, f) => s + f.stressIndex, 0) / fields.length);
  const replies: Record<AssistantLanguage, string> = {
    en: `Namaste! Across your 242 hectares, 3 fields are optimal and ${criticalCount} field (Field 2 Hybrid Maize) needs immediate irrigation. Average Crop Stress Index is ${avgStress}/100.`,
    kn: `ನಮಸ್ಕಾರ! ನಿಮ್ಮ 242 ಹೆಕ್ಟೇರ್ ಜಮೀನಿನಲ್ಲಿ 3 ಕ್ಷೇತ್ರಗಳು ಉತ್ತಮವಾಗಿವೆ ಮತ್ತು ಕ್ಷೇತ್ರ 2ಕ್ಕೆ ನೀರಾವರಿ ಅಗತ್ಯವಿದೆ. ಸರಾಸರಿ ಒತ್ತಡ ${avgStress}/100.`,
    hi: `नमस्ते! आपकी 242 हेक्टेयर भूमि में 3 खेत स्वस्थ हैं और खेत 2 को तुरंत सिंचाई की जरूरत है। औसत तनाव ${avgStress}/100 है।`,
  };
  return {
    replyText: replies[language],
    speechText: replies[language],
    intent: 'daily_crop_summary',
    language,
    action: { type: 'SELECT_FIELD', fieldId: 'field-2', path: '/dashboard' },
    quickFollowUps: ['Turn on irrigation', 'Do I need to water Field 3?', 'Scan leaf for disease'],
  };
}
