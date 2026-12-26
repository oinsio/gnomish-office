// Предметы, которые нарисованы кодом.
import * as THREE from 'three';
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.75,...o}),mesh=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o},group=(...a)=>{const g=new THREE.Group();if(a.length)g.add(...a);return g};
const Box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Cyl=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,n);
export const make={
 box:(w,h,d,c)=>group(mesh(Box(w,h,d),M(c),0,h/2,0)),
 pawn:c=>group(mesh(Cyl(.28,.42,1.1),M(c),0,.55,0),mesh(new THREE.SphereGeometry(.34,20,14),M('#f0c9a4'),0,1.3,0),mesh(new THREE.ConeGeometry(.34,.6,20),M(c),0,1.8,0),mesh(new THREE.SphereGeometry(.08),M('#333'),0,1.3,.34)),
 anvil:()=>{const i=M('#596273',{metalness:.5,roughness:.45}),h=mesh(new THREE.ConeGeometry(.13,.42,16),i,.5,.36,0);h.rotation.z=-Math.PI/2;return group(mesh(Box(.4,.12,.34),i,0,.06,0),mesh(Box(.24,.2,.2),i,0,.2,0),mesh(Box(.7,.16,.28),i,0,.36,0),h)},
 catbed:()=>{const r=mesh(new THREE.TorusGeometry(.68,.15,12,32),M('#b9774a'),0,.17,0);r.rotation.x=Math.PI/2;return group(r,mesh(Cyl(.64,.64,.22,28),M('#5d86b5'),0,.16,0))},
 bell:()=>{const w=M('#6d4527'),b=M('#f0b93c',{metalness:.55,roughness:.35});return group(mesh(Box(.12,2.1,.12),w,-.5,1.05,0),mesh(Box(.12,2.1,.12),w,.5,1.05,0),mesh(Box(1.3,.14,.18),w,0,2.12,0),mesh(Cyl(.1,.34,.46,24),b,0,1.72,0),mesh(new THREE.SphereGeometry(.09),b,0,1.45,0))},
 signpost:()=>{const w=M('#7a4c2c'),arrow=(c,y,s)=>{const b=mesh(Box(.8,.26,.08),M(c),s*.35,y,.06),t=mesh(new THREE.CylinderGeometry(.19,.19,.08,3),M(c),s*.8,y,.06);t.rotation.set(Math.PI/2,s*Math.PI/2,0);return group(b,t)};return group(mesh(Cyl(.07,.09,2,12),w,0,1,0),arrow('#4fb3bf',1.72,1),arrow('#f2c14e',1.34,-1))},
 hat:c=>{const m=M(c),a=mesh(new THREE.ConeGeometry(.5,1.05,24),m,0,.52,0),brim=mesh(new THREE.TorusGeometry(.49,.1,10,28),M('#f3e3c6'),0,.03,0);brim.rotation.x=Math.PI/2;const t=mesh(new THREE.SphereGeometry(.09,12,10),M('#f3e3c6'),0,1.06,0);return group(a,brim,t)},
 hammer:()=>group(mesh(Cyl(.045,.045,.8,10),M('#8a5a33'),0,.25,0),mesh(Box(.2,.22,.42),M('#69707d',{metalness:.5}),0,.66,0)),
 parcel:(c,text)=>{const g=group(mesh(Box(.52,.42,.46),M('#b8844f'),0,.21,0),mesh(Box(.54,.12,.48),M(c),0,.21,0),mesh(Box(.1,.44,.48),M(c),0,.21,0)),cv=document.createElement('canvas');cv.width=128;cv.height=80;const x=cv.getContext('2d');x.fillStyle='#fff4e2';x.fillRect(0,0,128,80);x.fillStyle='#241832';x.font='700 58px "Yanone Kaffeesatz",sans-serif';x.textAlign='center';x.fillText(text,64,60);const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshBasicMaterial({map:tx,toneMapped:false}),q=new THREE.PlaneGeometry(.42,.26),f=new THREE.Mesh(q,m),b=new THREE.Mesh(q,m),u=new THREE.Mesh(q,m);f.position.set(0,.22,.25);b.position.set(0,.22,-.25);b.rotation.y=Math.PI;u.position.set(0,.435,0);u.rotation.x=-Math.PI/2;g.add(f,b,u);return g},
};
