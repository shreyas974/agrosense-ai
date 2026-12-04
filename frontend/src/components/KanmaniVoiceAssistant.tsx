import { apiFetch } from '../lib/apiFetch';
import {
  runKanmaniVoiceAgent,
  type ActiveLeafScanContext,
  type GuardrailReason,
  type KanmaniAgentResponse,
} from '../lib/kanmaniVoiceAgent';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
  guardrailTriggered?: boolean;
  guardrailReason?: GuardrailReason;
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
const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const HAS_LIVE_BACKEND = Boolean(API_BASE) || IS_LOCAL_HOST;

const QUICK_PROMPTS: Record<LockedLang, string[]> = {
  en: [
    'How did the quantum model diagnose my tomato leaf?',
    'Explain the Evaluation Matrix and 97.10% accuracy',
    'How should I manage Tomato Early Blight safely?',
    'How does the Gazebo rover follow its route?',
  ],
  kn: [
    'ಕ್ವಾಂಟಮ್ ಮತ್ತು ಕ್ಲಾಸಿಕಲ್ ಮಾದರಿ ಹೇಗೆ ರೋಗ ಪತ್ತೆಹಚ್ಚಿತು?',
    'ಮೌಲ್ಯಮಾಪನ ಮ್ಯಾಟ್ರಿಕ್ಸ್ ಮತ್ತು 97.10% ನಿಖರತೆ ವಿವರಿಸಿ',
    'ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ ನಿಯಂತ್ರಣ ಹೇಗೆ?',
    'ರೋವರ್ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಏನು?',
  ],
};

const WAVE_BARS = [0.35, 0.7, 0.5, 0.95, 0.65, 1, 0.55, 0.85, 0.45, 0.9, 0.6, 0.8, 0.4, 0.72];

export const KanmaniVoiceAssistant: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const speechRun = useRef(0);
  const requestBusy = useRef(false);
  const [latestScan, setLatestScan] = useState<ActiveLeafScanContext | null>(() => {
    try {
      const raw = sessionStorage.getItem('kanmani_latest_scan');
      return raw ? (JSON.parse(raw) as ActiveLeafScanContext) : null;
    } catch {
      return null;
    }
  });
  const [connectionNote, setConnectionNote] = useState(
    'Kanmani Local Website Agent · Guardrailed for AgroSense AI only'
  );

  useEffect(() => {
    const onScan = (ev: Event) => {
      const detail = (ev as CustomEvent<ActiveLeafScanContext>).detail;
      if (!detail?.displayNameEn) return;
      setLatestScan(detail);
      const qPct = ((detail.quantum?.confidence ?? 0.94) * 100).toFixed(1);
      setConnectionNote(`Active Scan: ${detail.displayNameEn} · Quantum ${qPct}%`);
    };
    window.addEventListener('kanmani:scan-result', onScan);
    return () => window.removeEventListener('kanmani:scan-result', onScan);
  }, []);
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<LockedLang>('en');
  const [voice, setVoice] = useState<VoiceGender>('FEMALE');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsStatus, setTtsStatus] = useState('Choose Replay to hear a response');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome to Kanmani. Upload and scan any tomato leaf on Quantum Disease Lab (/predict) or Rover Console, then ask me in English or Kannada about the Quantum VQC vs. Classical diagnosis.',
      lang: 'en',
      voice: 'FEMALE',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length) voicesRef.current = list;
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  const stopSpeech = useCallback(() => {
    speechRun.current += 1;
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    speechRun.current += 1;
    recogRef.current?.stop();
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  const speakResponse = useCallback(async (text: string, targetLang: LockedLang, targetVoice: VoiceGender, topic?: string) => {
    stopSpeech();
    const run = speechRun.current;
    setSpeaking(true);
    const playStaticKannadaNeural = async (): Promise<boolean> => {
      if (targetLang !== 'kn') return false;
      const validTopics = new Set(['quantum-vqc', 'gazebo-rover', 'soil-irrigation', 'crop-advisory', 'general']);
      const safeTopic = topic && validTopics.has(topic) ? topic : 'general';
      const genderKey = targetVoice === 'MALE' ? 'male' : 'female';
      const clipUrl = `/audio/kn/${safeTopic}_${genderKey}.mp3`;
      try {
        const audio = new Audio(clipUrl);
        audioRef.current = audio;
        audio.onended = () => {
          if (run === speechRun.current) setSpeaking(false);
        };
        audio.onerror = () => {
          if (run === speechRun.current) setSpeaking(false);
        };
        setTtsStatus(
          targetVoice === 'MALE'
            ? 'Neural Kannada · kn-IN-GaganNeural (Male)'
            : 'Neural Kannada · kn-IN-SapnaNeural (Female)'
        );
        await audio.play();
        return true;
      } catch {
        return false;
      }
    };
    const browserSpeech = () => {
      if (run !== speechRun.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setTtsStatus('Audio is unavailable in this browser. Your answer is shown below.');
        setSpeaking(false);
        return;
      }
      const voices = window.speechSynthesis.getVoices().length
        ? window.speechSynthesis.getVoices()
        : voicesRef.current;
      const langPrefix = targetLang === 'kn' ? 'kn' : 'en';
      const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
      const indian = matching.filter((v) => v.lang.toLowerCase().includes('in'));
      const pool = indian.length ? indian : matching;
      const femaleRe = /female|sapna|neerja|zira|samantha|victoria|karen|veena|heera|kalpana|google.*female/i;
      const maleRe = /male|gagan|prabhat|ravi|david|daniel|alex|rishi|google.*male/i;
      const preferred =
        pool.find((v) => (targetVoice === 'FEMALE' ? femaleRe.test(v.name) : maleRe.test(v.name))) ||
        pool[0] ||
        null;

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang === 'kn' ? 'kn-IN' : 'en-IN';
      if (preferred) {
        utterance.voice = preferred;
      }
      utterance.rate = 0.98;
      utterance.pitch = targetVoice === 'FEMALE' ? 1.06 : 0.9;
      utterance.onstart = () => {
        if (run === speechRun.current) setSpeaking(true);
      };
      utterance.onend = () => {
        if (run === speechRun.current) setSpeaking(false);
      };
      utterance.onerror = (event) => {
        if (run !== speechRun.current) return;
        setSpeaking(false);
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setTtsStatus('Audio could not play on this device. Try Replay or read the response.');
        }
      };

      setTtsStatus(
        preferred
          ? `Device voice: ${preferred.name} (${utterance.lang})`
          : `Browser speech (${utterance.lang})`
      );

      // Delay speak slightly after cancel() to avoid Chromium's same-tick silent-drop bug
      window.setTimeout(() => {
        if (run !== speechRun.current) return;
        try {
          window.speechSynthesis.resume();
          window.speechSynthesis.speak(utterance);
        } catch {
          setSpeaking(false);
          setTtsStatus('Audio could not start. Click Replay to try again.');
        }
      }, 50);
    };
    if (HAS_LIVE_BACKEND) {
      try {
        const res = await apiFetch(`${API_BASE}/api/speak`, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({schemaVersion:'1.0',text,lang:targetLang,voice:targetVoice}),
        });
        if (!res.ok || !res.headers.get('Content-Type')?.startsWith('audio/')) throw new Error('Audio unavailable');
        const blob = await res.blob();
        if (run !== speechRun.current) return;
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {if(run === speechRun.current)setSpeaking(false);};
        audio.onerror = browserSpeech;
        setTtsStatus(`Service voice · ${targetLang} · ${targetVoice.toLowerCase()}`);
        await audio.play();
        return;
      } catch {
        if (await playStaticKannadaNeural()) return;
        browserSpeech();
        return;
      }
    }
    if (await playStaticKannadaNeural()) return;
    browserSpeech();
  }, [stopSpeech]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean || requestBusy.current) return;
      requestBusy.current = true;
      stopSpeech();
      setInput('');
      setBusy(true);
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: clean, lang, time: now },
      ]);

      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
      const appendAgentReply = (res: KanmaniAgentResponse, runtimeLabel: string) => {
        setConnectionNote(
          res.guardrailTriggered
            ? `Website Guardrail Active (${res.guardrailReason ?? 'policy'}) · ${runtimeLabel}`
            : latestScan && res.qmlContextUsed
              ? `Active Scan: ${latestScan.displayNameEn} · ${runtimeLabel}`
              : `Kanmani Website Agent · ${runtimeLabel}`
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            lang,
            voice,
            topic: res.topic,
            qmlUsed: res.qmlContextUsed,
            guardrailTriggered: res.guardrailTriggered,
            guardrailReason: res.guardrailReason,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        if (autoSpeak) {
          void speakResponse(res.spokenText || res.reply, lang, voice, res.topic);
        }
      };

      try {
        // Primary: Vercel-deployed local website voice agent (/api/voice-agent)
        if (!IS_LOCAL_HOST) {
          const res = await fetch('/api/voice-agent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: clean,
              lang,
              voice,
              currentPath,
              latestScan,
            }),
            signal: AbortSignal.timeout(8000),
          });
          if (res.ok) {
            const data = (await res.json()) as KanmaniAgentResponse;
            if (typeof data.reply === 'string' && data.reply.trim()) {
              appendAgentReply(data, 'Vercel Local Agent');
              return;
            }
          }
        }
        // Fallback / Localhost: Run identical guardrailed local website agent in-browser
        const localRes = runKanmaniVoiceAgent({
          message: clean,
          lang,
          voice,
          currentPath,
          latestScan,
        });
        appendAgentReply(localRes, IS_LOCAL_HOST ? 'Local Website Agent' : 'Vercel Agent (Browser Fallback)');
      } catch {
        const localRes = runKanmaniVoiceAgent({
          message: clean,
          lang,
          voice,
          currentPath,
          latestScan,
        });
        appendAgentReply(localRes, 'Local Website Agent');
      } finally {
        requestBusy.current = false;
        setBusy(false);
      }
    },
    [autoSpeak, lang, latestScan, speakResponse, stopSpeech, voice]
  );

  const toggleMic = () => {
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    stopSpeech();
    if (busy) return;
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
    recog.onerror = (event) => {
      setListening(false);
      const errors: Record<string,string> = {
        'not-allowed':'Microphone permission was denied. Enable it in browser settings or type below.',
        'audio-capture':'No microphone is available. Connect one or type below.',
        'network':'Speech recognition could not connect. Please type your question.',
        'no-speech':'No speech was detected. Try again or type below.',
      };
      setTtsStatus(errors[event.error] || 'Voice input stopped. You can type your question below.');
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    try { recog.start(); } catch { setListening(false); setTtsStatus('Microphone could not start. Please type your question.'); }
  };

  const syncVoiceConfig = (nextLang: LockedLang, nextVoice: VoiceGender) => {
    stopSpeech();
    recogRef.current?.stop();
    setListening(false);
    setLang(nextLang);
    setVoice(nextVoice);
    setTtsStatus('Language selected. Device voice availability varies.');
    // Preferences belong to this conversation, not a global robot configuration endpoint.
  };
  const closeAssistant = () => { stopSpeech(); recogRef.current?.stop(); setListening(false); setOpen(false); };

  return (
    <div className="voice-shell fixed z-50">
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            aria-label="Kanmani Conversational AI Voice Assistant"
            className="voice-panel mb-3 flex flex-col overflow-hidden rounded-3xl text-specimen-text"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-specimen-elevated px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-specimen-accent text-specimen-bg font-bold">
                  <Atom className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-extrabold">
                    Kanmani <span className="font-kannada text-specimen-accent">ಕಣ್ಮಣಿ</span>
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
                  onClick={() => { stopSpeech(); setAutoSpeak((v) => !v); }}
                  aria-label={autoSpeak ? "Mute automatic speech" : "Enable automatic speech"}
                  title="Toggle auto voice playback"
                  className="rounded-full p-2 text-slate-300 hover:bg-white/10"
                >
                  {autoSpeak ? <Volume2 className="h-4 w-4 text-specimen-accent" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={closeAssistant}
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
                    lang === 'en' ? 'bg-specimen-accent text-specimen-bg' : 'text-slate-300'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig('kn', voice)}
                  className={`flex-1 rounded-full py-1 font-kannada font-bold transition-colors ${
                    lang === 'kn' ? 'bg-specimen-accent text-specimen-bg' : 'text-slate-300'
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
                    voice === 'FEMALE' ? 'bg-specimen-accent text-specimen-bg' : 'text-slate-300'
                  }`}
                >
                  Female
                </button>
                <button
                  type="button"
                  onClick={() => void syncVoiceConfig(lang, 'MALE')}
                  className={`flex-1 rounded-full py-1 font-bold transition-colors ${
                    voice === 'MALE' ? 'bg-specimen-accent text-specimen-bg' : 'text-slate-300'
                  }`}
                >
                  Male
                </button>
              </div>
            </div>

            {/* Animated Real-Time Audio Waveform Visualizer */}
            <div className="flex items-center justify-between border-b border-white/10 console-canvas px-4 py-2">
              <div className="flex h-7 items-center gap-1" aria-hidden="true">
                {WAVE_BARS.map((amp, i) => (
                  <motion.span
                    key={i}
                    className={`w-1 rounded-full ${
                      listening ? 'bg-specimen-accent' : speaking ? 'bg-specimen-accent' : 'bg-slate-600'
                    }`}
                    animate={
                      (listening || speaking) && !reducedMotion
                        ? { height: [6, Math.round(amp * 24), 8, Math.round(amp * 18), 6] }
                        : { height: 5 }
                    }
                    transition={
                      (listening || speaking) && !reducedMotion
                        ? { duration: 0.65 + (i % 4) * 0.12, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.2 }
                    }
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] text-slate-400 truncate max-w-[190px]">
                {listening ? 'LISTENING…' : speaking ? 'SPEAKING…' : 'Ready to help'}
              </span>
            </div>

            <p role="status" className="px-4 py-2 text-xs text-specimen-muted border-b border-specimen-border">{connectionNote}</p>
            <p role="status" className="px-4 py-2 text-xs text-specimen-muted">{ttsStatus}</p>
            {speaking && <button type="button" onClick={stopSpeech} className="text-specimen-accent">Stop audio</button>}

            {/* Chat Log */}
            <div ref={scrollRef} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-specimen-accent text-specimen-bg font-medium'
                        : 'border border-white/10 bg-white/[0.06] text-slate-100'
                    } ${m.lang === 'kn' ? 'font-kannada' : ''}`}
                  >
                    {m.text}
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-500">
                    <span>{m.time}</span>
                    {m.qmlUsed && <span className="text-cyan-300">QML-grounded</span>}
                    {m.guardrailTriggered && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                        Guardrail · {m.guardrailReason}
                      </span>
                    )}
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => void speakResponse(m.text, m.lang, voice, m.topic)}
                        className="text-specimen-accent hover:underline"
                      >
                        Replay
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="font-mono text-[11px] text-specimen-accent animate-pulse">
                  Preparing your response…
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
                    : 'border border-white/15 bg-white/10 text-specimen-accent hover:bg-specimen-accent hover:text-specimen-bg'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                aria-label="Your question"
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-specimen-accent text-specimen-bg disabled:opacity-40"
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
        onClick={() => open ? closeAssistant() : setOpen(true)}
        className="voice-launcher flex items-center gap-2.5 rounded-full px-4 py-3 text-xs font-bold"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-specimen-accent text-specimen-bg">
          <MessageSquare className="h-4 w-4" />
        </span>
        <span>
          Kanmani <span className="font-kannada text-specimen-accent">ಕಣ್ಮಣಿ</span> Voice AI
        </span>
      </motion.button>
    </div>
  );
};

