// Подиум роботов: тёмный цех с полированным полом или ровный серый фон и камера, которую крутит мышь.
import * as THREE from 'three';import {OrbitControls} from 'three/addons/controls/OrbitControls.js';import {picture} from './robot-view.js';
export const r=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;document.body.prepend(r.domElement);
export const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,.05,80),ctl=new OrbitControls(cam,r.domElement);Object.assign(ctl,{enableDamping:true,minDistance:.8,maxDistance:19,maxPolarAngle:1.6});
const glow=(color,k)=>new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(k)}),box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
const show=picture({r,s,cam});export const {calm}=show;
/** Светящийся пунктир дорожки. Он тоже едет вместе с полом. */
const track=new THREE.Group(),DASH=.62;for(let i=-9;i<14;i++)for(const x of [-2.75,2.75])track.add(box(.05,.004,.34,glow('#ffa63d',2.2),x,.003,-i*DASH));s.add(track);
// ─── Цех позади ───
const hall=new THREE.Group();{const dark=new THREE.MeshStandardMaterial({color:'#1a2233',roughness:.55,metalness:.5}),deep=new THREE.MeshStandardMaterial({color:'#0e1522',roughness:.8,metalness:.3}),steel=new THREE.MeshStandardMaterial({color:'#38435a',roughness:.45,metalness:.7}),yellow=new THREE.MeshStandardMaterial({color:'#c98a22',roughness:.45,metalness:.4}),cyan=glow('#53d8ff',1.7),blue=glow('#3aa0e8',.8),amber=glow('#ffa63d',1.8);
 const hood=new THREE.PointLight('#4db4ff',60,13,1.8);hood.position.set(-4,4.6,-10);const hood2=hood.clone();hood2.position.x=5;hall.add(hood,hood2);
 hall.add(box(34,9,.3,deep,0,4.5,-13.4));for(let i=-9;i<=9;i++)hall.add(box(.16,7,.2,dark,i*1.6,3.5,-13.2));
 for(let i=-4;i<=4;i++){const x=i*3.3;hall.add(box(.55,8,.7,dark,x,4,-8.4),box(.06,2,.02,amber,x-.12,2.4,-8.04),box(.75,.35,.9,steel,x,.17,-8.4),box(.6,.12,.75,steel,x,3.9,-8.4));if(i<4)hall.add(box(2.75,.05,.05,yellow,x+1.65,1,-8.2),box(2.75,.05,.05,steel,x+1.65,.55,-8.2),box(2.75,.14,.12,steel,x+1.65,4.6,-8.3))}
 // Дальний ряд: лента с кубами, руки-манипуляторы и подвесные лампы.
 hall.add(box(30,.5,.9,dark,0,.75,-11),box(30,.03,.92,amber,0,1.02,-11));for(let i=-8;i<=8;i++){const x=i*1.7+.4,d=box(.24,.24,.02,cyan,x,1.32,-10.68);d.rotation.z=Math.PI/4;hall.add(box(.6,.6,.6,steel,x,1.32,-11),d)}
 for(const [x,k] of [[-9.2,1],[-5.6,-1],[-2.4,1],[1.6,-1],[4.8,1],[8.4,-1]]){const a=box(.17,1.3,.17,yellow,x+k*.28,3,-11.9);a.rotation.z=-k*.45;const b=box(.14,1.1,.14,yellow,x+k*.92,3.2,-11.9);b.rotation.z=k*1.05;hall.add(box(.6,1.9,.6,dark,x,1.4,-11.9),box(.34,.34,.34,steel,x,2.45,-11.9),a,box(.3,.3,.3,steel,x+k*.56,3.55,-11.9),b,box(.1,.5,.1,steel,x+k*1.36,2.75,-11.9))}
 for(const [z,y,m] of [[-10,6,blue],[-12.4,5.2,blue],[-6.4,6.6,cyan]])for(let i=-4;i<=4;i++)hall.add(box(1.5,.05,.12,m,i*3.3+1.6,y,z))}
s.add(hall);
for(const o of [hall,track])o.userData.afar=true;
// ─── Два фона ───
const VIEWS={hall:{hall:true,trail:true,back:'#070b14',base:'#0d1119',shine:1,seam:1,env:.62,cold:1.5,warm:.65,bloom:.2},line:{hall:true,back:'#070b14',base:'#0d1119',shine:1,seam:1,env:.62,cold:1.5,warm:.65,bloom:.2,fog:[13,29]},wide:{hall:true,back:'#070b14',base:'#0d1119',shine:1,seam:1,env:.62,cold:1.5,warm:.65,bloom:.2,fog:[17,33]},corner:{back:'#070b14',base:'#14171d',shine:1,seam:1,env:.62,cold:.55,warm:.3,bloom:.2},studio:{back:'#595d74',base:'#4a4f66',shine:.24,seam:0,env:.66,cold:.32,warm:.1,bloom:.12,grit:.15}};
/** Меняет фон. view — название фона или готовый вид комнаты из robot-hours.js. big расширяет тени для мест цеха, которые не помещаются в обычный круг. */
export const backdrop=(view,big)=>{const v=typeof view==='string'?VIEWS[view]:view;hall.visible=v.hall===true;track.visible=!!v.trail;show.wear(v,big)};backdrop('hall');
/** Двигает пол назад на z мер. */
export const roll=z=>{track.position.z=-(show.roll(z)%DASH)};
const size=()=>show.size(innerWidth,innerHeight);size();addEventListener('resize',size);
/** Настраивает камеру под место: угол зрения, как далеко можно отойти и как далеко видно. */
export const lens=({fov=28,max=19,near=.05,far=80}={})=>{ctl.maxDistance=max;Object.assign(cam,{fov,near,far}).updateProjectionMatrix()};
export const draw=()=>{if(ctl.enabled)ctl.update();show.draw()};
