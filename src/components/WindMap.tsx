import { useState } from 'react';
import { Minus, Plus, LocateFixed } from 'lucide-react';
import type { Data } from '../../shared/types';
import { activeDefect } from '../../shared/types';

const points = [[125,145],[195,125],[265,160],[340,110],[420,140],[505,105],[585,145],[665,95],[750,140],
  [155,230],[235,265],[320,215],[400,255],[490,205],[580,255],[670,215],[760,260],
  [200,345],[285,320],[365,365],[460,330],[550,365],[645,325],[730,365],[815,320]];

export function TurbineGlyph({ color = 'currentColor' }: { color?: string }) {
  return <svg viewBox="0 0 64 80" fill="none" aria-hidden="true"><path d="M29 31L26 74H38L34 31" fill={color} opacity=".6" /><circle cx="32" cy="27" r="5" fill={color} /><path d="M31 22L28 3Q31-2 34 3L34 22M27 29L7 42Q2 43 3 38L26 25M36 29L55 44Q59 49 54 50L33 32" fill={color} /><path d="M20 76H44" stroke={color} strokeWidth="2" /></svg>;
}

export default function WindMap({ data, selected, onSelect }: { data: Data; selected: string; onSelect: (id: string) => void }) {
  const [zoom, setZoom] = useState(1);
  return <div className="wind-map">
    <div className="map-label"><span className="live-dot" />25台风机 · 示意布局<span>非真实坐标 / 不用于飞行</span></div>
    <svg className="terrain" viewBox="0 0 900 460" role="img" aria-label="25台风机位置示意图，可选择风机查看档案">
      <defs>
        <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#9ebfbb" strokeOpacity=".045" /></pattern>
        <radialGradient id="glow"><stop stopColor="#257c6d" stopOpacity=".24" /><stop offset="1" stopColor="#0b1720" stopOpacity="0" /></radialGradient>
        <filter id="shadow"><feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity=".35" /></filter>
      </defs>
      <rect width="900" height="460" fill="#0d1c25" /><rect width="900" height="460" fill="url(#grid)" />
      <ellipse cx="440" cy="220" rx="440" ry="300" fill="url(#glow)" />
      <g transform={`translate(${450*(1-zoom)} ${230*(1-zoom)}) scale(${zoom})`}>
        {Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${-140+i*20} 470 C${100+i*12} ${300-i*4}, ${130+i*16} ${440-i*12}, ${290+i*19} ${220-i*10} S${620+i*10} ${160-i*15}, ${930+i*8} ${70-i*8}`} fill="none" stroke={i%4===0 ? '#54816f' : '#3a615b'} strokeOpacity={i%4===0 ? '.34' : '.22'} strokeWidth={i%4===0 ? '1.2' : '.7'} />)}
        {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${-30+i*12} -30 C${140+i*15} ${30+i*16}, ${140+i*21} ${100+i*18}, ${320+i*24} ${180+i*18} S${720+i*11} ${300+i*9}, 950 ${410+i*10}`} fill="none" stroke="#52716a" strokeOpacity=".16" strokeWidth=".7" />)}
        <path d="M90 380 Q200 300 285 320T490 205T760 260" stroke="#aab5a0" strokeOpacity=".15" strokeWidth="6" fill="none" />
        <path d="M90 380 Q200 300 285 320T490 205T760 260" stroke="#aab5a0" strokeOpacity=".25" strokeDasharray="4 6" fill="none" />
        {data.turbines.map((t, i) => {
          const [x,y] = points[i];
          const issues = data.defects.filter(d => d.turbine_id===t.id && activeDefect(d));
          const color = issues.length ? '#f4b66a' : '#83aca8';
          return <g key={t.id} transform={`translate(${x} ${y})`} className="map-turbine" tabIndex={0} role="button"
            aria-label={`${t.id}风机${issues.length ? '，有问题记录' : '，待采集'}`} aria-pressed={selected===t.id}
            onClick={() => onSelect(t.id)} onKeyDown={e => { if(e.key==='Enter' || e.key===' ') {e.preventDefault();onSelect(t.id);} }}>
            <circle r="28" cy="-13" fill={selected===t.id ? '#48dfbe' : 'transparent'} fillOpacity=".1" stroke={selected===t.id ? '#48dfbe' : 'none'} strokeDasharray="3 4" />
            <ellipse rx="16" ry="5" fill={color} opacity=".14" />
            <g filter="url(#shadow)" stroke={selected===t.id ? '#69f5d5' : color} strokeWidth="2" strokeLinecap="round"><path d="M0-25V-2M0-25L-2-43M0-25L-15-16M0-25L15-15" /><circle cy="-25" r="2.5" fill={color} /></g>
            <text y="18" textAnchor="middle" fill={selected===t.id ? '#8af6d9' : '#a9bdc2'} fontSize="11" fontFamily="monospace">{t.id}</text>
          </g>;
        })}
      </g>
      <g transform="translate(850 40)" fill="none" stroke="#8babae"><path d="M0 24V0L-5 9M0 0L5 9" /><text x="0" y="-8" textAnchor="middle" fill="#8babae" stroke="none" fontSize="10">N</text></g>
    </svg>
    <div className="map-tools"><button aria-label="放大示意图" onClick={() => setZoom(z => Math.min(1.6,z+.2))}><Plus size={16}/></button><button aria-label="缩小示意图" onClick={() => setZoom(z => Math.max(.8,z-.2))}><Minus size={16}/></button><button aria-label="重置视图" onClick={() => setZoom(1)}><LocateFixed size={16}/></button></div>
    <div className="map-legend"><span><i className="dot muted"/>待采集 / 无活动问题</span><span><i className="dot amber"/>有活动问题（含演示）</span></div>
  </div>;
}
