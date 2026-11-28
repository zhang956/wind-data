import { ArrowUpRight, Wind, ClipboardList, ScanLine, AlertTriangle, ChevronRight, Radio, Camera } from 'lucide-react';
import type { Data } from '../../shared/types';
import { activeDefect, componentNames, taskNames } from '../../shared/types';
import WindMap, { TurbineGlyph } from '../components/WindMap';
import { Badge, Demo, Empty } from '../components/UI';
import { date } from '../api';

export default function Overview({ data, selected, onSelect, onTurbine, onTasks, onDefects, onTask }: {
  data: Data; selected: string; onSelect: (id: string) => void; onTurbine: (id: string) => void;
  onTasks: () => void; onDefects: () => void; onTask: (id: string) => void;
}) {
  const issues = data.defects.filter(activeDefect);
  const real = issues.filter(d => d.source !== 'demo');
  const collected = new Set(data.evidence.map(e => e.turbine_id)).size;
  const selectedIssues = issues.filter(d => d.turbine_id === selected);
  const selectedImages = data.evidence.filter(e => e.turbine_id === selected);
  const bladeRatio = issues.length ? issues.filter(d=>d.component==='blade').length/issues.length*100 : 0;
  const towerEnd = bladeRatio + (issues.length ? issues.filter(d=>d.component==='tower').length/issues.length*100 : 0);
  const stats = [
    { label: '纳管风机', value: data.turbines.length, suffix: '台', icon: Wind, note: '叶片 · 塔筒 · 机舱外围', color: 'teal' },
    { label: '巡检任务', value: data.tasks.filter(t => !['completed','cancelled'].includes(t.status)).length, suffix: '项', icon: ClipboardList, note: `${data.tasks.filter(t => t.source === 'demo').length} 项演示任务 · 未下发飞行`, color: 'blue' },
    { label: '已采集风机', value: collected, suffix: '/ 25', icon: ScanLine, note: '至少上传一张影像的机组', color: 'teal' },
    { label: '待处理问题', value: issues.length, suffix: '项', icon: AlertTriangle, note: `人工登记 ${real.length} 项 / 演示 ${issues.length-real.length} 项`, color: 'amber' },
  ];
  return <>
    <section className="stats-grid">{stats.map(({ label,value,suffix,icon: Icon,note,color }) => <article className={`stat-card ${color}`} key={label}>
      <div className="stat-top"><span>{label}</span><Icon size={18}/></div><div className="stat-value">{value}<span>{suffix}</span></div><div className="stat-note">{note}</div>
    </article>)}</section>
    <section className="panel map-panel"><div className="panel-heading"><div><h2>风场巡检态势 <span className="eyebrow">SITE OVERVIEW</span></h2><p>选择机组，查看部件影像与问题档案</p></div><Badge tone="teal">25台设备已建档</Badge></div>
      <div className="map-layout"><WindMap data={data} selected={selected} onSelect={onSelect}/><aside className="turbine-peek">
        <div className="peek-heading"><span className="eyebrow">SELECTED TURBINE</span><Badge tone={selectedIssues.length ? 'amber' : selectedImages.length ? 'blue' : 'neutral'}>{selectedIssues.length ? '有问题记录' : selectedImages.length ? '影像待核验' : '待采集'}</Badge></div>
        <div className="peek-title"><div><h3>{selected}<span>号风机</span></h3><p>大别山 · 山地风场</p></div><TurbineGlyph color="#76d8c0"/></div>
        <div className="peek-meta"><span>机型 / 轮毂高度</span><strong>待录入</strong></div><div className="peek-meta"><span>实际机位坐标</span><strong>待提供</strong></div>
        <div className="component-list">{Object.entries(componentNames).map(([key,label]) => <div key={key}><span><ScanLine size={14}/>{label}</span><b className={selectedImages.some(e => e.component===key) ? 'text-teal' : ''}>{selectedImages.some(e => e.component===key) ? '有影像' : '未采集'}</b></div>)}</div>
        <div className="peek-issue"><AlertTriangle size={15}/><span>{selectedIssues.length} 项活动问题（含演示）</span></div>
        <button className="button secondary full" onClick={() => onTurbine(selected)}>查看设备档案<ArrowUpRight size={16}/></button>
      </aside></div>
      <div className="map-footer"><span><Radio size={14}/>飞控未接入</span><span><Camera size={14}/>支持实拍影像导入</span><span>坐标未录入，当前为示意分布</span></div>
    </section>
    <div className="bottom-grid"><section className="panel"><div className="panel-heading"><h2>近期巡检任务</h2><button className="text-button" onClick={onTasks}>全部任务<ChevronRight size={14}/></button></div>
      {data.tasks.length ? <div className="table-wrap"><table><thead><tr><th>任务名称</th><th>范围</th><th>计划时间</th><th>状态</th><th/></tr></thead><tbody>{data.tasks.slice(0,4).map(task => <tr key={task.id}><td><button className="cell-link" onClick={() => onTask(task.id)}>{task.name}</button><small><Demo source={task.source}/></small></td><td>{task.turbine_ids.length} 台</td><td className="mono muted-text">{date(task.scheduled_at)}</td><td><Badge tone={task.status==='completed'?'teal':task.status==='review'?'amber':'blue'}>{taskNames[task.status]}</Badge></td><td><button className="icon-button" aria-label={`查看${task.name}`} onClick={() => onTask(task.id)}><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div> : <Empty title="还没有巡检任务">点击右上角创建首个任务</Empty>}
    </section><section className="panel"><div className="panel-heading"><h2>问题分布</h2><button className="text-button" onClick={onDefects}>查看<ChevronRight size={14}/></button></div><div className="issue-distribution">
      <div className="ring" style={{ background: issues.length ? `conic-gradient(#59c7ae 0 ${bladeRatio}%,#769eca ${bladeRatio}% ${towerEnd}%,#d8a76e ${towerEnd}% 100%)` : '#263b49' }}><div><strong>{issues.length}</strong><span>活动问题</span></div></div>
      <div className="distribution-labels">{Object.entries(componentNames).map(([key,label],i) => <div key={key}><span><i className={`dot ${['teal','blue','amber'][i]}`}/>{label}</span><strong>{issues.filter(d=>d.component===key).length}</strong></div>)}<p>包含演示数据</p></div>
    </div></section></div>
  </>;
}
