import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Grid,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  BASE_CAMP_COORDS,
  FSM_PHASE_LABELS,
  PlantRecord,
  RoverTelemetry,
  SystemStateMode,
} from '../../fixtures/fixtures';

interface FieldViewport3DProps {
  systemState: SystemStateMode;
  plants: PlantRecord[];
  selectedPlantId: string;
  onSelectPlant: (id: string) => void;
  rover: RoverTelemetry;
  isPaused: boolean;
  onTogglePause: () => void;
  onAdvanceStep: () => void;
  onReset: () => void;
  onLoadSampleMission: () => void;
  reducedMotion: boolean;
}

function plantColorHex(status: PlantRecord['status']): number {
  if (status === 'INFECTED') return 0xf59e0b;
  if (status === 'TREATED') return 0x06b6d4;
  return 0x10b981;
}

export const FieldViewport3D: React.FC<FieldViewport3DProps> = ({
  systemState,
  plants,
  selectedPlantId,
  onSelectPlant,
  rover,
  isPaused,
  onTogglePause,
  onAdvanceStep,
  onReset,
  onLoadSampleMission,
  reducedMotion,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  // Mutable refs read cleanly inside Three.js animation loop without re-creating scene
  const roverRef = useRef(rover);
  const plantsRef = useRef(plants);
  const selectedIdRef = useRef(selectedPlantId);
  const pausedRef = useRef(isPaused);
  const reducedMotionRef = useRef(reducedMotion);
  const onSelectRef = useRef(onSelectPlant);

  roverRef.current = rover;
  plantsRef.current = plants;
  selectedIdRef.current = selectedPlantId;
  pausedRef.current = isPaused;
  reducedMotionRef.current = reducedMotion;
  onSelectRef.current = onSelectPlant;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || viewMode !== '3d' || systemState === 'EMPTY' || systemState === 'LOADING') {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglReady(false);
      setViewMode('2d');
      return;
    }

    setWebglReady(true);
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x060b09, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060b09, 0.025);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(1.5, 13.5, 13.8);
    camera.lookAt(-0.5, 0, -0.8);

    // Lighting
    const ambient = new THREE.AmbientLight(0xd1fae5, 0.85);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(8, 16, 10);
    scene.add(dirLight);
    const campGlow = new THREE.PointLight(0x06b6d4, 1.4, 10);
    campGlow.position.set(BASE_CAMP_COORDS.x, 2.2, BASE_CAMP_COORDS.z);
    scene.add(campGlow);

    // Field Ground + Grid
    const groundGeo = new THREE.PlaneGeometry(24, 18);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b1511,
      roughness: 0.92,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(22, 22, 0x10b981, 0x13261e);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Soil Crop Rows (4 raised dark soil strips)
    const rowZPositions = [-3.6, -1.2, 1.2, 3.6];
    rowZPositions.forEach((zPos) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(13.6, 0.12, 1.25),
        new THREE.MeshStandardMaterial({ color: 0x16241d, roughness: 0.95 })
      );
      strip.position.set(1.0, 0.06, zPos);
      scene.add(strip);
    });

    // Base Camp Dispensary / Bio-Mixer
    const campGroup = new THREE.Group();
    campGroup.position.set(BASE_CAMP_COORDS.x, 0, BASE_CAMP_COORDS.z);

    const campPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.9, 0.18, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f2429, metalness: 0.35, roughness: 0.5 })
    );
    campPad.position.y = 0.09;
    campGroup.add(campPad);

    const campTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 1.5, 20),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x083344,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    campTank.position.set(-0.45, 0.9, -0.35);
    campGroup.add(campTank);

    const mixerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.06, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    mixerRing.rotation.x = Math.PI / 2;
    mixerRing.position.y = 0.24;
    campGroup.add(mixerRing);
    scene.add(campGroup);

    // 24 Interactive Plant Meshes
    const plantMeshes = new Map<string, { group: THREE.Group; canopy: THREE.Mesh; ring: THREE.Mesh }>();
    const clickableTargets: THREE.Object3D[] = [];

    plantsRef.current.forEach((plant) => {
      const group = new THREE.Group();
      group.position.set(plant.x, 0.12, plant.z);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 0.45, 8),
        new THREE.MeshStandardMaterial({ color: 0x15803d })
      );
      stem.position.y = 0.22;
      group.add(stem);

      const canopyMat = new THREE.MeshStandardMaterial({
        color: plantColorHex(plant.status),
        emissive: plant.status === 'INFECTED' ? 0x78350f : 0x022c22,
        emissiveIntensity: 0.65,
        roughness: 0.45,
      });
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), canopyMat);
      canopy.position.y = 0.56;
      canopy.userData = { plantId: plant.id };
      clickableTargets.push(canopy);
      group.add(canopy);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.7, 24),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      group.add(ring);

      scene.add(group);
      plantMeshes.set(plant.id, { group, canopy, ring });
    });

    // Autonomous Rover QR-07
    const roverGroup = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.34, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 })
    );
    chassis.position.y = 0.35;
    roverGroup.add(chassis);

    const turret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.26, 16),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0e7490, emissiveIntensity: 0.8 })
    );
    turret.position.y = 0.65;
    roverGroup.add(turret);

    // 4 Wheels
    [
      [-0.5, 0.18, -0.4],
      [0.5, 0.18, -0.4],
      [-0.5, 0.18, 0.4],
      [0.5, 0.18, 0.4],
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      roverGroup.add(wheel);
    });

    // Spray Cone Particle Indicator (only visible during TREATING_PLANT when not reduced motion)
    const sprayCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.9, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    sprayCone.position.set(0.3, 0.5, -0.4);
    sprayCone.rotation.x = Math.PI;
    sprayCone.visible = false;
    roverGroup.add(sprayCone);

    scene.add(roverGroup);

    // Raycaster for Plant Click Selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData?.plantId as string | undefined;
        if (pid) onSelectRef.current(pid);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const startMs = performance.now();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = (performance.now() - startMs) / 1000;
      const currRover = roverRef.current;
      const currPlants = plantsRef.current;
      const currSelected = selectedIdRef.current;
      const isFrozen = pausedRef.current;
      const rm = reducedMotionRef.current;

      // Smoothly move rover unless paused or reduced-motion discrete jump
      if (rm) {
        roverGroup.position.x = currRover.coordinates.x;
        roverGroup.position.z = currRover.coordinates.z;
      } else {
        roverGroup.position.x += (currRover.coordinates.x - roverGroup.position.x) * 0.22;
        roverGroup.position.z += (currRover.coordinates.z - roverGroup.position.z) * 0.22;
      }

      // Base Camp Mixer Rotation
      if (!isFrozen && !rm && currRover.fsmPhase === 'SYNTHESIZING_MEDICINE') {
        mixerRing.rotation.z = t * 2.5;
        campTank.scale.y = 1 + Math.sin(t * 5) * 0.06;
      } else {
        campTank.scale.y = 1;
      }

      // Spray cone visibility
      sprayCone.visible = !isFrozen && !rm && currRover.fsmPhase === 'TREATING_PLANT';
      if (sprayCone.visible) {
        sprayCone.scale.setScalar(0.9 + Math.sin(t * 10) * 0.12);
      }

      // Update Plant Health Colors & Selection Ring
      currPlants.forEach((p) => {
        const entry = plantMeshes.get(p.id);
        if (!entry) return;
        const mat = entry.canopy.material as THREE.MeshStandardMaterial;
        mat.color.setHex(plantColorHex(p.status));
        mat.emissive.setHex(
          p.status === 'INFECTED' ? 0x92400e : p.status === 'TREATED' ? 0x0e7490 : 0x022c22
        );

        const isSel = p.id === currSelected;
        const ringMat = entry.ring.material as THREE.MeshBasicMaterial;
        ringMat.opacity = isSel ? 0.95 : 0;
        if (!rm && isSel) {
          entry.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
        } else {
          entry.ring.scale.setScalar(1);
        }
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.dispose();
    };
  }, [systemState, viewMode]);

  const showFallback2D = viewMode === '2d' || !webglReady;

  return (
    <section
      aria-label="Field Viewport"
      className="flex flex-col overflow-hidden rounded-2xl border border-emerald-500/25 bg-[#08100D] shadow-2xl"
    >
      {/* Persistent High-Contrast Viewport Header with STOP / PAUSE */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 console-panel px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-white">
              3D Autonomous Field &amp; Base Camp Viewport
            </h2>
            <p className="text-xs text-slate-300 tabular-nums">
              Phase:{' '}
              <span className="font-semibold text-cyan-300">
                {FSM_PHASE_LABELS[rover.fsmPhase]}
              </span>{' '}
              · Rover ({rover.coordinates.x}, {rover.coordinates.z})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3D / 2D Accessible Toggle */}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Grid className="h-3.5 w-3.5 text-cyan-300" />
            {showFallback2D ? 'Switch to 3D WebGL' : '2D Keyboard Grid'}
          </button>

          <button
            type="button"
            onClick={onAdvanceStep}
            disabled={systemState === 'EMPTY' || systemState === 'LOADING'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <SkipForward className="h-3.5 w-3.5 text-emerald-300" />
            Next FSM Step
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          {/* MANDATORY PERSISTENT HIGH-CONTRAST STOP / PAUSE BUTTON */}
          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={isPaused}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-extrabold tracking-wide shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              isPaused
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {isPaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
            {isPaused ? 'RESUME (SPACE)' : 'STOP / PAUSE (SPACE)'}
          </button>
        </div>
      </div>

      {/* Viewport Body */}
      <div className="relative min-h-[380px] sm:min-h-[430px] w-full console-canvas">
        {systemState === 'LOADING' && (
          <div className="flex h-[420px] flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="h-44 w-full max-w-lg animate-pulse rounded-2xl border border-cyan-500/30 bg-slate-900/80" />
            <p className="text-sm font-semibold text-cyan-300">
              Initializing 3D LiDAR Field Mesh &amp; Quantum VQC Calibration...
            </p>
          </div>
        )}

        {systemState === 'EMPTY' && (
          <div className="flex h-[420px] flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="rounded-full border border-amber-400/40 bg-amber-500/15 p-4 text-amber-300">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">No Field Mapped or Active Mission</h3>
              <p className="mt-1 max-w-md text-sm text-slate-300">
                Load the deterministic 24-plant crop grid and Base Camp defense fixture to preview
                the autonomous rover loop.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadSampleMission}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Load Sample Defense Mission
            </button>
          </div>
        )}

        {systemState !== 'LOADING' && systemState !== 'EMPTY' && (
          <>
            {/* Three.js Canvas Mount */}
            {!showFallback2D && (
              <div
                ref={mountRef}
                className="h-[420px] w-full cursor-pointer"
                aria-label="Interactive 3D Agricultural Field Canvas"
              />
            )}

            {/* Accessible 2D SVG/DOM Tactical Crop Grid (Always available on toggle or WebGL fallback) */}
            {showFallback2D && (
              <div className="flex h-[420px] flex-col justify-between p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/35 console-panel px-3.5 py-2 text-xs">
                  <span className="font-bold text-cyan-300">
                    Base Camp Dispensary ({BASE_CAMP_COORDS.x}, {BASE_CAMP_COORDS.z})
                  </span>
                  <span className="text-slate-200 tabular-nums">
                    Rover QR-07 @ ({rover.coordinates.x}, {rover.coordinates.z}) ·{' '}
                    {rover.fsmPhase === 'SYNTHESIZING_MEDICINE'
                      ? 'Synthesizing Formula'
                      : rover.fsmPhase === 'TREATING_PLANT'
                      ? 'Spraying Target'
                      : 'Active'}
                  </span>
                </div>

                <div
                  role="grid"
                  aria-label="Crop Row Plant Matrix"
                  className="grid grid-cols-6 gap-2.5 my-auto py-3"
                >
                  {plants.map((plant) => {
                    const selected = plant.id === selectedPlantId;
                    const roverHere =
                      Math.hypot(
                        rover.coordinates.x - plant.x,
                        rover.coordinates.z - plant.z
                      ) < 1.3;

                    const statusCls =
                      plant.status === 'INFECTED'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : plant.status === 'TREATED'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200';

                    return (
                      <button
                        key={plant.id}
                        type="button"
                        onClick={() => onSelectPlant(plant.id)}
                        aria-label={`${plant.label} ${plant.status} ${plant.disease}`}
                        className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${statusCls} ${
                          selected ? 'ring-2 ring-white shadow-lg' : ''
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-[11px] font-bold">
                          <span>{plant.id}</span>
                          {roverHere && (
                            <span className="rounded bg-white px-1 text-[9px] font-extrabold text-slate-950">
                              ROVER
                            </span>
                          )}
                        </div>
                        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide">
                          {plant.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Legend + Keyboard Hint Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#08100D]/95 px-4 py-2 text-xs text-slate-200">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" /> Healthy
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" /> Infected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#06b6d4]" /> Treated
                </span>
              </div>
              <span className="text-[11px] text-slate-300">
                Click any plant or use <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono">Arrow Keys</kbd> ·{' '}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono">Space</kbd> Pause
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
