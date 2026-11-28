// UI state/controls test with a renderer adapter. Does not verify WebGL pixels.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { unlink } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import React,{act} from 'react';
const bundle=new URL('./.simulation-ui.mjs',import.meta.url);
await build({entryPoints:['src/pages/Simulation.tsx'],outfile:bundle.pathname,bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',plugins:[{name:'renderer-adapter',setup(b){b.onResolve({filter:/simulation\/scene$/},()=>({path:'scene',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`export function createScene(host,onCapture){let count=0;return {render(s){globalThis.renderState=s;if(s.captures.length<count)count=0;for(const c of s.captures.slice(count))onCapture(c,'data:image/png;base64,AA==');count=s.captures.length;},dispose(){globalThis.disposed=true;}};}`}));}}]});
const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let raf=0,clock=performance.now();const queue=new Map();globalThis.requestAnimationFrame=fn=>{queue.set(++raf,fn);return raf;};globalThis.cancelAnimationFrame=id=>queue.delete(id);
const {createRoot}=await import('react-dom/client');const {default:Simulation}=await import(bundle.href);const root=createRoot(document.getElementById('root'));
const $=s=>document.querySelector(s);const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
async function click(text){const el=button(text);assert.ok(el,text);await act(async()=>el.click());}
async function tick(n){await act(async()=>{for(let i=0;i<n;i++){clock+=100;const callbacks=[...queue.values()];queue.clear();callbacks.forEach(fn=>fn(clock));}});}
try{
 await act(async()=>{root.render(React.createElement(Simulation));});
 assert.ok(!button('暂停').disabled);assert.equal(document.querySelectorAll('.sim-references a').length,5);
 await click('演示异常采集流程');assert.equal(globalThis.renderState.events.length,0);
 await tick(190);assert.ok($('.capture-quality.rejected')||globalThis.renderState.captures.some(c=>c.quality==='blurred'));
 assert.equal(document.querySelectorAll('.capture-annotation').length,0);assert.equal(globalThis.renderState.events.length,0);
 await click('暂停');const before=globalThis.renderState.elapsed;await tick(20);assert.equal(globalThis.renderState.elapsed,before);
 await click('继续');
 for(let i=0;i<500&&globalThis.renderState.phase!=='inspect';i++)await tick(1);
 await tick(2); // React HUD intentionally refreshes at 10 Hz; renderer updates each frame.
 assert.equal(globalThis.renderState.phase,'inspect');assert.match($('.sim-alert').textContent,/疑似异常/);assert.ok($('.sim-evidence-view img'));assert.ok($('.capture-annotation'));assert.equal(document.querySelectorAll('.blade-coverage .captured').length,9);
 const event=globalThis.renderState.events[0];assert.ok(globalThis.renderState.captures.find(c=>c.id===event.captureId));
 await act(async()=>$('.sim-events button').click());await tick(2);assert.equal(globalThis.renderState.running,false);assert.match($('.sim-alert').textContent,/演示已暂停/);
 assert.ok(document.querySelector('[aria-label="复核说明"]'));
 await act(async()=>{const el=document.querySelector('[aria-label="复核说明"]');Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(el,'需停机补充多表面检查');el.dispatchEvent(new window.Event('input',{bubbles:true}));});
 await click('保存模拟复核');await tick(2);assert.equal(globalThis.renderState.reviews.length,1);
 let downloaded=false;globalThis.URL.createObjectURL=()=> 'blob:test';globalThis.URL.revokeObjectURL=()=>{};window.HTMLAnchorElement.prototype.click=function(){downloaded=this.download==='wind-simulation-report.json';};
 await click('导出本轮仿真记录');assert.equal(downloaded,true);
 await click('塔筒');await tick(2);assert.equal(globalThis.renderState.manual,true);assert.equal(globalThis.renderState.running,false);assert.equal(document.querySelectorAll('.capture-annotation').length,0);
 await click('重播');assert.ok(button('确认清空并重播'));await click('取消重播');assert.ok(globalThis.renderState.reviews.length);await click('重播');await click('确认清空并重播');await tick(2);assert.equal(globalThis.renderState.captures.length,0);assert.equal(globalThis.renderState.events.length,0);assert.equal(document.querySelectorAll('.sim-filmstrip img').length,0);
 console.log('PASS simulation UI: sources, capture workflow, quality retry, no premature annotation, pause/resume, evidence review, manual view, replay');
}finally{await act(async()=>root.unmount());assert.equal(globalThis.disposed,true);assert.equal(queue.size,0);dom.window.close();await unlink(bundle).catch(()=>{});await unlink(new URL('./.simulation-ui.css',import.meta.url)).catch(()=>{});}
