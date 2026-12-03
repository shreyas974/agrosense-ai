import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Leaf,
  Loader2,
  ScanLine,
  Sprout,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';
import {
  predictCropApi,
  predictDiseaseApi,
  predictSoilApi,
  predictYieldApi,
} from '../services/api';
import {
  CropPredictResult,
  DiseasePredictResult,
  PredictionTab,
  SoilPredictResult,
  YieldPredictResult,
} from '../types/agro';

interface PredictionSuiteProps {
  initialTab?: PredictionTab;
  compact?: boolean;
}

const LEAF_PRESETS = [
  {
    id: 'early_blight_tomato',
    label: 'Tomato · Early Blight',
    subtitle: 'Concentric dark lesions',
    color: 'from-emerald-900/70 via-amber-800/40 to-amber-950/70',
    spotColor: '#92400E',
  },
  {
    id: 'northern_corn_blight',
    label: 'Maize · Northern Blight',
    subtitle: 'Elongated tan streaks',
    color: 'from-lime-900/70 via-yellow-800/40 to-stone-900/70',
    spotColor: '#B45309',
  },
  {
    id: 'healthy_wheat_leaf',
    label: 'Wheat · Healthy Canopy',
    subtitle: 'Uniform chlorophyll',
    color: 'from-emerald-800/70 via-green-700/40 to-emerald-950/70',
    spotColor: '#22C55E',
  },
];

export const PredictionSuite: React.FC<PredictionSuiteProps> = ({
  initialTab = 'crop',
  compact = false,
}) => {
  const { theme, setApiOnline } = useAgro();
  const isLight = theme === 'light';
  const [activeTab, setActiveTab] = useState<PredictionTab>(initialTab);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Crop Recommendation State
  const [cropInput, setCropInput] = useState({
    nitrogen: 92,
    phosphorus: 48,
    potassium: 44,
    temperature: 22,
    humidity: 66,
    ph: 6.5,
    rainfall: 95,
  });
  const [cropResult, setCropResult] = useState<CropPredictResult | null>(null);

  // Disease Diagnostics State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<string>('early_blight_tomato');
  const [diseaseResult, setDiseaseResult] = useState<DiseasePredictResult | null>(null);

  // Soil Analysis State
  const [soilInput, setSoilInput] = useState({
    nitrogen: 74,
    phosphorus: 46,
    potassium: 52,
    ph: 5.8,
    organicCarbon: 1.4,
    moistureKpa: 48,
    ec: 0.9,
  });
  const [soilResult, setSoilResult] = useState<SoilPredictResult | null>(null);

  // Yield Forecasting State
  const [yieldInput, setYieldInput] = useState({
    crop: 'Winter Wheat',
    areaHa: 42.5,
    rainfallMm: 95,
    fertilizerKgHa: 145,
    avgTempC: 22,
    irrigationCoveragePct: 86,
  });
  const [yieldResult, setYieldResult] = useState<YieldPredictResult | null>(null);

  const runCropPrediction = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    const res = await predictCropApi(cropInput);
    setApiOnline(res.online);
    setCropResult(res.result);
    setBusy(false);
  };

  const runDiseasePrediction = async (presetOverride?: string, fileOverride?: File | null) => {
    setBusy(true);
    const res = await predictDiseaseApi({
      file: fileOverride !== undefined ? fileOverride : selectedFile,
      presetId: presetOverride ?? selectedPreset,
    });
    setApiOnline(res.online);
    setDiseaseResult(res.result);
    setBusy(false);
  };

  const runSoilPrediction = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    const res = await predictSoilApi(soilInput);
    setApiOnline(res.online);
    setSoilResult(res.result);
    setBusy(false);
  };

  const runYieldPrediction = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    const res = await predictYieldApi(yieldInput);
    setApiOnline(res.online);
    setYieldResult(res.result);
    setBusy(false);
  };

  useEffect(() => {
    // Auto-populate initial prediction cards once for immediate interactivity
    void (async () => {
      const [c, d, s, y] = await Promise.all([
        predictCropApi(cropInput),
        predictDiseaseApi({ presetId: 'early_blight_tomato' }),
        predictSoilApi(soilInput),
        predictYieldApi(yieldInput),
      ]);
      setCropResult(c.result);
      setDiseaseResult(d.result);
      setSoilResult(s.result);
      setYieldResult(y.result);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    void runDiseasePrediction(undefined, file);
  };

  const tabs: Array<{ id: PredictionTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'crop', label: 'Crop Advisor', icon: Sprout },
    { id: 'disease', label: 'Leaf Vision AI', icon: ScanLine },
    { id: 'soil', label: 'Soil & NPK', icon: FlaskConical },
    { id: 'yield', label: 'Yield Forecast', icon: TrendingUp },
  ];

  const cardCls = isLight
    ? 'rounded-2xl border border-[#E7E0D3] bg-white p-5 shadow-bento text-[#14532D]'
    : 'glass-panel rounded-2xl p-5 text-white';

  const inputCls = isLight
    ? 'w-full rounded-xl border border-[#D9CEBC] bg-[#FAF7F0] px-3 py-2 text-sm font-medium text-[#14532D] focus:border-emerald-600 focus:outline-none tabular-nums'
    : 'w-full rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm font-medium text-white focus:border-lime-400 focus:outline-none tabular-nums';

  const labelCls = `block text-xs font-medium mb-1 ${isLight ? 'text-[#14532D]/70' : 'text-white/65'}`;

  return (
    <div className="space-y-5">
      {/* Model Selector Tabs */}
      <div
        className={`flex flex-wrap gap-2 rounded-2xl p-1.5 border ${
          isLight ? 'border-[#E7E0D3] bg-[#EFE9DC]' : 'border-white/10 bg-black/35'
        }`}
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-all ${
                active
                  ? isLight
                    ? 'bg-[#14532D] text-white shadow-sm'
                    : 'bg-lime-400 text-[#0A100C] shadow-sm'
                  : isLight
                  ? 'text-[#14532D]/75 hover:bg-white/60'
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* CROP RECOMMENDATION */}
      {activeTab === 'crop' && (
        <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
          <form onSubmit={runCropPrediction} className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">NPK & Microclimate Inputs</h3>
                <p className={`text-xs ${isLight ? 'text-[#14532D]/60' : 'text-white/55'}`}>
                  POST /api/predict/crop · AgroCrop-RF v2.4
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCropInput({
                    nitrogen: 42,
                    phosphorus: 62,
                    potassium: 56,
                    temperature: 25,
                    humidity: 68,
                    ph: 6.4,
                    rainfall: 112,
                  })
                }
                className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                  isLight ? 'border-emerald-700/20 bg-emerald-50 text-emerald-800' : 'border-lime-400/30 bg-lime-400/10 text-lime-300'
                }`}
              >
                Load Soybean Preset
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Nitrogen (N kg/ha)</label>
                <input
                  type="number"
                  value={cropInput.nitrogen}
                  onChange={(e) => setCropInput({ ...cropInput, nitrogen: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phosphorus (P)</label>
                <input
                  type="number"
                  value={cropInput.phosphorus}
                  onChange={(e) => setCropInput({ ...cropInput, phosphorus: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Potassium (K)</label>
                <input
                  type="number"
                  value={cropInput.potassium}
                  onChange={(e) => setCropInput({ ...cropInput, potassium: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Temp (°C)</label>
                <input
                  type="number"
                  step="0.5"
                  value={cropInput.temperature}
                  onChange={(e) => setCropInput({ ...cropInput, temperature: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Humidity (%)</label>
                <input
                  type="number"
                  value={cropInput.humidity}
                  onChange={(e) => setCropInput({ ...cropInput, humidity: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Soil pH</label>
                <input
                  type="number"
                  step="0.1"
                  value={cropInput.ph}
                  onChange={(e) => setCropInput({ ...cropInput, ph: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className={isLight ? 'text-[#14532D]/70' : 'text-white/65'}>Seasonal Rainfall (mm)</span>
                <span className="font-bold tabular-nums">{cropInput.rainfall} mm</span>
              </div>
              <input
                type="range"
                min={20}
                max={260}
                value={cropInput.rainfall}
                onChange={(e) => setCropInput({ ...cropInput, rainfall: Number(e.target.value) })}
                className="w-full accent-lime-400"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                isLight
                  ? 'bg-[#14532D] text-white hover:bg-emerald-900'
                  : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
              }`}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sprout className="h-4 w-4" />}
              Run Crop Suitability Model
            </button>
          </form>

          {cropResult && (
            <div className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Optimal Recommendation
                  </span>
                  <h4 className="mt-1 text-2xl font-extrabold">{cropResult.recommendedCrop}</h4>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-[#14532D]/65' : 'text-white/60'}`}>
                    {cropResult.season} · Water: {cropResult.waterNeed}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-extrabold tabular-nums text-lime-400">
                    {cropResult.confidencePct}%
                  </div>
                  <div className={`text-[11px] ${isLight ? 'text-[#14532D]/60' : 'text-white/55'}`}>
                    Confidence
                  </div>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-500"
                  style={{ width: `${cropResult.confidencePct}%` }}
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Runner-up Crop Candidates
                </div>
                {cropResult.alternatives.map((alt) => (
                  <div
                    key={alt.crop}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                      isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'
                    }`}
                  >
                    <div>
                      <span className="font-semibold">{alt.crop}</span>
                      <span className="ml-2 opacity-60">pH {alt.idealPh}</span>
                    </div>
                    <span className="font-bold tabular-nums text-emerald-400">{alt.confidencePct}%</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Agronomic Advisory
                </div>
                {cropResult.agronomicNotes.map((note, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed opacity-85">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-400 mt-0.5" />
                    <span>{note}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* DISEASE IMAGE DIAGNOSTICS */}
      {activeTab === 'disease' && (
        <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
          <div className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
            <div>
              <h3 className="text-base font-bold">Leaf Vision Pathology Scanner</h3>
              <p className={`text-xs ${isLight ? 'text-[#14532D]/60' : 'text-white/55'}`}>
                POST /api/predict/disease · AgroVision-ConvNeXt v3.1
              </p>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0] ?? null);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isLight
                  ? 'border-[#D9CEBC] bg-[#FAF7F0] hover:border-emerald-600'
                  : 'border-white/15 bg-black/30 hover:border-lime-400/60'
              }`}
            >
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded leaf sample"
                  className="mb-3 h-28 w-44 rounded-xl object-cover shadow"
                />
              ) : (
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-lime-400/15 text-lime-400">
                  <Upload className="h-6 w-6" />
                </div>
              )}
              <div className="text-sm font-semibold">
                {selectedFile ? selectedFile.name : 'Drop leaf photo here or click to upload'}
              </div>
              <div className="mt-1 text-xs opacity-60">PNG, JPG, WEBP up to 10 MB</div>
            </label>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-2">
                Or Test With Field Drone Sample Presets
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {LEAF_PRESETS.map((preset) => {
                  const active = selectedPreset === preset.id && !selectedFile;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl(null);
                        setSelectedPreset(preset.id);
                        void runDiseasePrediction(preset.id, null);
                      }}
                      className={`rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? 'border-lime-400 bg-lime-400/10'
                          : isLight
                          ? 'border-[#E7E0D3] bg-[#F7F3EB] hover:bg-[#EFE8DA]'
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: preset.spotColor }}
                        />
                        <span className="text-xs font-bold leading-tight">{preset.label}</span>
                      </div>
                      <div className="mt-1 text-[11px] opacity-65">{preset.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {diseaseResult && (
            <div className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      diseaseResult.severity === 'High'
                        ? 'bg-red-500/20 text-red-400'
                        : diseaseResult.severity === 'Moderate'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-400'
                    }`}
                  >
                    <Leaf className="h-3 w-3" />
                    Severity: {diseaseResult.severity}
                  </span>
                  <h4 className="mt-2 text-lg font-extrabold leading-snug">{diseaseResult.diagnosis}</h4>
                  <p className="text-xs opacity-65 mt-0.5">Crop: {diseaseResult.detectedCrop}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-extrabold tabular-nums text-lime-400">
                    {diseaseResult.confidencePct}%
                  </div>
                  <div className="text-[11px] opacity-60">Confidence</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={`rounded-xl p-3 ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                  <div className="text-[11px] opacity-60">Affected Canopy Area</div>
                  <div className="mt-0.5 text-xl font-bold tabular-nums">{diseaseResult.affectedAreaPct}%</div>
                </div>
                <div className={`rounded-xl p-3 ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                  <div className="text-[11px] opacity-60">Inference Engine</div>
                  <div className="mt-0.5 text-xs font-semibold truncate">{diseaseResult.modelVersion}</div>
                </div>
              </div>

              <div className={`rounded-xl p-3 text-xs leading-relaxed ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                <span className="font-bold">Visual Pathology: </span>
                {diseaseResult.symptoms}
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Recommended Treatment Protocol
                </div>
                {diseaseResult.treatmentProtocol.map((step, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-lime-400/20 text-[10px] font-bold text-lime-400">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SOIL & NPK ANALYSIS */}
      {activeTab === 'soil' && (
        <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
          <form onSubmit={runSoilPrediction} className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
            <div>
              <h3 className="text-base font-bold">Soil Chemistry & Tension Telemetry</h3>
              <p className={`text-xs ${isLight ? 'text-[#14532D]/60' : 'text-white/55'}`}>
                POST /api/predict/soil · AgroSoil-Net v1.9
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Nitrogen (mg/kg)</label>
                <input
                  type="number"
                  value={soilInput.nitrogen}
                  onChange={(e) => setSoilInput({ ...soilInput, nitrogen: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phosphorus (mg/kg)</label>
                <input
                  type="number"
                  value={soilInput.phosphorus}
                  onChange={(e) => setSoilInput({ ...soilInput, phosphorus: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Potassium (mg/kg)</label>
                <input
                  type="number"
                  value={soilInput.potassium}
                  onChange={(e) => setSoilInput({ ...soilInput, potassium: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Soil pH</label>
                <input
                  type="number"
                  step="0.1"
                  value={soilInput.ph}
                  onChange={(e) => setSoilInput({ ...soilInput, ph: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Organic Carbon (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={soilInput.organicCarbon}
                  onChange={(e) => setSoilInput({ ...soilInput, organicCarbon: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Moisture (kPa)</label>
                <input
                  type="number"
                  value={soilInput.moistureKpa}
                  onChange={(e) => setSoilInput({ ...soilInput, moistureKpa: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                isLight ? 'bg-[#14532D] text-white' : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
              }`}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
              Evaluate Soil Health Index
            </button>
          </form>

          {soilResult && (
            <div className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Composite Fertility Score
                  </span>
                  <h4 className="mt-1 text-xl font-extrabold">{soilResult.fertilityGrade}</h4>
                </div>
                <div className="text-4xl font-extrabold tabular-nums text-lime-400">
                  {soilResult.soilHealthIndex}
                  <span className="text-sm font-medium opacity-60">/100</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Nitrogen', val: soilResult.nutrientBalance.nitrogenScore },
                  { label: 'Phosphorus', val: soilResult.nutrientBalance.phosphorusScore },
                  { label: 'Potassium', val: soilResult.nutrientBalance.potassiumScore },
                  { label: 'pH Balance', val: soilResult.nutrientBalance.phScore },
                ].map((b) => (
                  <div key={b.label} className={`rounded-xl p-3 ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="opacity-70">{b.label}</span>
                      <span className="font-bold tabular-nums">{b.val}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-lime-400"
                        style={{ width: `${b.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Amendment Plan
                </div>
                {soilResult.amendments.map((item, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    <Droplets className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* YIELD FORECASTING */}
      {activeTab === 'yield' && (
        <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
          <form onSubmit={runYieldPrediction} className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
            <div>
              <h3 className="text-base font-bold">Harvest Yield & Revenue Simulator</h3>
              <p className={`text-xs ${isLight ? 'text-[#14532D]/60' : 'text-white/55'}`}>
                POST /api/predict/yield · AgroYield-XGB v2.8
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Crop Variety</label>
                <select
                  value={yieldInput.crop}
                  onChange={(e) => setYieldInput({ ...yieldInput, crop: e.target.value })}
                  className={inputCls}
                >
                  <option value="Winter Wheat">Winter Wheat</option>
                  <option value="Hybrid Maize">Hybrid Maize</option>
                  <option value="Soybean">Soybean</option>
                  <option value="Heirloom Tomato">Heirloom Tomato</option>
                  <option value="Alfalfa Forage">Alfalfa Forage</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Field Area (ha)</label>
                <input
                  type="number"
                  step="0.5"
                  value={yieldInput.areaHa}
                  onChange={(e) => setYieldInput({ ...yieldInput, areaHa: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Rainfall (mm)</label>
                <input
                  type="number"
                  value={yieldInput.rainfallMm}
                  onChange={(e) => setYieldInput({ ...yieldInput, rainfallMm: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Fertilizer (kg/ha)</label>
                <input
                  type="number"
                  value={yieldInput.fertilizerKgHa}
                  onChange={(e) => setYieldInput({ ...yieldInput, fertilizerKgHa: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className={isLight ? 'text-[#14532D]/70' : 'text-white/65'}>Irrigation Coverage (%)</span>
                <span className="font-bold tabular-nums">{yieldInput.irrigationCoveragePct}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={yieldInput.irrigationCoveragePct}
                onChange={(e) =>
                  setYieldInput({ ...yieldInput, irrigationCoveragePct: Number(e.target.value) })
                }
                className="w-full accent-lime-400"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                isLight ? 'bg-[#14532D] text-white' : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
              }`}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
              Forecast Season Output
            </button>
          </form>

          {yieldResult && (
            <div className={`${cardCls} ${compact ? '' : 'lg:col-span-6'} space-y-4`}>
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Projected Harvest
                  </span>
                  <h4 className="mt-1 text-3xl font-extrabold tabular-nums">
                    {yieldResult.predictedYieldTonHa} <span className="text-base font-semibold opacity-70">t/ha</span>
                  </h4>
                  <p className="text-xs opacity-65 mt-0.5">
                    95% CI: {yieldResult.confidenceInterval}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs opacity-60">Est. Gross Value</div>
                  <div className="text-2xl font-extrabold tabular-nums text-lime-400">
                    ${yieldResult.estimatedRevenueUsd.toLocaleString()}
                  </div>
                  <div className="text-xs opacity-70 tabular-nums">
                    {yieldResult.totalProductionTonnes} t total
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Model Driver Attribution
                </div>
                {yieldResult.drivers.map((d) => (
                  <div key={d.factor}>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{d.factor}</span>
                      <span className="font-bold tabular-nums text-emerald-400">+{d.impactPct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400"
                        style={{ width: `${Math.min(100, d.impactPct * 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
