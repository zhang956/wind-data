import { lazy, Suspense, useEffect, useState } from 'react';
import { LayoutDashboard, Wind, ClipboardList, ScanLine, FileBarChart2, Plus, ChevronDown, ChevronRight,
  MapPin, Radio, Settings2, RefreshCw, CircleHelp, Menu, X, CheckCircle2 } from 'lucide-react';
import type { Data, Evidence } from '../shared/types';
import { api } from './api';
import { Modal, Busy } from './components/UI';
import { TaskForm, TaskDetail, DefectForm, ReviewForm, TurbineDetail } from './components/Forms';
import Overview from './pages/Overview';
import Turbines from './pages/Turbines';
import Tasks from './pages/Tasks';
import Defects from './pages/Defects';
import Reports from './pages/Reports';

const Simulation=lazy(()=>import('./pages/Simulation'));

type Page='dashboard'|'overview'|'turbines'|'tasks'|'defects'|'reports';
type Dialog = {type:'create';turbine?:string}|{type:'task'|'turbine'|'review'|'mark'|'image';id:string}|{type:'integrations'}|null;
const navigation=[
  {id:'overview',label:'巡检仿真',en:'Simulation',icon:ScanLine},
  {id:'dashboard',label:'数据总览',en:'Overview',icon:LayoutDashboard},
  {id:'turbines',label:'风机档案',en:'Turbines',icon:Wind},
  {id:'tasks',label:'巡检任务',en:'Missions',icon:ClipboardList},
  {id:'defects',label:'影像与缺陷',en:'Inspection',icon:ScanLine},
  {id:'reports',label:'巡检报告',en:'Reports',icon:FileBarChart2},
] as const;
const pageInfo:Record<Page,[string,string]>={
  overview:['无人机巡检仿真','飞越山地风场，发现异常后自动进入设备部件近景。'],
  dashboard:['风场巡检总览','从全场概览到单机细节，让每一次检查有据可循。'],
  turbines:['风机设备档案','25台机组，一机一档，追踪叶片、塔筒与机舱外观状态。'],
  tasks:['巡检任务中心','组织采集计划，完整保存每一次设备检查。'],
  defects:['影像与缺陷工作台','从原始影像出发，复核问题、跟踪处置与复检。'],
  reports:['巡检报告中心','汇总设备问题与未检项目，保留真实证据与处理记录。'],
};

export default function App(){
  const [page,setPage]=useState<Page>(()=>navigation.some(n=>n.id===location.hash.slice(1))?location.hash.slice(1) as Page:'overview');
  const [data,setData]=useState<Data|null>(null);const [error,setError]=useState('');const [loading,setLoading]=useState(false);
  const [selected,setSelected]=useState('F03');const [dialog,setDialog]=useState<Dialog>(null);const [toast,setToast]=useState('');const [mobile,setMobile]=useState(false);
  async function refresh(){setLoading(true);try{setData(await api<Data>('/bootstrap'));setError('');}catch(e){setError((e as Error).message);throw e;}finally{setLoading(false);}}
  useEffect(()=>{void refresh().catch(()=>{});const listener=()=>{const p=location.hash.slice(1);if(navigation.some(n=>n.id===p))setPage(p as Page);};window.addEventListener('hashchange',listener);return()=>window.removeEventListener('hashchange',listener);},[]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),4500);return()=>clearTimeout(timer);},[toast]);
  function navigate(p:Page){setPage(p);location.hash=p;setMobile(false);}
  async function saved(){await refresh();setDialog(null);setToast('已保存，数据已更新');}
  function image(e:Evidence){setDialog({type:'image',id:e.id});}
  const task=dialog?.type==='task'?data?.tasks.find(t=>t.id===dialog.id):undefined;
  const defect=dialog?.type==='review'?data?.defects.find(d=>d.id===dialog.id):undefined;
  const evidence=dialog&&(dialog.type==='image'||dialog.type==='mark')?data?.evidence.find(e=>e.id===dialog.id):undefined;
  return <div className="app-shell">
    {mobile&&<button className="sidebar-overlay" aria-label="关闭导航" onClick={()=>setMobile(false)}/>}
    <aside className={`sidebar ${mobile?'open':''}`}><a className="brand" href="#overview" onClick={()=>navigate('overview')}><div className="brand-symbol"><Wind size={27}/></div><div><strong>驭风<span> SKYSCAN</span></strong><p>无人机设备巡检平台</p></div></a>
      <button className="site-switch" onClick={()=>setDialog({type:'integrations'})}><div className="site-icon"><MapPin size={18}/></div><span><strong>大别山风电场</strong><small>山地风场 · 25台机组</small></span><ChevronDown size={14}/></button>
      <div className="nav-caption">工作空间 <span>WORKSPACE</span></div><nav aria-label="主导航">{navigation.map(({id,label,icon:Icon})=><button key={id} className={page===id?'active':''} onClick={()=>navigate(id)} aria-current={page===id?'page':undefined}><Icon size={18}/><span>{label}</span>{id==='turbines'?<b>25</b>:page===id?<i/>:null}</button>)}</nav>
      <div className="sidebar-bottom"><div className="connection-card"><span><i className="dot amber"/>本地工作空间</span><p>无人机与AI服务待接入</p><button onClick={()=>setDialog({type:'integrations'})}>查看接入状态<ChevronRight size={14}/></button></div><button className="sidebar-settings" onClick={()=>setDialog({type:'integrations'})}><Settings2 size={17}/>系统与接入</button><div className="profile"><div className="avatar">巡</div><span><strong>本地巡检工作台</strong><small>LOCAL WORKSPACE · V0.1</small></span></div></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="打开导航" onClick={()=>setMobile(true)}><Menu size={20}/></button><span>工作空间</span><ChevronRight size={13}/><strong>{navigation.find(n=>n.id===page)?.label}</strong></div><div className="topbar-right"><span className="local-indicator"><i className={error?'dot amber':data?'live-dot':'dot muted'}/>{error?'数据服务未连接':data?'本地数据服务已连接':'正在连接数据服务'}</span><button className="icon-button" disabled={loading} aria-label="刷新数据" onClick={()=>void refresh().catch(()=>{})}>{loading?<Busy/>:<RefreshCw size={16}/>}</button><button className="icon-button" aria-label="使用说明与接入状态" onClick={()=>setDialog({type:'integrations'})}><CircleHelp size={18}/></button></div></header>
      <main><div className="page-heading"><div><div className="page-kicker"><span/>DABIE MOUNTAIN WIND FARM</div><h1>{pageInfo[page][0]}</h1><p>{pageInfo[page][1]}</p></div><button className="button primary" onClick={()=>setDialog({type:'create'})} disabled={!data}><Plus size={17}/>新建巡检任务</button></div>
        {error&&<div className="form-error" role="alert">连接服务失败：{error}。请确认后端已启动。<button className="text-button" onClick={()=>void refresh().catch(()=>{})}>重试</button></div>}
        {!data&&!error&&<div className="loading-state"><Busy/>正在加载风场档案…</div>}
        {page==='overview'&&<Suspense fallback={<div className="loading-state">正在加载三维巡检…</div>}><Simulation/></Suspense>}
        {data&&<>{page==='dashboard'&&<Overview data={data} selected={selected} onSelect={setSelected} onTurbine={id=>setDialog({type:'turbine',id})} onTasks={()=>navigate('tasks')} onDefects={()=>navigate('defects')} onTask={id=>setDialog({type:'task',id})}/>}
          {page==='turbines'&&<Turbines data={data} onSelect={id=>setDialog({type:'turbine',id})}/>}
          {page==='tasks'&&<Tasks data={data} onCreate={()=>setDialog({type:'create'})} onSelect={id=>setDialog({type:'task',id})}/>}
          {page==='defects'&&<Defects data={data} onReview={d=>setDialog({type:'review',id:d.id})} onMark={e=>setDialog({type:'mark',id:e.id})} onImage={image}/>}
          {page==='reports'&&<Reports data={data} notify={setToast}/>}</>}
        <footer className="page-footer"><span>驭风 SKYSCAN <i/>风机外部设备巡检</span><span>影像留证 · 人工复核 · 闭环追踪</span></footer>
      </main>
    </div>
    {toast&&<div className="toast" role="status"><CheckCircle2 size={18}/>{toast}<button className="icon-button" aria-label="关闭提示" onClick={()=>setToast('')}><X size={15}/></button></div>}
    {data&&dialog?.type==='create'&&<Modal title="新建巡检任务" subtitle="选择目标机组与检测部件，建立采集计划" onClose={()=>setDialog(null)}><TaskForm data={data} initialTurbine={dialog.turbine} onSaved={saved} onCancel={()=>setDialog(null)}/></Modal>}
    {data&&task&&<Modal key={task.id} title={task.name} subtitle="任务资料管理 · 不执行无人机飞行控制" onClose={()=>setDialog(null)} wide><TaskDetail task={task} data={data} onRefresh={refresh} onImage={image}/></Modal>}
    {data&&dialog?.type==='turbine'&&<Modal title="风机设备档案" subtitle="单机影像、问题与巡检记录" onClose={()=>setDialog(null)} wide><TurbineDetail id={dialog.id} data={data} onCreate={()=>setDialog({type:'create',turbine:dialog.id})} onImage={image}/></Modal>}
    {evidence&&dialog?.type==='mark'&&<Modal title="登记设备疑似问题" onClose={()=>setDialog(null)}><DefectForm evidence={evidence} onSaved={saved} onCancel={()=>setDialog(null)}/></Modal>}
    {data&&defect&&<Modal title="问题复核与处置" onClose={()=>setDialog(null)}><ReviewForm defect={defect} data={data} onSaved={saved} onCancel={()=>setDialog(null)}/></Modal>}
    {evidence&&dialog?.type==='image'&&<Modal title={evidence.filename} subtitle={`${evidence.turbine_id} · ${evidence.width} × ${evidence.height} · 原始上传影像`} onClose={()=>setDialog(null)} wide><img className="full-image" src={evidence.url} alt={evidence.filename}/><div className="form-actions"><a className="button secondary" href={evidence.url} download={evidence.filename}>下载原图</a><button className="button primary" onClick={()=>setDialog({type:'mark',id:evidence.id})}>登记疑似问题</button></div></Modal>}
    {dialog?.type==='integrations'&&<Modal title="系统与接入状态" subtitle="本地首版 · 无人机设备巡检管理" onClose={()=>setDialog(null)}><div className="integration-list">{[['本地业务数据','已连接','任务、影像与缺陷保存在本地SQLite数据库。'],['风机机位坐标','待录入','已建立F01—F25档案；示意布局不代表真实位置。'],['无人机 / 机库','未接入','需厂商、型号及接口资料；本系统当前不控制飞行。'],['AI缺陷识别','未接入','当前支持人工登记与复核，不输出自动诊断结果。']].map(([name,status,note])=><div key={name}><Radio size={20}/><span><strong>{name}<b className={status==='已连接'?'text-teal':'text-amber'}>{status}</b></strong><p>{note}</p></span></div>)}</div><div className="notice">使用流程：新建任务 → 上传部件照片 → 在影像工作台登记问题 → 人工复核 → 处置与复检 → 导出报告。演示记录均有标识。</div><a href="/api/docs" target="_blank" rel="noreferrer" className="text-button">查看API文档<ChevronRight size={14}/></a></Modal>}
  </div>;
}
