import assert from 'node:assert/strict';
import test from 'node:test';
import * as m from '../src/simulation/model.ts';
const until=(s:m.Simulation,p:(s:m.Simulation)=>boolean,limit=20000)=>{for(let i=0;i<limit&&!p(s);i++)s=m.advanceSimulation(s,.1);assert.ok(p(s),'simulation reaches expected state');return s;};
test('25 simulated turbines follow terrain and flight moves',()=>{
 assert.equal(m.turbines.length,25);assert.equal(new Set(m.turbines.map(t=>t.id)).size,25);
 for(const t of m.turbines)assert.equal(t.position[1],m.terrainHeight(t.position[0],t.position[2]));
 const s=m.initialSimulation();assert.notDeepEqual(m.routePoint(s),m.routePoint(m.advanceSimulation(s,1)));
});
test('demo navigates to capture workflow and cannot report a fault before imaging',()=>{
 const s=m.simulateAnomaly(m.initialSimulation());assert.equal(s.index,2);assert.equal(s.events.length,0);assert.equal(s.phase,'travel');
});
test('three blades cross trigger at distinct times while UAV holds position',()=>{
 let s=until(m.initialSimulation(),s=>s.phase==='scan'&&s.stage===1);
 const p=m.routePoint(s);s=m.advanceSimulation(s,5.9);assert.deepEqual(m.routePoint(s),p);
 s=until(s,s=>s.stage===2);const shots=s.captures.filter(c=>c.component==='blade');
 assert.deepEqual(new Set(shots.map(c=>c.blade)),new Set(['A','B','C']));assert.equal(shots.length,3);
 for(const c of shots){const angle=m.rotorAngle(c.time)+['A','B','C'].indexOf(c.blade!)*Math.PI*2/3;assert.ok(Math.abs(Math.sin(angle))<1e-7);assert.ok(Math.cos(angle)>.99);}
});
test('blurred frame is excluded and reacquired on next pass before analysis',()=>{
 const s=until(m.simulateAnomaly(m.initialSimulation()),s=>s.phase==='analyze');
 const shots=s.captures.filter(c=>c.index===2);assert.equal(shots.filter(c=>c.quality==='blurred').length,1);
 assert.equal(new Set(shots.filter(c=>c.quality==='accepted').map(c=>c.key)).size,17);
 const rejected=shots.find(c=>c.quality==='blurred')!;const replacement=shots.find(c=>c.key===rejected.key&&c.quality==='accepted')!;
 assert.ok(replacement.time>rejected.time);assert.equal(s.events.length,0);
});
test('only analyzed accepted capture becomes suspect and scene rotor keeps rotating',()=>{
 const s=until(m.simulateAnomaly(m.initialSimulation()),s=>s.phase==='inspect');
 assert.equal(s.events.length,1);const event=s.events[0];const capture=s.captures.find(c=>c.id===event.captureId)!;
 assert.equal(capture.quality,'accepted');assert.equal(capture.blade,'B');assert.equal(capture.zone,'mid');assert.ok(event.time>capture.time);
 assert.equal(m.resolveView(s,'overview'),'detail');assert.notEqual(m.rotorAngle(s.elapsed),m.rotorAngle(m.advanceSimulation(s,1).elapsed));
});
test('pause, speed and replay are deterministic',()=>{
 const s=m.initialSimulation();assert.deepEqual(m.advanceSimulation({...s,running:false},5),{...s,running:false});assert.deepEqual(m.advanceSimulation(s,NaN),s);
 assert.deepEqual(m.advanceSimulation({...s,speed:2},.5),{...m.advanceSimulation(s,1),speed:2});
 assert.deepEqual(m.resetSimulation(m.simulateAnomaly(s)),s);
});
test('large steps and small steps produce same capture keys and timestamps',()=>{
 const start=m.simulateAnomaly(m.initialSimulation());const a=m.advanceSimulation(start,45);let b=start;for(let i=0;i<450;i++)b=m.advanceSimulation(b,.1);
 assert.equal(a.phase,b.phase);assert.equal(a.stage,b.stage);assert.deepEqual(a.captures.map(c=>[c.key,c.time,c.quality]),b.captures.map(c=>[c.key,c.time,c.quality]));
});
test('manual viewing does not count a machine as inspected; resume starts collection',()=>{
 let s=m.focusInspection(m.initialSimulation(),24,'tower');assert.equal(s.running,false);assert.equal(s.visited.length,0);assert.equal(s.events.length,0);
 s=until({...s,running:true},s=>s.phase!=='inspect');assert.equal(s.visited.length,0);
 assert.deepEqual(m.focusInspection(s,99,'tower'),s);
});
test('route and demo complete all 25 only after capture, with three unique suspects',()=>{
 for(const start of [m.initialSimulation(),m.simulateAnomaly(m.initialSimulation())]){
  const s=until(start,s=>s.phase==='complete');assert.equal(s.visited.length,25);assert.equal(s.events.length,3);
  for(let i=0;i<25;i++)assert.equal(new Set(s.captures.filter(c=>c.index===i&&c.quality==='accepted').map(c=>c.key)).size,i===23?16:17);
  assert.deepEqual(m.advanceSimulation(s,1),s);
 }
});

test('exposure rejection links replacement and excludes invalid frame from analysis',()=>{
 const s=until({...m.initialSimulation(),index:7},s=>s.phase==='analyze');
 const bad=s.captures.find(c=>c.quality==='overexposed')!;assert.ok(bad);
 assert.equal(bad.suspect,false);assert.ok(bad.qualityReason);
 const good=s.captures.find(c=>c.replacesId===bad.id)!;assert.equal(good.quality,'accepted');
 assert.equal(m.acceptedCoverage(s).size,17);
});
test('persistent rejection stops after three attempts and preserves missing reason',()=>{
 const s=until({...m.initialSimulation(),index:23},s=>s.phase==='analyze');
 assert.equal(s.captures.filter(c=>c.key==='blade:A:tip').length,3);
 assert.equal(m.acceptedCoverage(s).size,16);
 assert.ok(s.missingWindows.find(w=>w.index===23&&w.key==='blade:A:tip')?.reason);
});
test('review remains pending after auto-play; validates evidence and exports all turbines',async()=>{
 const r=await import('../src/simulation/records.ts');
 let s=until(m.simulateAnomaly(m.initialSimulation()),s=>s.phase==='inspect');
 const id=s.events[0].captureId;s=m.advanceSimulation(s,9);
 assert.equal(s.reviews.length,0);
 assert.throws(()=>r.reviewCapture(s,id,'retain',' '));
 assert.throws(()=>r.reviewCapture(s,'missing','retain','需要检查'));
 s=r.reviewCapture(s,id,'followup','需补充停机多表面检查');assert.equal(s.reviews.length,1);
 const report=r.exportSimulation(s,{});assert.equal(report.turbines.length,25);
 assert.equal(report.turbines[24].windows.length,17);assert.ok(report.turbines[24].windows.every(w=>w.status==='not_collected'));
 assert.equal(report.source,'simulation');assert.equal(report.turbines[24].status,'not_collected');
 assert.equal(report.events[0].review.decision,'followup');assert.equal(report.captures[0].imageAvailable,false);
 assert.equal(m.resetSimulation(s).reviews.length,0);
});
