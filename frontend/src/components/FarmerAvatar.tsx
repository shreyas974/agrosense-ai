import React from 'react';
import { motion } from 'framer-motion';
import { AvatarVoiceState } from '../types/agro';

interface FarmerAvatarProps {
  state: AvatarVoiceState;
  size?: 'sm' | 'lg';
}

export const FarmerAvatar: React.FC<FarmerAvatarProps> = ({ state, size = 'lg' }) => {
  const px = size === 'sm' ? 46 : 84;

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: px, height: px }}
    >
      {/* Pulsing Aura / Listening Waveform Rings */}
      {state === 'idle' && (
        <motion.div
          className="absolute inset-0 rounded-full bg-emerald-400/20"
          animate={{ scale: [1, 1.14, 1], opacity: [0.45, 0.15, 0.45] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {state === 'listening' && (
        <>
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-lime-400/70"
            animate={{ scale: [1, 1.38], opacity: [0.85, 0] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-emerald-300/60"
            animate={{ scale: [1, 1.24], opacity: [0.75, 0] }}
            transition={{ duration: 1.1, delay: 0.4, repeat: Infinity, ease: 'easeOut' }}
          />
        </>
      )}

      {state === 'speaking' && (
        <motion.div
          className="absolute inset-0 rounded-full bg-lime-400/25"
          animate={{ scale: [1, 1.18, 1.04, 1.15, 1] }}
          transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Main Character Container */}
      <motion.svg
        viewBox="0 0 120 120"
        className="relative z-10 h-full w-full drop-shadow-md"
        animate={
          state === 'listening'
            ? { rotate: -3, y: -2, scale: 1.05 }
            : state === 'thinking'
            ? { rotate: [0, 4, -2, 4, 0], y: [0, -1, 0] }
            : state === 'speaking'
            ? { y: [0, -2.5, 0, -1.5, 0], rotate: [0, 1.5, 0, -1.5, 0] }
            : { y: [0, -1.5, 0] }
        }
        transition={
          state === 'idle'
            ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
            : state === 'speaking'
            ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
            : state === 'thinking'
            ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.35 }
        }
      >
        {/* Background Medallion */}
        <circle cx="60" cy="60" r="56" fill="#132A1B" stroke="#84CC16" strokeWidth="2.5" />

        {/* Farmer Shoulders / Vest */}
        <path
          d="M24 106 C26 85, 42 78, 60 78 C78 78, 94 85, 96 106 Z"
          fill="#22C55E"
        />
        {/* Inner Shirt Collar */}
        <path d="M47 78 L60 93 L73 78 Z" fill="#FDE68A" />
        {/* Emerald Neck Bandana */}
        <path
          d="M44 76 Q60 88 76 76 Q68 92 60 94 Q52 92 44 76 Z"
          fill="#15803D"
        />

        {/* Neck */}
        <rect x="52" y="66" width="16" height="14" rx="6" fill="#E5A97C" />

        {/* Ears */}
        <circle cx="34" cy="56" r="6" fill="#DFA072" />
        <circle cx="86" cy="56" r="6" fill="#DFA072" />

        {/* Head */}
        <rect x="36" y="34" width="48" height="42" rx="22" fill="#EBB488" />

        {/* Rosy Cheeks */}
        <ellipse cx="44" cy="60" rx="4.5" ry="2.5" fill="#F87171" opacity="0.45" />
        <ellipse cx="76" cy="60" rx="4.5" ry="2.5" fill="#F87171" opacity="0.45" />

        {/* Eyes (blinking periodically) */}
        <motion.g
          animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
          transition={{ duration: 4.2, times: [0, 0.92, 0.95, 0.98, 1], repeat: Infinity }}
          style={{ originY: '51px' }}
        >
          <circle cx="49" cy="51" r="3.4" fill="#1E293B" />
          <circle cx="71" cy="51" r="3.4" fill="#1E293B" />
          <circle cx="50.2" cy="49.8" r="1.1" fill="#FFFFFF" />
          <circle cx="72.2" cy="49.8" r="1.1" fill="#FFFFFF" />
        </motion.g>

        {/* Friendly Eyebrows */}
        <path d="M43 45 Q49 42 54 45" stroke="#451A03" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M66 45 Q71 42 77 45" stroke="#451A03" strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Nose */}
        <path d="M59 53 Q62 58 58 60" stroke="#C28154" strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Mustache */}
        <path
          d="M49 63 Q55 60 60 63 Q65 60 71 63"
          stroke="#451A03"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />

        {/* Dynamic Mouth: Lip-sync when speaking, warm smile otherwise */}
        {state === 'speaking' ? (
          <motion.ellipse
            cx="60"
            cy="68"
            rx="6"
            ry="3.8"
            fill="#7F1D1D"
            animate={{ ry: [1.5, 4.8, 2.2, 5.2, 1.8] }}
            transition={{ duration: 0.38, repeat: Infinity }}
          />
        ) : state === 'thinking' ? (
          <path d="M55 68 Q60 66 65 68" stroke="#7F1D1D" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M52 66 Q60 73 68 66" stroke="#7F1D1D" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        )}

        {/* Traditional Straw Field Hat */}
        <ellipse cx="60" cy="36" rx="38" ry="8" fill="#EAB308" stroke="#A16207" strokeWidth="1.5" />
        <path
          d="M38 35 C39 18, 48 13, 60 13 C72 13, 81 18, 82 35 Z"
          fill="#FACC15"
          stroke="#A16207"
          strokeWidth="1.5"
        />
        {/* Hat Ribbon */}
        <path d="M39 32 Q60 36 81 32 L82 35 Q60 39 38 35 Z" fill="#15803D" />

        {/* Welcoming Hand Wave (Idle) or Hand on Chin (Thinking) */}
        {state === 'idle' && (
          <motion.g
            animate={{ rotate: [0, 14, -8, 12, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.5 }}
            style={{ originX: '92px', originY: '96px' }}
          >
            <circle cx="96" cy="84" r="6.5" fill="#EBB488" stroke="#C28154" strokeWidth="1.2" />
          </motion.g>
        )}

        {state === 'thinking' && (
          <motion.g
            animate={{ y: [0, -1.5, 0] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          >
            <circle cx="72" cy="75" r="5.5" fill="#EBB488" stroke="#C28154" strokeWidth="1.2" />
          </motion.g>
        )}
      </motion.svg>

      {/* State Badge Indicator */}
      {size === 'lg' && (
        <span
          className={`absolute -bottom-1 right-0 z-20 rounded-full border border-[#0A100C] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shadow ${
            state === 'listening'
              ? 'bg-red-500 text-white'
              : state === 'thinking'
              ? 'bg-amber-400 text-[#0A100C]'
              : state === 'speaking'
              ? 'bg-lime-400 text-[#0A100C]'
              : 'bg-emerald-500 text-white'
          }`}
        >
          {state}
        </span>
      )}
    </div>
  );
};
