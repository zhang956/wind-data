import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { turbines,terrainHeight,routePoint,cameraTarget,rotorAngle,currentCapture,scanStages,resolveView, type Capture,type Simulation,type View } from './model';

export function createScene(host:HTMLElement,onCapture:(capture:Capture,image:string)=>void){
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.appendChild(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color('#a9c8d2');scene.fog=new T.Fog('#a9c8d2',900,2100);
 const camera=new T.PerspectiveCamera(48,1,.5,4000),onboard=new T.PerspectiveCamera(48,1,.2,2000);camera.position.set(750,620,850);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.47;controls.minDistance=15;controls.maxDistance=1800;controls.target.set(0,40,0);
 scene.add(new T.HemisphereLight('#e4f5ff','#53694c',2.5));const sun=new T.DirectionalLight('#fff3d7',3);sun.position.set(200,500,200);scene.add(sun);
 const terrain=new T.PlaneGeometry(2400,2400,110,110);terrain.rotateX(-Math.PI/2);const positions=terrain.attributes.position;
 const colors=[];for(let i=0;i<positions.count;i++){const x=positions.getX(i),z=positions.getZ(i),y=terrainHeight(x,z);positions.setY(i,y);const c=new T.Color().setHSL(.24,.22,.29+(y+40)/320);colors.push(c.r,c.g,c.b);}terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();scene.add(new T.Mesh(terrain,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));
 const white=new T.MeshStandardMaterial({color:'#e8f0ee',roughness:.48}),dark=new T.MeshStandardMaterial({color:'#203744',metalness:.35,roughness:.4}),cyan=new T.MeshStandardMaterial({color:'#12f5d1',emissive:'#08b59f',emissiveIntensity:1});
 function mesh(geometry:T.BufferGeometry,material:T.Material,parent:T.Object3D,pos:number[]){const m=new T.Mesh(geometry,material);m.position.set(pos[0],pos[1],pos[2]);parent.add(m);return m;}
 const rotors:T.Group[]=[];
 const bladeLabels=['A','B','C'].map((label,i)=>{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle=['#1d8077','#a66030','#4167a2'][i];ctx.beginPath();ctx.arc(32,32,28,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffffff';ctx.font='bold 36px sans-serif';ctx.textAlign='center';ctx.fillText(label,32,44);}return new T.SpriteMaterial({map:new T.CanvasTexture(canvas)});});
 turbines.forEach(t=>{const g=new T.Group();g.position.fromArray(t.position);scene.add(g);mesh(new T.CylinderGeometry(13,13,1,24),new T.MeshStandardMaterial({color:'#a8aca0'}),g,[0,.5,0]);mesh(new T.CylinderGeometry(2,4,74,20),white,g,[0,37,0]);mesh(new T.BoxGeometry(9,7,15),white,g,[0,76,-4]);const rotor=new T.Group();rotor.position.set(0,76,6);g.add(rotor);rotors.push(rotor);mesh(new T.SphereGeometry(3,16,12),white,rotor,[0,0,0]);for(let j=0;j<3;j++){const arm=new T.Group();arm.rotation.z=j*Math.PI*2/3;rotor.add(arm);const blade=mesh(new T.CylinderGeometry(.4,2,34,5),white,arm,[0,19,0]);blade.rotation.z=-.05;
 const label=new T.Sprite(bladeLabels[j]);label.position.set(0,40,0);label.scale.set(6,6,1);arm.add(label);
 if(t.id==='F03'&&j===1){const damage=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-.6,24,1.6),new T.Vector3(.3,22.5,1.6),new T.Vector3(-.4,21,1.6),new T.Vector3(.6,20,1.6)]),new T.LineBasicMaterial({color:'#592e24'}));arm.add(damage);}}
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#0b2338';ctx.fillRect(0,0,128,64);ctx.font='bold 32px sans-serif';ctx.fillStyle='#d7fff4';ctx.textAlign='center';ctx.fillText(t.id,64,44);const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas)}));sprite.position.set(0,8,16);sprite.scale.set(22,11,1);g.add(sprite);}});
 const trees=new T.InstancedMesh(new T.ConeGeometry(4,18,5),new T.MeshStandardMaterial({color:'#345846',roughness:1}),420);const dummy=new T.Object3D();for(let i=0;i<420;i++){const x=Math.sin(i*127.1)*950,z=Math.cos(i*311.7)*950;dummy.position.set(x,terrainHeight(x,z)+7,z);dummy.scale.setScalar(turbines.some(t=>Math.hypot(t.position[0]-x,t.position[2]-z)<23)?0:.7+(Math.sin(i)*.5+.5));dummy.updateMatrix();trees.setMatrixAt(i,dummy.matrix);}scene.add(trees);
 const path=turbines.map(t=>new T.Vector3(t.position[0],t.position[1]+76,t.position[2]+65));scene.add(new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineDashedMaterial({color:'#77e4d2',dashSize:8,gapSize:6,transparent:true,opacity:.55})).computeLineDistances());
 const drone=new T.Group();scene.add(drone);mesh(new T.BoxGeometry(5,1.5,3),dark,drone,[0,0,0]);mesh(new T.SphereGeometry(.8,12,8),cyan,drone,[0,-1,2]);const propellers:T.Mesh[]=[];for(const x of [-4,4])for(const z of [-4,4]){const arm=mesh(new T.BoxGeometry(6,.4,.5),dark,drone,[x/2,0,z/2]);arm.rotation.y=-Math.atan2(z,x);mesh(new T.CylinderGeometry(.5,.5,1,8),dark,drone,[x,.5,z]);propellers.push(mesh(new T.BoxGeometry(7,.08,.5),dark,drone,[x,1.1,z]));}
 // Fixed inspection window and viewing ray: indicators, never a real laser/flight command.
 const gate=new T.LineLoop(new T.BufferGeometry().setFromPoints([new T.Vector3(-5,-5,0),new T.Vector3(5,-5,0),new T.Vector3(5,5,0),new T.Vector3(-5,5,0)]),new T.LineBasicMaterial({color:'#0cffd4',depthTest:false}));scene.add(gate);
 const ray=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:'#12bfa9',transparent:true,opacity:.6}));scene.add(ray);
 const imageCamera=new T.PerspectiveCamera(24,320/200,.2,2000),imageTarget=new T.WebGLRenderTarget(320,200);
 const imageCanvas=document.createElement('canvas');imageCanvas.width=320;imageCanvas.height=200;const imageContext=imageCanvas.getContext('2d');
 const pixels=new Uint8Array(320*200*4);let captured=0;
 for(const [index,component] of [[7,'tower'],[16,'nacelle']] as const){const [x,y,z]=turbines[index].position;const patch=new T.Mesh(new T.PlaneGeometry(2.5,4),new T.MeshStandardMaterial({color:'#935035',roughness:1}));patch.position.set(x,y+(component==='tower'?38:76),z+(component==='tower'?3.2:3.6));scene.add(patch);}
 function captureFrame(shot:Capture){
   if(!imageContext)return;
   rotors.forEach(r=>{r.rotation.z=rotorAngle(shot.time);});gate.visible=false;ray.visible=false;drone.visible=false;
   imageCamera.position.fromArray(shot.position);imageCamera.lookAt(new T.Vector3(...shot.target));imageCamera.fov=shot.component==='blade'?24:shot.component==='tower'?65:30;imageCamera.updateProjectionMatrix();
   renderer.setScissorTest(false);renderer.setRenderTarget(imageTarget);renderer.render(scene,imageCamera);renderer.readRenderTargetPixels(imageTarget,0,0,320,200,pixels);
   const data=imageContext.createImageData(320,200);for(let y=0;y<200;y++)data.data.set(pixels.subarray((199-y)*320*4,(200-y)*320*4),y*320*4);imageContext.putImageData(data,0,0);
   imageContext.fillStyle='#102334e8';imageContext.fillRect(0,176,320,24);imageContext.fillStyle='#ffffff';imageContext.font='11px sans-serif';imageContext.fillText(`SIMULATION  ${turbines[shot.index].id}  ${shot.blade??shot.component}  ${shot.time.toFixed(1)}s`,8,192);
   onCapture(shot,imageCanvas.toDataURL('image/png'));renderer.setRenderTarget(null);
 }
 let width=0,height=0,lastMode='',disposed=false;
 function render(s:Simulation,view:View,dt:number){if(disposed)return;const w=host.clientWidth,h=host.clientHeight;if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
 if(s.captures.length<captured)captured=0;for(const shot of s.captures.slice(captured))captureFrame(shot);captured=s.captures.length;
 const mode=resolveView(s,view),p=new T.Vector3(...routePoint(s)),target=new T.Vector3(...cameraTarget(s));drone.position.copy(p);drone.rotation.z=s.phase==='travel'?-.08:0;
 rotors.forEach(r=>{r.rotation.z=rotorAngle(s.elapsed);});propellers.forEach(r=>{r.rotation.y=s.elapsed*90;});
 gate.visible=s.phase==='scan'&&Boolean(scanStages[s.stage].zone);gate.position.copy(target);ray.visible=gate.visible;
 const line=ray.geometry.attributes.position;line.setXYZ(0,p.x,p.y,p.z);line.setXYZ(1,target.x,target.y,target.z);line.needsUpdate=true;ray.geometry.computeBoundingSphere();

 controls.enabled=mode==='overview';const desired=mode==='detail'?target.clone().add(new T.Vector3(35,12,65)):mode==='onboard'?p:mode==='follow'?p.clone().add(new T.Vector3(40,28,65)):new T.Vector3(750,620,850);
 if(mode!=='overview'||lastMode!==mode){camera.position.lerp(desired,lastMode!==mode?.7:1-Math.exp(-dt*4));controls.target.lerp(mode==='overview'?new T.Vector3(0,40,0):mode==='onboard'?target:p.clone().lerp(target,mode==='detail'?1:0),.3);}
 controls.update();lastMode=mode;drone.visible=mode!=='onboard';renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.render(scene,camera);
 if(w>560&&!(s.phase==='inspect'&&currentCapture(s))){const iw=Math.min(300,Math.floor(w*.33)),ih=Math.round(iw*.62);onboard.position.copy(p);onboard.lookAt(target);onboard.aspect=iw/ih;onboard.updateProjectionMatrix();drone.visible=false;renderer.setScissorTest(true);renderer.setScissor(w-iw-16,16,iw,ih);renderer.setViewport(w-iw-16,16,iw,ih);renderer.render(scene,onboard);renderer.setScissorTest(false);}drone.visible=true;
 }
 return {render,dispose(){disposed=true;controls.dispose();imageTarget.dispose();scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Sprite){if('geometry'in o)o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{if('map'in m&&(m as T.MeshStandardMaterial).map)(m as T.MeshStandardMaterial).map?.dispose();m.dispose();});}});renderer.dispose();renderer.domElement.remove();}};
}
