import { useState } from 'react';
import { ArrowUpRight, CalendarDays, Plus, Search } from 'lucide-react';
import { type Data, type TaskStatus, componentNames, taskNames } from '../../shared/types';
import { Badge, Demo, Empty } from '../components/UI';
import { date } from '../api';

export default function Tasks({ data, onCreate, onSelect }: { data: Data; onCreate: () => void; onSelect: (id:string)=>void }) {
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const filtered=data.tasks.filter(t=>(filter==='all'||t.status===filter)&&`${t.name} ${t.turbine_ids.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  return <><div className="notice"><CalendarDays size={17}/><span>这里管理巡检计划与采集资料。任务状态由人员更新，当前未连接无人机，不会下发飞行指令。</span></div>
    <div className="toolbar"><div className="tabs">{['all','planned','collecting','review','completed'].map(key=><button key={key} className={filter===key?'active':''} onClick={()=>setFilter(key)}>{key==='all'?'全部任务':taskNames[key as TaskStatus]}</button>)}</div><label className="search"><Search size={16}/><input aria-label="搜索任务" placeholder="任务名称 / 风机编号" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <div className="task-grid">{filtered.map(t=><article className="task-card panel" key={t.id}><div className="task-card-head"><Badge tone={t.status==='completed'?'teal':t.status==='review'?'amber':'blue'}>{taskNames[t.status]}</Badge><Demo source={t.source}/></div><h2>{t.name}</h2><p className="mono small muted-text">{t.id}</p><div className="task-scope">{t.components.map(c=><span key={c}>{componentNames[c]}</span>)}</div><div className="task-info"><span>巡检范围</span><strong>{t.turbine_ids.length} 台风机</strong><span>计划时间</span><strong className="mono">{date(t.scheduled_at)}</strong><span>负责人</span><strong>{t.operator}</strong></div><div className="progress-label"><span>部件影像登记覆盖</span><strong>{t.coverage}%</strong></div><div className="progress"><i style={{width:`${t.coverage}%`}}/></div><div className="task-bottom"><span>{t.evidence_count} 张影像 · {t.missing.length} 个部件未登记</span><button className="text-button" onClick={()=>onSelect(t.id)}>打开任务<ArrowUpRight size={15}/></button></div></article>)}</div>
    {!filtered.length&&<Empty title="暂无符合条件的任务"><button className="button primary" onClick={onCreate}><Plus size={16}/>新建巡检任务</button></Empty>}
  </>;
}
