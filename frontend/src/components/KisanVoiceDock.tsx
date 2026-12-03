import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAgro } from '../context/AgroContext';
import { queryAssistantApi } from '../services/api';
import { AssistantLanguage, AvatarVoiceState } from '../types/agro';
import { FarmerAvatar } from './FarmerAvatar';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const LANG_CONFIG: Record<
  AssistantLanguage,
  {
    label: string;
    speechLocale: string;
    greeting: string;
    placeholder: string;
    chips: Array<{ emoji: string; label: string; prompt: string }>;
  }
> = {
  en: {
    label: 'English',
    speechLocale: 'en-IN',
    greeting:
      'Namaste! I am Kisan Mitra, your AI farm companion. Tap a quick prompt or speak to inspect fields, trigger irrigation, or scan leaf diseases.',
    placeholder: 'Ask Kisan Mitra (e.g. "Check Field 3 moisture")...',
    chips: [
      { emoji: '🌾', label: 'How are my crops today?', prompt: 'How are my crops today?' },
      { emoji: '💧', label: 'Do I need to water Field 3?', prompt: 'Do I need to water Field 3?' },
      { emoji: '🐛', label: 'Scan leaf for disease', prompt: 'Open disease scanner' },
      { emoji: '🌦️', label: "Today's weather advice", prompt: "Today's weather advice" },
    ],
  },
  kn: {
    label: 'ಕನ್ನಡ',
    speechLocale: 'kn-IN',
    greeting:
      'ನಮಸ್ಕಾರ! ನಾನು ಕಿಸಾನ್ ಮಿತ್ರ. ನಿಮ್ಮ ಕ್ಷೇತ್ರಗಳ ತೇವಾಂಶ ಪರಿಶೀಲಿಸಲು, ನೀರಾವರಿ ಪ್ರಾರಂಭಿಸಲು ಅಥವಾ ಎಲೆ ರೋಗ ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಮಾತನಾಡಿ.',
    placeholder: 'ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ (ಉದಾ: ಕ್ಷೇತ್ರ 3 ತೇವಾಂಶ)...',
    chips: [
      { emoji: '🌾', label: 'ಇಂದಿನ ಬೆಳೆಗಳ ಸ್ಥಿತಿ ಹೇಗಿದೆ?', prompt: 'ಇಂದಿನ ಬೆಳೆಗಳ ಸ್ಥಿತಿ ಹೇಗಿದೆ?' },
      { emoji: '💧', label: 'ಕ್ಷೇತ್ರ 3 ತೇವಾಂಶ ಪರಿಶೀಲಿಸಿ', prompt: 'ಕ್ಷೇತ್ರ 3 ತೇವಾಂಶ ಪರಿಶೀಲಿಸಿ' },
      { emoji: '🐛', label: 'ಎಲೆ ರೋಗ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', prompt: 'ಎಲೆ ರೋಗ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ' },
      { emoji: '🌦️', label: 'ಇಂದಿನ ಹವಾಮಾನ ಸಲಹೆ', prompt: 'ಇಂದಿನ ಹವಾಮಾನ ಸಲಹೆ' },
    ],
  },
  hi: {
    label: 'हिन्दी',
    speechLocale: 'hi-IN',
    greeting:
      'नमस्ते! मैं किसान मित्र हूँ। खेतों की नमी जांचने, सिंचाई शुरू करने या पत्ती रोग स्कैन करने के लिए बोलें या विकल्प चुनें।',
    placeholder: 'किसान मित्र से पूछें (जैसे "खेत 3 की नमी")...',
    chips: [
      { emoji: '🌾', label: 'आज मेरी फसल कैसी है?', prompt: 'आज मेरी फसल कैसी है?' },
      { emoji: '💧', label: 'क्या खेत 3 में पानी देना है?', prompt: 'क्या खेत 3 में पानी देना है?' },
      { emoji: '🐛', label: 'पत्ती रोग स्कैन करें', prompt: 'पत्ती रोग स्कैन करें' },
      { emoji: '🌦️', label: 'आज का मौसम सलाह', prompt: 'आज का मौसम सलाह' },
    ],
  },
};

export const KisanVoiceDock: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    theme,
    assistantOpen,
    openAssistant,
    closeAssistant,
    assistantListenTrigger,
    fieldsData,
    setSelectedFieldId,
    triggerWatering,
    openDrawer,
    setApiOnline,
    showToast,
  } = useAgro();

  const isLight = theme === 'light';
  const [language, setLanguage] = useState<AssistantLanguage>('en');
  const [avatarState, setAvatarState] = useState<AvatarVoiceState>('idle');
  const [muted, setMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [inputText, setInputText] = useState('');
  const [userTranscript, setUserTranscript] = useState<string>('');
  const [caption, setCaption] = useState<string>(LANG_CONFIG.en.greeting);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [actionBadge, setActionBadge] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speakTimerRef = useRef<number | null>(null);

  const stopSpeech = useCallback(() => {
    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakText = useCallback(
    (text: string, lang: AssistantLanguage) => {
      stopSpeech();
      if (muted || !('speechSynthesis' in window)) {
        // Still animate speaking state briefly for lively caption pacing
        setAvatarState('speaking');
        speakTimerRef.current = window.setTimeout(() => {
          setAvatarState('idle');
        }, Math.min(4200, Math.max(1800, text.length * 38)));
        return;
      }

      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = LANG_CONFIG[lang].speechLocale;
        utterance.rate = speechRate;
        const voices = window.speechSynthesis.getVoices();
        const match = voices.find((v) =>
          v.lang.toLowerCase().startsWith(LANG_CONFIG[lang].speechLocale.slice(0, 2).toLowerCase())
        );
        if (match) utterance.voice = match;

        setAvatarState('speaking');
        utterance.onend = () => {
          if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
          setAvatarState('idle');
        };
        utterance.onerror = () => {
          if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
          setAvatarState('idle');
        };
        // Safety timeout in headless browsers where SpeechSynthesis never fires onend
        speakTimerRef.current = window.setTimeout(() => {
          setAvatarState('idle');
        }, Math.min(6000, Math.max(2200, text.length * 50)));

        window.speechSynthesis.speak(utterance);
      } catch {
        setAvatarState('idle');
      }
    },
    [muted, speechRate, stopSpeech]
  );

  const handleLanguageChange = (nextLang: AssistantLanguage) => {
    setLanguage(nextLang);
    stopSpeech();
    setAvatarState('idle');
    setUserTranscript('');
    setActionBadge(null);
    setFollowUps([]);
    setCaption(LANG_CONFIG[nextLang].greeting);
  };

  const submitQuery = useCallback(
    async (queryText: string) => {
      const cleaned = queryText.trim();
      if (!cleaned) return;

      setUserTranscript(cleaned);
      setInputText('');
      setAvatarState('thinking');
      setActionBadge(null);

      const { result, online } = await queryAssistantApi({
        transcript: cleaned,
        language,
        fields: fieldsData.fields,
        weather: fieldsData.weather,
      });
      setApiOnline(online);
      setCaption(result.replyText);
      setFollowUps(result.quickFollowUps);

      // Execute linked dashboard action
      const act = result.action;
      if (act.type === 'SELECT_FIELD' && act.fieldId) {
        setSelectedFieldId(act.fieldId);
        if (location.pathname !== '/dashboard') {
          navigate('/dashboard');
        }
        setActionBadge(`Highlighted ${act.fieldId.replace('-', ' ').toUpperCase()} on Map`);
      } else if (act.type === 'WATER_FIELD' && act.fieldId) {
        setSelectedFieldId(act.fieldId);
        await triggerWatering(act.fieldId);
        if (location.pathname !== '/dashboard') {
          navigate('/dashboard');
        }
        setActionBadge(`Irrigation Active · ${act.fieldId.replace('-', ' ').toUpperCase()}`);
      } else if (act.type === 'OPEN_DRAWER' && act.tab) {
        openDrawer(act.tab);
        setActionBadge(`Opened ${act.tab.toUpperCase()} AI Diagnostics`);
      } else if (act.type === 'NAVIGATE' && act.path) {
        navigate(act.path);
        setActionBadge(`Navigated to ${act.path}`);
      }

      speakText(result.speechText, language);
    },
    [
      fieldsData.fields,
      fieldsData.weather,
      language,
      location.pathname,
      navigate,
      openDrawer,
      setApiOnline,
      setSelectedFieldId,
      speakText,
      triggerWatering,
    ]
  );

  const startVoiceCapture = useCallback(() => {
    stopSpeech();
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!RecCtor) {
      setAvatarState('listening');
      showToast('Browser mic API unavailable — type or tap a Quick Voice Chip below');
      window.setTimeout(() => setAvatarState('idle'), 2000);
      return;
    }

    try {
      const recognition = new RecCtor();
      recognitionRef.current = recognition;
      recognition.lang = LANG_CONFIG[language].speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setAvatarState('listening');
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript ?? '';
        if (spoken) {
          void submitQuery(spoken);
        } else {
          setAvatarState('idle');
        }
      };
      recognition.onerror = () => {
        setAvatarState('idle');
        showToast('Mic access blocked or unavailable — tap a Quick Voice Chip');
      };
      recognition.onend = () => {
        setAvatarState((prev) => (prev === 'listening' ? 'idle' : prev));
      };
      recognition.start();
    } catch {
      setAvatarState('idle');
      showToast('Could not start voice capture — use Quick Voice Chips below');
    }
  }, [language, showToast, stopSpeech, submitQuery]);

  const stopVoiceCapture = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setAvatarState('idle');
  };

  useEffect(() => {
    if (assistantListenTrigger > 0) {
      startVoiceCapture();
    }
  }, [assistantListenTrigger, startVoiceCapture]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const langMeta = LANG_CONFIG[language];

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {assistantOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ duration: 0.22 }}
            className={`w-[calc(100vw-2rem)] sm:w-[410px] overflow-hidden rounded-3xl border shadow-2xl backdrop-blur-xl ${
              isLight
                ? 'border-[#D9CEBC] bg-[#FFFFFF]/95 text-[#14532D]'
                : 'border-white/15 bg-[#0D1711]/95 text-white'
            }`}
          >
            {/* Header with Animated Avatar + Multi-Language Selector */}
            <div
              className={`flex items-center justify-between gap-3 border-b p-4 ${
                isLight
                  ? 'border-[#E7E0D3] bg-[#F7F3EB]'
                  : 'border-white/10 bg-gradient-to-r from-[#13261A] to-[#0D1711]'
              }`}
            >
              <div className="flex items-center gap-3">
                <FarmerAvatar state={avatarState} size="lg" />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-extrabold tracking-tight">Kisan Mitra</h3>
                    <Sparkles className="h-3.5 w-3.5 text-lime-400" />
                  </div>
                  <p className="text-[11px] opacity-70">AgroBuddy Voice Assistant</p>

                  {/* Multi-Language Pill Toggle */}
                  <div className="mt-2 flex items-center gap-1">
                    {(['en', 'kn', 'hi'] as AssistantLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleLanguageChange(code)}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-all ${
                          language === code
                            ? isLight
                              ? 'bg-[#14532D] text-white'
                              : 'bg-lime-400 text-[#0A100C]'
                            : isLight
                            ? 'bg-white text-[#14532D]/70 hover:bg-[#EFE8DA]'
                            : 'bg-white/10 text-white/70 hover:bg-white/20'
                        }`}
                      >
                        {LANG_CONFIG[code].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <button
                  type="button"
                  onClick={closeAssistant}
                  aria-label="Minimize Kisan Mitra"
                  className="rounded-full p-1.5 opacity-70 hover:bg-white/10 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!muted) stopSpeech();
                      setMuted((m) => !m);
                    }}
                    title={muted ? 'Unmute Voice' : 'Mute Voice'}
                    className="rounded-full border border-white/15 px-2 py-1 text-[10px] font-bold hover:bg-white/10"
                  >
                    {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5 text-lime-400" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSpeechRate((r) => (r === 1.0 ? 1.15 : r === 1.15 ? 0.85 : 1.0))
                    }
                    title="Speech speed"
                    className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-bold tabular-nums hover:bg-white/10"
                  >
                    {speechRate}x
                  </button>
                </div>
              </div>
            </div>

            {/* Body: Waveform + Dynamic Speech Bubble Caption */}
            <div className="space-y-3.5 p-4">
              {(avatarState === 'listening' || avatarState === 'speaking') && (
                <div className="flex items-center justify-center gap-1 py-1">
                  {[0.4, 0.9, 0.6, 1, 0.5, 0.85, 0.45].map((heightFactor, idx) => (
                    <motion.span
                      key={idx}
                      className={`w-1.5 rounded-full ${
                        avatarState === 'listening' ? 'bg-red-400' : 'bg-lime-400'
                      }`}
                      animate={{ height: [6, 22 * heightFactor, 8] }}
                      transition={{
                        duration: 0.55,
                        repeat: Infinity,
                        delay: idx * 0.08,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                  <span className="ml-2 text-[11px] font-bold uppercase tracking-wider opacity-75">
                    {avatarState === 'listening' ? 'Listening to farmer...' : 'Kisan Mitra speaking...'}
                  </span>
                </div>
              )}

              {userTranscript && (
                <div className="flex justify-end">
                  <div
                    className={`max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs font-medium ${
                      isLight ? 'bg-[#14532D] text-white' : 'bg-lime-400/20 text-lime-200 border border-lime-400/30'
                    }`}
                  >
                    “{userTranscript}”
                  </div>
                </div>
              )}

              {/* Speech-Bubble Caption */}
              <div
                className={`rounded-2xl rounded-tl-sm border p-3.5 text-xs leading-relaxed ${
                  isLight
                    ? 'border-[#E7E0D3] bg-[#FAF7F0] text-[#14532D]'
                    : 'border-white/10 bg-white/5 text-white/90'
                }`}
              >
                {avatarState === 'thinking' ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-amber-400">
                    Consulting AgroSense ML telemetry...
                  </span>
                ) : (
                  <p>{caption}</p>
                )}

                {actionBadge && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {actionBadge}
                  </div>
                )}
              </div>

              {/* Quick Voice Starter Chips */}
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-60">
                  Quick Voice Prompts
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {langMeta.chips.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => void submitQuery(chip.prompt)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        isLight
                          ? 'border-[#D9CEBC] bg-[#F7F3EB] hover:bg-[#EFE8DA]'
                          : 'border-white/15 bg-white/5 hover:border-lime-400/50 hover:bg-lime-400/10'
                      }`}
                    >
                      {chip.emoji} {chip.label}
                    </button>
                  ))}
                  {followUps.slice(0, 2).map((fu) => (
                    <button
                      key={fu}
                      type="button"
                      onClick={() => void submitQuery(fu)}
                      className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      ↳ {fu}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Mic Button + Fallback Text Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuery(inputText);
                }}
                className="flex items-center gap-2 pt-1"
              >
                <button
                  type="button"
                  onClick={avatarState === 'listening' ? stopVoiceCapture : startVoiceCapture}
                  title={avatarState === 'listening' ? 'Stop Listening' : 'Speak Command'}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all shadow ${
                    avatarState === 'listening'
                      ? 'bg-red-500 text-white animate-pulse'
                      : isLight
                      ? 'bg-[#14532D] text-white hover:bg-emerald-900'
                      : 'bg-lime-400 text-[#0A100C] hover:bg-lime-300'
                  }`}
                >
                  {avatarState === 'listening' ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={langMeta.placeholder}
                  className={`flex-1 rounded-full border px-3.5 py-2 text-xs focus:outline-none ${
                    isLight
                      ? 'border-[#D9CEBC] bg-[#FAF7F0] text-[#14532D] focus:border-emerald-700'
                      : 'border-white/15 bg-black/40 text-white focus:border-lime-400'
                  }`}
                />

                <button
                  type="submit"
                  aria-label="Send voice command"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isLight
                      ? 'border-[#D9CEBC] bg-[#F7F3EB] text-[#14532D] hover:bg-[#EFE8DA]'
                      : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Collapsed Launcher Pill */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => (assistantOpen ? closeAssistant() : openAssistant(false))}
        className={`group flex items-center gap-3 rounded-full border p-1.5 pr-4 shadow-glass backdrop-blur-xl transition-all ${
          isLight
            ? 'border-[#D9CEBC] bg-white/95 text-[#14532D]'
            : 'border-lime-400/35 bg-[#101C14]/90 text-white'
        }`}
      >
        <FarmerAvatar state={assistantOpen ? avatarState : 'idle'} size="sm" />
        <div className="text-left">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <span>Kisan Mitra AI</span>
            <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
          </div>
          <div className="text-[10px] opacity-70">
            {assistantOpen ? 'Dock Open · Tap to minimize' : 'Voice Help · EN / ಕ / हिं'}
          </div>
        </div>
      </motion.button>
    </div>
  );
};
