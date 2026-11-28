import { ReviewPanel } from '../simulation/ReviewPanel';
import { exportSimulation,reviewNames } from '../simulation/records';
import { useEffect,useRef,useState } from 'react';
import { Play,Pause,RotateCcw,ScanLine,Maximize,Navigation } from 'lucide-react';
import { advanceSimulation,initialSimulation,resetSimulation,simulateAnomaly,focusInspection,turbines,components,resolveView,routePoint,scanStages,currentCapture,type View,type Component,type Capture } from '../simulation/model';
import { CoveragePanel,ReferencePanel,captureLabel } from '../simulation/InspectionPanels';
import '../simulation/simulation.css';

export default function Simulation(){
 const host=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null),state=useRef(initialSimulation()),viewRef=useRef<View>('follow');
 const [snapshot,setSnapshot]=useState(state.current),[view,setView]=useState<View>('follow'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[ready,setReady]=useState(false);
 const [resetPending,setResetPending]=useState(false);
 const [frames,setFrames]=useState<Record<string,string>>({});
 function update(next:typeof snapshot){if(next.captures.length<state.current.captures.length)setFrames({});state.current=next;setSnapshot(next);}
 useEffect(()=>{
  let alive=true,frame=0,dispose:(()=>void)|undefined;
  const fail=(e:unknown)=>{state.current={...state.current,running:false};setSnapshot(state.current);setReady(false);setError(`三维场景不可用：${(e as Error).message}。请使用支持 WebGL 2 的浏览器并开启硬件加速。`);};
  void import('../simulation/scene').then(({createScene})=>{
   if(!alive||!host.current)return;
   try{
    const scene=createScene(host.current,(capture,image)=>{if(alive)setFrames(prev=>({...prev,[capture.id]:image}));});dispose=scene.dispose;
    let last=performance.now(),ui=last;
    // Set ready only after the first successful render; animation failures stop the clock.
    scene.render(state.current,viewRef.current,0);setReady(true);
    function tick(now:number){if(!alive)return;try{const dt=document.hidden?0:Math.min((now-last)/1000,.1);last=now;state.current=advanceSimulation(state.current,dt);scene.render(state.current,viewRef.current,dt);if(now-ui>100){setSnapshot(state.current);ui=now;}frame=requestAnimationFrame(tick);}catch(e){fail(e);}}
    frame=requestAnimationFrame(tick);
   }catch(e){fail(e);}
  }).catch(e=>{if(alive)fail(e);});
  return()=>{alive=false;cancelAnimationFrame(frame);dispose?.();};
 },[]);
 const s=snapshot,t=turbines[s.index],position=routePoint(s),detail=s.phase==='inspect',mode=resolveView(s,view),capture=currentCapture(s),stage=scanStages[s.stage];
 const phaseLabel=s.phase==='complete'?'本轮观测流程完成':s.manual?'手动观察（未计入完成）':detail?'疑似异常 · 采集帧复核':s.phase==='analyze'?'有效影像分析（模拟）':s.phase==='scan'?stage.label:'无人机航线巡检';
 const names:Record<View,string>={overview:'风场全景',follow:'跟随无人机',onboard:'无人机视角',detail:'异常部件视角'};
 const reviewed=Boolean(capture&&s.events.some(e=>e.captureId===capture.id));
 const shots=s.captures.filter(c=>c.index===s.index),latest=shots.at(-1);
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify(exportSimulation(state.current,frames),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='wind-simulation-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function openCapture(c:Capture){update(focusInspection(state.current,c.index,c.component,c.id));}
 const workflowIndex=s.phase==='travel'?0:s.phase==='scan'?s.stage<=0?1:s.stage<=3?2:3:s.phase==='analyze'?4:detail?5:6;
 return <section className="simulation" ref={panel}>
  <div className="sim-toolbar"><div><span className="sim-pill">三维仿真</span><span>运行叶片同步采集 · 大别山 25 台机组</span></div><div className="sim-controls">
   <button onClick={()=>update({...state.current,running:!state.current.running})} disabled={s.phase==='complete'||!ready}>{s.running?<Pause size={15}/>:<Play size={15}/>} {s.running?'暂停':'继续'}</button>
   <button onClick={download}>导出本轮仿真记录</button><select aria-label="播放速度" value={s.speed} onChange={e=>update({...state.current,speed:Number(e.target.value)})}><option value="1">1× 速度</option><option value="2">2× 速度</option><option value="4">4× 速度</option></select>
   <button onClick={()=>{if(s.captures.length||s.reviews.length)setResetPending(true);else update(resetSimulation(s));}}><RotateCcw size={15}/>重播</button><button onClick={()=>{if(panel.current?.requestFullscreen)void panel.current.requestFullscreen().catch(()=>setNotice('当前环境无法进入全屏，请使用浏览器全屏功能。'));else setNotice('浏览器不支持全屏。');}} aria-label="全屏巡检"><Maximize size={16}/></button>
  </div></div>
  {resetPending&&<div className="sim-notice" role="alert">重播将清空本轮采集和复核记录，请先导出。<button onClick={()=>{update(resetSimulation(state.current));setResetPending(false);}}>确认清空并重播</button><button onClick={()=>setResetPending(false)}>取消重播</button></div>}
  {notice&&<div className="sim-hint sim-notice" role="status">{notice}<button onClick={()=>setNotice('')}>关闭</button></div>}
  <div className="sim-workflow" aria-label="巡检流程">{['航线飞行','定位悬停','叶片同步采集','外围多向观察','影像分析','疑似异常复核'].map((label,i)=><span key={label} className={workflowIndex===i?'active':workflowIndex>i?'done':''}><b>{i+1}</b>{label}</span>)}</div>
  <div className="sim-layout"><div className="sim-stage"><div className="sim-canvas" ref={host} aria-label="25台风机与无人机同步采集仿真场景"/>
   {!ready&&!error&&<div className="sim-loading">正在构建风场与同步采集场景…</div>}{error&&<div className="sim-loading" role="alert">{error}</div>}
   <div className="sim-scene-top"><div className="sim-status"><i className={s.running?'live-dot':'dot amber'}/>{phaseLabel}<small>SIMULATION / 非实时设备数据</small></div><div className="sim-views">{(['overview','follow','onboard'] as View[]).map(v=><button key={v} className={mode===v?'active':''} disabled={detail} onClick={()=>{viewRef.current=v;setView(v);}}>{names[v]}</button>)}</div></div>
   {detail&&<div className="sim-alert" role="status"><ScanLine size={22}/><div><strong>{s.manual?'手动查看':'疑似异常（脚本模拟）'} · {t.id} {capture?captureLabel(capture):components[s.component]}</strong><span>{capture?s.running?'下方展示采集时刻的仿真帧；现场叶轮继续旋转':'演示已暂停；下方为采集帧，点击继续恢复巡检':'部件观察不代表已完成采集或确认故障'}</span></div></div>}
   {s.phase==='scan'&&s.stage>=1&&s.stage<=3&&<div className="sim-acquisition"><span className="live-dot"/><strong>{stage.label}</strong><span>A / B / C 依次经过检测框时触发</span><small>无人机定点悬停 · 云台对准当前窗口 · 10 rpm（演示）</small></div>}
   <div className="sim-telemetry"><span><Navigation size={15}/> UAV-01</span><strong>{t.id} <small>{components[s.component]}</small></strong><div><span>场景高度 <b>{position[1].toFixed(0)} m</b></span><span>仿真时间 <b>{s.elapsed.toFixed(1)} s</b></span><span>当前采集 <b>{shots.length} 帧</b></span></div><small>{mode==='overview'?'拖动旋转 · 滚轮缩放':'当前为演示轨迹与相机视角'}</small></div>
   {detail&&capture?<div className="sim-evidence-view"><strong>采集帧回看 <span>仿真渲染 · 非实拍</span></strong>{frames[capture.id]?<div className="captured-frame"><img className={`quality-${capture.quality}`} src={frames[capture.id]} alt={`${t.id} ${captureLabel(capture)} 采集时刻仿真画面`}/>{reviewed&&<span className="capture-annotation" aria-label="模拟疑似缺陷区域"/>}</div>:<div className="frame-placeholder">采集帧渲染不可用</div>}<p>{captureLabel(capture)} · {capture.time.toFixed(1)} s · {capture.quality!=='accepted'?capture.qualityReason:reviewed?'疑似问题，待人工复核':'模拟质量通过'}</p></div>:<div className="sim-inset-label">无人机机载画面 <span>模拟</span></div>}
  </div><aside className="sim-panel"><div className="sim-panel-title"><span>巡检任务进程</span><small>SIMULATED INSPECTION</small></div>
   <div className="sim-progress"><strong>{s.visited.length}<small> / 25</small></strong><span>完成观测流程</span><progress max="25" value={s.visited.length}/></div>
   <button className="sim-trigger" disabled={!ready} onClick={()=>{if(state.current.events.length===3)setNotice('本轮异常演示已完成；请先导出记录，再使用重播开始新一轮。');else update(simulateAnomaly(state.current));}}><ScanLine size={17}/>演示异常采集流程</button>
   <p className="sim-hint">前往下一预设异常机组，先采集、再分析与切镜；可选 4× 加速。没有实拍识别或AI推理。</p>
   <CoveragePanel state={s}/>
   {capture&&reviewed&&<ReviewPanel key={capture.id} state={s} captureId={capture.id} onUpdate={update}/>}
   <div className="sim-panel-title">手动观察目标 <b>{t.id}</b></div><select aria-label="选择观察风机" value={s.index} onChange={e=>update(focusInspection(state.current,Number(e.target.value),s.component))}>{turbines.map((t,i)=><option key={t.id} value={i}>{t.id} 风机</option>)}</select>
   <div className="sim-components">{(Object.keys(components) as Component[]).map(c=><button key={c} className={detail&&s.component===c?'active':''} onClick={()=>update(focusInspection(state.current,s.index,c))}>{components[c]}</button>)}</div><p className="sim-hint">手动查看暂停演示；继续后重新进入该机组采集流程，不直接标记完成。</p>
   <div className="sim-panel-title">疑似异常事件 <b>{s.events.length}</b></div><div className="sim-events">{s.events.length?s.events.slice().reverse().map(e=><button key={e.index} onClick={()=>update(focusInspection(state.current,e.index,e.component,e.captureId))}><i/><span><strong>{turbines[e.index].id} · {components[e.component]}</strong><small>{e.component==='blade'?'B叶片中段疑似裂纹':e.component==='tower'?'塔筒疑似腐蚀':'机舱外壳疑似破损'}（模拟）</small><small>{(()=>{const r=s.reviews.filter(r=>r.captureId===e.captureId).at(-1);return r?reviewNames[r.decision]:'待人工复核';})()}</small></span><time>{e.time.toFixed(0)}s</time></button>):<p>先完成有效影像采集<br/>分析后生成脚本模拟异常</p>}</div>
  </aside></div>
  <div className="sim-filmstrip"><div><strong>最近采集帧</strong><small>{latest?`${t.id} · 点击回看`:'等待叶片经过触发区域'}</small></div>{shots.slice(-5).map(c=><button key={c.id} onClick={()=>openCapture(c)} className={c.quality!=='accepted'?'rejected':''}>{frames[c.id]?<img src={frames[c.id]} className={`quality-${c.quality}`} alt={`${captureLabel(c)} 仿真帧`}/>:<span className="frame-placeholder">帧不可用</span>}<span>{captureLabel(c)}<small>{c.quality!=='accepted'?`${c.qualityReason} · 不计覆盖`:'已采集 · 仿真'}</small></span></button>)}</div>
  <div className="sim-bottom"><span><i/>叶片经过触发</span><span><i/>质量检查与补拍</span><span className="fault"><i/>疑似异常帧复核</span><p>地形、机位、路径、影像与识别结果均为仿真；未见异常不等于设备健康。</p></div>
  <ReferencePanel/>
 </section>;
}
