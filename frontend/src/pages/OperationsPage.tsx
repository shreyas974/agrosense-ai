import React, { useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Droplets,
  Leaf,
  Sprout,
  Sun,
  Thermometer,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAgro } from '../context/AgroContext';
import { GreenhousePlot } from '../types/agro';

export const OperationsPage: React.FC = () => {
  const {
    theme,
    setTheme,
    operationsData,
    triggerWatering,
    snoozeAlert,
  } = useAgro();

  const isLight = theme === 'light';
  const [selectedPlotId, setSelectedPlotId] = useState<string>(
    operationsData.greenhousePlots[0]?.id ?? 'gh-1'
  );

  const selectedPlot: GreenhousePlot | undefined =
    operationsData.greenhousePlots.find((p) => p.id === selectedPlotId) ??
    operationsData.greenhousePlots[0];

  const cardCls = isLight
    ? 'sand-card rounded-3xl p-5 text-[#14532D]'
    : 'glass-panel rounded-3xl p-5 text-white';

  // Semi-circular radial gauge math
  const pct = operationsData.harvestCompletionPct;
  const radius = 78;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div
      className={`min-h-[calc(100vh-64px)] transition-colors ${
        isLight ? 'bg-[#F7F3EB] text-[#14532D]' : 'bg-[#0A100C] text-white'
      }`}
    >
      <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isLight ? 'text-emerald-700' : 'text-lime-400'
              }`}
            >
              Protected Cultivation & Harvest Control
            </span>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Greenhouse & Bento Operations Center
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                isLight
                  ? 'bg-[#14532D] text-white shadow'
                  : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Warm Sand Operations
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                !isLight
                  ? 'bg-lime-400 text-[#0A100C] shadow'
                  : 'border border-[#D9CEBC] bg-white text-[#14532D] hover:bg-[#EFE8DA]'
              }`}
            >
              Dark Command
            </button>
          </div>
        </div>

        {/* TOP BENTO GRID */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Interactive 2D/3D Isometric Greenhouse Plot Card */}
          <div className={`${cardCls} lg:col-span-5 flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Isometric Greenhouse Bays</h2>
                <p className="text-xs opacity-65">Click any bay marker to inspect microclimate</p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-500">
                4 Active Zones
              </span>
            </div>

            {/* Isometric Plot Stage */}
            <div
              className={`relative my-4 overflow-hidden rounded-2xl border p-5 ${
                isLight
                  ? 'border-[#E7E0D3] bg-gradient-to-br from-[#EFE8DA] via-[#F7F3EB] to-[#E5DFD0]'
                  : 'border-white/10 bg-gradient-to-br from-[#0F1E14] via-[#0B140E] to-[#122618]'
              }`}
            >
              <div
                className="grid grid-cols-2 gap-4 mx-auto max-w-md py-2"
                style={{ transform: 'perspective(850px) rotateX(18deg) rotateZ(-4deg)' }}
              >
                {operationsData.greenhousePlots.map((plot) => {
                  const selected = selectedPlot?.id === plot.id;
                  const statusColor =
                    plot.status === 'critical'
                      ? 'border-red-500 bg-red-500/15'
                      : plot.status === 'moderate'
                      ? 'border-amber-500 bg-amber-500/15'
                      : 'border-emerald-500 bg-emerald-500/15';

                  return (
                    <button
                      key={plot.id}
                      type="button"
                      onClick={() => setSelectedPlotId(plot.id)}
                      className={`group relative rounded-2xl border-2 p-4 text-left transition-all ${statusColor} ${
                        selected ? 'ring-4 ring-lime-400/50 scale-[1.03]' : 'hover:scale-[1.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold tracking-wide">{plot.code}</span>
                        <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                          {plot.healthPct}%
                        </span>
                      </div>
                      <div className="mt-2 text-sm font-bold leading-tight">{plot.crop}</div>
                      <div className="mt-0.5 text-[11px] opacity-70">{plot.stage}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPlot && (
              <div
                className={`rounded-2xl p-3.5 border ${
                  isLight ? 'border-[#E7E0D3] bg-[#FAF7F0]' : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold">
                      {selectedPlot.name} ({selectedPlot.code})
                    </div>
                    <div className="text-xs opacity-65">
                      {selectedPlot.crop} · {selectedPlot.stage}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-extrabold tabular-nums text-emerald-500">
                      {selectedPlot.healthPct}%
                    </div>
                    <div className="text-[10px] opacity-60">Plot Health</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                    <span className="font-bold">{selectedPlot.tempC}°C</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Droplets className="h-3.5 w-3.5 text-sky-500" />
                    <span className="font-bold">{selectedPlot.moisturePct}% Moist</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Sprout className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="font-bold">{selectedPlot.humidityPct}% RH</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Semi-Circular Growth / Harvest Radial Gauge */}
          <div className={`${cardCls} lg:col-span-3 flex flex-col items-center justify-between text-center`}>
            <div className="w-full text-left">
              <h2 className="text-lg font-extrabold">Growth & Harvest Gauge</h2>
              <p className="text-xs opacity-65">Seasonal target completion</p>
            </div>

            <div className="relative my-4 flex flex-col items-center justify-center">
              <svg width="210" height="125" viewBox="0 0 210 125">
                <path
                  d="M 27 105 A 78 78 0 0 1 183 105"
                  fill="none"
                  stroke={isLight ? '#E7E0D3' : 'rgba(255,255,255,0.12)'}
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M 27 105 A 78 78 0 0 1 183 105"
                  fill="none"
                  stroke="url(#harvestGrad)"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
                <defs>
                  <linearGradient id="harvestGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22C55E" />
                    <stop offset="100%" stopColor="#84CC16" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute bottom-2 text-center">
                <div className="text-4xl font-extrabold tabular-nums">{pct}%</div>
                <div className="text-xs font-semibold opacity-65">Harvest Ready</div>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2 text-xs">
              <div className={`rounded-xl p-2.5 ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                <div className="opacity-65">Collected</div>
                <div className="mt-0.5 font-extrabold tabular-nums">8,222 kg</div>
              </div>
              <div className={`rounded-xl p-2.5 ${isLight ? 'bg-[#F7F3EB]' : 'bg-white/5'}`}>
                <div className="opacity-65">Target</div>
                <div className="mt-0.5 font-extrabold tabular-nums">9,410 kg</div>
              </div>
            </div>
          </div>

          {/* Critical Alerts Stack */}
          <div className={`${cardCls} lg:col-span-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Critical Alerts Stack</h2>
                <p className="text-xs opacity-65">Plant Health · Soil Moisture · Low pH</p>
              </div>
              <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-500 tabular-nums">
                {operationsData.criticalAlerts.length}
              </span>
            </div>

            {operationsData.criticalAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 py-10 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                <div className="mt-2 text-sm font-bold">All Estate Alerts Resolved</div>
                <p className="text-xs opacity-70">Telemetry parameters are within healthy windows.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {operationsData.criticalAlerts.map((alert) => {
                  const badgeCls =
                    alert.category === 'moisture'
                      ? 'bg-sky-500/15 text-sky-400'
                      : alert.category === 'ph'
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-red-500/15 text-red-400';

                  return (
                    <div
                      key={alert.id}
                      className={`rounded-2xl border p-3.5 ${
                        isLight ? 'border-[#E7E0D3] bg-[#FAF7F0]' : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                          <div>
                            <div className="text-xs font-extrabold">{alert.title}</div>
                            <div className="text-[11px] opacity-65">{alert.fieldName}</div>
                          </div>
                        </div>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}>
                          {alert.category}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs opacity-80 leading-snug">{alert.message}</p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void triggerWatering(alert.fieldId)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            isLight
                              ? 'bg-[#14532D] text-white'
                              : 'bg-lime-400 text-[#0A100C]'
                          }`}
                        >
                          <Droplets className="h-3 w-3" />
                          Irrigate
                        </button>
                        <button
                          type="button"
                          onClick={() => void snoozeAlert(alert.fieldId, 120)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            isLight ? 'border-[#D9CEBC]' : 'border-white/15'
                          }`}
                        >
                          <BellOff className="h-3 w-3" />
                          Snooze
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM BENTO GRID */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Resource / Fertilizer Consumption Area Chart */}
          <div className={`${cardCls} lg:col-span-6`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Resource & Fertilizer Consumption</h2>
                <p className="text-xs opacity-65">Daily NPK fertigation (kg) vs Target Allocation</p>
              </div>
              <Leaf className="h-5 w-5 text-emerald-500" />
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={operationsData.resourceSeries}>
                  <defs>
                    <linearGradient id="fertFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22C55E" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isLight ? 'rgba(20,83,45,0.1)' : 'rgba(255,255,255,0.08)'}
                  />
                  <XAxis
                    dataKey="day"
                    stroke={isLight ? '#14532D' : '#9CA3AF'}
                    fontSize={12}
                  />
                  <YAxis stroke={isLight ? '#14532D' : '#9CA3AF'} fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isLight ? '#FFFFFF' : '#101812',
                      borderColor: isLight ? '#E7E0D3' : 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: isLight ? '#14532D' : '#FFFFFF',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="fertilizerKg"
                    name="Fertilizer Applied (kg)"
                    stroke="#22C55E"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#fertFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="waterLitersK"
                    name="Water Volume (kL)"
                    stroke="#84CC16"
                    strokeWidth={2}
                    fillOpacity={0.08}
                    fill="#84CC16"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Harvest Progress Table */}
          <div className={`${cardCls} lg:col-span-6 overflow-hidden`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Daily Harvest Progress Table</h2>
                <p className="text-xs opacity-65">Active harvest batches across greenhouse & open plots</p>
              </div>
              <span className="text-xs font-bold text-emerald-500 tabular-nums">
                4 Batches Tracked
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 opacity-65">
                    <th className="pb-2.5 font-semibold">Batch</th>
                    <th className="pb-2.5 font-semibold">Plot & Crop</th>
                    <th className="pb-2.5 font-semibold">Output</th>
                    <th className="pb-2.5 font-semibold">Progress</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {operationsData.harvestProgress.map((row) => (
                    <tr key={row.id} className="hover:bg-black/5">
                      <td className="py-3 font-bold tabular-nums">{row.batchCode}</td>
                      <td className="py-3">
                        <div className="font-bold">{row.crop}</div>
                        <div className="text-[11px] opacity-65">{row.plotName}</div>
                      </td>
                      <td className="py-3 tabular-nums">
                        <span className="font-bold">{row.harvestedKg.toLocaleString()}</span>
                        <span className="opacity-60"> / {row.targetKg.toLocaleString()} kg</span>
                      </td>
                      <td className="py-3 w-32">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-black/15 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400"
                              style={{ width: `${row.progressPct}%` }}
                            />
                          </div>
                          <span className="font-bold tabular-nums">{row.progressPct}%</span>
                        </div>
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            row.status === 'Completed'
                              ? 'bg-emerald-500/20 text-emerald-500'
                              : 'bg-amber-500/20 text-amber-500'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
