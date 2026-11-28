// Real React components + real FastAPI/SQLite, transported over stdio because QA
// can run in environments which disallow listening sockets. This is not visual QA.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';

const rootDir=fileURLToPath(new URL('../',import.meta.url));
const bundle=fileURLToPath(new URL('./.ui-bundle.mjs',import.meta.url));
await build({entryPoints:[rootDir+'src/App.tsx'],outfile:bundle,bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic'});
const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost/#dashboard'});
for(const key of ['window','document','location','navigator','HTMLElement','HTMLInputElement','HTMLDialogElement','FormData','File','FileReader'])
  Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
const backend=spawn('python3',['scripts/asgi-bridge.py'],{cwd:rootDir,stdio:['pipe','pipe','inherit']});
let id=0;const calls=new Map();
const reader=createInterface({input:backend.stdout});
reader.on('line',line=>{const result=JSON.parse(line);const pending=calls.get(result.id);calls.delete(result.id);if(result.error)pending?.reject(new Error(result.error));else pending?.resolve(result);});
backend.on('exit',code=>{for(const pending of calls.values())pending.reject(new Error('ASGI bridge stopped: '+code));calls.clear();});
globalThis.fetch=async(path,options={})=>{
  const seq=++id;const result=await new Promise((resolve,reject)=>{calls.set(seq,{resolve,reject});backend.stdin.write(JSON.stringify({id:seq,path:String(path),method:options.method||'GET',body:options.body||''})+'\n');});
  const body=Buffer.from(result.body,'base64');
  return {ok:result.status>=200&&result.status<300,status:result.status,json:async()=>JSON.parse(body.toString()),text:async()=>body.toString()};
};
const {createRoot}=await import('react-dom/client');
const {default:App}=await import('./.ui-bundle.mjs');
const root=createRoot(document.getElementById('root'));
const $=s=>document.querySelector(s);
const buttons=()=>[...document.querySelectorAll('button')];
function button(label){const b=buttons().find(b=>b.textContent.trim()===label);assert.ok(b,`button exists: ${label}`);return b;}
async function click(element){assert.ok(element,'click target exists');await act(async()=>{element.click();});}
async function waitFor(check,label){for(let i=0;i<120;i++){if(check())return;await act(async()=>{await new Promise(r=>setTimeout(r,30));});}throw new Error('Timed out: '+label+'; DOM: '+document.body.textContent.slice(-1800));}
async function fill(selector,value){const element=$(selector);assert.ok(element,selector);const prototype=element.tagName==='TEXTAREA'?dom.window.HTMLTextAreaElement.prototype:element.tagName==='SELECT'?dom.window.HTMLSelectElement.prototype:dom.window.HTMLInputElement.prototype;await act(async()=>{Object.getOwnPropertyDescriptor(prototype,'value').set.call(element,value);element.dispatchEvent(new dom.window.Event('input',{bubbles:true}));element.dispatchEvent(new dom.window.Event('change',{bubbles:true}));});}
async function submit(selector='dialog form'){await act(async()=>{$(selector).dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));});}
const events=[];
function pass(label){events.push(label);console.log('PASS',label);}
const consoleErrors=[];const originalError=console.error;
console.error=(...args)=>{consoleErrors.push(args.map(String).join(' '));originalError(...args);};
try{
  await act(async()=>{root.render(React.createElement(App));});
  await waitFor(()=>$('.stats-grid'),'overview loads');
  assert.equal(document.querySelectorAll('.map-turbine').length,25);
  assert.match(document.body.textContent,/非真实坐标/);
  pass('总览显示25台机位，明确标记示意布局');

  await click(button('新建巡检任务'));
  await fill('input[name="name"]','UI闭环巡检');
  await fill('input[name="scheduled_at"]','2026-10-23T09:00');
  await fill('input[name="operator"]','验收人员');
  await click(button('F01'));
  await submit();
  await waitFor(()=>!$('dialog'),'task saved');
  await click(button('巡检任务'));
  await waitFor(()=>document.body.textContent.includes('UI闭环巡检'),'new task shown');
  pass('通过真实表单创建任务并刷新到任务列表');

  const card=[...document.querySelectorAll('.task-card')].find(c=>c.textContent.includes('UI闭环巡检'));
  await click(card.querySelector('button'));
  await click(button('开始资料采集'));
  await waitFor(()=>$('dialog .badge')?.textContent.includes('资料采集中'),'task collection');
  const base64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1cAAAAASUVORK5CYII=';
  // Generate a valid PNG using the same Pillow installed for the API.
  const fixture=spawn('python3',['-c',"from PIL import Image;import io,base64; b=io.BytesIO();Image.new('RGB',(24,24),'white').save(b,'PNG');print(base64.b64encode(b.getvalue()).decode())"],{stdio:['ignore','pipe','inherit']});
  let png='';for await(const chunk of fixture.stdout)png+=chunk;
  const file=new dom.window.File([Buffer.from(png.trim()||base64,'base64')],'inspection.png',{type:'image/png'});
  const input=$('input[type=file]');Object.defineProperty(input,'files',{value:[file],configurable:true});
  await act(async()=>{input.dispatchEvent(new dom.window.Event('change',{bubbles:true}));});
  await submit('dialog .upload-box');
  await waitFor(()=>document.querySelectorAll('dialog .mini-gallery img').length===1,'image uploaded');
  pass('图片经真实上传接口校验并保存到SQLite');
  await click($('button[aria-label="关闭"]'));
  await click(button('影像与缺陷'));
  await click(button('巡检影像 1'));
  await waitFor(()=>$('.image-card'),'image gallery');
  await click(button('登记问题'));
  await fill('input[name=title]','叶片疑似表面裂纹');
  await fill('input[name=location]','A叶片中段前缘');
  await fill('textarea[name=description]','测试影像仅验证软件流程，非真实缺陷。');
  await submit();
  await waitFor(()=>!$('dialog'),'defect saved');
  await click(button('缺陷复核 5'));
  await waitFor(()=>document.body.textContent.includes('叶片疑似表面裂纹'),'defect shown');
  await click(button('复核问题'));
  await fill('textarea[name=note]','复核确认，转入后续处置');
  await submit();
  await waitFor(()=>!$('dialog'),'review saved');
  assert.ok(button('登记处理结果'));
  pass('影像关联问题，人工复核状态正确流转');

  await click(button('风机档案25'));
  assert.equal(document.querySelectorAll('.turbine-card').length,25);
  await fill('input[aria-label="搜索风机"]','F01');
  assert.equal(document.querySelectorAll('.turbine-card').length,1);
  await click($('.turbine-card'));
  assert.match($('dialog').textContent,/叶片疑似表面裂纹/);
  await click($('button[aria-label="关闭"]'));
  pass('风机筛选及一机一档关联问题与影像');

  await click(button('影像与缺陷'));
  await click(button('登记处理结果'));
  await fill('textarea[name=note]','处置完成，提交复检');
  await submit();
  await waitFor(()=>!$('dialog'),'disposition saved');
  await click(button('巡检任务'));
  const recheckCard=[...document.querySelectorAll('.task-card')].find(c=>c.textContent.includes('UI闭环巡检'));
  await click(recheckCard.querySelector('button'));
  const nextInput=$('input[type=file]');
  Object.defineProperty(nextInput,'files',{value:[new dom.window.File([Buffer.from(png.trim(),'base64')],'reinspection.png',{type:'image/png'})],configurable:true});
  await act(async()=>{nextInput.dispatchEvent(new dom.window.Event('change',{bubbles:true}));});
  await submit('dialog .upload-box');
  await waitFor(()=>document.querySelectorAll('dialog .mini-gallery img').length===2,'reinspection uploaded');
  await click($('button[aria-label="关闭"]'));
  await click(button('影像与缺陷'));
  await click(button('填写复检结论'));
  const reinspectionOption=$('select[name=evidence_id] option:not([disabled])');
  assert.ok(reinspectionOption,'new reinspection image can be selected');
  await fill('select[name=evidence_id]',reinspectionOption.value);
  await fill('textarea[name=note]','新增影像复核完成，关闭软件测试记录');
  await submit();
  await waitFor(()=>!$('dialog'),'closure saved');
  assert.match($('.closed-state').textContent,/已完成复检闭环/);
  pass('处置后新增复检照片，填写结论并关闭问题');

  await click(button('巡检任务'));
  const archiveCard=[...document.querySelectorAll('.task-card')].find(c=>c.textContent.includes('UI闭环巡检'));
  await click(archiveCard.querySelector('button'));
  await click(button('提交检查归档'));
  await waitFor(()=>$('dialog .badge')?.textContent.includes('待检查归档'),'task review');
  await click(button('完成归档'));
  await waitFor(()=>$('dialog .form-error'),'missing coverage blocked');
  assert.match($('dialog .form-error').textContent,/未检部位/);
  await fill('dialog textarea','塔筒和机舱尚未采集，另行安排复查');
  await click(button('完成归档'));
  await waitFor(()=>$('dialog .badge')?.textContent.includes('已归档'),'task archived');
  await click($('button[aria-label="关闭"]'));
  pass('缺少部件照片时拒绝归档，补充未检原因后保留说明');

  await click(button('巡检报告'));
  assert.equal(document.querySelectorAll('tbody tr').length,25);
  assert.match(document.body.textContent,/未检/);
  assert.ok($('a[href="/api/report.csv"]'));
  const report=await (await fetch('/api/report')).json();
  assert.equal(report.evidence.length,2);
  assert.equal(report.defects.filter(d=>d.source==='manual').length,1);
  assert.equal(report.defects.find(d=>d.source==='manual').status,'closed');
  assert.match(report.tasks.find(t=>t.name==='UI闭环巡检').uninspected_reason,/塔筒和机舱/);
  pass('报告覆盖25台风机并保留未检和数据来源');

  assert.equal(consoleErrors.length,0,'no React render errors/warnings');
  console.log(`\n${events.length} DOM + ASGI integration checks passed. Browser rendering/focus/geometry not verified.`);
}finally{
  console.error=originalError;
  await act(async()=>{root.unmount();});
  reader.close();backend.stdin.end();backend.kill('SIGTERM');dom.window.close();await unlink(bundle).catch(()=>{});
}
