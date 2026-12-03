import React from 'react';
import { Cpu, X } from 'lucide-react';
import { useAgro } from '../context/AgroContext';
import { PredictionSuite } from './PredictionSuite';

export const PredictionDrawer: React.FC = () => {
  const { drawerOpen, closeDrawer, drawerTab, theme } = useAgro();
  if (!drawerOpen) return null;

  const isLight = theme === 'light';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div
        className={`relative h-full w-full max-w-2xl overflow-y-auto p-6 shadow-2xl transition-transform ${
          isLight
            ? 'bg-[#F7F3EB] text-[#14532D] border-l border-[#E7E0D3]'
            : 'bg-[#0C140F] text-white border-l border-white/10'
        }`}
      >
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-400 text-[#0A100C]">
              <Cpu className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">AgroSense AI Prediction Drawer</h2>
              <p className="text-xs opacity-65">Live ML inference across crop, vision, soil & yield models</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close AI Prediction Drawer"
            className={`rounded-full p-2 transition-colors ${
              isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <PredictionSuite initialTab={drawerTab} compact />
      </div>
    </div>
  );
};
