import { Download, Printer, FileJson, FileText, ShieldCheck } from 'lucide-react';
import { type Data, componentNames, activeDefect } from '../../shared/types';
import { Badge } from '../components/UI';
import { api } from '../api';

export default function Reports({data,notify}: {data:Data;notify:(message:string)=>void}) {
  async function jsonExport() {
    try {
      const report=await api<unknown>('/report');
      const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='wind-inspection-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e) { notify((e as Error).message); }
  }
  return <><div className="report-banner"><div className="report-icon"><FileText size={34} strokeWidth={1.3}/></div><div><span className="eyebrow">INSPECTION REPORT</span><h2>风机外部设备巡检汇总</h2><p>25台风机 · 叶片 / 塔筒 / 机舱外围 · 实时汇总已登记资料</p></div><div className="report-actions"><a className="button primary" href="/api/report.csv" download><Download size={16}/>导出问题清单</a><button className="button secondary" onClick={()=>window.print()}><Printer size={16}/>打印报告</button></div></div>
    <div className="notice"><ShieldCheck size={17}/><span>本报告区分演示数据与人工记录。未上传影像的部件标记为未检，不判定为正常；外观检查不等同于内部结构诊断。</span></div>
    <section className="panel"><div className="panel-heading"><div><h2>机组巡检资料覆盖</h2><p>部件有影像仅表示资料已登记，完整性仍需人工复核</p></div><button className="button secondary" onClick={jsonExport}><FileJson size={16}/>导出完整JSON</button></div><div className="table-wrap"><table><thead><tr><th>机组</th>{Object.values(componentNames).map(c=><th key={c}>{c}</th>)}<th>人工活动问题</th><th>演示活动问题</th><th>影像数量</th></tr></thead><tbody>{data.turbines.map(t=><tr key={t.id}><td className="mono">{t.id}<small>{t.name}</small></td>{Object.keys(componentNames).map(c=><td key={c}><Badge tone={data.evidence.some(e=>e.turbine_id===t.id&&e.component===c)?'teal':'neutral'}>{data.evidence.some(e=>e.turbine_id===t.id&&e.component===c)?'有影像待核验':'未检'}</Badge></td>)}<td>{data.defects.filter(d=>d.turbine_id===t.id&&d.source!=='demo'&&activeDefect(d)).length}</td><td className="muted-text">{data.defects.filter(d=>d.turbine_id===t.id&&d.source==='demo'&&activeDefect(d)).length}</td><td>{data.evidence.filter(e=>e.turbine_id===t.id).length}</td></tr>)}</tbody></table></div></section>
    {data.tasks.some(t=>t.uninspected_reason)&&<section className="panel report-missing"><div className="panel-heading"><h2>任务未检说明</h2></div>{data.tasks.filter(t=>t.uninspected_reason).map(t=><div key={t.id}><strong>{t.name}</strong><p>{t.uninspected_reason}</p><small>{t.missing.map(m=>`${m.turbine_id}/${componentNames[m.component]}`).join('、')}</small></div>)}</section>}
  </>;
}
