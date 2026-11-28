export type Component = 'blade'|'tower'|'nacelle';
export type View = 'overview'|'follow'|'onboard'|'detail';
export type Point = [number,number,number];
export type Blade = 'A'|'B'|'C';
export type Zone = 'root'|'mid'|'tip';
export const blades:Blade[]=['A','B','C'];
export const zones:Record<Zone,string>={root:'叶根',mid:'叶中',tip:'叶尖'};
export const radius:Record<Zone,number>={root:10,mid:22,tip:32};
export const components:Record<Component,string>={blade:'叶片',tower:'塔筒',nacelle:'机舱'};
export const terrainHeight=(x:number,z:number)=>18*Math.sin(x/150)+12*Math.cos(z/110)+8*Math.sin((x+z)/90);
export const turbines=Array.from({length:25},(_,i)=>{const x=(i%5-2)*140+Math.sin(i)*20,z=(Math.floor(i/5)-2)*150;return {id:`F${String(i+1).padStart(2,'0')}`,position:[x,terrainHeight(x,z),z] as Point};});
// Display parameters only: neither aircraft limits nor site operating instructions.
export const rotorAngle=(time:number)=>time*Math.PI/3; // 10 rpm, one revolution / 6 simulated seconds
export interface ScanStage {label:string;component:Component;duration:number;zone?:Zone;side?:number}
export const scanStages:ScanStage[]=[
 {label:'悬停定位',component:'blade',duration:2},
 ...(['root','mid','tip'] as Zone[]).map(zone=>({label:`${zones[zone]}同步采集`,component:'blade' as Component,duration:6,zone})),
 ...(['tower','nacelle'] as Component[]).flatMap(component=>['前','右','后','左'].map((side,i)=>({label:`${components[component]}${side}侧采集`,component,duration:2,side:i}))),
];
export interface Capture {id:string;index:number;key:string;component:Component;blade?:Blade;zone?:Zone;side?:number;time:number;quality:'accepted'|'blurred'|'overexposed'|'underexposed';qualityReason:string;attempt:number;replacesId?:string;suspect:boolean;position:Point;target:Point}
export interface InspectionEvent {index:number;component:Component;time:number;captureId:string}
export interface Review {captureId:string;decision:'retain'|'dismiss'|'followup';note:string;at:string}
export const maxCaptureAttempts=3; // demonstration policy, not an industry threshold
export interface Simulation {
 reviews:Review[];missingWindows:{index:number;key:string;reason:string}[];
 running:boolean;speed:number;elapsed:number;phaseElapsed:number;phase:'travel'|'scan'|'analyze'|'inspect'|'complete';
 index:number;component:Component;stage:number;events:InspectionEvent[];captures:Capture[];visited:number[];manual:boolean;from?:Point;stageFrom?:Point;reviewCaptureId?:string;
}
export const initialSimulation=():Simulation=>({reviews:[],missingWindows:[],running:true,speed:1,elapsed:0,phaseElapsed:0,phase:'travel',index:0,component:'blade',stage:0,events:[],captures:[],visited:[],manual:false});
export const resetSimulation=(_s:Simulation)=>initialSimulation();
export const resolveView=(s:Simulation,view:View):View=>s.phase==='inspect'?'detail':view;
export const acceptedCoverage=(s:Simulation,index=s.index)=>new Set(s.captures.filter(c=>c.index===index&&c.quality==='accepted').map(c=>c.key));
export const currentCapture=(s:Simulation)=>s.captures.find(c=>c.id===s.reviewCaptureId);
export function componentPoint(index:number,component:Component):Point {const [x,y,z]=turbines[index].position;return component==='tower'?[x,y+38,z+3]:component==='nacelle'?[x,y+76,z]:[x,y+98,z+6];}
export function observationPoint(index:number):Point {const [x,y,z]=turbines[index].position;return [x,y+76,z+65];}
export function cameraTarget(s:Simulation):Point {
 const capture=currentCapture(s);if(s.phase==='inspect'&&capture)return capture.target;
 const stage=scanStages[s.stage];
 if(s.phase==='scan'&&stage.zone){const [x,y,z]=turbines[s.index].position;return [x,y+76+radius[stage.zone],z+6];}
 return componentPoint(s.index,s.component);
}
export function routePoint(s:Simulation):Point {
 const endpoint=observationPoint(s.index);
 if(s.phase==='travel'){const prev=s.from??[endpoint[0]-100,endpoint[1]+20,endpoint[2]+100];const t=Math.min(1,s.phaseElapsed/4),p=t*t*(3-2*t);return [prev[0]+(endpoint[0]-prev[0])*p,prev[1]+(endpoint[1]-prev[1])*p+Math.sin(t*Math.PI)*15,prev[2]+(endpoint[2]-prev[2])*p];}
 const capture=currentCapture(s);if(s.phase==='inspect'&&capture)return s.manual?capture.position:(s.from??capture.position);
 if(s.phase==='scan'&&s.stage>=4){const [x,y,z]=turbines[s.index].position;const step=scanStages[s.stage];const p=Math.min(1,s.phaseElapsed/step.duration);const angle=s.stage===4?0:((step.side===0?4:step.side??0)-1+p)*Math.PI/2;
   // Stylized perimeter orbit, not an executable route. Keep outside the rotor radius.
   const desiredY=y+(step.component==='tower'?44:90),fromY=s.stageFrom?.[1]??desiredY;
   return [x+65*Math.sin(angle),fromY+(desiredY-fromY)*p,z+65*Math.cos(angle)];}
 if(s.phase==='analyze'&&s.from)return s.from;
 if(s.manual&&s.component!=='blade'){const [x,y,z]=componentPoint(s.index,s.component);return [x+40,y+8,z+65];}
 return endpoint;
}
function record(s:Simulation,time:number,blade?:Blade):Simulation {
 const stage=scanStages[s.stage],component=stage.component;
 const key=component==='blade'?`blade:${blade}:${stage.zone}`:`${component}:${stage.side}`;
 if(acceptedCoverage(s).has(key)||s.missingWindows.some(w=>w.index===s.index&&w.key===key))return s;
 const previous=s.captures.filter(c=>c.index===s.index&&c.key===key),attempt=previous.length+1;
 const blurred=s.index===2&&stage.zone==='root'&&!s.captures.some(c=>c.index===2&&c.quality==='blurred');
 const quality:Capture['quality']=blurred?'blurred':s.index===7&&stage.zone==='mid'&&blade==='A'&&attempt===1?'overexposed':s.index===23&&stage.zone==='tip'&&blade==='A'?'underexposed':'accepted';
 const qualityReason={accepted:'模拟质量通过',blurred:'模拟运动模糊，细节不可判读',overexposed:'模拟过曝，亮部细节丢失',underexposed:'模拟欠曝，暗部细节不足'}[quality];
 const suspect=quality==='accepted'&&((s.index===2&&blade==='B'&&stage.zone==='mid')||(s.index===7&&component==='tower'&&stage.side===0)||(s.index===16&&component==='nacelle'&&stage.side===0));
 const capture:Capture={id:`frame-${s.captures.length+1}`,index:s.index,key,component,blade,zone:stage.zone,side:stage.side,time,quality,qualityReason,attempt,replacesId:previous.at(-1)?.id,suspect,position:routePoint(s),target:cameraTarget(s)};
 return {...s,captures:[...s.captures,capture],missingWindows:quality!=='accepted'&&attempt>=maxCaptureAttempts?[...s.missingWindows,{index:s.index,key,reason:`${qualityReason}；已达${maxCaptureAttempts}次尝试上限，未完成`}]:s.missingWindows};
}
function nextTurbine(s:Simulation):Simulation {
 const visited=s.visited.includes(s.index)?s.visited:[...s.visited,s.index];
 const index=Array.from({length:25},(_,i)=>(s.index+1+i)%25).find(i=>!visited.includes(i));
 return index===undefined?{...s,visited,phase:'complete',phaseElapsed:0,running:false}:{...s,visited,index,phase:'travel',phaseElapsed:0,stage:0,component:'blade',from:routePoint(s),manual:false,reviewCaptureId:undefined};
}
function transition(s:Simulation):Simulation {
 if(s.phase==='travel')return {...s,phase:'scan',phaseElapsed:0,stage:0,component:'blade'};
 if(s.phase==='scan'){
   const stage=scanStages[s.stage];
   if(stage.zone&&!blades.every(b=>acceptedCoverage(s).has(`blade:${b}:${stage.zone}`)||s.missingWindows.some(w=>w.index===s.index&&w.key===`blade:${b}:${stage.zone}`)))return {...s,phaseElapsed:0}; // another revolution fills missing windows
   if(s.stage===scanStages.length-1)return {...s,phase:'analyze',phaseElapsed:0,from:routePoint(s)};
   return {...s,phaseElapsed:0,stage:s.stage+1,stageFrom:routePoint(s),component:scanStages[s.stage+1].component};
 }
 if(s.phase==='analyze'){
   const capture=s.captures.find(c=>c.index===s.index&&c.quality==='accepted'&&c.suspect);
   if(capture&&!s.events.some(e=>e.index===s.index))return {...s,phase:'inspect',phaseElapsed:0,component:capture.component,reviewCaptureId:capture.id,events:[...s.events,{index:s.index,component:capture.component,time:s.elapsed,captureId:capture.id}]};
   return nextTurbine(s);
 }
 return nextTurbine(s);
}
export function advanceSimulation(s:Simulation,delta:number):Simulation {
 if(!s.running||s.phase==='complete'||!Number.isFinite(delta)||delta<=0||!Number.isFinite(s.speed)||s.speed<=0)return s;
 let next=s.manual?{...s,manual:false,phase:'travel' as const,phaseElapsed:0,stage:0,component:'blade' as Component,from:routePoint(s),reviewCaptureId:undefined}:s;
 let remaining=delta*s.speed;
 while(remaining>1e-9&&next.phase!=='complete'){
   const duration=next.phase==='travel'?4:next.phase==='scan'?scanStages[next.stage].duration:next.phase==='analyze'?2:8;
   const step=Math.min(remaining,Math.max(0,duration-next.phaseElapsed));const previousTime=next.elapsed;
   next={...next,elapsed:Math.round((next.elapsed+step)*1e9)/1e9,phaseElapsed:Math.min(duration,next.phaseElapsed+step)};remaining-=step;
   if(next.phase==='scan'&&scanStages[next.stage].zone){
     // Every 120 degrees one blade crosses the upward detection ray: A, C, B.
     const first=Math.floor((previousTime+1e-8)/2)+1,last=Math.floor((next.elapsed+1e-8)/2);
     for(let k=first;k<=last;k++)next=record(next,k*2,(['A','C','B'] as Blade[])[k%3]);
   }
   if(next.phaseElapsed>=duration-1e-8){
     if(next.phase==='scan'&&scanStages[next.stage].side!==undefined)next=record(next,next.elapsed);
     next=transition(next);
   }
 }
 return next;
}
export function focusInspection(s:Simulation,index:number,component:Component,captureId?:string):Simulation {
 if(!Number.isInteger(index)||!turbines[index]||!components[component])return s;
 const capture=s.captures.find(c=>c.id===captureId&&c.index===index&&c.component===component);
 return {...s,index,component,phase:'inspect',phaseElapsed:0,running:false,manual:true,reviewCaptureId:capture?.id};
}
export function simulateAnomaly(s:Simulation):Simulation {
 const index=[2,7,16].find(i=>!s.events.some(e=>e.index===i))??2;
 // Replaying the demo creates fresh captures; don't manufacture an alert before analysis.
 const base=s.events.length===3?initialSimulation():s;
 return {...base,index,running:true,phase:'travel',phaseElapsed:0,stage:0,component:'blade',manual:false,from:routePoint(s),reviewCaptureId:undefined};
}
