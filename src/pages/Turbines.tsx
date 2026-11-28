import { useState } from 'react';
import { Search, ArrowUpRight, Camera, AlertTriangle } from 'lucide-react';
import { activeDefect, componentNames, type Data } from '../../shared/types';
import { TurbineGlyph } from '../components/WindMap';
import { Badge, Empty } from '../components/UI';

export default function Turbines({ data, onSelect }: { data: Data; onSelect: (id: string) => void }) {
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const filtered=data.turbines.filter(t => `${t.id}${t.name}`.toLowerCase().includes(query.toLowerCase()) &&
    (filter==='all' || (filter==='issues' ? data.defects.some(d=>d.turbine_id===t.id && activeDefect(d)) : !data.evidence.some(e=>e.turbine_id===t.id))));
  return <><div className="toolbar"><div className="tabs">{[['all','全部风机'],['issues','有活动问题'],['missing','待采集']].map(([key,label])=><button className={filter===key?'active':''} key={key} onClick={()=>setFilter(key)}>{label}</button>)}</div><label className="search"><Search size={16}/><input aria-label="搜索风机" placeholder="搜索风机编号，如 F03" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <p className="muted-text list-description">共 {filtered.length} 台 · 机型、坐标和轮毂高度待实际资料录入 · 问题数包含演示记录</p>
    <div className="turbine-grid">{filtered.map(t=>{
      const issues=data.defects.filter(d=>d.turbine_id===t.id&&activeDefect(d));
      const images=data.evidence.filter(e=>e.turbine_id===t.id);
      return <button className="turbine-card" onClick={()=>onSelect(t.id)} key={t.id}>
        <div className="turbine-card-top"><span className="mono">{t.id}</span><ArrowUpRight size={16}/></div>
        <div className="turbine-card-body"><TurbineGlyph color={issues.length?'#e8b66d':'#6baca6'}/><div><h3>{t.name}</h3><Badge tone={issues.length?'amber':images.length?'blue':'neutral'}>{issues.length?'待关注':images.length?'影像待核验':'待采集'}</Badge></div></div>
        <div className="mini-components">{Object.entries(componentNames).map(([key,label])=><span key={key} className={images.some(e=>e.component===key)?'has-images':''}><i/>{label}</span>)}</div>
        <div className="turbine-card-footer"><span><Camera size={13}/>{images.length} 张影像</span><span className={issues.length?'text-amber':''}><AlertTriangle size={13}/>{issues.length} 项问题</span></div>
      </button>;
    })}</div>{!filtered.length&&<Empty title="未找到匹配风机">尝试其他编号或筛选条件</Empty>}</>;
}
