import { useState, type FormEvent } from 'react';
import { UploadCloud, Plus, Check, ImagePlus, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { type Data, type Task, type Defect, type Evidence, type Component, type DefectStatus,
  componentNames, taskNames, defectNames, activeDefect } from '../../shared/types';
import { api, fileBase64, date } from '../api';
import { Badge, Busy, Demo, Empty } from './UI';
import { TurbineGlyph } from './WindMap';

type Saved = () => Promise<void>;

export function TaskForm({data,initialTurbine,onSaved,onCancel}: {data:Data;initialTurbine?:string;onSaved:Saved;onCancel:()=>void}) {
  const [turbines,setTurbines]=useState<string[]>(initialTurbine?[initialTurbine]:[]);
  const [components,setComponents]=useState<Component[]>(['blade','tower','nacelle']);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);setError('');
    if(!turbines.length||!components.length){setError('请至少选择一台风机和一个检测部件');return;}
    setBusy(true);
    try { await api('/tasks',{name:f.get('name'),turbine_ids:turbines,components,scheduled_at:f.get('scheduled_at'),operator:f.get('operator'),notes:f.get('notes')});await onSaved(); }
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="form"><label>任务名称<input name="name" required minLength={2} maxLength={100} placeholder="如：北侧机组叶片专项巡检" autoFocus/></label>
    <div className="form-row"><label>计划时间<input type="datetime-local" name="scheduled_at" required/></label><label>负责人<input name="operator" required maxLength={50} placeholder="填写巡检负责人"/></label></div>
    <div><div className="field-heading"><span>巡检风机 <b>{turbines.length} / 25</b></span><button type="button" className="text-button" onClick={()=>setTurbines(turbines.length===25?[]:data.turbines.map(t=>t.id))}>{turbines.length===25?'取消全选':'选择全部'}</button></div><div className="turbine-picker">{data.turbines.map(t=><button type="button" aria-pressed={turbines.includes(t.id)} className={turbines.includes(t.id)?'picked':''} key={t.id} onClick={()=>setTurbines(list=>list.includes(t.id)?list.filter(id=>id!==t.id):[...list,t.id])}>{t.id}{turbines.includes(t.id)&&<Check size={12}/>}</button>)}</div></div>
    <fieldset><legend>检测部件</legend><div className="checkboxes">{(Object.keys(componentNames) as Component[]).map(c=><label key={c}><input type="checkbox" checked={components.includes(c)} onChange={e=>setComponents(list=>e.target.checked?[...list,c]:list.filter(v=>v!==c))}/>{componentNames[c]}</label>)}</div></fieldset>
    <label>作业说明<textarea name="notes" maxLength={1000} rows={3} placeholder="填写拍摄要求、作业条件及其他说明"/></label><p className="form-hint">创建后仅保存计划。叶片精检需停机并完成现场作业条件确认；平台不下发飞行指令。</p>
    {error&&<div className="form-error" role="alert">{error}</div>}<div className="form-actions"><button type="button" className="button secondary" onClick={onCancel}>取消</button><button className="button primary" disabled={busy}>{busy?<Busy/>:<Plus size={16}/>}创建任务</button></div>
  </form>;
}

export function TaskDetail({task,data,onRefresh,onImage}: {task:Task;data:Data;onRefresh:Saved;onImage:(e:Evidence)=>void}) {
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [uploadBusy,setUploadBusy]=useState(false);
  const [reason,setReason]=useState(task.uninspected_reason);const [file,setFile]=useState<File|null>(null);
  const [turbine,setTurbine]=useState(task.turbine_ids[0]);const [component,setComponent]=useState<Component>(task.components[0]);
  const [success,setSuccess]=useState('');const images=data.evidence.filter(e=>e.task_id===task.id);
  async function transition(status:string) {
    setError('');setSuccess('');setBusy(true);
    try{await api('/tasks/'+task.id,{status,uninspected_reason:reason},'PATCH');await onRefresh();setSuccess('任务状态已更新');}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function upload(e:FormEvent) {
    e.preventDefault();if(!file)return;setError('');setSuccess('');
    if(file.size>8*1024*1024){setError('单张影像最大8MB');return;}
    setUploadBusy(true);
    try{await api('/evidence',{task_id:task.id,turbine_id:turbine,component,filename:file.name,data_base64:await fileBase64(file)});await onRefresh();setFile(null);setSuccess('影像已保存，可前往影像工作台登记问题');}catch(e){setError((e as Error).message);}finally{setUploadBusy(false);}
  }
  const ended=['completed','cancelled'].includes(task.status);
  return <div className="task-detail"><div className="detail-pills"><Badge tone={task.status==='completed'?'teal':'blue'}>{taskNames[task.status]}</Badge><Demo source={task.source}/><span className="muted-text small">{task.operator} · {date(task.scheduled_at)}</span></div>
    <div className="task-detail-stats"><div><strong>{task.turbine_ids.length}</strong><span>目标风机</span></div><div><strong>{images.length}</strong><span>已上传影像</span></div><div><strong>{task.coverage}%</strong><span>部件影像登记覆盖</span></div></div>
    <p className="form-hint">{task.turbine_ids.join('、')} / {task.components.map(c=>componentNames[c]).join('、')}。覆盖率仅统计部件是否有图，不代表全表面已检。</p>
    {task.notes&&<p className="description">{task.notes}</p>}
    {!ended&&<form className="upload-box form" onSubmit={upload}><h3><UploadCloud size={19}/>导入实拍影像</h3><div className="form-row"><label>所属风机<select value={turbine} onChange={e=>setTurbine(e.target.value)}>{task.turbine_ids.map(id=><option key={id}>{id}</option>)}</select></label><label>检测部件<select value={component} onChange={e=>setComponent(e.target.value as Component)}>{task.components.map(c=><option value={c} key={c}>{componentNames[c]}</option>)}</select></label></div>
      <label className="file-input"><ImagePlus size={24}/><strong>{file?file.name:'选择巡检图片'}</strong><span>JPEG / PNG / WebP · 单张不超过8MB</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择巡检图片" onChange={e=>{setFile(e.target.files?.[0]||null);e.target.value='';}}/></label>
      <button className="button secondary full" disabled={!file||uploadBusy}>{uploadBusy?<Busy/>:<UploadCloud size={16}/>}上传并保存影像</button>
    </form>}
    {images.length>0&&<div className="mini-gallery">{images.map(e=><button key={e.id} onClick={()=>onImage(e)}><img src={e.url} alt={`${e.turbine_id} ${componentNames[e.component]}`}/><span>{e.turbine_id} · {componentNames[e.component]}</span></button>)}</div>}
    {task.missing.length>0&&<div className="missing-box"><h3><AlertTriangle size={16}/>{task.missing.length} 个部件未登记影像</h3><p>{task.missing.map(m=>`${m.turbine_id}/${componentNames[m.component]}`).join('、')}</p></div>}
    {task.status==='review'&&<label className="form standalone-label">未检原因（存在未检项时必填）<textarea rows={3} value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)} placeholder="如因作业条件不满足，哪些部位尚未检测，以及后续安排"/></label>}
    {ended&&task.uninspected_reason&&<div className="notice">未检说明：{task.uninspected_reason}</div>}
    {error&&<div className="form-error" role="alert">{error}</div>}{success&&<div className="form-success" role="status">{success}</div>}
    {!ended&&<div className="form-actions"><button className="button danger-ghost" disabled={busy||uploadBusy} onClick={()=>transition('cancelled')}>取消任务</button>{task.status==='planned'&&<button className="button primary" disabled={busy||uploadBusy} onClick={()=>transition('collecting')}>开始资料采集</button>}{task.status==='collecting'&&<button className="button primary" disabled={busy||uploadBusy} onClick={()=>transition('review')}>提交检查归档</button>}{task.status==='review'&&<><button className="button secondary" disabled={busy||uploadBusy} onClick={()=>transition('collecting')}>继续采集</button><button className="button primary" disabled={busy||uploadBusy} onClick={()=>transition('completed')}>完成归档</button></>}</div>}
  </div>;
}

export function DefectForm({evidence,onSaved,onCancel}: {evidence:Evidence;onSaved:Saved;onCancel:()=>void}) {
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);setError('');setBusy(true);
    try{await api('/defects',{evidence_id:evidence.id,title:f.get('title'),location:f.get('location'),severity:f.get('severity'),description:f.get('description')});await onSaved();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <form className="form" onSubmit={submit}><div className="evidence-summary"><img src={evidence.url} alt="关联原始证据"/><div><strong>{evidence.turbine_id} · {componentNames[evidence.component]}</strong><p>{evidence.filename}</p><Badge tone="blue">关联原始证据</Badge></div></div>
    <label>问题名称<input name="title" required minLength={2} maxLength={100} placeholder="如：叶片前缘疑似侵蚀" autoFocus/></label><label>具体位置<input name="location" required minLength={2} maxLength={150} placeholder="如：A叶片，距叶根约30米，前缘"/></label><label>处理优先级<select name="severity" defaultValue="medium"><option value="low">低优先级</option><option value="medium">中优先级</option><option value="high">高优先级</option></select></label><label>问题描述<textarea name="description" rows={3} maxLength={2000} placeholder="描述可见异常，避免将疑似问题直接判为内部结构损坏"/></label><p className="form-hint">保存后进入待复核状态。该记录为人工标记，不是AI自动诊断结果。</p>
    {error&&<div className="form-error" role="alert">{error}</div>}<div className="form-actions"><button type="button" className="button secondary" onClick={onCancel}>取消</button><button className="button primary" disabled={busy}>{busy?<Busy/>:<Plus size={16}/>}保存疑似问题</button></div>
  </form>;
}

export function ReviewForm({defect,data,onSaved,onCancel}: {defect:Defect;data:Data;onSaved:Saved;onCancel:()=>void}) {
  const choices:Partial<Record<DefectStatus,DefectStatus[]>>={pending:['confirmed','dismissed'],confirmed:['recheck'],recheck:['closed','confirmed']};
  const [status,setStatus]=useState<DefectStatus>(choices[defect.status]?.[0]||'confirmed');
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const candidates=data.evidence.filter(e=>e.turbine_id===defect.turbine_id&&e.component===defect.component&&e.id!==defect.evidence_id&&e.created_at>=defect.updated_at);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');
    try{await api('/defects/'+defect.id,{status,note:f.get('note'),evidence_id:status==='closed'?f.get('evidence_id'):null},'PATCH');await onSaved();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <form className="form" onSubmit={submit}><div className="notice">{defect.turbine_id} · {componentNames[defect.component]} · {defect.title}</div><label>处理结果<select value={status} onChange={e=>setStatus(e.target.value as DefectStatus)}>{choices[defect.status]?.map(s=><option value={s} key={s}>{s==='recheck'?'已处置，转入待复检':s==='confirmed'&&defect.status==='recheck'?'复检未通过，退回处理':defectNames[s]}</option>)}</select></label>
    {status==='closed'&&<label>新增复检影像<select name="evidence_id" required defaultValue=""><option value="" disabled>请选择该部件新增的复检照片</option>{candidates.map(e=><option value={e.id} key={e.id}>{e.filename} · {date(e.created_at)}</option>)}</select>{!candidates.length&&<span className="text-amber small">请先在任务中上传该部件的新增复检影像；已归档任务需新建复检任务。</span>}</label>}
    <label>{status==='closed'?'复检结论':'复核或处置说明'}<textarea name="note" required minLength={2} maxLength={1000} rows={4} placeholder="记录判断依据、处理情况与复核人员信息" autoFocus/></label>{error&&<div className="form-error" role="alert">{error}</div>}<div className="form-actions"><button type="button" className="button secondary" onClick={onCancel}>取消</button><button className="button primary" disabled={busy||(status==='closed'&&!candidates.length)}>{busy?<Busy/>:<Check size={16}/>}保存处理记录</button></div>
  </form>;
}

export function TurbineDetail({id,data,onCreate,onImage}: {id:string;data:Data;onCreate:()=>void;onImage:(e:Evidence)=>void}) {
  const images=data.evidence.filter(e=>e.turbine_id===id);const defects=data.defects.filter(d=>d.turbine_id===id);
  return <><div className="turbine-detail-hero"><TurbineGlyph color="#62d8bd"/><div><span className="eyebrow">TURBINE PROFILE</span><h2>{id} <span>号风机</span></h2><p>大别山山地风场 · 机型、轮毂高度与坐标待录入</p></div></div><div className="task-detail-stats"><div><strong>{images.length}</strong><span>已保存影像</span></div><div><strong>{defects.filter(activeDefect).length}</strong><span>活动问题（含演示）</span></div><div><strong>{data.tasks.filter(t=>t.turbine_ids.includes(id)).length}</strong><span>关联巡检任务</span></div></div>
    <div className="component-summary">{Object.entries(componentNames).map(([key,label])=><div key={key}><span>{label}</span><strong>{images.filter(e=>e.component===key).length} 张</strong><Badge tone={images.some(e=>e.component===key)?'teal':'neutral'}>{images.some(e=>e.component===key)?'有影像待核验':'未采集'}</Badge></div>)}</div>
    <h3 className="section-label">设备问题记录</h3>{defects.length?<div className="profile-defects">{defects.map(d=><div key={d.id}><span><strong>{d.title}</strong><small>{d.location}</small></span><Demo source={d.source}/><Badge tone={d.status==='closed'?'teal':'amber'}>{defectNames[d.status]}</Badge></div>)}</div>:<Empty title="尚无问题记录">未发现记录不代表已完成检测</Empty>}
    {images.length>0&&<div className="mini-gallery">{images.map(e=><button key={e.id} onClick={()=>onImage(e)}><img src={e.url} alt={e.filename}/><span>{componentNames[e.component]}</span></button>)}</div>}
    <div className="form-actions"><button className="button primary" onClick={onCreate}>为该风机创建任务<ArrowUpRight size={16}/></button></div>
  </>;
}
