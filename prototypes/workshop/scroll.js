// Свиток с чертежом куба: свод принципов, с которым сверяется тот, кто принимает решение. Свёрнутый он лежит в кулаке или за поясом, а в двух руках разворачивается.
import * as THREE from 'three';
import {SCROLL} from './moves.js';
const {PI,sin,cos}=Math,mix=(a,b,t)=>a+(b-a)*t,once=f=>{let v;return()=>v??=f()};
const INK='#5b3a1e',FAINT='#8a673c';
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
/** Старая бумага: тёплая, с волокнами и потемневшими краями. */
const parchment=(x,w,h)=>{x.fillStyle='#e8cf9c';x.fillRect(0,0,w,h);let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<w*h/900;i++){x.fillStyle=r()<.5?'#fff3d012':'#7a501c12';x.beginPath();x.ellipse(r()*w,r()*h,4+r()*w*.09,2+r()*h*.02,r()*PI,0,7);x.fill()}
 for(const [a,b,c,d] of [[0,0,0,h*.07],[0,h,0,h*.93]]){const g=x.createLinearGradient(a,b,c,d);g.addColorStop(0,'#8f5f2a99');g.addColorStop(1,'#8f5f2a00');x.fillStyle=g;x.fillRect(0,0,w,h)}};
const line=(x,...p)=>{x.beginPath();x.moveTo(...p[0]);for(const q of p.slice(1))x.lineTo(...q);x.stroke()};
/** Чертёж куба с каркасом, размерами и светлой серединой. a — длина ребра. */
const cube=(x,cx,cy,a)=>{const e=a*.5,at=(X,Y,Z)=>[cx+(X-Z)*e*.88,cy-Y*e*.98+(X+Z)*e*.42],edge=(p,q,w,c)=>{x.strokeStyle=c;x.lineWidth=w;line(x,at(...p),at(...q))},B=[-1,1];
 for(const k of [1,.72])for(const s of B)for(const t of B)for(const [p,q] of [[[-1,s,t],[1,s,t]],[[s,-1,t],[s,1,t]],[[s,t,-1],[s,t,1]]]){const hidden=p.concat(q).filter((v,i)=>[0,2].includes(i%3)&&v<0).length>=3;edge(p.map(v=>v*k),q.map(v=>v*k),a*(k<1?.012:hidden?.012:.024),hidden||k<1?FAINT:INK)}
 x.fillStyle=INK;for(const X of B)for(const Y of B)for(const Z of B){x.beginPath();x.arc(...at(X,Y,Z),a*.035,0,7);x.fill()}
 // Размерные линии со стрелками.
 x.strokeStyle=FAINT;x.lineWidth=a*.012;const [lx,ly]=at(-1,-1,1),[,uy]=at(-1,1,1);line(x,[lx-a*.16,ly],[lx-a*.16,uy]);for(const [y,d] of [[ly,-1],[uy,1]]){line(x,[lx-a*.22,y],[lx-a*.03,y]);line(x,[lx-a*.19,y+d*a*.06],[lx-a*.16,y],[lx-a*.13,y+d*a*.06])}};
/** Внутренняя сторона: слева чертёж куба, справа принципы по пунктам, а внизу печать с шестерёнкой. */
const inside=once(()=>canvas(1024,960,(x,w,h)=>{parchment(x,w,h);x.lineCap=x.lineJoin='round';x.strokeStyle=INK;x.lineWidth=5;x.strokeRect(46,52,w-92,h-104);x.lineWidth=2;x.strokeRect(58,64,w-116,h-128);cube(x,318,372,250);
 x.strokeStyle=FAINT;x.lineWidth=3;x.beginPath();x.arc(210,760,62,0,7);x.moveTo(410,700);x.lineTo(330,815);x.lineTo(470,815);x.closePath();x.stroke();line(x,[130,760],[290,760]);line(x,[210,680],[210,840]);
 x.fillStyle=INK;x.fillRect(600,128,300,15);for(let i=0;i<5;i++){const y=212+i*96;x.lineWidth=5;x.strokeStyle=INK;x.strokeRect(590,y,34,34);line(x,[596,y+16],[606,y+27],[630,y-6]);x.fillStyle=INK;x.fillRect(650,y+2,[250,220,262,190,240][i],9);x.fillStyle=FAINT;x.fillRect(650,y+26,[200,240,150,232,170][i],7)}
 x.save();x.translate(800,786);x.fillStyle='#a3341f';x.beginPath();for(let i=0;i<48;i++){const a=i/48*2*PI,r=i%6<3?74:58;x.lineTo(cos(a)*r,sin(a)*r)}x.closePath();x.fill();x.strokeStyle='#e9a06c';x.lineWidth=5;x.beginPath();x.arc(0,0,36,0,7);x.stroke();for(let i=0;i<6;i++)line(x,[0,0],[cos(i*PI/3)*36,sin(i*PI/3)*36]);x.restore()})),
 // Снаружи на свёрнутой бумаге виден край того же чертежа.
 outside=once(()=>canvas(768,1024,(x,w,h)=>{parchment(x,w,h);x.lineCap='round';for(const cx of [192,576])cube(x,cx,430,190);x.strokeStyle=FAINT;x.lineWidth=4;for(const y of [90,110,880])line(x,[0,y],[w,y])})),
 spiral=once(()=>canvas(256,256,(x,w)=>{x.fillStyle='#d9ba80';x.fillRect(0,0,w,w);x.strokeStyle='#7d5526';x.lineWidth=7;x.beginPath();for(let i=0;i<=260;i++){const a=i/260*4.2*2*PI,r=10+i/260*112;x.lineTo(w/2+cos(a)*r,w/2+sin(a)*r)}x.stroke();x.fillStyle='#3a2410';x.beginPath();x.arc(w/2,w/2,13,0,7);x.fill()}));
const paper=map=>new THREE.MeshStandardMaterial({map,roughness:.9,metalness:0,side:THREE.DoubleSide}),paints=once(()=>({inside:paper(inside()),outside:paper(outside()),end:paper(spiral())}));
/** Трубка бумаги радиусом 1: толщину ей даёт масштаб. */
const tube=once(()=>new THREE.CylinderGeometry(1,1,SCROLL.tall,28,1,true)),ends=once(()=>[1,-1].map(s=>new THREE.CircleGeometry(1,28).rotateX(-s*PI/2).translate(0,s*SCROLL.tall/2,0)));
const roll=()=>{const g=new THREE.Group(),{outside:o,end}=paints();for(const m of [new THREE.Mesh(tube(),o),...ends().map(e=>new THREE.Mesh(e,end))]){m.castShadow=m.receiveShadow=true;g.add(m)}return g},thick=(g,r)=>g.scale.set(r,1,r);
/** Развёрнутый свиток. Гном держит его за два валика, а между ними видно столько бумаги, сколько он уже развернул. */
const unrolled=()=>{const g=new THREE.Group(),right=roll(),left=roll(),geo=new THREE.PlaneGeometry(1,SCROLL.tall*.97,14,1).rotateY(PI),sheet=new THREE.Mesh(geo,paints().inside),P=geo.attributes.position,U=geo.attributes.uv,X=Float32Array.from({length:P.count},(_,i)=>P.getX(i));sheet.castShadow=sheet.receiveShadow=true;sheet.userData.own=true;g.add(right,left,sheet);
 /** Показывает свиток в доле u движения. */
 g.userData.at=u=>{const k=SCROLL.parted(u),x=SCROLL.half*k;right.position.x=-x;left.position.x=x;right.rotation.y=k*5;left.rotation.y=-k*5;thick(right,mix(SCROLL.thick,.034,k));thick(left,mix(.03,.034,k));sheet.visible=k>.02;
  // Бумага чуть провисает между валиками, а рисунок открывается от середины к краям.
  for(let i=0;i<X.length;i++){P.setXYZ(i,X[i]*2*x,P.getY(i),.026*k*cos(X[i]*PI)-.012);U.setX(i,.5-X[i]*k)}P.needsUpdate=U.needsUpdate=true;geo.computeVertexNormals()};
 g.userData.at(0);return g};
const rolled=(...place)=>{const g=new THREE.Group(),r=roll();thick(r,SCROLL.thick);r.position.set(...place);g.add(r);return g};
/** Свиток, который лежит на теле гнома: где его середина и насколько он повёрнут. */
const worn=(at,turn)=>{const g=new THREE.Group(),r=rolled(0,0,0);r.position.set(...at);r.rotation.z=turn;g.add(r);return g};
/** Свиток в кулаке, развёрнутый в двух руках, заткнутый сзади за пояс и на коленях. */
export const SCROLLS={scroll:()=>rolled(0,.09,0),scrollOpen:unrolled,scrollTucked:()=>worn(SCROLL.back,.75),scrollLap:()=>worn(SCROLL.lap,PI/2)};
