import { spawn } from 'node:child_process';
const children = [
  spawn('python3', ['-m', 'uvicorn', 'server.app:production_app', '--factory', '--host', '127.0.0.1', '--port', '18775'], { stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1'], { stdio: 'inherit' }),
];
let stopping = false;
function stop(code = 0) { if(stopping)return; stopping=true; for(const child of children)child.kill('SIGTERM'); setTimeout(()=>process.exit(code),400); }
for(const child of children){child.on('error', e=>{console.error(e.message);stop(1);});child.on('exit', code=>stop(code||0));}
process.on('SIGINT', ()=>stop());process.on('SIGTERM', ()=>stop());
