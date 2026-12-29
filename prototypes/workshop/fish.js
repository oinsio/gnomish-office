// Рыбы из озера: форма тела, краски и вес каждого вида. Рядом лежит шестерёнка, которую иногда вытаскивают вместо рыбы.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mix,smooth} from './soft.js';import {hash} from './land.js';import {ball,tinted} from './facets.js';

const {PI,sin,cos,abs,atan2,floor,min,cbrt}=Math,TURN=2*PI;
/** Виды рыб. back, side, belly и fin: краски спины, бока, брюха и плавников. tall: высота тела, если длина равна единице. mark: рисунок на боку, dots: сколько на нём крапинок и какого они размера. kg: самая маленькая и самая большая. */
export const FISH={
 trout:{back:'#56704a',side:'#cbbd8e',belly:'#f6ecd6',fin:'#a98a62',tall:.25,mark:'plain',dots:[46,.011],band:'#e58f8a',kg:[.3,2.4]},
 osman:{back:'#6a7450',side:'#bfae7c',belly:'#f2e2b4',fin:'#d98c4c',tall:.2,mark:'plain',dots:[34,.007],kg:[.2,1.6]},
 marinka:{back:'#46563f',side:'#b89f5c',belly:'#f0dc98',fin:'#8d7a46',tall:.23,mark:'plain',kg:[.2,1.2]},
 crucian:{back:'#8a6526',side:'#d3a03c',belly:'#f0cf7c',fin:'#a8702e',tall:.42,mark:'scales',kg:[.2,1.1]},
 carp:{back:'#6e5230',side:'#c0924a',belly:'#efd7a0',fin:'#b0653a',tall:.36,mark:'scales',kg:[.9,5]},
 perch:{back:'#4f6b2f',side:'#a9b45a',belly:'#f4ecd0',fin:'#d9482f',tall:.32,mark:'stripes',kg:[.1,.8]},
 goldfish:{back:'#f0701e',side:'#ff9d2e',belly:'#ffd98a',fin:'#ff6a3c',tall:.36,mark:'scales',tail:1.7,kg:[.1,.5]}};
/** Длина рыбы в цехе. Она растёт медленнее веса, как у настоящей. */
export const long=kg=>min(.95,.5*cbrt(kg)+.08);

/** Половина высоты тела от хвоста до носа. */
const OUTLINE=[.17,.22,.36,.56,.78,.94,1,.98,.88,.68,.4,.08],outline=t=>{const k=min(OUTLINE.length-1.001,t*(OUTLINE.length-1)),i=floor(k);return mix(OUTLINE[i],OUTLINE[i+1],k-i)};
const sheet=at=>new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3));
/** Плавник из треугольников: первая точка общая. */
const fan=(points,color)=>tinted(sheet(points.slice(1,-1).flatMap((p,i)=>[...points[0],...p,...points[i+2]])),(c,x,y,z)=>c.set(color).multiplyScalar(.86+.28*hash(floor(z*40),floor(y*40),3)));
/** Рыба длиной в единицу плывёт туда, куда растёт z. Хвост отдельно, чтобы им можно было махать: его начало стоит в нуле. */
const shaped=({back,side,belly,fin,tall,mark,dots:[many,size]=[0],band,tail=1})=>{const RINGS=18,SIDES=14,high=tall/2,wide=high*.62,B=.4,body=[],pt=(i,j)=>{const t=j/RINGS,a=i/SIDES*TURN,k=outline(t);return [sin(a)*wide*k,cos(a)*high*k,mix(-B,B+.1,t)]};
 for(let j=0;j<RINGS;j++)for(let i=0;i<SIDES;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1);body.push(...a,...c,...b,...b,...c,...d)}
 const [top,flank,low]=[back,side,belly].map(c=>new THREE.Color(c)),dark=new THREE.Color(back).multiplyScalar(.42),blush=band&&new THREE.Color(band);
 const paint=(c,x,y,z)=>{const t=(z+B)/(2*B+.1),v=y/(high*outline(t)),ring=floor(t*RINGS),scale=floor(atan2(x/wide,y/high)/TURN*SIDES);c.copy(low).lerp(flank,smooth(-.75,-.25,v)).lerp(top,smooth(.25,.75,v));if(blush)c.lerp(blush,.75*smooth(.34,.1,abs(v-.02)));
  if(mark==='stripes'&&v>-.45&&t<.78&&ring%3===1)c.lerp(dark,.85);if(mark==='scales'&&t<.76)c.multiplyScalar(.84+.3*hash(ring,scale,5));if(t>.79&&t<.83)c.multiplyScalar(.78)};
 const eye=s=>{const at=[s*wide*outline(.89)*.86,high*.2,B-.02];return [tinted(ball(.026),'#f7efdc').translate(...at),tinted(ball(.017),'#17120f').translate(at[0]+s*.014,at[1]+.002,at[2]+.004)]},paddle=s=>fan([[s*wide*.9,-high*.3,.2],[s*(wide+.09),-high*.55,.05],[s*(wide+.05),-high*.95,.03],[s*wide*.8,-high*.5,.15]],fin);
 // Крапинки сидят на спине и на боках выше брюха.
 const speck=(_,n)=>{const t=mix(.16,.95,hash(n,1,7)),a=mix(-1.75,1.75,hash(n,2,7)),k=outline(t)*.985;return tinted(ball(size*mix(.7,1.25,hash(n,3,7))),dark).translate(sin(a)*wide*k,cos(a)*high*k,mix(-B,B+.1,t))};
 return {body:mergeGeometries([tinted(sheet(body),paint),...Array.from({length:many},speck),...eye(-1),...eye(1),paddle(-1),paddle(1),fan([[0,high*.9,.12],[0,high+.11,.02],[0,high+.07,-.1],[0,high*.8,-.13]],fin),fan([[0,-high*.72,-.12],[0,-high-.05,-.2],[0,-high*.42,-.24]],fin),fan([[0,-high*.93,.04],[0,-high-.07,-.05],[0,-high*.86,-.06]],fin)]),
  tail:mergeGeometries([fan([[0,high*.17,.03],[0,.17*tail,-.17*tail],[0,.02,-.1*tail],[0,-.17*tail,-.17*tail],[0,-high*.17,.03]],fin)]),root:-B}};
/** Латунная шестерёнка: на дне озера и такое бывает. */
export const cog=(R,teeth,deep)=>{const s=new THREE.Shape(),n=teeth*4;for(let i=0;i<n;i++){const a=i/n*TURN,r=i%4<2?R:R*.8;s[i?'lineTo':'moveTo'](cos(a)*r,sin(a)*r)}s.closePath();for(let i=0;i<5;i++){const a=i/5*TURN;s.holes.push(new THREE.Path().absarc(cos(a)*R*.46,sin(a)*R*.46,R*.15,0,TURN,true))}return tinted(new THREE.ExtrudeGeometry(s,{depth:deep,bevelEnabled:false,curveSegments:5}).translate(0,0,-deep/2),(c,x,y,z,up)=>c.set('#d9a441').multiplyScalar(.82+.3*hash(floor(x*30/R),floor(y*30/R),2)))};
/** Собирает рыбу или шестерёнку этого вида. Нос у рыбы стоит в нуле, поэтому за него её удобно подвесить. */
export const model=(name,paint)=>{const g=new THREE.Group(),kind=FISH[name];if(!kind){g.add(new THREE.Mesh(cog(.5,12,.16).rotateY(PI/2).translate(0,0,-.5),paint));return g}
 const {body,tail,root}=shaped(kind),nose=-.5,fin=new THREE.Mesh(tail,paint);g.add(new THREE.Mesh(body.translate(0,0,nose),paint),fin);fin.position.z=root+nose;g.userData.tail=fin;return g};
/** Тень рыбы в воде, нос тоже смотрит туда, куда растёт z. */
export const silhouette=()=>{const s=new THREE.Shape();s.moveTo(0,.5);s.quadraticCurveTo(.2,.2,.03,-.36);s.lineTo(.16,-.56);s.lineTo(0,-.48);s.lineTo(-.16,-.56);s.lineTo(-.03,-.36);s.quadraticCurveTo(-.2,.2,0,.5);return new THREE.ShapeGeometry(s,8).rotateX(PI/2)};
