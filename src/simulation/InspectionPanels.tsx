import { acceptedCoverage,blades,components,zones,type Simulation,type Capture } from './model';

export function CoveragePanel({state:s}:{state:Simulation}){
 const coverage=acceptedCoverage(s),shots=s.captures.filter(c=>c.index===s.index),last=shots.at(-1);
 return <div className="capture-progress"><div className="sim-panel-title">观测窗口 <b>{coverage.size} / 17</b></div>
  <table className="blade-coverage"><caption>正面叶片窗口 · A / B / C</caption><thead><tr><th>部位</th>{blades.map(b=><th key={b}>{b} 叶片</th>)}</tr></thead><tbody>{(Object.entries(zones)).map(([zone,label])=><tr key={zone}><th>{label}</th>{blades.map(b=>{const key=`blade:${b}:${zone}`,ok=coverage.has(key),rejected=shots.some(c=>c.key===key&&c.quality!=='accepted');const missing=s.missingWindows.some(w=>w.index===s.index&&w.key===key);return <td key={b} className={ok?'captured':rejected?'recapture':''}>{ok?'已采集':missing?'未完成':rejected?'待补拍':'等待'}</td>;})}</tr>)}</tbody></table>
  <div className="side-coverage">{(['tower','nacelle'] as const).map(c=><span key={c}>{components[c]}四向 <b>{[0,1,2,3].filter(side=>coverage.has(`${c}:${side}`)).length}/4</b></span>)}</div>
  <p className="sim-hint">观测窗口完成不代表全部表面已覆盖；背面、前后缘需增加视角或停机精检。</p>
  {s.missingWindows.filter(w=>w.index===s.index).map(w=><p className="sim-hint" key={w.key}>未完成窗口 {w.key}：{w.reason}</p>)}
  {last&&<div className={`capture-quality ${last.quality!=='accepted'?'rejected':''}`} role="status">{last.quality!=='accepted'?`${last.qualityReason}；拒收帧不计覆盖`:'最新采集帧已通过模拟质量检查'}<small>第{last.attempt}次采集{last.replacesId?` · 补拍关联 ${last.replacesId}`:''} · {captureLabel(last)} · {last.time.toFixed(1)}s</small></div>}
 </div>;
}
export function captureLabel(c:Capture){return c.component==='blade'?`${c.blade}叶片 · ${zones[c.zone!]}`:`${components[c.component]} · ${['前','右','后','左'][c.side??0]}侧`;}

export function ReferencePanel(){return <details className="sim-references"><summary>检测原理与公开资料依据</summary><div className="reference-content">
 <p><strong>运行叶片筛查：</strong>定位叶轮、等待叶片进入观测区域、同步触发相机，再进行图像质量检查和疑似缺陷筛查。当前只模拟这一流程，没有接入真实相机、测距仪或识别模型。</p>
 <ol><li><a href="https://arxiv.org/abs/2306.14637" target="_blank" rel="noreferrer">LiDAR 辅助运行风机巡检研究（2023）</a>：支持叶轮定位与叶片经过时触发拍摄的流程依据。</li>
 <li><a href="https://www.research.ed.ac.uk/en/publications/a-motion-blurred-restoration-method-for-surface-damage-detection-/" target="_blank" rel="noreferrer">Measurement：旋转叶片运动模糊研究（2023）</a>：说明旋转成像的模糊问题；页面用预设模糊帧与补拍演示质量控制，未实现论文去模糊算法。</li>
 <li><a href="https://enterprise-insights.dji.com/user-stories/wind-turbine-inspection-ids" target="_blank" rel="noreferrer">DJI 风机巡检案例（2021）</a>：停机叶片采用多面采集，塔筒和机舱采用多角度观察；本页四向观测是简化示意。</li><li><a href="https://arxiv.org/abs/2507.04922v2" target="_blank" rel="noreferrer">叶片细节优先曝光研究（2025）</a>：支持采集时控制曝光、保留细节；本页仅预设过曝/欠曝拒收，没有实现论文算法。</li><li><a href="https://newsreleases.sandia.gov/wind_robots/" target="_blank" rel="noreferrer">Sandia 内部损伤检测资料（2019）</a>：内部损伤可能无明显外观，需根据专业判断补充无损检测。</li></ol>
 <p><strong>与停机精检的区别：</strong>运行筛查不等于完整表面检查。发现疑似问题后展示采集帧；实际问题需要人工复核，必要时安排停机多表面检查。外观影像不直接证明内部结构或传动系统健康。</p>
 <p>转速 10 rpm、距离、时长、路径、帧质量和缺陷均为演示设定，不是上述资料给出的通用作业参数。F08演示过曝补拍；F24演示欠曝连续3次失败并保留未完成窗口；3次上限是演示策略。无人机在叶轮前方示意位置悬停，不在叶轮扫掠平面内等待；真实任务需依据机型、载荷和现场条件设计。</p>
 </div></details>;}
