import React, { useState } from 'react';
import {
  CheckCircle2,
  MessageSquareText,
  MicOff,
  Send,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ConversationMessage, SystemStateMode } from '../../fixtures/fixtures';

interface FarmerConversationPanelProps {
  messages: ConversationMessage[];
  systemState: SystemStateMode;
  voiceOutputEnabled: boolean;
  onToggleVoiceOutput: () => void;
  onSendCommand: (command: string) => void;
}

const QUICK_ACTIONS = [
  { label: 'Approve Synthesis', command: 'Approve targeted organic synthesis' },
  { label: 'Pause Rover', command: 'Pause rover immediately' },
  { label: 'Explain Quantum Scan', command: 'Explain Quantum VQC evidence' },
  { label: 'Inspect Row 3, Plant 5', command: 'Inspect Row 3 Plant 5' },
];

export const FarmerConversationPanel: React.FC<FarmerConversationPanelProps> = ({
  messages,
  systemState,
  voiceOutputEnabled,
  onToggleVoiceOutput,
  onSendCommand,
}) => {
  const [draft, setDraft] = useState('');
  const isDenied = systemState === 'DENIED';

  if (systemState === 'LOADING') {
    return (
      <section aria-label="Farmer Conversation Panel" className="rounded-2xl border border-white/15 bg-[#0A1310] p-4 space-y-3">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-800" />
        <div className="h-36 animate-pulse rounded-xl bg-slate-900" />
      </section>
    );
  }

  return (
    <section
      aria-label="Farmer Conversation Panel Multimodal Voice and Text"
      className="flex flex-col rounded-2xl border border-emerald-500/25 bg-[#0A1310] p-4 text-slate-100 shadow-xl space-y-3"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-emerald-300" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-emerald-300">
            Farmer Conversation (Voice + Visible Transcript)
          </h3>
        </div>

        <button
          type="button"
          disabled={isDenied}
          onClick={onToggleVoiceOutput}
          aria-pressed={voiceOutputEnabled && !isDenied}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-45 ${
            voiceOutputEnabled && !isDenied
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800'
          }`}
        >
          {isDenied ? (
            <>
              <MicOff className="h-3.5 w-3.5 text-red-300" />
              Audio Blocked
            </>
          ) : voiceOutputEnabled ? (
            <>
              <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
              Spoken Audio On
            </>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5" />
              Text Transcript Only
            </>
          )}
        </button>
      </div>

      {/* DENIED State Recovery Banner */}
      {isDenied && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-400/60 bg-red-500/15 px-3 py-2.5 text-xs text-red-100"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-300 mt-0.5" />
          <div>
            <strong className="font-bold text-red-200">
              Microphone &amp; Audio Permission Denied:
            </strong>{' '}
            Enable browser microphone/sound permissions to restore voice cues, or continue seamlessly
            with the text input and quick-action buttons below.
          </div>
        </div>
      )}

      {/* Synchronized Transcript Feed */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Synchronized Voice and Text Transcript"
        className="max-h-56 space-y-2.5 overflow-y-auto pr-1"
      >
        {messages.map((msg) => {
          const isFarmer = msg.sender === 'farmer';
          return (
            <div
              key={msg.id}
              className={`rounded-xl border p-3 text-xs ${
                isFarmer
                  ? 'ml-6 border-cyan-400/40 bg-cyan-500/15 text-cyan-50'
                  : 'mr-4 border-white/15 bg-[#0E1A16] text-slate-100'
              }`}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold uppercase tracking-wide text-emerald-300">
                  {isFarmer ? 'Farmer Command' : 'Agro-Defense System'}
                </span>
                <div className="flex items-center gap-2">
                  {msg.audioCueLabel && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                      {msg.audioCueLabel}
                    </span>
                  )}
                  <span className="font-mono text-slate-300 tabular-nums">{msg.timestamp}</span>
                </div>
              </div>
              <p className="leading-relaxed text-white">{msg.transcript}</p>

              {msg.requiresAction && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSendCommand('Approve targeted organic synthesis')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Synthesis
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendCommand('Pause rover immediately')}
                    className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    Hold Rover
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Action Button Alternatives (Mandatory Accessible Fallback for Voice) */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_ACTIONS.map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={() => onSendCommand(qa.command)}
            className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {qa.label}
          </button>
        ))}
      </div>

      {/* Visible Text Input Alternative */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          onSendCommand(draft);
          setDraft('');
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="farmer-command-input" className="sr-only">
          Enter farmer command or query
        </label>
        <input
          id="farmer-command-input"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type command (e.g. 'Approve synthesis', 'Inspect Row 3 Plant 5')..."
          className="flex-1 rounded-xl border border-slate-600 bg-[#060b09] px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400"
        />
        <button
          type="submit"
          aria-label="Send farmer command"
          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </form>
    </section>
  );
};
