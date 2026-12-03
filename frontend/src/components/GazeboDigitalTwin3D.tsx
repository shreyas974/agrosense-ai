import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Compass, Eye, LocateFixed, Maximize2, Radio, Video } from 'lucide-react';

export interface GazeboRoverTelemetry {
  x: number;
  y: number;
  yaw: number;
  phase: string;
  target: string;
  running: boolean;
  arms: string;
  scanCount: number;
  frontClearance: number;
  replans: number;
  cameraReady: boolean;
  lidar: [number, number][];
  plannedPath: [number, number][];
  joints?: Record<string, number>;
}

interface GazeboDigitalTwin3DProps {
  rover: GazeboRoverTelemetry | null;
  gazeboConnected: boolean;
  batchPct: number;
  dosePct: number;
  stage: string;
  cameraUrl?: string;
}

type CameraMode = 'orbit' | 'follow' | 'top' | 'camp';

function createSoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3b2e21';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const ridge = Math.sin(y * 0.22) * 10;
      for (let x = 0; x < 256; x += 2) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const n = ((hash - Math.floor(hash)) - 0.5) * 26;
        const r = Math.max(20, Math.min(130, 82 + ridge + n));
        const g = Math.max(18, Math.min(110, 66 + ridge + n * 0.85));
        const b = Math.max(12, Math.min(85, 44 + ridge * 0.7 + n * 0.6));
        ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTomatoPlant(isHighlighted: boolean): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isHighlighted ? 0x65a30d : 0x1f6e34,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const fruitMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.05,
  });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.72, 7), stemMat);
  stem.position.y = 0.36;
  stem.castShadow = true;
  group.add(stem);

  // Layered branching foliage blades
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.35;
    const h = 0.22 + i * 0.062;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18 + (i % 3) * 0.03, 0.38, 5), leafMat);
    leaf.position.set(Math.cos(angle) * 0.17, h, Math.sin(angle) * 0.17);
    leaf.rotation.set(0.95, angle, 0.3);
    leaf.castShadow = true;
    group.add(leaf);
  }

  // Ripe tomatoes
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.5;
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), fruitMat);
    fruit.position.set(Math.cos(a) * 0.15, 0.3 + i * 0.14, Math.sin(a) * 0.15);
    group.add(fruit);
  }
  return group;
}

interface ArmRig {
  base: THREE.Group;
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
}

function buildArm(side: 'left' | 'right', metalMat: THREE.Material, jointMat: THREE.Material, tipMat: THREE.Material): ArmRig {
  const ySign = side === 'left' ? -1 : 1; // Gazebo +Y left maps to Three.js -Z
  const base = new THREE.Group();
  base.position.set(0.15, 0.65, ySign * 0.3);

  const baseMotor = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), jointMat);
  base.add(baseMotor);

  const shoulder = new THREE.Group();
  shoulder.position.set(0, 0.06, 0);
  const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.065, 0.065), metalMat);
  upperArm.position.set(0.225, 0, 0);
  upperArm.castShadow = true;
  shoulder.add(upperArm);
  base.add(shoulder);

  const elbow = new THREE.Group();
  elbow.position.set(0.45, 0, 0);
  const elbowMotor = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), jointMat);
  elbow.add(elbowMotor);
  const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.055), metalMat);
  foreArm.position.set(0.21, 0, 0);
  foreArm.castShadow = true;
  elbow.add(foreArm);
  shoulder.add(elbow);

  const wrist = new THREE.Group();
  wrist.position.set(0.42, 0, 0);
  const wristMotor = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), jointMat);
  wrist.add(wristMotor);
  for (const s of [-1, 1]) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.024), tipMat);
    finger.position.set(0.12, 0, s * 0.05);
    wrist.add(finger);
  }
  elbow.add(wrist);

  return { base, shoulder, elbow, wrist };
}

export const GazeboDigitalTwin3D: React.FC<GazeboDigitalTwin3DProps> = ({
  rover,
  gazeboConnected,
  batchPct,
  dosePct,
  stage,
  cameraUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pipSlotRef = useRef<HTMLDivElement | null>(null);
  const [camMode, setCamMode] = useState<CameraMode>('orbit');
  const [showPip, setShowPip] = useState<boolean>(true);
  const camModeRef = useRef<CameraMode>('orbit');
  camModeRef.current = camMode;
  const showPipRef = useRef<boolean>(true);
  showPipRef.current = showPip;

  const liveRef = useRef({
    x: rover?.x ?? -9,
    y: rover?.y ?? 0,
    yaw: rover?.yaw ?? 0,
    target: rover?.target ?? 'T-01',
    lidar: rover?.lidar ?? [],
    plannedPath: rover?.plannedPath ?? [],
    joints: rover?.joints ?? {},
    batchPct,
    dosePct,
    stage,
    running: rover?.running ?? false,
    hasLiveGazeboCam: Boolean(rover?.cameraReady && cameraUrl),
  });

  liveRef.current = {
    x: rover?.x ?? -9,
    y: rover?.y ?? 0,
    yaw: rover?.yaw ?? 0,
    target: rover?.target ?? 'T-01',
    lidar: rover?.lidar ?? [],
    plannedPath: rover?.plannedPath ?? [],
    joints: rover?.joints ?? {},
    batchPct,
    dosePct,
    stage,
    running: rover?.running ?? false,
    hasLiveGazeboCam: Boolean(rover?.cameraReady && cameraUrl),
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07120d');
    scene.fog = new THREE.FogExp2('#07120d', 0.016);

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(-14.5, 9.5, 11.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 2.8;
    controls.maxDistance = 36;
    controls.target.set(-3, 0.5, 1);
    controls.update();

    // Lighting
    const hemi = new THREE.HemisphereLight(0xbbe8ff, 0x263822, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4dc, 1.85);
    sun.position.set(14, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    scene.add(sun);

    const campGlow = new THREE.PointLight(0x22d3ee, 1.4, 9);
    campGlow.position.set(-8.2, 2.2, 0);
    scene.add(campGlow);

    // Textured Ground + Tactical Grid Overlay
    const soilTex = createSoilTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 24),
      new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.95, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(32, 32, 0x1e4d33, 0x112a1d);
    grid.position.y = 0.012;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.32;
    scene.add(grid);

    // Base Camp Concrete Pad at (-9, 0) -> Three.js (-9, 0, 0)
    const campPad = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.07, 7.2),
      new THREE.MeshStandardMaterial({ color: 0x1f2b26, roughness: 0.85, metalness: 0.1 })
    );
    campPad.position.set(-10, 0.035, 0);
    campPad.receiveShadow = true;
    scene.add(campPad);

    const campBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-13.1, 0.08, -3.6),
        new THREE.Vector3(-6.9, 0.08, -3.6),
        new THREE.Vector3(-6.9, 0.08, 3.6),
        new THREE.Vector3(-13.1, 0.08, 3.6),
      ]),
      new THREE.LineBasicMaterial({ color: 0x84cc16 })
    );
    scene.add(campBorder);

    // Mixing Workbench at Gazebo (-7.55, 0)
    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.1, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.4, metalness: 0.55 })
    );
    benchTop.position.set(-7.55, 0.85, 0);
    benchTop.castShadow = true;
    scene.add(benchTop);

    for (const ly of [-0.7, 0.7]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.8, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6, metalness: 0.5 })
      );
      leg.position.set(-7.55, 0.4, -ly);
      leg.castShadow = true;
      scene.add(leg);
    }

    // 3 Inert Formula Reservoirs (glow during Stage 4 mixing)
    const reservoirColors = [0x22d3ee, 0xf59e0b, 0x84cc16];
    const reservoirMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshStandardMaterial({
        color: reservoirColors[i],
        emissive: reservoirColors[i],
        emissiveIntensity: 0.25,
        roughness: 0.2,
        transparent: true,
        opacity: 0.88,
      });
      reservoirMats.push(rMat);
      const res = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 14), rMat);
      res.position.set(-7.55, 1.04, -(-0.5 + i * 0.5));
      res.castShadow = true;
      scene.add(res);
    }

    // Twin Water Storage Tanks at Gazebo (-12, 2) and (-12, 3)
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x1e4e5f, roughness: 0.45, metalness: 0.25 });
    for (const gy of [2, 3]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.35, 16), tankMat);
      tank.position.set(-12, 0.675, -gy);
      tank.castShadow = true;
      scene.add(tank);
    }

    // Tool Shed at Gazebo (10, 5)
    const shed = new THREE.Mesh(
      new THREE.BoxGeometry(4, 2.4, 3),
      new THREE.MeshStandardMaterial({ color: 0x5c4a35, roughness: 0.88 })
    );
    shed.position.set(10, 1.2, -5);
    shed.castShadow = true;
    shed.receiveShadow = true;
    scene.add(shed);
    const shedRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.14, 3.5),
      new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6, metalness: 0.35 })
    );
    shedRoof.position.set(10, 2.48, -5);
    shedRoof.rotation.z = -0.1;
    shedRoof.castShadow = true;
    scene.add(shedRoof);

    // 4 Raised Tomato Crop Beds + Drip Irrigation Lines + Trellises
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x302318, roughness: 0.95 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.9 });
    for (let row = 0; row < 4; row++) {
      const gy = -5 + row * 3.2;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.18, 1.15), bedMat);
      bed.position.set(2, 0.09, -gy);
      bed.receiveShadow = true;
      scene.add(bed);

      const pipe = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.04, 0.04), pipeMat);
      pipe.position.set(2, 0.2, -(gy + 0.45));
      scene.add(pipe);

      for (const tx of [-4, 0, 4, 8]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.65, 0.05), woodMat);
        post.position.set(tx, 0.825, -(gy + 0.5));
        post.castShadow = true;
        scene.add(post);
      }
      const wire = new THREE.Mesh(new THREE.BoxGeometry(12, 0.02, 0.02), pipeMat);
      wire.position.set(2, 1.32, -(gy + 0.5));
      scene.add(wire);
    }

    // Perimeter Farm Fence
    for (const fy of [-9, 9]) {
      for (let fx = -14; fx <= 14; fx += 2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.09), woodMat);
        post.position.set(fx, 0.575, -fy);
        scene.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(28, 0.06, 0.06), woodMat);
      rail.position.set(0, 0.82, -fy);
      scene.add(rail);
    }

    // 24 Detailed 3D Tomato Plants (T-01..T-24)
    const plantPositions: Record<string, THREE.Vector3> = {};
    for (let i = 0; i < 24; i++) {
      const gx = -3 + (i % 6) * 2;
      const gy = -5 + Math.floor(i / 6) * 3.2;
      const pid = `T-${String(i + 1).padStart(2, '0')}`;
      const plant = buildTomatoPlant(i < 3);
      plant.position.set(gx, 0.16, -gy);
      scene.add(plant);
      plantPositions[pid] = new THREE.Vector3(gx, 0.18, -gy);
    }

    // Target Plant Glowing Quantum Beacon Ring
    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.04, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.set(-3, 0.25, 5);
    scene.add(beaconRing);

    // Unlisted Obstacle Crate at Gazebo (-6, -3.0) -> Three.js (-6, 0.65, 3.0)
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.3, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    );
    crate.position.set(-6, 0.65, 3.0);
    crate.rotation.y = 0.2;
    crate.castShadow = true;
    crate.receiveShadow = true;
    scene.add(crate);

    const hazardRing = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.64, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    hazardRing.rotation.x = -Math.PI / 2;
    hazardRing.position.set(-6, 0.03, 3.0);
    scene.add(hazardRing);

    // Build Articulated Kanmani Rover (agro_rover)
    const roverGroup = new THREE.Group();
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.35, roughness: 0.3 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.65 });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.5 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 0.72), chassisMat);
    chassis.position.y = 0.44;
    chassis.castShadow = true;
    roverGroup.add(chassis);

    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.58), accentMat);
    topDeck.position.set(-0.08, 0.61, 0);
    roverGroup.add(topDeck);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.84), chassisMat);
    bumper.position.set(0.6, 0.36, 0);
    roverGroup.add(bumper);

    // Front LED headlights
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xecfccb });
    for (const lz of [-0.24, 0.24]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.12), ledMat);
      led.position.set(0.57, 0.46, lz);
      roverGroup.add(led);
    }

    // Front Camera Mast + Subtle Translucent FOV Cone
    const camPod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.16), jointMat);
    camPod.position.set(0.48, 0.82, 0);
    roverGroup.add(camPod);

    const fovCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.6, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.11, side: THREE.DoubleSide })
    );
    fovCone.rotation.z = Math.PI / 2 - 0.18;
    fovCone.position.set(1.3, 0.68, 0);
    roverGroup.add(fovCone);

    // Rooftop Spinning 360 LiDAR Turret
    const lidarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 16), chassisMat);
    lidarBase.position.set(-0.34, 0.74, 0);
    roverGroup.add(lidarBase);
    const lidarSpinner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x22d3ee, emissiveIntensity: 0.7, roughness: 0.2 })
    );
    lidarSpinner.position.set(-0.34, 0.84, 0);
    roverGroup.add(lidarSpinner);

    // 4 Treaded Wheels
    const wheelMeshes: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.17, 18);
    wheelGeo.rotateX(Math.PI / 2);
    for (const [wx, wz] of [
      [0.42, -0.45],
      [0.42, 0.45],
      [-0.42, -0.45],
      [-0.42, 0.45],
    ]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.24, wz);
      w.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.19, 10).rotateX(Math.PI / 2), accentMat);
      w.add(hub);
      roverGroup.add(w);
      wheelMeshes.push(w);
    }

    // Twin 4-DOF Articulated Arms
    const leftArm = buildArm('left', metalMat, jointMat, chassisMat);
    const rightArm = buildArm('right', metalMat, jointMat, chassisMat);
    roverGroup.add(leftArm.base);
    roverGroup.add(rightArm.base);

    // Simulated Bio-Spray Mist Cone (visible only during Stage 5 dispensing)
    const sprayCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
    );
    sprayCone.position.set(0.95, 0.48, 0);
    sprayCone.rotation.z = Math.PI / 2 + 0.35;
    sprayCone.visible = false;
    roverGroup.add(sprayCone);

    // Onboard Front RGB Camera mounted on rover mast (renders live 3D PiP when Gazebo JPEG stream is offline)
    const roverCam = new THREE.PerspectiveCamera(62, 224 / 128, 0.08, 60);
    roverCam.position.set(0.62, 0.78, 0);
    roverCam.lookAt(3.2, 0.42, 0);
    roverGroup.add(roverCam);

    roverGroup.position.set(liveRef.current.x, 0, -liveRef.current.y);
    roverGroup.rotation.y = liveRef.current.yaw;
    scene.add(roverGroup);

    // Dynamic LiDAR Point Cloud Buffer (max 400 points)
    const MAX_LIDAR = 400;
    const lidarPositions = new Float32Array(MAX_LIDAR * 3);
    const lidarGeo = new THREE.BufferGeometry();
    lidarGeo.setAttribute('position', new THREE.BufferAttribute(lidarPositions, 3));
    lidarGeo.setDrawRange(0, 0);
    const lidarPoints = new THREE.Points(
      lidarGeo,
      new THREE.PointsMaterial({ color: 0x22d3ee, size: 0.16, transparent: true, opacity: 0.9 })
    );
    scene.add(lidarPoints);

    // Dynamic A* Planned Path Line (pre-allocated buffer — zero resize warnings)
    const MAX_PATH = 256;
    const pathPositions = new Float32Array(MAX_PATH * 3);
    const pathGeo = new THREE.BufferGeometry();
    pathGeo.setAttribute('position', new THREE.BufferAttribute(pathPositions, 3));
    pathGeo.setDrawRange(0, 0);
    const pathLine = new THREE.Line(
      pathGeo,
      new THREE.LineBasicMaterial({ color: 0xf59e0b, linewidth: 2 })
    );
    pathLine.frustumCulled = false;
    scene.add(pathLine);

    // Driven Breadcrumb Trail (pre-allocated buffer — zero resize warnings)
    const MAX_TRAIL = 256;
    const trailPts: Array<[number, number]> = [[liveRef.current.x, -liveRef.current.y]];
    const trailPositions = new Float32Array(MAX_TRAIL * 3);
    trailPositions[0] = liveRef.current.x;
    trailPositions[1] = 0.06;
    trailPositions[2] = -liveRef.current.y;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setDrawRange(0, 1);
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.65 })
    );
    trailLine.frustumCulled = false;
    scene.add(trailLine);

    // Resize Observer
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    ro.observe(container);

    let rafId = 0;
    const startMs = performance.now();
    let prevMs = startMs;
    let smoothX = liveRef.current.x;
    let smoothZ = -liveRef.current.y;
    let smoothYaw = liveRef.current.yaw;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevMs) / 1000, 0.05);
      prevMs = nowMs;
      const elapsed = (nowMs - startMs) / 1000;
      const cur = liveRef.current;

      // Smooth interpolation toward live Gazebo pose
      const targetX = cur.x;
      const targetZ = -cur.y;
      const prevX = smoothX;
      const prevZ = smoothZ;
      smoothX += (targetX - smoothX) * Math.min(1, dt * 10);
      smoothZ += (targetZ - smoothZ) * Math.min(1, dt * 10);
      const dYaw = Math.atan2(Math.sin(cur.yaw - smoothYaw), Math.cos(cur.yaw - smoothYaw));
      smoothYaw += dYaw * Math.min(1, dt * 10);

      roverGroup.position.set(smoothX, 0, smoothZ);
      roverGroup.rotation.y = smoothYaw;

      const distMoved = Math.hypot(smoothX - prevX, smoothZ - prevZ);
      for (const w of wheelMeshes) {
        w.rotation.z -= distMoved / 0.24;
      }

      // Spin rooftop LiDAR turret
      lidarSpinner.rotation.y += dt * 7.5;

      // Apply live Gazebo arm joint angles if available
      const j = cur.joints || {};
      leftArm.base.rotation.y = j.left_base_joint ?? 0;
      leftArm.shoulder.rotation.z = -(j.left_shoulder_joint ?? -0.9);
      leftArm.elbow.rotation.z = -(j.left_elbow_joint ?? 1.7);
      leftArm.wrist.rotation.x = j.left_wrist_joint ?? 0;

      rightArm.base.rotation.y = j.right_base_joint ?? 0;
      rightArm.shoulder.rotation.z = -(j.right_shoulder_joint ?? -0.9);
      rightArm.elbow.rotation.z = -(j.right_elbow_joint ?? 1.7);
      rightArm.wrist.rotation.x = j.right_wrist_joint ?? 0;

      // Animate Stage 4 mixing reservoirs & Stage 5 spray mist
      const mixing = cur.batchPct > 0 && cur.batchPct < 100;
      for (let i = 0; i < reservoirMats.length; i++) {
        reservoirMats[i].emissiveIntensity = mixing ? 0.65 + 0.5 * Math.sin(elapsed * 6 + i) : 0.22;
      }
      sprayCone.visible = cur.dosePct > 0 && cur.dosePct < 100;
      if (sprayCone.visible) {
        sprayCone.scale.setScalar(0.9 + 0.15 * Math.sin(elapsed * 14));
      }

      // Update Target Plant Beacon Ring
      const tp = plantPositions[cur.target] || plantPositions['T-01'];
      if (tp) {
        beaconRing.position.set(tp.x, 0.26 + 0.06 * Math.sin(elapsed * 3.5), tp.z);
        const s = 1 + 0.14 * Math.sin(elapsed * 3.5);
        beaconRing.scale.set(s, s, 1);
      }

      // Update Live 3D LiDAR Point Cloud
      const pts = cur.lidar || [];
      const count = Math.min(pts.length, MAX_LIDAR);
      for (let i = 0; i < count; i++) {
        lidarPositions[i * 3] = pts[i][0];
        lidarPositions[i * 3 + 1] = 0.88;
        lidarPositions[i * 3 + 2] = -pts[i][1];
      }
      lidarGeo.attributes.position.needsUpdate = true;
      lidarGeo.setDrawRange(0, count);

      // Update Live Gazebo A* Planned Path Ribbon
      const path = cur.plannedPath || [];
      if (path.length >= 2) {
        const pCount = Math.min(path.length, MAX_PATH);
        for (let i = 0; i < pCount; i++) {
          pathPositions[i * 3] = path[i][0];
          pathPositions[i * 3 + 1] = 0.14;
          pathPositions[i * 3 + 2] = -path[i][1];
        }
        pathGeo.attributes.position.needsUpdate = true;
        pathGeo.setDrawRange(0, pCount);
        pathLine.visible = true;
      } else {
        pathGeo.setDrawRange(0, 0);
        pathLine.visible = false;
      }

      // Append breadcrumb trail when rover moves > 0.22m
      const lastTrail = trailPts[trailPts.length - 1];
      if (!lastTrail || Math.hypot(smoothX - lastTrail[0], smoothZ - lastTrail[1]) > 0.22) {
        trailPts.push([smoothX, smoothZ]);
        if (trailPts.length > MAX_TRAIL) trailPts.shift();
        for (let i = 0; i < trailPts.length; i++) {
          trailPositions[i * 3] = trailPts[i][0];
          trailPositions[i * 3 + 1] = 0.06;
          trailPositions[i * 3 + 2] = trailPts[i][1];
        }
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.setDrawRange(0, trailPts.length);
      }

      // Camera Preset Tracking
      const mode = camModeRef.current;
      if (mode === 'follow') {
        const backX = smoothX - Math.cos(smoothYaw) * 4.8;
        const backZ = smoothZ + Math.sin(smoothYaw) * 4.8;
        camera.position.lerp(new THREE.Vector3(backX, 3.6, backZ), Math.min(1, dt * 4.5));
        controls.target.lerp(new THREE.Vector3(smoothX, 0.65, smoothZ), Math.min(1, dt * 6));
      } else if (mode === 'top') {
        camera.position.lerp(new THREE.Vector3(-2, 21, 0.01), Math.min(1, dt * 4));
        controls.target.lerp(new THREE.Vector3(-2, 0, 0), Math.min(1, dt * 5));
      } else if (mode === 'camp') {
        camera.position.lerp(new THREE.Vector3(-12.5, 4.2, 5.2), Math.min(1, dt * 4));
        controls.target.lerp(new THREE.Vector3(-8.2, 0.8, 0), Math.min(1, dt * 5));
      }

      controls.update();
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, container.clientWidth, container.clientHeight);
      renderer.render(scene, camera);

      // Render live 3D onboard rover camera into the PiP slot when local Gazebo JPEG stream is not connected
      const pipSlot = pipSlotRef.current;
      if (showPipRef.current && !cur.hasLiveGazeboCam && pipSlot) {
        const canvasRect = renderer.domElement.getBoundingClientRect();
        const slotRect = pipSlot.getBoundingClientRect();
        const left = Math.round(slotRect.left - canvasRect.left);
        const bottom = Math.round(canvasRect.bottom - slotRect.bottom);
        const w = Math.round(slotRect.width);
        const h = Math.round(slotRect.height);
        if (w > 16 && h > 16 && left >= 0 && bottom >= 0 && left + w <= canvasRect.width + 2) {
          roverCam.aspect = w / h;
          roverCam.updateProjectionMatrix();
          renderer.setScissorTest(true);
          renderer.setViewport(left, bottom, w, h);
          renderer.setScissor(left, bottom, w, h);
          renderer.clearDepth();
          renderer.render(scene, roverCam);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, canvasRect.width, canvasRect.height);
        }
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      soilTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#06100b] shadow-2xl">
      {/* Top Overlay Telemetry HUD */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#07110C]/85 px-3 py-1.5 backdrop-blur-md">
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold ${
              gazeboConnected ? 'text-lime-300' : 'text-amber-300'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${gazeboConnected ? 'animate-pulse' : ''}`} />
            {gazeboConnected ? 'GAZEBO HARMONIC 3D TWIN · LIVE' : 'GAZEBO STANDBY'}
          </span>
          <span className="text-white/20">|</span>
          <span className="font-mono text-[11px] text-slate-200">
            Pose: ({(rover?.x ?? -9).toFixed(2)}m, {(rover?.y ?? 0).toFixed(2)}m) ·{' '}
            {Math.round(((rover?.yaw ?? 0) * 180) / Math.PI)}°
          </span>
          <span className="hidden sm:inline text-white/20">|</span>
          <span className="hidden sm:inline font-mono text-[11px] text-cyan-300">
            LiDAR: {rover?.scanCount ?? 0} scans · Clear {(rover?.frontClearance ?? 15).toFixed(2)}m
          </span>
        </div>

        {/* Camera Mode Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-[#07110C]/85 p-1 backdrop-blur-md">
          {(
            [
              { id: 'orbit', label: '3D Orbit', icon: Compass },
              { id: 'follow', label: 'Follow Rover', icon: LocateFixed },
              { id: 'top', label: 'Top Map', icon: Maximize2 },
              { id: 'camp', label: 'Base Camp', icon: Eye },
            ] as const
          ).map((btn) => {
            const Icon = btn.icon;
            const active = camMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCamMode(btn.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-lime-400 text-[#0A100C]'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3" /> {btn.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowPip((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
              showPip ? 'bg-cyan-400/20 text-cyan-200' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Video className="h-3 w-3" /> Cam PiP
          </button>
        </div>
      </div>

      {/* 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="h-[460px] w-full cursor-grab active:cursor-grabbing sm:h-[510px]"
        aria-label="Interactive 3D Gazebo Harmonic Digital Twin"
      />

      {/* Floating Gazebo RGB Camera PiP (Live Gazebo JPEG when connected, live 3D Onboard Twin Cam otherwise) */}
      {showPip && (
        <div className="pointer-events-none absolute bottom-12 right-3 z-10 w-48 overflow-hidden rounded-xl border border-cyan-400/40 shadow-xl sm:w-56">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#07110C]/90 px-2.5 py-1 font-mono text-[10px] text-cyan-300 backdrop-blur-md">
            <span>/kanmani/camera (RGB)</span>
            <span className={rover?.cameraReady && cameraUrl ? 'text-lime-400' : 'text-amber-300'}>
              {rover?.cameraReady && cameraUrl ? 'GAZEBO LIVE' : '3D TWIN SIM'}
            </span>
          </div>
          {rover?.cameraReady && cameraUrl ? (
            <img src={cameraUrl} alt="Live Gazebo rover RGB stream" className="h-32 w-full bg-black object-cover" />
          ) : (
            <div ref={pipSlotRef} className="relative h-32 w-full bg-transparent">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-5 w-5 rounded-full border border-cyan-300/60" />
              </div>
              <div className="absolute bottom-1 left-2 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                Onboard WebGL Camera (SIM)
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Legend & Phase Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#08130D] px-4 py-2.5 font-mono text-[11px] text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Phase: <strong className="text-white">{rover?.phase || 'Ready at Base Camp'}</strong>
          </span>
          <span className="text-white/20">·</span>
          <span>
            Target: <strong className="text-cyan-300">{rover?.target || 'T-01'}</strong>
          </span>
          <span className="text-white/20">·</span>
          <span>
            Arms: <strong className="text-emerald-300">{rover?.arms || 'Stowed'}</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> 360° LiDAR
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> A* Path ({rover?.replans ?? 0} replans)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-lime-400" /> Drag to Orbit · Scroll to Zoom
          </span>
        </div>
      </div>
    </div>
  );
};

