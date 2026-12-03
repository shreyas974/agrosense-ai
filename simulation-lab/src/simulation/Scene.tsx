'use client';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls,Line,Html} from '@react-three/drei';
import {useRef} from 'react';
import * as THREE from 'three';
import {Simulation,CAMP} from './engine';
function Box({position,size,color}:{position:[number,number,number];size:[number,number,number];color:string}){return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.85}/></mesh>}
function Rover({sim}:{sim:Simulation}){const group=useRef<THREE.Group>(null);useFrame(()=>{if(group.current){group.current.position.set(sim.position.x,.32,sim.position.z);group.current.rotation.y=sim.heading;}});return <group ref={group}>
 <Box position={[0,.25,0]} size={[.9,.35,1.15]} color="#ebece3"/><Box position={[0,.52,-.15]} size={[.7,.22,.6]} color="#3c7156"/>
 {[-.53,.53].flatMap(x=>[-.38,.38].map(z=><mesh key={`${x}${z}`} position={[x,0,z]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.25,.25,.2,16]}/><meshStandardMaterial color="#273336"/></mesh>))}
 <Box position={[0,.85,.35]} size={[.06,.7,.06]} color="#34454b"/><Box position={[0,1.2,.38]} size={[.3,.16,.2]} color="#e3ba68"/>
 <mesh position={[0,.55,.62]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.08,.08,.2,12]}/><meshStandardMaterial color="#34454b"/></mesh>
 <Html position={[0,1.7,0]} center style={{pointerEvents:'none'}}><span className="scene-label rover-label">AS–01</span></Html>
 {sim.phase==='scanning'&&<mesh position={[0,.6,1.1]} rotation={[-Math.PI/2,0,0]}><coneGeometry args={[.6,1.2,20,1,true]}/><meshBasicMaterial color="#8bc9c1" transparent opacity={.35} side={THREE.DoubleSide}/></mesh>}
 {sim.phase==='treating'&&Array.from({length:9},(_,i)=><mesh key={i} position={[(i%3-.9)*.12,.3+Math.floor(i/3)*.15,.8+i*.06]}><sphereGeometry args={[.045,6,6]}/><meshBasicMaterial color="#6fc2e3"/></mesh>)}
 </group>}
function World({sim,onSelect}:{sim:Simulation;onSelect:(id:string)=>void}){return <>
 <color attach="background" args={['#e4e9df']}/><fog attach="fog" args={['#e4e9df',40,90]}/><ambientLight intensity={1.5}/><directionalLight position={[-8,18,10]} intensity={2.8} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={18} shadow-camera-bottom={-18}/>
 <Box position={[0,-.35,0]} size={[31,.6,22]} color="#a6b793"/><Box position={[1,-.035,0]} size={[17,.08,16]} color="#d1c7a9"/>
 {[0,1,2,3].map(row=><group key={row}><Box position={[2,.03,-5+row*3.2]} size={[13,.15,1.4]} color="#655b45"/>{[-.42,0,.42].map(z=><Box key={z} position={[2,.12,-5+row*3.2+z]} size={[13,.025,.035]} color="#89764e"/>)}</group>)}
 {sim.plants.map(p=><group key={p.id} position={[p.x,0,p.z]} onClick={e=>{e.stopPropagation();onSelect(p.id)}}>
 <mesh position={[0,.45,0]}><cylinderGeometry args={[.035,.055,.8,7]}/><meshStandardMaterial color="#507246"/></mesh>
 {[0,1,2,3,4].map(i=><group key={i} rotation={[0,i*2.4,0]}><mesh position={[.2,.35+i*.12,0]} rotation={[0,0,-.55]} scale={[1,.3,.65]} castShadow><sphereGeometry args={[.31,8,6]}/><meshStandardMaterial color={p.treated?'#5b9662':p.features[0]>.6&&i%2===0?'#a2984f':'#39744d'}/></mesh></group>)}
 {p.id===sim.target&&<><mesh position={[0,.17,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.58,.64,32]}/><meshBasicMaterial color="#f4d678" side={THREE.DoubleSide}/></mesh><Html position={[0,1.3,0]} center><span className="scene-label">{p.id}{p.treated?' · treated':''}</span></Html></>}
 </group>)}
 <Box position={[-10,.02,0]} size={[6,.12,7]} color="#c7c9bb"/><Box position={[-11,.8,-1.6]} size={[3,1.6,2.5]} color="#f0efe5"/><Box position={[-11,1.65,-1.6]} size={[3.4,.18,2.9]} color="#517565"/>
 <Box position={[-10.98,1,-.31]} size={[1.3,.55,.04]} color="#667f83"/><Box position={[-9.95,.6,-.3]} size={[.55,1.2,.04]} color="#577563"/>
 <Box position={[-11,.55,1.5]} size={[2,.2,1]} color="#f2eddf"/>{[-11.6,-11,-10.4].map((x,i)=><mesh key={x} position={[x,.85,1.5]}><cylinderGeometry args={[.16,.16,.5,12]}/><meshStandardMaterial color={['#7bb4af','#d6b56b','#b0c888'][i]}/></mesh>)}
 <Html position={[-11,2.5,-1]} center><span className="scene-label camp-label">BASE CAMP / LAB</span></Html>
 <mesh position={[CAMP.x,.12,CAMP.z]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.8,.85,32]}/><meshBasicMaterial color="#f1f3de"/></mesh>
 {[-8,8].map(z=>Array.from({length:16},(_,i)=><Box key={`${z}${i}`} position={[-13+i*1.7,.4,z]} size={[.09,.8,.09]} color="#e4dfcc"/>))}
 {[-8,8].map(z=><Box key={z} position={[-.25,.55,z]} size={[26,.06,.06]} color="#eee8d3"/>)}
 {[[-12,-7],[11,-6],[12,5],[10,8],[-13,6]].map(([x,z],i)=><group key={i}><Box position={[x,.7,z]} size={[.2,1.4,.2]} color="#7e7052"/><mesh position={[x,1.9,z]} castShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#789567"/></mesh></group>)}
 {sim.path.length>0&&<Line points={[[sim.position.x,.22,sim.position.z],...sim.path.map(p=>[p.x,.22,p.z] as [number,number,number])]} color="#ebc86c" lineWidth={2} dashed dashSize={.3} gapSize={.18}/>}
 <Rover sim={sim}/><OrbitControls makeDefault target={[-1,0,0]} minDistance={12} maxDistance={40} maxPolarAngle={Math.PI/2.25}/>
 </>}
export default function Scene(props:{sim:Simulation;onSelect:(id:string)=>void}){return <Canvas shadows dpr={[1,1.5]} camera={{position:[21,25,28],fov:42}}><World {...props}/></Canvas>}
