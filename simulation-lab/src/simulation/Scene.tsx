'use client';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line, Html } from '@react-three/drei';
import { useRef } from 'react';
import * as THREE from 'three';
import { Simulation, CAMP } from './engine';

export interface GazeboLiveMirror {
  connected: boolean;
  x: number;
  y: number;
  yaw: number;
  target: string;
  phase: string;
  plannedPath: [number, number][];
}

function Box({
  position,
  size,
  color,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

function Rover({ sim, gazebo }: { sim: Simulation; gazebo?: GazeboLiveMirror | null }) {
  const group = useRef<THREE.Group>(null);
  const live = Boolean(gazebo?.connected);

  useFrame(() => {
    if (!group.current) return;
    if (live && gazebo) {
      // Gazebo (x, y, yaw) maps 1:1 to Three.js (x, z) with rotation.y = pi/2 - yaw.
      group.current.position.set(gazebo.x, 0.32, gazebo.y);
      group.current.rotation.y = Math.PI / 2 - gazebo.yaw;
    } else {
      group.current.position.set(sim.position.x, 0.32, sim.position.z);
      group.current.rotation.y = sim.heading;
    }
  });

  const scanning = live
    ? /SCAN|CAPTURE|INSPECT/i.test(gazebo?.phase || '')
    : sim.phase === 'scanning';
  const treating = live ? /DISPENS/i.test(gazebo?.phase || '') : sim.phase === 'treating';

  return (
    <group ref={group}>
      <Box position={[0, 0.25, 0]} size={[0.9, 0.35, 1.15]} color="#f4f6ef" />
      <Box position={[0, 0.52, -0.15]} size={[0.7, 0.22, 0.6]} color={live ? '#22643f' : '#3c7156'} />
      {[-0.53, 0.53].flatMap((x) =>
        [-0.38, 0.38].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.2, 16]} />
            <meshStandardMaterial color="#233033" />
          </mesh>
        ))
      )}
      <Box position={[0, 0.85, 0.35]} size={[0.06, 0.7, 0.06]} color="#34454b" />
      <Box position={[0, 1.2, 0.38]} size={[0.3, 0.16, 0.2]} color="#b5e446" />
      <mesh position={[0, 0.55, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.2, 12]} />
        <meshStandardMaterial color="#34454b" />
      </mesh>
      <Html position={[0, 1.75, 0]} center style={{ pointerEvents: 'none' }}>
        <span className="scene-label rover-label">
          {live ? 'AS–01 · GAZEBO LIVE' : 'AS–01 · KANMANI'}
        </span>
      </Html>
      {scanning && (
        <mesh position={[0, 0.6, 1.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.6, 1.2, 20, 1, true]} />
          <meshBasicMaterial color="#8bc9c1" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}
      {treating &&
        Array.from({ length: 9 }, (_, i) => (
          <mesh
            key={i}
            position={[((i % 3) - 0.9) * 0.12, 0.3 + Math.floor(i / 3) * 0.15, 0.8 + i * 0.06]}
          >
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshBasicMaterial color="#6fc2e3" />
          </mesh>
        ))}
    </group>
  );
}

function World({
  sim,
  gazebo,
  onSelect,
}: {
  sim: Simulation;
  gazebo?: GazeboLiveMirror | null;
  onSelect: (id: string) => void;
}) {
  const live = Boolean(gazebo?.connected);
  const activeTarget = live && gazebo ? gazebo.target : sim.target;
  const linePoints: [number, number, number][] =
    live && gazebo && gazebo.plannedPath.length > 0
      ? [
          [gazebo.x, 0.24, gazebo.y],
          ...gazebo.plannedPath.map(([px, py]) => [px, 0.24, py] as [number, number, number]),
        ]
      : sim.path.length > 0
        ? [
            [sim.position.x, 0.22, sim.position.z],
            ...sim.path.map((p) => [p.x, 0.22, p.z] as [number, number, number]),
          ]
        : [];

  return (
    <>
      <color attach="background" args={['#e5ece2']} />
      <fog attach="fog" args={['#e5ece2', 42, 92]} />
      <ambientLight intensity={1.5} />
      <directionalLight
        position={[-8, 18, 10]}
        intensity={2.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <Box position={[0, -0.35, 0]} size={[31, 0.6, 22]} color="#9fb68a" />
      <Box position={[1, -0.035, 0]} size={[17, 0.08, 16]} color="#d4cab0" />

      {/* Unexpected field crate obstacle present in the Gazebo LiDAR world */}
      {live && (
        <group position={[-6, 0.65, -3.0]} rotation={[0, 0.2, 0]}>
          <Box position={[0, 0, 0]} size={[0.65, 1.3, 0.65]} color="#855a2b" />
          <Html position={[0, 0.95, 0]} center style={{ pointerEvents: 'none' }}>
            <span className="scene-label">LiDAR Obstacle</span>
          </Html>
        </group>
      )}

      {[0, 1, 2, 3].map((row) => (
        <group key={row}>
          <Box position={[2, 0.03, -5 + row * 3.2]} size={[13, 0.15, 1.4]} color="#655b45" />
          {[-0.42, 0, 0.42].map((z) => (
            <Box
              key={z}
              position={[2, 0.12, -5 + row * 3.2 + z]}
              size={[13, 0.025, 0.035]}
              color="#89764e"
            />
          ))}
        </group>
      ))}

      {sim.plants.map((p) => (
        <group
          key={p.id}
          position={[p.x, 0, p.z]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(p.id);
          }}
        >
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.035, 0.055, 0.8, 7]} />
            <meshStandardMaterial color="#507246" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <group key={i} rotation={[0, i * 2.4, 0]}>
              <mesh
                position={[0.2, 0.35 + i * 0.12, 0]}
                rotation={[0, 0, -0.55]}
                scale={[1, 0.3, 0.65]}
                castShadow
              >
                <sphereGeometry args={[0.31, 8, 6]} />
                <meshStandardMaterial
                  color={
                    p.treated
                      ? '#5b9662'
                      : p.features[0] > 0.6 && i % 2 === 0
                        ? '#a2984f'
                        : '#39744d'
                  }
                />
              </mesh>
            </group>
          ))}
          {p.id === activeTarget && (
            <>
              <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.58, 0.66, 32]} />
                <meshBasicMaterial color="#b5e446" side={THREE.DoubleSide} />
              </mesh>
              <Html position={[0, 1.3, 0]} center>
                <span className="scene-label">
                  {p.id}
                  {p.treated ? ' · treated' : ''}
                </span>
              </Html>
            </>
          )}
        </group>
      ))}

      <Box position={[-10, 0.02, 0]} size={[6, 0.12, 7]} color="#c7c9bb" />
      <Box position={[-11, 0.8, -1.6]} size={[3, 1.6, 2.5]} color="#f0efe5" />
      <Box position={[-11, 1.65, -1.6]} size={[3.4, 0.18, 2.9]} color="#204d34" />
      <Box position={[-10.98, 1, -0.31]} size={[1.3, 0.55, 0.04]} color="#667f83" />
      <Box position={[-9.95, 0.6, -0.3]} size={[0.55, 1.2, 0.04]} color="#28593f" />
      <Box position={[-11, 0.55, 1.5]} size={[2, 0.2, 1]} color="#f2eddf" />
      {[-11.6, -11, -10.4].map((x, i) => (
        <mesh key={x} position={[x, 0.85, 1.5]}>
          <cylinderGeometry args={[0.16, 0.16, 0.5, 12]} />
          <meshStandardMaterial color={['#7bb4af', '#d6b56b', '#b0c888'][i]} />
        </mesh>
      ))}
      <Html position={[-11, 2.5, -1]} center>
        <span className="scene-label camp-label">BASE CAMP / MIXING DOCK</span>
      </Html>
      <mesh position={[CAMP.x, 0.12, CAMP.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 0.87, 32]} />
        <meshBasicMaterial color="#b5e446" />
      </mesh>

      {[-8, 8].map((z) =>
        Array.from({ length: 16 }, (_, i) => (
          <Box key={`${z}${i}`} position={[-13 + i * 1.7, 0.4, z]} size={[0.09, 0.8, 0.09]} color="#e4dfcc" />
        ))
      )}
      {[-8, 8].map((z) => (
        <Box key={z} position={[-0.25, 0.55, z]} size={[26, 0.06, 0.06]} color="#eee8d3" />
      ))}
      {[
        [-12, -7],
        [11, -6],
        [12, 5],
        [10, 8],
        [-13, 6],
      ].map(([x, z], i) => (
        <group key={i}>
          <Box position={[x, 0.7, z]} size={[0.2, 1.4, 0.2]} color="#7e7052" />
          <mesh position={[x, 1.9, z]} castShadow>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#789567" />
          </mesh>
        </group>
      ))}

      {linePoints.length > 1 && (
        <Line points={linePoints} color={live ? '#e18f26' : '#ebc86c'} lineWidth={2.5} dashed dashSize={0.3} gapSize={0.18} />
      )}

      <Rover sim={sim} gazebo={gazebo} />
      <OrbitControls makeDefault target={[-1, 0, 0]} minDistance={12} maxDistance={40} maxPolarAngle={Math.PI / 2.25} />
    </>
  );
}

export default function Scene(props: {
  sim: Simulation;
  gazebo?: GazeboLiveMirror | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Canvas shadows dpr={[1, 1.5]} camera={{ position: [21, 25, 28], fov: 42 }}>
      <World {...props} />
    </Canvas>
  );
}
