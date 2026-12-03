import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BellOff,
  CheckSquare,
  CloudSun,
  Droplets,
  Layers,
  MapPin,
  ScanLine,
  Sparkles,
  Sprout,
  Square,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PredictionSuite } from '../components/PredictionSuite';
import { useAgro } from '../context/AgroContext';
import { FieldZone, StressStatus } from '../types/agro';

type RailMode = 'map' | 'vision' | 'irrigation' | 'analytics';

function statusColors(status: StressStatus) {
  if (status === 'critical') {
    return {
      fill: 'rgba(239, 68, 68, 0.34)',
      stroke: '#EF4444',
      badge: 'bg-red-500/20 text-red-300 border-red-500/40',
      dot: 'bg-red-500',
      label: 'Critical Stress',
    };
  }
  if (status === 'moderate') {
    return {
      fill: 'rgba(245, 158, 11, 0.30)',
      stroke: '#F59E0B',
      badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      dot: 'bg-amber-400',
      label: 'Moderate Watch',
    };
  }
  return {
    fill: 'rgba(34, 197, 94, 0.28)',
    stroke: '#22C55E',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    dot: 'bg-emerald-400',
    label: 'Optimal',
  };
}

export const DashboardPage: React.FC = () => {
  const {
    theme,
    fieldsData,
    triggerWatering,
    snoozeAlert,
    toggleTask,
    openDrawer,
    selectedFieldId,
    setSelectedFieldId,
  } = useAgro();

  const isLight = theme === 'light';
  const [railMode, setRailMode] = useState<RailMode>('map');
  const [wateringBusy, setWateringBusy] = useState(false);

  const selectedField: FieldZone | undefined = useMemo(
    () => fieldsData.fields.find((f) => f.id === selectedFieldId),
    [fieldsData.fields, selectedFieldId]
  );

  const railItems: Array<{ id: RailMode; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'map', label: 'Field Map Overview', icon: Layers },
    { id: 'vision', label: 'AI Disease & Crop Diagnostics', icon: ScanLine },
    { id: 'irrigation', label: 'Irrigation & Soil Telemetry', icon: Droplets },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const handleWater = async (fieldId: string) => {
    setWateringBusy(true);
    await triggerWatering(fieldId);
    setWateringBusy(false);
  };

  const panelCls = isLight
    ? 'sand-card rounded-2xl text-[#14532D]'
    : 'glass-panel rounded-2xl text-white';

  return (
    <div
      className={`min-h-[calc(100vh-64px)] transition-colors ${
        isLight ? 'bg-[#F7F3EB] text-[#14532D]' : 'bg-[#0A100C] text-white'
      }`}
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:p-6">
        {/* LEFT ICON RAIL */}
        <aside className="lg:col-span-1 flex lg:flex-col items-center justify-between lg:justify-start gap-2.5">
          <div
            className={`flex lg:flex-col gap-2 rounded-2xl p-2 w-full lg:w-auto justify-around ${
              isLight ? 'sand-card' : 'glass-panel'
            }`}
          >
            {railItems.map((item) => {
              const Icon = item.icon;
              const active = railMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setRailMode(item.id)}
                  className={`group relative flex h-12 w-12 items-center justify-center rounded-xl transition-all ${
                    active
                      ? isLight
                        ? 'bg-[#14532D] text-white shadow'
                        : 'bg-lime-400 text-[#0A100C] shadow-lg'
                      : isLight
                      ? 'text-[#14532D]/65 hover:bg-[#EFE8DA]'
                      : 'text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER PRIMARY CANVAS */}
        <main className="lg:col-span-7 space-y-4">
          {railMode === 'map' && (
            <div className={`${panelCls} relative overflow-hidden p-4`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-65">
                    <MapPin className="h-3.5 w-3.5 text-lime-400" />
                    Spatial Precision Field Map · {fieldsData.weather.location}
                  </div>
                  <h1 className="mt-0.5 text-xl font-extrabold">
                    Interactive Crop Stress & Moisture Polygons (Fields 1–6)
                  </h1>
                </div>

                <div className="flex items-center gap-3 text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Optimal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Moderate
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
                  </span>
                </div>
              </div>

              {/* AERIAL ORTHOMOSAIC + CLICKABLE SVG POLYGONS */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 bg-black">
                <img
                  src="/assets/satellite-farm.jpg"
                  alt="Orthographic satellite imagery of Fields 1 to 6"
                  className="h-full w-full object-cover brightness-90 contrast-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />

                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  {fieldsData.fields.map((field) => {
                    const colors = statusColors(field.status);
                    const isSelected = selectedFieldId === field.id;
                    return (
                      <g
                        key={field.id}
                        className="cursor-pointer transition-opacity"
                        onClick={() => setSelectedFieldId(field.id)}
                      >
                        <polygon
                          points={field.polygonPoints}
                          fill={colors.fill}
                          stroke={isSelected ? '#A3E635' : colors.stroke}
                          strokeWidth={isSelected ? 0.9 : 0.45}
                          strokeDasharray={field.irrigationActive ? '1.8 1.2' : undefined}
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Crisp HTML Labels for Polygons */}
                {fieldsData.fields.map((field) => {
                  const colors = statusColors(field.status);
                  const isSelected = selectedFieldId === field.id;
                  return (
                    <button
                      key={field.id}
                      type="button"
                      onClick={() => setSelectedFieldId(field.id)}
                      style={{
                        left: `${field.labelPos.x}%`,
                        top: `${field.labelPos.y}%`,
                      }}
                      className={`-translate-x-1/2 -translate-y-1/2 absolute rounded-xl border px-2.5 py-1.5 text-left backdrop-blur-md transition-all ${
                        isSelected
                          ? 'border-lime-400 bg-[#0D1610]/90 scale-105 shadow-glass ring-2 ring-lime-400/40'
                          : 'border-white/20 bg-[#0D1610]/70 hover:bg-[#0D1610]/90'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${colors.dot}`} />
                        <span className="text-[11px] font-bold text-white whitespace-nowrap">
                          {field.name.split(' · ')[0]}
                        </span>
                        {field.irrigationActive && (
                          <Droplets className="h-3 w-3 text-sky-400 animate-pulse" />
                        )}
                      </div>
                      <div className="text-[10px] text-white/75 tabular-nums">
                        {field.crop} · {field.stressIndex}% stress
                      </div>
                    </button>
                  );
                })}

                {/* FLOATING DARK-GLASS TELEMETRY POPOVER */}
                {selectedField && (
                  <div className="absolute bottom-3 right-3 z-20 w-[calc(100%-1.5rem)] sm:w-[340px] rounded-2xl border border-white/15 bg-[#0D1510]/90 p-4 text-white shadow-glass backdrop-blur-xl">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold">{selectedField.name}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-white/65 tabular-nums">
                          {selectedField.crop} · {selectedField.areaHa} ha · NDVI {selectedField.ndvi}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            statusColors(selectedField.status).badge
                          }`}
                        >
                          {statusColors(selectedField.status).label}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFieldId(null)}
                          aria-label="Close telemetry popover"
                          className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Crop Stress Index Gradient Bar */}
                    <div className="mt-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/70">Crop Stress Index</span>
                        <span className="font-bold tabular-nums text-amber-300">
                          {selectedField.stressIndex} / 100
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500 transition-all duration-500"
                          style={{ width: `${selectedField.stressIndex}%` }}
                        />
                      </div>
                    </div>

                    {/* 2x2 Telemetry Grid */}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-white/55">
                          Soil Moisture
                        </div>
                        <div className="mt-0.5 text-base font-extrabold tabular-nums">
                          {selectedField.soilMoistureKpa} kPa
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-white/55">
                          Water Supply
                        </div>
                        <div className="mt-0.5 text-base font-extrabold tabular-nums text-sky-300">
                          {selectedField.waterSupplyPct}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-white/55">
                          Canopy Temp
                        </div>
                        <div className="mt-0.5 text-base font-extrabold tabular-nums">
                          {selectedField.tempC}°C
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-white/55">
                          Soil pH
                        </div>
                        <div className="mt-0.5 text-base font-extrabold tabular-nums">
                          {selectedField.soilPh}
                        </div>
                      </div>
                    </div>

                    {/* Urgent Alert Card inside Popover */}
                    {selectedField.alert && !selectedField.alert.snoozedUntil ? (
                      <div className="mt-3 rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 to-red-500/15 p-3">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                          <div>
                            <div className="text-xs font-bold text-amber-200">
                              {selectedField.alert.title}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-white/75">
                              {selectedField.alert.message}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={wateringBusy}
                            onClick={() => void handleWater(selectedField.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-lime-400 px-3 py-1.5 text-xs font-bold text-[#0A100C] hover:bg-lime-300 transition-colors"
                          >
                            <Droplets className="h-3.5 w-3.5" />
                            Trigger Watering
                          </button>
                          <button
                            type="button"
                            onClick={() => void snoozeAlert(selectedField.id, 120)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                          >
                            <BellOff className="h-3.5 w-3.5" />
                            Snooze
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
                        <span className="text-emerald-300 font-medium">
                          {selectedField.irrigationActive
                            ? 'Irrigation Valve Active · Delivering 18 mm'
                            : `Last irrigated: ${selectedField.lastIrrigated}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleWater(selectedField.id)}
                          className="rounded-lg bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-400/30"
                        >
                          Pulse Drip
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Field Selector Pills below map */}
              <div className="mt-3 flex flex-wrap gap-2">
                {fieldsData.fields.map((f) => {
                  const active = selectedFieldId === f.id;
                  const c = statusColors(f.status);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFieldId(f.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                        active
                          ? isLight
                            ? 'border-[#14532D] bg-[#14532D] text-white'
                            : 'border-lime-400 bg-lime-400/15 text-lime-300'
                          : isLight
                          ? 'border-[#E7E0D3] bg-[#F7F3EB] hover:bg-[#EFE8DA]'
                          : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${c.dot}`} />
                      {f.name.split(' · ')[0]} · {f.crop}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {railMode === 'vision' && (
            <div className={`${panelCls} p-5`}>
              <div className="mb-4">
                <h2 className="text-xl font-extrabold">AI Disease & Crop Diagnostics</h2>
                <p className="text-xs opacity-65">
                  Run live ConvNeXt leaf scanning or Crop Suitability modeling directly from Command Center
                </p>
              </div>
              <PredictionSuite initialTab="disease" compact />
            </div>
          )}

          {railMode === 'irrigation' && (
            <div className={`${panelCls} p-5 space-y-4`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold">Irrigation & Soil Telemetry Matrix</h2>
                  <p className="text-xs opacity-65">
                    Live root-zone kPa tension, supply pressure, and valve actuators across Fields 1–6
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {fieldsData.fields.map((f) => (
                  <div
                    key={f.id}
                    className={`rounded-2xl border p-4 ${
                      isLight ? 'border-[#E7E0D3] bg-[#FAF7F0]' : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold">{f.name}</div>
                        <div className="text-xs opacity-65">{f.crop} · {f.areaHa} ha</div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          f.irrigationActive
                            ? 'bg-sky-500/20 text-sky-400'
                            : 'bg-white/10 opacity-75'
                        }`}
                      >
                        {f.irrigationActive ? 'Valves Open' : 'Standby'}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div>
                        <span className="opacity-60 block">Moisture</span>
                        <span className="font-bold">{f.soilMoistureKpa} kPa</span>
                      </div>
                      <div>
                        <span className="opacity-60 block">Supply</span>
                        <span className="font-bold">{f.waterSupplyPct}%</span>
                      </div>
                      <div>
                        <span className="opacity-60 block">Soil pH</span>
                        <span className="font-bold">{f.soilPh}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleWater(f.id)}
                      className={`mt-3 w-full rounded-xl py-2 text-xs font-bold transition-colors ${
                        isLight
                          ? 'bg-[#14532D] text-white hover:bg-emerald-900'
                          : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
                      }`}
                    >
                      Trigger 18 mm Drip Cycle
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {railMode === 'analytics' && (
            <div className={`${panelCls} p-5 space-y-4`}>
              <div>
                <h2 className="text-xl font-extrabold">Field Stress & NDVI Analytics</h2>
                <p className="text-xs opacity-65">
                  Comparative Crop Stress Index across all 6 estate zones
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fieldsData.fields}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis
                      dataKey="name"
                      tickFormatter={(v: string) => v.split(' · ')[0]}
                      stroke={isLight ? '#14532D' : '#9CA3AF'}
                      fontSize={12}
                    />
                    <YAxis stroke={isLight ? '#14532D' : '#9CA3AF'} fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101812',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="stressIndex" name="Stress Index" radius={[8, 8, 0, 0]}>
                      {fieldsData.fields.map((f) => (
                        <Cell
                          key={f.id}
                          fill={
                            f.status === 'critical'
                              ? '#EF4444'
                              : f.status === 'moderate'
                              ? '#F59E0B'
                              : '#22C55E'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT INSIGHTS & OPERATIONS SIDEBAR */}
        <aside className="lg:col-span-4 space-y-4">
          {/* AI Executive Summary */}
          <div className={`${panelCls} p-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime-400/20 text-lime-400">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-extrabold">AI Executive Farm Summary</h2>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 tabular-nums">
                {fieldsData.summary.activeAlertsCount} Active Alerts
              </span>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed opacity-80">
              {fieldsData.summary.aiSummary}
            </p>
          </div>

          {/* Farm Overview & Weather Split Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`${panelCls} p-4`}>
              <div className="flex items-center justify-between text-xs opacity-65">
                <span>Farm Overview</span>
                <Sprout className="h-4 w-4 text-lime-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums">
                {fieldsData.summary.totalAreaHa} <span className="text-xs font-semibold opacity-70">ha</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] opacity-75 tabular-nums">
                <span>Avg Moisture</span>
                <span className="font-bold">{fieldsData.summary.avgMoistureKpa} kPa</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] opacity-75 tabular-nums">
                <span>Mean Stress</span>
                <span className="font-bold text-amber-400">{fieldsData.summary.avgStressIndex}%</span>
              </div>
            </div>

            <div className={`${panelCls} p-4`}>
              <div className="flex items-center justify-between text-xs opacity-65">
                <span>Field Weather</span>
                <CloudSun className="h-4 w-4 text-amber-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold tabular-nums">{fieldsData.weather.tempC}°C</span>
                <span className="text-[11px] opacity-70">{fieldsData.weather.condition}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] opacity-75 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="h-3 w-3 text-sky-400" /> RH {fieldsData.weather.humidityPct}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="h-3 w-3" /> {fieldsData.weather.windKmh} km/h
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] opacity-75 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="h-3 w-3" /> ET0 {fieldsData.weather.et0MmDay} mm
                </span>
                <span>Rain {fieldsData.weather.precipChancePct}%</span>
              </div>
            </div>
          </div>

          {/* Interactive Daily Schedule Checklist */}
          <div className={`${panelCls} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Daily Operations Checklist</h3>
              <span className="text-[11px] opacity-65 tabular-nums">
                {fieldsData.tasks.filter((t) => t.completed).length}/{fieldsData.tasks.length} Done
              </span>
            </div>
            <div className="space-y-2">
              {fieldsData.tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => void toggleTask(task.id)}
                  className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all ${
                    isLight
                      ? 'border-[#E7E0D3] bg-[#FAF7F0] hover:bg-[#EFE8DA]'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  {task.completed ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-lime-400 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 opacity-50 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-semibold ${
                        task.completed ? 'line-through opacity-50' : ''
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[10px] opacity-60">
                      <span className="font-semibold text-emerald-400">{task.category}</span>
                      <span>·</span>
                      <span className="tabular-nums">{task.timeWindow}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Horizontal Crop Distribution Bars */}
          <div className={`${panelCls} p-4`}>
            <h3 className="mb-3 text-sm font-extrabold">Estate Crop Distribution</h3>
            <div className="space-y-2.5">
              {fieldsData.cropDistribution.map((item) => (
                <div key={item.crop}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium">{item.crop}</span>
                    <span className="font-bold tabular-nums opacity-80">
                      {item.sharePct}% · {item.areaHa} ha
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${item.sharePct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Vision Pest & Disease Insight Cards */}
          <div className={`${panelCls} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">AI Vision Pest & Disease Insights</h3>
              <button
                type="button"
                onClick={() => openDrawer('disease')}
                className="text-xs font-bold text-lime-400 hover:underline"
              >
                Scan Leaf →
              </button>
            </div>
            <div className="space-y-2.5">
              {fieldsData.visionInsights.map((vis) => (
                <div
                  key={vis.id}
                  className={`rounded-xl border p-3 ${
                    isLight ? 'border-[#E7E0D3] bg-[#FAF7F0]' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{vis.diagnosis}</span>
                    <span className="font-extrabold tabular-nums text-lime-400">
                      {vis.confidencePct}%
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-65">
                    {vis.fieldName} · {vis.crop} · {vis.detectedAt}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug opacity-80">
                    {vis.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
