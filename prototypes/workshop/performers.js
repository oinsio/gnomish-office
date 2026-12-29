// Адаптеры персонажей. Переводят команду сцены в движение конкретной модели по её паспорту.
import * as THREE from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {make} from './shapes.js';import {dress,fold,setBack,setFace} from './dress.js';import {groom} from './coat.js';import {Hair,HAIR,hung} from './hair.js';

/** Описание движения из паспорта. Короткая запись — это просто имя движения в файле. */
const described=m=>typeof m==='string'?{clip:m}:m;
/** На какой кости лежит предмет. Чертёж, планшет и раскрытый свиток держат двумя руками, а то, что лежит на коленях или заткнуто за ремень, держится на пояснице, карандаш, паяльник и отвёртку особым хватом правой, а остальное в правом кулаке. */
const HELD_BY={sheet:'hold',clipboard:'hold',scrollOpen:'hold',scrollLap:'spine',boardTucked:'spine',boardLap:'spine',pencil:'penr',welder:'penr',screwdriver:'driverr'};
/** Сколько секунд гном работает одним инструментом, прежде чем взять следующий. */
const TOOL_TIME=7.5;
const top=(root,test)=>{const b=new THREE.Box3();root.traverse(m=>{if(m.isMesh&&m.visible&&test(m))b.expandByObject(m,true)});return b};

/** Меняет на текстуре один диапазон цветов на другой, сохраняя светотень. Так зелёная рубашка становится кожаным фартуком. */
const painted=new Map(),repaint=(m,{hue:[a,b],to})=>{const key=m.uuid+to;if(painted.has(key))return painted.get(key);const i=m.map.image,c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height),q=d.data,t=new THREE.Color(to),T=[t.r,t.g,t.b].map(v=>Math.pow(v,1/2.2)*255),h={};const k=new THREE.Color();
 for(let n=0;n<q.length;n+=4){k.setRGB(q[n]/255,q[n+1]/255,q[n+2]/255).getHSL(h);if(h.h*360<a||h.h*360>b||h.s<.15)continue;const l=.45+h.l*1.3;for(let e=0;e<3;e++)q[n+e]=Math.min(255,T[e]*l)}
 x.putImageData(d,0,0);const r=m.clone();r.map=new THREE.CanvasTexture(c);r.map.colorSpace=THREE.SRGBColorSpace;r.map.flipY=m.map.flipY;r.map.channel=m.map.channel;painted.set(key,r);return r};

/** Перекрашивает котёнка, скачанного из интернета. Своего котёнка красит coat.js. На его текстуре рыжая шерсть и тёмно-рыжие полоски, их и заменяем; глаза, нос, щёки и белые лапки остаются. */
const SPOTS=[[0,40,62,46],[118,214,48,34],[330,20,56,34],[430,190,46,40],[272,398,34,30],[500,440,38,44],[330,478,40,22],[60,366,34,14],[176,364,26,14],[290,350,16,40],[352,350,14,40],[160,470,20,30]];
const furs=new Map(),fur=(m,{base,stripe,spots=[]})=>{const key=m.uuid+base+stripe+spots;if(furs.has(key))return furs.get(key);const i=m.map.image,c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height),q=d.data,rgb=s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)),B=rgb(base),S=rgb(stripe),P=spots.map(rgb),k=512/c.width,lim=v=>Math.max(0,Math.min(1,v));
 for(let n=0;n<q.length;n+=4){const r=q[n],g=q[n+1],b=q[n+2];if(r<90||r<=g||g<=b||(g-b)/(r-b)<.22)continue;
  const white=lim((b/r-.36)/.5),line=lim((.63-g/r)/.11),shade=Math.min(1.04,r/(246-24*line)),X=n/4%c.width*k,Y=(n/4/c.width|0)*k;let col=B.map((v,e)=>v+(S[e]-v)*line);
  if(P.length)SPOTS.forEach(([cx,cy,rx,ry],t)=>{const dx=Math.min(Math.abs(X-cx),cy<256?512-Math.abs(X-cx):1e9)/rx,dy=(Y-cy)/ry,w=.12*Math.sin(5*Math.atan2(dy,dx)+t),f=lim((1.06+w-Math.hypot(dx,dy))/.09);if(f&&(cy<256)===(Y<256))col=col.map((v,e)=>v+(P[t%P.length][e]-v)*f)});
  for(let e=0;e<3;e++)q[n+e]=Math.min(255,col[e]*shade*(1-white)+q[n+e]*white)}
 x.putImageData(d,0,0);const o=m.clone();o.map=new THREE.CanvasTexture(c);o.map.colorSpace=THREE.SRGBColorSpace;o.map.flipY=m.map.flipY;o.map.wrapS=m.map.wrapS;o.map.wrapT=m.map.wrapT;o.map.channel=m.map.channel;o.map.anisotropy=4;furs.set(key,o);return o};

/** Красит гному волосы и брови. Они занимают верхнюю половину текстуры прядей, а белая борода внизу остаётся белой. */
const dyes=new Map(),dyed=(m,to)=>{const key=m.uuid+to;if(dyes.has(key))return dyes.get(key);const i=m.map.image,c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height/2),q=d.data,T=[1,3,5].map(k=>parseInt(to.slice(k,k+2),16)),ramp=[T.map(v=>v*v/255*.4),T.map(v=>v*.92),T.map(v=>v+(255-v)*.24)],lum=new Float32Array(q.length/4);
 for(let n=0;n<lum.length;n++)lum[n]=.3*q[n*4]+.59*q[n*4+1]+.11*q[n*4+2];const s=Float32Array.from(lum).sort(),lo=s[s.length*.03|0],mid=s[s.length*.5|0],hi=s[s.length*.98|0];
 const was=[0,1,2].map(e=>{let v=0;for(let n=e;n<q.length;n+=4)v+=q[n];return v/lum.length/255});
 for(let n=0;n<lum.length;n++){const l=lum[n],k=l<mid?0:1,t=Math.max(0,Math.min(1,k?(l-mid)/(hi-mid):(l-lo)/(mid-lo)));for(let e=0;e<3;e++)q[n*4+e]=ramp[k][e]+(ramp[k+1][e]-ramp[k][e])*t}
 x.putImageData(d,0,0);const o=m.clone();o.map=new THREE.CanvasTexture(c);o.map.colorSpace=THREE.SRGBColorSpace;o.map.flipY=m.map.flipY;o.map.channel=m.map.channel;o.map.anisotropy=4;o.userData.was=was;dyes.set(key,o);return o};
/** Корни волос и основа бороды нарисованы на коже головы. Они видны между прядями, поэтому красим и их: всё, что на голове ближе цветом к прежним волосам, чем к коже. Цвет меняет видеокарта, поэтому новой картинки не нужно. У седых волос своего цвета нет, и их корни остаются как были. */
const SKIN=new THREE.Color('#dc8a60'),rooted=(m,was,to)=>{const key='roots'+m.uuid+to;if(dyes.has(key))return dyes.get(key);const o=m.clone(),hair=new THREE.Color().setRGB(...was,THREE.SRGBColorSpace),dye=new THREE.Color(to);
 o.onBeforeCompile=q=>{q.uniforms.hairWas={value:hair};q.uniforms.hairNow={value:dye};q.uniforms.skin={value:SKIN};q.fragmentShader='uniform vec3 hairWas,hairNow,skin;\n'+q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  {const vec3 L=vec3(.21,.72,.07),M=vec3(1./3.);vec3 c=diffuseColor.rgb,a=c-dot(c,M),h=hairWas-dot(hairWas,M),s=normalize(skin-dot(skin,M));float tint=length(h);h/=max(tint,1e-5);
  float apart=1.-dot(h,s),like=smoothstep(-.4*apart,.4*apart,dot(a,h-s)/max(length(a),1e-5))*smoothstep(.08,.25,length(a)/max(max(c.r,c.g),max(c.b,1e-4)))*step(.02,tint);
  diffuseColor.rgb=mix(c,hairNow*min(1.4,dot(c,L)/dot(hairWas,L)),like);}`)};o.customProgramCacheKey=()=>'roots';dyes.set(key,o);return o};

/** Где у позы низ и спина: по ним персонаж ложится на мебель любой высоты. Меряем один раз на паспорт. Если место известно заранее, его называет поле lies. */
const poses=new Map();
class ModelPerformer{
 constructor(p,gltf,clips,shelves){
  this.p=p;this.shelves=shelves;this.root=new THREE.Group();this.tools={};this.turn=Math.random()*3|0;const o=this.body=clone(gltf.scene);this.root.add(o);if(p.wear)this.wear(p.wear);
  o.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;if(p.hide?.test(m.name))m.visible=false;if(/Spellbook_open/.test(m.name)){this.book=m;m.visible=false}});
  this.mix=new THREE.AnimationMixer(o);this.clips=Object.fromEntries(clips.map(a=>[a.name,a]));
  this.do('idle');this.mix.update(.01);o.updateMatrixWorld(true);
  const all=top(o,()=>true);this.span=all.getBoundingSphere(new THREE.Sphere());this.span.radius*=1.5;this.enclose();o.scale.setScalar(p.scale??p.height/(all.max.y-all.min.y));o.updateMatrixWorld(true);
  const bone=n=>o.getObjectByName(n);
  if(p.recolor)o.traverse(m=>{if(m.isMesh&&m.material.map)m.material=repaint(m.material,p.recolor)});
  if(p.coat)o.traverse(m=>{if(m.isMesh&&m.material.map)m.material=fur(m.material,p.coat)});
  if(p.pelt)groom(THREE,o,p.pelt);
  if(p.dye){let was;o.traverse(m=>{if(m.isMesh&&m.material.name==='Hair'){m.material=dyed(m.material,p.dye);was=m.material.userData.was}});const skin=o.getObjectByName('Gnome_Head');skin.material=rooted(skin.material,was,p.dye)}
  if(p.hat||p.head){const h=top(o,m=>/Head/.test(m.name)),b=bone('head'),hat=p.head?make.head(p.head):make.hat(p.hat),w=h.max.x-h.min.x,s=w*.98/o.scale.x,at=b.worldToLocal(new THREE.Vector3((h.min.x+h.max.x)/2,h.max.y-(h.max.y-h.min.y)*.3,(h.min.z+h.max.z)/2));hat.scale.setScalar(s);hat.position.copy(at);b.add(hat)}
  this.hold=bone('hold');
 }
 /** Переодевает гнома. Движение при этом не прерывается. */
 wear(outfit){dress(this.body,this.shelves,this.p.model,outfit,hung);this.hair=HAIR[outfit.hair]&&new Hair(this.body,outfit.hair);setFace(this.body,this.move??{});setBack(this.body,this.move?.bare);if(this.hands)fold(this.body,this.hands);if(this.span)this.enclose()}
 /** Даёт всем частям тела один шар, в котором персонаж помещается в любой позе. По нему three.js решает, видна ли часть. Сам он меряет каждую часть один раз, в первой позе, поэтому вблизи у спящего пропадали веки и брови. */
 enclose(){this.body.traverse(m=>{if(m.isSkinnedMesh)m.boundingSphere=this.span})}
 /** Выполняет команду сцены. low — гном сидит на полу у своего куба. */
 do(cmd,low=false){if(this.cmd===cmd&&this.low===low)return;this.cmd=cmd;this.low=low;const m=this.p.moves[cmd];this.series=Array.isArray(m)?m:null;this.play(this.series?this.series[this.turn%this.series.length]:cmd)}
 play(cmd){const m=described(this.p.moves[cmd]),low=this.low&&m.seated,a=this.mix.clipAction(this.clips[low||m.clip]),fade=m.lies||this.lay?.6:low||this.sat?.4:.2;this.move=low&&m.seatedTools?{...m,tools:m.seatedTools}:m;this.sat=!!low;this.lay=!!m.lies;this.since=0;
  if(a!==this.now){a.reset().setLoop(m.once?THREE.LoopOnce:THREE.LoopRepeat).setEffectiveTimeScale(m.rate??1).fadeIn(fade).play();a.time=m.from??0;a.clampWhenFinished=true;this.now?.fadeOut(fade);this.now=a}
  if(m.hands){this.hands=m.hands;fold(this.body,m.hands)}if(this.shelves){setFace(this.body,m);setBack(this.body,m.bare)}this.equip();if(this.book)this.book.visible=cmd==='judge'}
 /** Показывает предметы текущего движения и убирает остальные. */
 equip(){const {tools=[],after=0}=this.move,ready=this.now.time>=after*this.now.getClip().duration;for(const n of tools)if(!this.tools[n]){const t=this.tools[n]=make[n]();this.body.getObjectByName(HELD_BY[n]??'handslotr').add(t)}for(const n in this.tools)this.tools[n].visible=ready&&tools.includes(n)}
 /** Предметы, которые меняются по ходу движения. Например, свиток разворачивается вместе с руками. */
 liven(){const {tools=[]}=this.move;for(const n of tools)this.tools[n].userData.at?.(this.now.time/this.now.getClip().duration)}
 /** Середина куба, который гном держит в руках, или ничего, если гном не умеет держать. */
 carried(){if(!this.hold)return null;this.hold.updateWorldMatrix(true,false);return this.hold.matrixWorld}
 fit(cmd){const {lies}=described(this.p.moves[cmd]);if(lies)return lies;let f=poses.get(this.p);if(!f)poses.set(this.p,f={});return f[cmd]??=(()=>{const o=clone(this.body);o.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh)m.visible=false});const w=new THREE.Group();w.add(o);const x=new THREE.AnimationMixer(o);x.clipAction(this.clips[described(this.p.moves[cmd]).clip]).play();x.update(.5);w.updateMatrixWorld(true);const all=top(w,m=>m.isSkinnedMesh&&!/^(Hair|Tie)-/.test(m.name)),t=top(w,m=>/Body|^Shirt/.test(m.name));x.stopAllAction();const b=t.isEmpty()?all:t;return {low:all.min.y,back:b.min.z,mid:(all.min.z+all.max.z)/2}})()}
 update(dt){this.mix.update(dt);this.hair?.update(dt);if(this.move.after)this.equip();this.liven();if(this.series&&(this.since+=dt)>TOOL_TIME)this.play(this.series[++this.turn%this.series.length])}
}
class ShapePerformer{
 constructor(p){this.root=new THREE.Group();this.body=p.make();this.root.add(this.body);this.body.scale.setScalar(p.height/2.1);this.t=Math.random()*6}
 do(c){this.cmd=c}
 carried(){return null}
 fit(){return {low:0,back:-.3,mid:0}}
 update(dt){this.t+=dt;const b=this.body,s=Math.sin(this.t*9),w=['walk','run','carry'].includes(this.cmd);b.position.y=w||['approve','call','cheer'].includes(this.cmd)?Math.abs(s)*.16:0;b.rotation.x=['forge','read','inspect','consult','judge','take'].includes(this.cmd)?.12+s*.12:this.cmd==='sleep'?-1.4:0;b.position.z=this.cmd==='sleep'?.45:0;b.rotation.z=w?s*.07:0}
}
export const performer=(passport,model)=>passport.make?new ShapePerformer(passport):new ModelPerformer(passport,model(passport.model),model(passport.clips||passport.model).animations,passport.wear&&['wardrobe','hairdos'].map(n=>model(n).scene));
