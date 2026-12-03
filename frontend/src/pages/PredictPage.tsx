import React from 'react';
import { Cpu } from 'lucide-react';
import { PredictionSuite } from '../components/PredictionSuite';
import { useAgro } from '../context/AgroContext';

export const PredictPage: React.FC = () => {
  const { theme } = useAgro();
  const isLight = theme === 'light';

  return (
    <div
      className={`min-h-[calc(100vh-64px)] transition-colors ${
        isLight ? 'bg-[#F7F3EB] text-[#14532D]' : 'bg-[#0A100C] text-white'
      }`}
    >
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-400 text-[#0A100C] shadow">
              <Cpu className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Live AgroSense AI Prediction Suite
              </h1>
              <p className="text-xs sm:text-sm opacity-70">
                Interactive ML inference across Crop Suitability, Leaf Disease Vision, Soil NPK & Yield Forecasting
              </p>
            </div>
          </div>
        </div>

        <PredictionSuite initialTab="crop" />
      </div>
    </div>
  );
};
