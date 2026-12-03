import models from './models.json';
export { models };
export type Point = {x:number;z:number};
export type Phase='idle'|'outbound'|'scanning'|'returning'|'analyzing'|'mixing'|'delivering'|'treating'|'complete'|'stopped';
export type Plant = Point & {id:string;features:number[];treated:boolean};
export type Event = {time:number;message:string};
export const CAMP={x:-9,z:0};
export const phases:Phase[]=['outbound','scanning','returning','analyzing','mixing','delivering','treating','complete'];
export const labels:Record<Phase,string>={idle:'Ready at camp',outbound:'Driving to plant',scanning:'Collecting leaf features',returning:'Returning sample to camp',analyzing:'Comparing disease models',mixing:'Preparing simulation formula',delivering:'Delivering treatment',treating:'Treating selected plant',complete:'Mission complete',stopped:'Emergency stop'};
export function quantumFeatures(x:number[],theta:number[]){
 let s=new Array(16).fill(0);s[0]=1;
 const ry=(q:number,a:number)=>{const c=Math.cos(a/2),d=Math.sin(a/2);for(let i=0;i<16;i++){if(i&(1<<q))continue;const j=i|(1<<q),u=s[i],v=s[j];s[i]=c*u-d*v;s[j]=d*u+c*v;}};
 x.forEach((v,q)=>ry(q,v*Math.PI));for(let l=0;l<2;l++){for(let q=0;q<4;q++)ry(q,theta[l*4+q]);for(let q=0;q<3;q++)s=s.map((_,i)=>s[i&(1<<q)?i^(1<<(q+1)):i]);}
 return Array.from({length:4},(_,q)=>s.reduce((sum,v,i)=>sum+v*v*(i&(1<<q)?-1:1),0));
}
export function predict(features:number[],kind:'classical'|'quantum'){
 const p=models[kind].parameters;const f=kind==='quantum'?quantumFeatures(features,p.slice(0,8)):features;const w=p.slice(-5);return 1/(1+Math.exp(-(f.reduce((a,v,i)=>a+v*w[i],0)+w[4])));
}
export class Simulation {
 plants:Plant[]=Array.from({length:24},(_,i)=>({id:`T-${String(i+1).padStart(2,'0')}`,x:-3+(i%6)*2,z:-5+Math.floor(i/6)*3.2,features:i%4===0?[.72,.66,.55,.32]:i%4===1?[.08,.12,.1,.88]:i%4===2?[.48,.4,.31,.55]:[.8,.55,.65,.22],treated:false}));
 phase:Phase='idle';paused=false;time=0;phaseTime=0;position:Point={...CAMP};heading=0;target='T-01';events:Event[]=[];path:Point[]=[];observation:number[]|null=null;result:{classical:number;quantum:number}|null=null;selectedModel:'classical'|'quantum'='classical';dose=0;batch=0;distance=0;speed=1;reducedMotion=false;
 get plant(){return this.plants.find(p=>p.id===this.target)!;}
 get active(){return this.phase!=='idle'&&this.phase!=='complete'&&this.phase!=='stopped';}
 log(message:string){this.events.push({time:this.time,message});}
 select(id:string){if(this.active||!this.plants.some(p=>p.id===id))return false;this.target=id;return true;}
 start(){if(this.active)return false;this.position={...CAMP};this.phaseTime=0;this.observation=null;this.result=null;this.dose=0;this.batch=0;this.events=[];this.time=0;this.distance=0;this.paused=false;this.log('Mission accepted. Simulated treatment authorized for this mission.');this.go('outbound',this.plant);return true;}
 reset(){const fresh=new Simulation();Object.assign(this,fresh);}
 stop(){if(!this.active)return;this.phase='stopped';this.path=[];this.paused=false;this.log('Emergency stop: drive and dispenser disabled.');}
 transition(p:Phase){this.phase=p;this.phaseTime=0;this.log(labels[p]);}
 go(p:Phase,to:Point){this.transition(p);/* Central access lane and row aisles keep the rover out of crop beds. */const start={...this.position};this.path=[{x:-6,z:start.z},{x:-6,z:to.z-1},{x:to.x,z:to.z-1}];if(to===CAMP)this.path=[{x:-6,z:start.z},{x:-6,z:0},{...CAMP}];}
 tick(dt:number){if(!Number.isFinite(dt)||dt<=0||dt>.25)throw new Error('Use a fixed timestep between 0 and .25 s');if(!this.active||this.paused)return;this.time+=dt;this.phaseTime+=dt;
 if(this.path.length){const next=this.path[0],dx=next.x-this.position.x,dz=next.z-this.position.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*2.3);this.heading=Math.atan2(dx,dz);if(d>0){this.position.x+=dx/d*step;this.position.z+=dz/d*step;this.distance+=step;}if(d<=step+.00001)this.path.shift();if(!this.path.length){this.transition(this.phase==='outbound'?'scanning':this.phase==='returning'?'analyzing':'treating');}return;}
 if(this.phase==='scanning'&&this.phaseTime>=3){this.observation=[...this.plant.features];this.log('Four synthetic optical features captured; no ground-truth label supplied.');this.go('returning',CAMP);}
 else if(this.phase==='analyzing'&&this.phaseTime>=3){this.result={classical:predict(this.observation!,'classical'),quantum:predict(this.observation!,'quantum')};const score=this.result[this.selectedModel];this.log(`${this.selectedModel} score: ${score.toFixed(3)} (uncalibrated).`);if(score>=.65)this.transition('mixing');else {this.log(score<=.35?'Healthy prediction: treatment withheld.':'Uncertain prediction: treatment withheld for review.');this.transition('complete');}}
 else if(this.phase==='mixing'){this.batch=Math.min(100,this.phaseTime/4*100);if(this.phaseTime>=4){this.log('SIM-A ready: 80 virtual carrier units + 20 inert marker units.');this.go('delivering',this.plant);}}
 else if(this.phase==='treating'){this.dose=Math.min(100,this.phaseTime/4*100);if(this.phaseTime>=4){this.plant.treated=true;this.log(`Applied 100 virtual units to ${this.target}. No biological recovery claim.`);this.transition('complete');}}
 }
}
