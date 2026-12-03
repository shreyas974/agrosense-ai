import { apiFetch } from '../lib/apiFetch';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Atom,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

type LockedLang = 'en' | 'kn';
type VoiceGender = 'FEMALE' | 'MALE';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  lang: LockedLang;
  voice?: VoiceGender;
  topic?: string;
  qmlUsed?: boolean;
  time: string;
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

const QUICK_PROMPTS: Record<LockedLang, string[]> = {
  en: [
    'How did the quantum model diagnose my tomato leaf?',
    'How should I treat Tomato Early Blight safely?',
    'What soil health and drip irrigation practices work best?',
    'Where is the Gazebo rover right now?',
  ],
  kn: [
    'ಕ್ವಾಂಟಮ್ ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ಮಾದರಿ ಹೇಗೆ ರೋಗ ಪತ್ತೆಹಚ್ಚಿತು?',
    'ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ ನಿಯಂತ್ರಣ ಹೇಗೆ?',
    'ಟೊಮೆಟೊ ಬೆಳೆಗೆ ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಮತ್ತು ಹನಿ ನೀರಾವರಿ ಸಲಹೆ ನೀಡಿ',
    'ರೋವರ್ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಏನು?',
  ],
};

const WAVE_BARS = [0.35, 0.7, 0.5, 0.95, 0.65, 1, 0.55, 0.85, 0.45, 0.9, 0.6, 0.8, 0.4, 0.72];

export const KanmaniVoiceAssistant: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<LockedLang>('en');
  const [voice, setVoice] = useState<VoiceGender>('FEMALE');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsStatus, setTtsStatus] = useState('Neural TTS (kn-IN / en-IN) + Web Speech fallback');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Kanmani online. Ask any tomato farming, soil, irrigation, or Classical vs. Quantum diagnosis question in English or Kannada.',
      lang: 'en',
      voice: 'FEMALE',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  const speakResponse = useCallback(
    async (text: string, targetLang: LockedLang, targetVoice: VoiceGender) => {
      setSpeaking(true);
      try {
        const res = await apiFetch(`${API_BASE}/api/speak`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schemaVersion: '1.0', text, lang: targetLang, voice: targetVoice }),
        });
        if (res.ok) {
          const voiceId = res.headers.get('X-Kanmani-Voice') || `${targetLang}-${targetVoice}`;
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
          setTtsStatus(`Neural TTS · ${voiceId}`);
          setTimeout(() => {
            const el = audioRef.current;
            if (!el) return;
            el.onended = () => setSpeaking(false);
            el.onerror = () => setSpeaking(false);
            void el.play().catch(() => setSpeaking(false));
          }, 50);
          return;
        }
      } catch {
        // Fall through to browser speechSynthesis
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = targetLang === 'kn' ? 'kn-IN' : 'en-IN';
        u.pitch = targetVoice === 'FEMALE' ? 1.12 : 0.85;
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
        setTtsStatus(`Web Speech fallback (${u.lang})`);
        window.speechSynthesis.speak(u);
      } else {
        setTtsStatus('Text-only mode (SpeechSynthesis unavailable)');
        setSpeaking(false);
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean || busy) return;
      setInput('');
      setBusy(true);
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: clean, lang, time: now },
      ]);

      try {
        const res = await apiFetch(`${API_BASE}/api/kanmani/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: clean, lang, voice }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          reply: string;
          spokenText: string;
          topic: string;
          qmlContextUsed: boolean;
        };
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply,
            lang,
            voice,
            topic: data.topic,
            qmlUsed: data.qmlContextUsed,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        if (autoSpeak) {
          void speakResponse(data.spokenText || data.reply, lang, voice);
        }
      } catch {
        const fallback =
          lang === 'kn'
            ? 'ಕಣ್ಮಣಿ ಬ್ಯಾಕೆಂಡ್ ಸೇವೆ (:8000) ತಾತ್ಕಾಲಿಕವಾಗಿ ಸಂಪರ್ಕದಲ್ಲಿಲ್ಲ. ದಯವಿಟ್ಟು FastAPI ಸೇವೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.'
            : 'Kanmani backend (:8000) is temporarily unreachable. Verify FastAPI is running on port 8000.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: fallback,
            lang,
            voice,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [autoSpeak, busy, lang, speakResponse, voice]
  );

  const toggleMic = () => {
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setTtsStatus('Browser SpeechRecognition unsupported — type your question below.');
      return;
    }
    const recog = new Ctor();
    recog.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    recog.continuous = false;
    recog.interimResults = true;
    recog.onresult = (ev) => {
      let full = '';
      let isFinal = false;
      for (let i = 0; i < ev.results.length; i++) {
        full += ev.results[i][0].transcript;
        if (ev.results[i].isFinal) isFinal = true;
      }
      setInput(full);
      if (isFinal && full.trim()) {
        setListening(false);
        void sendMessage(full);
      }
    };
    recog.onerror = () => setListening(false);
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    recog.start();
  };

  const syncVoiceConfig = async (nextLang: LockedLang, nextVoice: VoiceGender) => {
    setLang(nextLang);
    setVoice(nextVoice);
    try {
      await apiFetch(`${API_BASE}/api/voice/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: nextLang, voice: nextVoice }),
      });
    } catch {
      // Non-fatal
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            aria-label="Kanmani Conversational AI Voice Assistant"
            className="mb-3 flex h-[560px] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-lime-400/25 bg-[#09120D]/95 text-white shadow-glass backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-emerald-950/90 to-[#0B1710] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-400 text-[#0A100C] font-bold">
                  <Atom className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-extrabold">
                    Kanmani <span className="font-kannada text-lime-300">ಕಣ್ಮಣಿ</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {lang === 'kn' ? 'LOCKED: ಕನ್ನಡ (kn)' : 'LOCKED: English (en)'} ·{' '}
                    {voice === 'FEMALE' ? 'Female' : 'Male'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  title="Toggle auto voice playback"
                  className="rounded-full p-2 text-slate-300 hover:bg-white/10"
                >
                  {autoSpeak ? <Volume2 className="h-4 w-4 text-lime-300" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Kanmani Voice Assistant"
                  className="rounded-full p-2 text-slate-300 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Locked Language + Male/Female Switch */}
            <div className="grid grid-cols-2 gap-2 border-b border-white/10 bg-white/[0.02] px-3 py-2 text-[11px]">
              <div className="flex rounded-full border border-white/10 bg-black/30 p-0.5">
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig('en', voice)}
                  className={`flex-1 rounded-full py-1 font-bold transition-colors ${
                    lang === 'en' ? 'bg-lime-400 text-[#0A100C]' : 'text-slate-300'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig('kn', voice)}
                  className={`flex-1 rounded-full py-1 font-kannada font-bold transition-colors ${
                    lang === 'kn' ? 'bg-lime-400 text-[#0A100C]' : 'text-slate-300'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
              </div>
              <div className="flex rounded-full border border-white/10 bg-black/30 p-0.5">
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig(lang, 'FEMALE')}
                  className={`flex-1 rounded-full py-1 font-bold transition-colors ${
                    voice === 'FEMALE' ? 'bg-emerald-400 text-[#0A100C]' : 'text-slate-300'
                  }`}
                >
                  Female
                </button>
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig(lang, 'MALE')}
                  className={`flex-1 rounded-full py-1 font-bold transition-colors ${
                    voice === 'MALE' ? 'bg-cyan-400 text-[#0A100C]' : 'text-slate-300'
                  }`}
                >
                  Male
                </button>
              </div>
            </div>

            {/* Animated Real-Time Audio Waveform Visualizer */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#060C09] px-4 py-2">
              <div className="flex h-7 items-center gap-1" aria-hidden="true">
                {WAVE_BARS.map((amp, i) => (
                  <motion.span
                    key={i}
                    className={`w-1 rounded-full ${
                      listening ? 'bg-emerald-400' : speaking ? 'bg-lime-400' : 'bg-slate-600'
                    }`}
                    animate={
                      listening || speaking
                        ? { height: [6, Math.round(amp * 24), 8, Math.round(amp * 18), 6] }
                        : { height: 5 }
                    }
                    transition={
                      listening || speaking
                        ? { duration: 0.65 + (i % 4) * 0.12, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.2 }
                    }
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] text-slate-400 truncate max-w-[190px]">
                {listening ? 'LISTENING…' : speaking ? 'SPEAKING…' : ttsStatus}
              </span>
            </div>

            {audioUrl && (
              <div className="border-b border-white/10 bg-black/30 px-3 py-1.5">
                <audio ref={audioRef} src={audioUrl} controls className="h-8 w-full" />
              </div>
            )}

            {/* Chat Log */}
            <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-lime-400 text-[#0A100C] font-medium'
                        : 'border border-white/10 bg-white/[0.06] text-slate-100'
                    } ${m.lang === 'kn' ? 'font-kannada' : ''}`}
                  >
                    {m.text}
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-500">
                    <span>{m.time}</span>
                    {m.qmlUsed && <span className="text-cyan-300">QML-grounded</span>}
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => void speakResponse(m.text, m.lang, voice)}
                        className="text-lime-300 hover:underline"
                      >
                        Replay
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="font-mono text-[11px] text-lime-300 animate-pulse">
                  Kanmani reasoning with QML &amp; agronomy knowledge…
                </div>
              )}
            </div>

            {/* Quick Prompts */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2">
              {QUICK_PROMPTS[lang].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className={`shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-slate-200 hover:border-lime-400/50 hover:text-lime-200 ${
                    lang === 'kn' ? 'font-kannada' : ''
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Mic + Text Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-white/10 bg-black/40 p-3"
            >
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop listening' : 'Start voice input'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                  listening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'border border-white/15 bg-white/10 text-lime-300 hover:bg-lime-400 hover:text-[#0A100C]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  lang === 'kn'
                    ? 'ಕನ್ನಡದಲ್ಲಿ ಕೃಷಿ ಅಥವಾ QML ಪ್ರಶ್ನೆ ಕೇಳಿ…'
                    : 'Ask Kanmani any farming or QML question…'
                }
                className={`flex-1 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white outline-none focus:border-lime-400 ${
                  lang === 'kn' ? 'font-kannada' : ''
                }`}
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-400 text-[#0A100C] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Toggle Pill */}
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-full border border-lime-400/40 bg-gradient-to-r from-[#102619] to-[#173a25] px-4 py-3 text-xs font-bold text-white shadow-glass"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lime-400 text-[#0A100C]">
          <MessageSquare className="h-4 w-4" />
        </span>
        <span>
          Kanmani <span className="font-kannada text-lime-300">ಕಣ್ಮಣಿ</span> Voice AI
        </span>
      </motion.button>
    </div>
  );
};

