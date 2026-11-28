import type { Simulation, Review } from './model';

export const reviewNames={retain:'保留疑似',dismiss:'排除疑似',followup:'需补充检查'};
export const sources=[
 {title:'运行叶片同步触发研究（2023）',url:'https://arxiv.org/abs/2306.14637'},
 {title:'叶片细节优先曝光研究（2025）',url:'https://arxiv.org/abs/2507.04922v2'},
 {title:'DJI 外观巡检案例（2021）',url:'https://enterprise-insights.dji.com/user-stories/wind-turbine-inspection-ids'},
 {title:'Sandia 内部损伤检测资料（2019）',url:'https://newsreleases.sandia.gov/wind_robots/'},
];
export function reviewCapture(s:Simulation,captureId:string,decision:Review['decision'],note:string):Simulation {
 if(!Object.hasOwn(reviewNames,decision)||note.trim().length<2||note.trim().length>1000)throw new Error('请选择结论并填写2—1000字复核说明');
 if(!s.events.some(e=>e.captureId===captureId)||!s.captures.some(c=>c.id===captureId&&c.quality==='accepted'))throw new Error('仅可复核关联有效帧的异常事件');
 return {...s,reviews:[...s.reviews,{captureId,decision,note:note.trim(),at:new Date().toISOString()}]};
}
export function exportSimulation(s:Simulation,images:Record<string,string>){
 const keys=['root','mid','tip'].flatMap(zone=>['A','B','C'].map(blade=>`blade:${blade}:${zone}`)).concat(['tower','nacelle'].flatMap(c=>[0,1,2,3].map(side=>`${c}:${side}`))); 
 return {schemaVersion:1,source:'simulation',generatedAt:new Date().toISOString(),notice:'脚本仿真，非实拍、非AI检测、非设备健康结论；导出不包含图像附件。',sources,
 parameters:{rotorRpm:10,maxCaptureAttempts:3,expectedWindowsPerTurbine:17,description:'演示参数，不是通用作业标准'},
 turbines:Array.from({length:25},(_,index)=>{const captures=s.captures.filter(c=>c.index===index),accepted=new Set(captures.filter(c=>c.quality==='accepted').map(c=>c.key));return {id:`F${String(index+1).padStart(2,'0')}`,status:!captures.length?'not_collected':accepted.size===17?'windows_complete':s.visited.includes(index)?'incomplete':'collecting',acceptedWindows:accepted.size,expectedWindows:17,windows:keys.map(key=>{const missing=s.missingWindows.find(w=>w.index===index&&w.key===key);return {key,status:accepted.has(key)?'accepted':missing?'incomplete':captures.some(c=>c.key===key)?'retry_pending':'not_collected',reason:missing?.reason??(accepted.has(key)?'模拟质量通过':'尚无有效采集帧')};}),missing:s.missingWindows.filter(w=>w.index===index)};}),
 captures:s.captures.map(c=>({...c,imageAvailable:Boolean(images[c.id]),imageIncluded:false})),
 events:s.events.map(e=>({...e,review:s.reviews.filter(r=>r.captureId===e.captureId).at(-1)??{decision:'pending'}})),reviewHistory:s.reviews};
}
