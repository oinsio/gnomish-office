// Что видно за окнами: небо, холмы, лес, солнце и луна. Время суток берётся из часов компьютера или задаётся вручную.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t),step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
export class Outside{
 constructor(){
  const g=this.g=new THREE.Group();let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647,lam=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
  const cv=this.cv=document.createElement('canvas');cv.width=4;cv.height=256;this.tex=new THREE.CanvasTexture(cv);this.tex.colorSpace=THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(new THREE.SphereGeometry(280,24,24),new THREE.MeshBasicMaterial({map:this.tex,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false})));
  const land=new THREE.Mesh(new THREE.CircleGeometry(275,48).rotateX(-Math.PI/2),lam('#5f8f4a'));land.position.y=-.9;g.add(land);
  const cones=(n,near,far,h,w,sides,sink=0)=>mergeGeometries([...Array(n)].map((_,i)=>{const a=i/n*6.283+r()*.2,d=near+r()*(far-near),H=h*(.6+r()*.7);return new THREE.ConeGeometry(w*(.7+r()*.6),H,sides).rotateY(r()*3).translate(Math.cos(a)*d,H/2-.9-sink,Math.sin(a)*d)}));
  g.add(new THREE.Mesh(cones(26,190,240,70,52,6,6),lam('#7d86a8')),new THREE.Mesh(cones(40,120,175,20,42,8,5),lam('#4d7d4a')),new THREE.Mesh(cones(320,62,125,8,2.3,6),lam('#2f6b45')));
  this.sun=new THREE.Mesh(new THREE.SphereGeometry(11,20,14),new THREE.MeshBasicMaterial({color:'#fff1b8',toneMapped:false}));this.moon=new THREE.Mesh(new THREE.SphereGeometry(8,20,14),new THREE.MeshBasicMaterial({color:'#e8eeff',toneMapped:false}));
  const pts=[];for(let i=0;i<700;i++){const a=r()*6.283,y=.05+r()*.95,q=Math.sqrt(1-y*y);pts.push(Math.cos(a)*q*270,y*270,Math.sin(a)*q*270)}
  this.stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),new THREE.PointsMaterial({color:'#fff',size:1.6,transparent:true,depthWrite:false}));g.add(this.sun,this.moon,this.stars)}
 /** hour: от 0 до 24. Возвращает, сколько сейчас дня (0..1) и зари (0..1). */
 set(hour){const e=Math.sin((hour-6)/12*Math.PI),day=step(-.12,.35,e),dawn=1-step(0,.42,Math.abs(e)),c=this.cv.getContext('2d'),f=c.createLinearGradient(0,0,0,128),h=x=>'#'+x.getHexString();
  f.addColorStop(0,h(mix('#070d22','#3f8fdc',day)));f.addColorStop(.6,h(mix(mix('#101b3d','#8cc7f2',day),'#e58a6a',dawn*.45)));f.addColorStop(1,h(mix(mix('#24305c','#d9efff',day),'#ffb066',dawn*.85)));c.fillStyle=f;c.fillRect(0,0,4,256);this.tex.needsUpdate=true;
  const a=(hour-6)/12*Math.PI,at=(o,a)=>{o.position.set(Math.cos(a)*230,Math.sin(a)*120+4,-130);o.visible=o.position.y>-14};at(this.sun,a);at(this.moon,a+Math.PI);this.stars.material.opacity=1-day;return {day,dawn}}
}
