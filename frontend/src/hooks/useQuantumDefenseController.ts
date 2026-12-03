import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BASE_CAMP_COORDS,
  ConversationMessage,
  EVIDENCE_FIXTURE,
  FSM_PHASE_LABELS,
  FSM_SEQUENCE,
  INITIAL_CONVERSATION_FIXTURE,
  INITIAL_ROVER_FIXTURE,
  INITIAL_TIMELINE_FIXTURE,
  MissionTimelineEvent,
  PlantRecord,
  RoverFSMPhase,
  RoverTelemetry,
  SYSTEM_STATE_METADATA,
  SystemStateMode,
  createInitialPlantsFixture,
} from '../fixtures/fixtures';

export function useReducedMotion() {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [manualOverride, setManualOverride] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const toggleManualReducedMotion = useCallback(() => {
    setManualOverride((prev) => !prev);
  }, []);

  return {
    reducedMotion: osReduced || manualOverride,
    osReduced,
    manualReducedMotion: manualOverride,
    toggleManualReducedMotion,
  };
}

export type EvidenceModelTab = 'quantum' | 'classical';

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function moveTowards(
  curr: { x: number; z: number },
  target: { x: number; z: number },
  step: number
): { x: number; z: number; arrived: boolean } {
  const dx = target.x - curr.x;
  const dz = target.z - curr.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= step) {
    return { x: target.x, z: target.z, arrived: true };
  }
  return {
    x: Number((curr.x + (dx / dist) * step).toFixed(2)),
    z: Number((curr.z + (dz / dist) * step).toFixed(2)),
    arrived: false,
  };
}

export function useQuantumDefenseController() {
  const {
    reducedMotion,
    osReduced,
    manualReducedMotion,
    toggleManualReducedMotion,
  } = useReducedMotion();

  const [systemState, setSystemState] = useState<SystemStateMode>('ACTIVE');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [plants, setPlants] = useState<PlantRecord[]>(() => createInitialPlantsFixture());
  const [selectedPlantId, setSelectedPlantId] = useState<string>('P-R3C5');
  const [rover, setRover] = useState<RoverTelemetry>(() => structuredClone(INITIAL_ROVER_FIXTURE));
  const [timeline, setTimeline] = useState<MissionTimelineEvent[]>(() =>
    structuredClone(INITIAL_TIMELINE_FIXTURE)
  );
  const [conversation, setConversation] = useState<ConversationMessage[]>(() =>
    structuredClone(INITIAL_CONVERSATION_FIXTURE)
  );
  const [evidenceTab, setEvidenceTab] = useState<EvidenceModelTab>('quantum');
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState<boolean>(false);
  const [phaseTickCount, setPhaseTickCount] = useState<number>(0);

  const phaseTickRef = useRef(0);

  const speakTranscript = useCallback(
    (text: string) => {
      if (!voiceOutputEnabled || systemState === 'DENIED') return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = 1.02;
        window.speechSynthesis.speak(utt);
      } catch {
        // Safe fallback to visible transcript only
      }
    },
    [systemState, voiceOutputEnabled]
  );

  const appendMessage = useCallback(
    (msg: Omit<ConversationMessage, 'id' | 'timestamp'>) => {
      const full: ConversationMessage = {
        ...msg,
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowTimeStr(),
      };
      setConversation((prev) => [...prev, full]);
      if (msg.sender === 'system') {
        speakTranscript(msg.transcript);
      }
    },
    [speakTranscript]
  );

  const syncTimelineToPhase = useCallback((phase: RoverFSMPhase) => {
    const activeIdx = FSM_SEQUENCE.indexOf(phase);
    setTimeline((prev) =>
      prev.map((ev) => {
        const idx = FSM_SEQUENCE.indexOf(ev.phase);
        if (idx < activeIdx) return { ...ev, status: 'COMPLETED' };
        if (idx === activeIdx) return { ...ev, status: 'ACTIVE', timestamp: nowTimeStr() };
        return { ...ev, status: 'PENDING' };
      })
    );
  }, []);

  const targetPlant = useMemo(() => {
    return (
      plants.find((p) => p.id === rover.targetPlantId) ??
      plants.find((p) => p.status === 'INFECTED') ??
      plants[0]
    );
  }, [plants, rover.targetPlantId]);

  const selectedPlant = useMemo(() => {
    return plants.find((p) => p.id === selectedPlantId) ?? plants[0];
  }, [plants, selectedPlantId]);

  const transitionToPhase = useCallback(
    (nextPhase: RoverFSMPhase) => {
      phaseTickRef.current = 0;
      setPhaseTickCount(0);
      syncTimelineToPhase(nextPhase);

      setRover((prev) => {
        let activeFormula = prev.activeFormula;
        let medicineTankPct = prev.medicineTankPct;

        if (nextPhase === 'SYNTHESIZING_MEDICINE') {
          activeFormula = 'Blending Bio-Copper + Bacillus Q-14...';
        } else if (nextPhase === 'DEPLOYING_TO_FIELD') {
          activeFormula = 'Bio-Copper + Bacillus Q-14 (45 mL Ready)';
          medicineTankPct = 98;
        } else if (nextPhase === 'TREATING_PLANT') {
          medicineTankPct = Math.max(40, prev.medicineTankPct - 8);
        }

        return {
          ...prev,
          fsmPhase: nextPhase,
          activeFormula,
          medicineTankPct,
        };
      });

      if (nextPhase === 'DISEASE_DETECTED' && targetPlant) {
        appendMessage({
          sender: 'system',
          transcript: `${targetPlant.disease} confirmed at ${targetPlant.label}. Initiating Base Camp return for bio-synthesis.`,
          audioCueLabel: 'Detection Lock · Chime',
        });
      } else if (nextPhase === 'SYNTHESIZING_MEDICINE') {
        appendMessage({
          sender: 'system',
          transcript:
            'Rover docked at Base Camp Bio-Mixer. Synthesizing 45 mL targeted organic micro-emulsion.',
          audioCueLabel: 'Dispensary Active',
        });
      } else if (nextPhase === 'TREATING_PLANT' && targetPlant) {
        appendMessage({
          sender: 'system',
          transcript: `Deploying precision micro-mist at ${targetPlant.label}. Marking ${targetPlant.id} as TREATED.`,
          audioCueLabel: 'Spray Complete',
        });
      }
    },
    [appendMessage, syncTimelineToPhase, targetPlant]
  );

  // Switch system state deterministically from State Preview Switcher
  const handleSelectSystemState = useCallback(
    (nextState: SystemStateMode) => {
      setSystemState(nextState);
      if (nextState === 'MODEL_UNAVAILABLE') {
        setEvidenceTab('classical');
        setRover((prev) => ({
          ...prev,
          hardwareHealth: prev.hardwareHealth.map((h) =>
            h.id === 'qpu' ? { ...h, status: 'OFFLINE', detail: 'QPU Unreachable · CNN Active' } : h
          ),
        }));
        appendMessage({
          sender: 'system',
          transcript:
            'Quantum QPU node offline. Automatically switched inference to Classical ResNet-34 CNN (87.4% accuracy).',
          audioCueLabel: 'Fallback Notice',
        });
      } else if (nextState === 'DISCONNECTED') {
        setIsPaused(true);
        setRover((prev) => ({
          ...prev,
          hardwareHealth: prev.hardwareHealth.map((h) =>
            h.id === 'qpu' ? { ...h, status: 'OFFLINE', detail: 'Link Lost' } : h
          ),
        }));
      } else if (nextState === 'DENIED') {
        setVoiceOutputEnabled(false);
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } else if (nextState === 'ACTIVE') {
        setIsPaused(false);
        setRover((prev) => ({
          ...prev,
          hardwareHealth: INITIAL_ROVER_FIXTURE.hardwareHealth,
        }));
      }
    },
    [appendMessage]
  );

  const resetSimulation = useCallback(() => {
    phaseTickRef.current = 0;
    setPhaseTickCount(0);
    setPlants(createInitialPlantsFixture());
    setSelectedPlantId('P-R3C5');
    setRover(structuredClone(INITIAL_ROVER_FIXTURE));
    setTimeline(structuredClone(INITIAL_TIMELINE_FIXTURE));
    setConversation(structuredClone(INITIAL_CONVERSATION_FIXTURE));
    setSystemState('ACTIVE');
    setIsPaused(false);
  }, []);

  const loadSampleMission = useCallback(() => {
    resetSimulation();
  }, [resetSimulation]);

  const reconnectTelemetry = useCallback(() => {
    setSystemState('ACTIVE');
    setIsPaused(false);
    setRover((prev) => ({
      ...prev,
      hardwareHealth: INITIAL_ROVER_FIXTURE.hardwareHealth,
    }));
    appendMessage({
      sender: 'system',
      transcript: 'Telemetry link re-established with Rover QR-07. Resuming autonomous defense loop.',
      audioCueLabel: 'Link Restored',
    });
  }, [appendMessage]);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  }, []);

  const advanceFsmStep = useCallback(() => {
    const idx = FSM_SEQUENCE.indexOf(rover.fsmPhase);
    const nextIdx = (idx + 1) % FSM_SEQUENCE.length;
    if (nextIdx === 0) {
      resetSimulation();
      return;
    }
    if (FSM_SEQUENCE[nextIdx] === 'TREATING_PLANT' && targetPlant) {
      setPlants((prev) =>
        prev.map((p) => (p.id === targetPlant.id ? { ...p, status: 'TREATED' } : p))
      );
    }
    transitionToPhase(FSM_SEQUENCE[nextIdx]);
  }, [resetSimulation, rover.fsmPhase, targetPlant, transitionToPhase]);

  // Closed-Loop Deterministic Simulation Ticker
  useEffect(() => {
    const runnable =
      (systemState === 'ACTIVE' || systemState === 'MODEL_UNAVAILABLE' || systemState === 'DENIED') &&
      !isPaused;
    if (!runnable) return;

    const intervalMs = reducedMotion ? 900 : 280;
    const timer = window.setInterval(() => {
      phaseTickRef.current += 1;
      setPhaseTickCount(phaseTickRef.current);

      setRover((prev) => {
        const phase = prev.fsmPhase;
        const target =
          plants.find((p) => p.id === prev.targetPlantId) ??
          plants.find((p) => p.status === 'INFECTED') ??
          plants[16];
        const plantTargetCoords = { x: target.x - 0.55, z: target.z + 0.55 };

        if (phase === 'PATROLLING_AND_SCANNING') {
          const moved = moveTowards(prev.coordinates, plantTargetCoords, reducedMotion ? 1.8 : 0.65);
          if (moved.arrived) {
            window.setTimeout(() => transitionToPhase('DISEASE_DETECTED'), 0);
          }
          return {
            ...prev,
            coordinates: {
              ...prev.coordinates,
              x: moved.x,
              z: moved.z,
              row: target.row,
              col: Math.max(1, Math.min(6, Math.round((moved.x + 5) / 2.4) + 1)),
            },
          };
        }

        if (phase === 'DISEASE_DETECTED') {
          if (phaseTickRef.current >= (reducedMotion ? 3 : 7)) {
            window.setTimeout(() => transitionToPhase('RETURNING_TO_CAMP'), 0);
          }
          return prev;
        }

        if (phase === 'RETURNING_TO_CAMP') {
          const moved = moveTowards(
            prev.coordinates,
            { x: BASE_CAMP_COORDS.x, z: BASE_CAMP_COORDS.z },
            reducedMotion ? 2.4 : 0.9
          );
          if (moved.arrived) {
            window.setTimeout(() => transitionToPhase('SYNTHESIZING_MEDICINE'), 0);
          }
          return {
            ...prev,
            coordinates: {
              ...prev.coordinates,
              x: moved.x,
              z: moved.z,
              row: 0,
              col: 0,
            },
          };
        }

        if (phase === 'SYNTHESIZING_MEDICINE') {
          if (phaseTickRef.current >= (reducedMotion ? 3 : 8)) {
            window.setTimeout(() => transitionToPhase('DEPLOYING_TO_FIELD'), 0);
          }
          return prev;
        }

        if (phase === 'DEPLOYING_TO_FIELD') {
          const moved = moveTowards(prev.coordinates, plantTargetCoords, reducedMotion ? 2.4 : 0.9);
          if (moved.arrived) {
            setPlants((currPlants) =>
              currPlants.map((p) => (p.id === target.id ? { ...p, status: 'TREATED' } : p))
            );
            window.setTimeout(() => transitionToPhase('TREATING_PLANT'), 0);
          }
          return {
            ...prev,
            coordinates: {
              ...prev.coordinates,
              x: moved.x,
              z: moved.z,
              row: target.row,
              col: target.col,
            },
          };
        }

        if (phase === 'TREATING_PLANT') {
          if (phaseTickRef.current >= (reducedMotion ? 4 : 10)) {
            const nextInfected = plants.find((p) => p.status === 'INFECTED' && p.id !== target.id);
            if (nextInfected) {
              window.setTimeout(() => {
                setRover((r) => ({ ...r, targetPlantId: nextInfected.id }));
                transitionToPhase('PATROLLING_AND_SCANNING');
              }, 0);
            } else {
              setIsPaused(true);
              setTimeline((t) => t.map((ev) => ({ ...ev, status: 'COMPLETED' })));
            }
          }
          return prev;
        }

        return prev;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPaused, plants, reducedMotion, systemState, transitionToPhase]);

  // Arrow-key plant navigation + Spacebar Pause/Resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
      const isTyping = activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select';
      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const curr = plants.find((p) => p.id === selectedPlantId) ?? plants[0];
        let nextRow = curr.row;
        let nextCol = curr.col;
        if (e.key === 'ArrowUp') nextRow = Math.max(1, curr.row - 1);
        if (e.key === 'ArrowDown') nextRow = Math.min(4, curr.row + 1);
        if (e.key === 'ArrowLeft') nextCol = Math.max(1, curr.col - 1);
        if (e.key === 'ArrowRight') nextCol = Math.min(6, curr.col + 1);
        const found = plants.find((p) => p.row === nextRow && p.col === nextCol);
        if (found) setSelectedPlantId(found.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [plants, selectedPlantId, togglePause]);

  // Multimodal Farmer Command Handler (Text input + Quick Action buttons)
  const sendFarmerCommand = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;
      appendMessage({ sender: 'farmer', transcript: trimmed });

      const lower = trimmed.toLowerCase();
      if (/(approve|synthesis|yes|treat|deploy|go)/i.test(lower)) {
        if (rover.fsmPhase === 'PATROLLING_AND_SCANNING' || rover.fsmPhase === 'DISEASE_DETECTED') {
          transitionToPhase('RETURNING_TO_CAMP');
        }
        setIsPaused(false);
        appendMessage({
          sender: 'system',
          transcript:
            'Synthesis approved. Dispatching Rover QR-07 to Base Camp for Bio-Copper + Bacillus Q-14 formulation.',
          audioCueLabel: 'Command Confirmed',
        });
      } else if (/(stop|pause|hold|halt)/i.test(lower)) {
        setIsPaused(true);
        appendMessage({
          sender: 'system',
          transcript: 'Emergency Pause engaged. Rover actuators and spray valves are locked.',
          audioCueLabel: 'Safety Hold Active',
        });
      } else if (/(quantum|evidence|bloch|cnn|explain)/i.test(lower)) {
        const useClassical = systemState === 'MODEL_UNAVAILABLE';
        setEvidenceTab(useClassical ? 'classical' : 'quantum');
        appendMessage({
          sender: 'system',
          transcript: useClassical
            ? 'QPU offline — displaying Classical ResNet-34 CNN layer activations (87.4% early-detection accuracy, 142 ms latency).'
            : 'Quantum VQC detected presymptomatic NIR/Red-Edge entanglement shift (0.89 entropy, 38 ms latency, 96.8% confidence).',
          audioCueLabel: 'Evidence Synced',
        });
      } else if (/(row|plant|inspect|status)/i.test(lower)) {
        const match = lower.match(/row\s*([1-4]).*?(?:plant|col)\s*([1-6])/i);
        const target = match
          ? plants.find((p) => p.row === Number(match[1]) && p.col === Number(match[2]))
          : selectedPlant;
        if (target) {
          setSelectedPlantId(target.id);
          appendMessage({
            sender: 'system',
            transcript: `Selected ${target.id} (${target.label}): ${target.status}. Diagnosis: ${target.disease} (${target.confidencePct}% confidence).`,
            audioCueLabel: 'Inspector Updated',
          });
        }
      } else {
        appendMessage({
          sender: 'system',
          transcript: `Rover QR-07 is currently in "${FSM_PHASE_LABELS[rover.fsmPhase]}" near (${rover.coordinates.x}, ${rover.coordinates.z}). Battery at ${rover.batteryPct}%, Tank at ${rover.medicineTankPct}%.`,
          audioCueLabel: 'Status Reply',
        });
      }
    },
    [
      appendMessage,
      plants,
      rover.batteryPct,
      rover.coordinates.x,
      rover.coordinates.z,
      rover.fsmPhase,
      rover.medicineTankPct,
      selectedPlant,
      systemState,
      transitionToPhase,
    ]
  );

  const effectiveEvidenceTab: EvidenceModelTab =
    systemState === 'MODEL_UNAVAILABLE' ? 'classical' : evidenceTab;

  return {
    systemState,
    systemMeta: SYSTEM_STATE_METADATA[systemState],
    handleSelectSystemState,
    isPaused,
    togglePause,
    reducedMotion,
    osReduced,
    manualReducedMotion,
    toggleManualReducedMotion,
    plants,
    selectedPlant,
    selectedPlantId,
    setSelectedPlantId,
    rover,
    timeline,
    conversation,
    evidenceData: EVIDENCE_FIXTURE,
    evidenceTab: effectiveEvidenceTab,
    setEvidenceTab,
    voiceOutputEnabled,
    setVoiceOutputEnabled,
    phaseTickCount,
    advanceFsmStep,
    resetSimulation,
    loadSampleMission,
    reconnectTelemetry,
    sendFarmerCommand,
  };
}
