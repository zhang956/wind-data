import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, ImageOff, Search, ArrowUpRight, ShieldCheck, ScanLine } from 'lucide-react';
import { type Data, type Defect, type Evidence, componentNames, defectNames, severityNames } from '../../shared/types';
import { Badge, Demo, Empty } from '../components/UI';
import { date } from '../api';

export default function Defects({data,onReview,onMark,onImage}: {data:Data;onReview:(d:Defect)=>void;onMark:(e:Evidence)=>void;onImage:(e:Evidence)=>void}) {
  const [tab,setTab]=useState('defects');
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [selected,setSelected]=useState<string|null>(null);
  const filtered=data.defects.filter(d=>(status==='all'||d.status===status)&&`${d.title} ${d.turbine_id} ${d.location}`.toLowerCase().includes(query.toLowerCase()));
  const item=filtered.find(d=>d.id===selected)||filtered[0];
  const evidence=data.evidence.find(e=>e.id===item?.evidence_id);
  return <><div className="toolbar"><div className="tabs"><button className={tab==='defects'?'active':''} onClick={()=>setTab('defects')}>缺陷复核 <span>{data.defects.length}</span></button><button className={tab==='images'?'active':''} onClick={()=>setTab('images')}>巡检影像 <span>{data.evidence.length}</span></button></div><div className="ai-status"><ScanLine size={15}/>AI模型未接入 · 人工复核模式</div></div>
    {tab==='defects'?<><div className="filter-row"><label className="search"><Search size={16}/><input aria-label="搜索问题" placeholder="搜索问题、风机、部位" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="筛选问题状态" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">全部状态</option>{Object.entries(defectNames).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select><span className="muted-text">{filtered.length} 条记录</span></div>
      {!item?<Empty title="暂无匹配问题">上传巡检影像后可人工登记问题</Empty>:<div className="review-layout"><div className="defect-list">{filtered.map(d=><button key={d.id} onClick={()=>setSelected(d.id)} className={`defect-item ${item.id===d.id?'selected':''}`}><div><Badge tone={d.severity==='high'?'red':d.severity==='medium'?'amber':'blue'}>{severityNames[d.severity]}</Badge><Demo source={d.source}/></div><h3>{d.title}</h3><p><span className="mono">{d.turbine_id}</span> · {componentNames[d.component]} · {d.location}</p><div className="defect-item-foot"><span>{defectNames[d.status]}</span><span>{date(d.created_at)}</span></div></button>)}</div>
      <article className="panel defect-detail"><div className="panel-heading"><div><h2>{item.title}</h2><p>{item.turbine_id} / {componentNames[item.component]} / {item.location}</p></div><Demo source={item.source}/></div>
        <div className="evidence-view">{evidence?<button className="image-open" onClick={()=>onImage(evidence)} aria-label="放大原始影像"><img src={evidence.url} alt={`${item.turbine_id} ${item.location}原始巡检影像`}/><span>查看原图<ArrowUpRight size={14}/></span></button>:<div className="no-evidence"><ImageOff size={34} strokeWidth={1.2}/><strong>演示问题 · 暂无实拍证据</strong><p>真实问题须关联上传的巡检照片</p><div className="crosshair horizontal"/><div className="crosshair vertical"/></div>}</div>
        <div className="detail-content"><div className="detail-pills"><Badge tone={item.severity==='high'?'red':'amber'}>{severityNames[item.severity]}</Badge><Badge tone={item.status==='closed'?'teal':'blue'}>{defectNames[item.status]}</Badge><span className="muted-text small">{item.source==='demo'?'示例记录，不代表设备实际状态':'人工登记，非AI诊断结论'}</span></div><p className="description">{item.description||'暂无补充描述'}</p>
          <h3 className="section-label"><Clock3 size={15}/>处理记录</h3><div className="timeline">{item.history.map((h,i)=><div key={`${h.at}-${i}`}><i/><span>{defectNames[h.status]}<time>{date(h.at)}</time></span><p>{h.note}</p>{h.evidence_id&&<button className="text-button" onClick={()=>{const e=data.evidence.find(e=>e.id===h.evidence_id);if(e)onImage(e);}}>查看复检证据<ArrowUpRight size={13}/></button>}</div>)}</div>
          {!['closed','dismissed'].includes(item.status)?<button className="button primary full" onClick={()=>onReview(item)}><ShieldCheck size={16}/>{item.status==='pending'?'复核问题':item.status==='confirmed'?'登记处理结果':'填写复检结论'}</button>:<div className="closed-state"><CheckCircle2 size={17}/>{item.status==='closed'?'已完成复检闭环':'该疑似问题已驳回'}</div>}
        </div></article></div>}
    </>:<><div className="notice"><AlertTriangle size={16}/><span>上传记录表示部件有影像，不代表全部表面检测合格。请在巡检任务中上传 JPEG、PNG 或 WebP 图片。</span></div><div className="image-grid">{data.evidence.map(e=><article className="image-card panel" key={e.id}><button className="image-thumbnail" onClick={()=>onImage(e)}><img src={e.url} alt={`${e.turbine_id}${componentNames[e.component]}巡检影像`}/></button><div className="image-info"><strong>{e.turbine_id} · {componentNames[e.component]}</strong><p title={e.filename}>{e.filename}</p><div><span>{e.width} × {e.height}</span><button className="text-button" onClick={()=>onMark(e)}>登记问题<ArrowUpRight size={14}/></button></div></div></article>)}</div>{!data.evidence.length&&<Empty title="尚未上传巡检影像">进入巡检任务，选择风机与部件后上传实拍照片</Empty>}</>}
  </>;
}
