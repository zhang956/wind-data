import { useState } from 'react';
import type { Simulation, Review } from './model';
import { reviewCapture,reviewNames } from './records';

export function ReviewPanel({state:s,captureId,onUpdate}:{state:Simulation;captureId:string;onUpdate:(s:Simulation)=>void}){
 const [decision,setDecision]=useState<Review['decision']>('followup'),[note,setNote]=useState(''),[error,setError]=useState('');
 const latest=s.reviews.filter(r=>r.captureId===captureId).at(-1),capture=s.captures.find(c=>c.id===captureId);
 return <section className="sim-review"><strong>人工复核 · 模拟记录</strong><p>{latest?`当前结论：${reviewNames[latest.decision]}`:'待人工复核；播放继续不会生成结论'}</p>
 <p>{capture?.component==='blade'?'观察：叶片中段疑似裂纹。外观不能判断内部层间损伤，建议补充停机多表面检查，必要时安排专业无损检测。':capture?.component==='tower'?'观察：塔筒疑似腐蚀。需人工确认表面状态及范围，影像不能直接确定壁厚损失。':'观察：机舱外壳疑似破损。需补充近距离检查，外观影像不代表内部传动系统状态。'}</p>
 <label>复核结论<select aria-label="复核结论" value={decision} onChange={e=>setDecision(e.target.value as Review['decision'])}>{Object.entries(reviewNames).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>
 <label>复核说明<textarea aria-label="复核说明" value={note} maxLength={1000} onChange={e=>setNote(e.target.value)} placeholder="记录观察依据和下一步检查建议"/></label>
 <button onClick={()=>{try{onUpdate(reviewCapture(s,captureId,decision,note));setError('');}catch(e){setError((e as Error).message);}}}>保存模拟复核</button>
 {error&&<p role="alert">{error}</p>}{latest&&<p role="status">已保存：{latest.note} · {new Date(latest.at).toLocaleString()}</p>}
 <small>保留疑似不等于确认故障，排除疑似不等于设备健康。仅保存在本轮页面会话，请及时导出。</small></section>;
}
