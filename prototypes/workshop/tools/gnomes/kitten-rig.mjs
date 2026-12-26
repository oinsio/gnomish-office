// Скелет и движения котёнка. Кости и движения взяты у кота Vuena, а суставы переставлены под новую лепку. Веки там выдвигались из головы, а здесь опускаются поворотом.
import fs from 'node:fs';import {readGlb,values} from './rig.mjs';import {JOINTS,eye} from './kitten.mjs';import {sub,turn,conj,qmul,around,size,unit,between,pose} from './motion.mjs';
const D=Math.PI/180,OPEN=118*D;
/** Во сколько раз веко больше, когда оно открыто и когда закрыто. */
const HIDDEN=.88,SHUT=1.085;
/** Насколько ниже ложится спящий котёнок, чтобы шерсть на животе касалась пола. */
const SINK=.022;
/** Часть k поворота q. */
const portion=([x,y,z,w],k)=>{if(w<0){x=-x;y=-y;z=-z;w=-w}const a=2*Math.acos(Math.min(1,w));return a<1e-5?[0,0,0,1]:around([x,y,z],a*k)};
/** У спящего кота Vuena хвост торчал вверх. Здесь он лежит на полу и обнимает котёнка сбоку: LAY говорит, куда смотрит каждая косточка, а кончик чуть шевелится. */
const LAY=[[.5,-.5,-.75],[.95,-.33,-.15],[.75,-.03,.65],[.12,.02,1],[-.3,.04,1]],curled=(bones,clip)=>{const id=n=>bones.findIndex(b=>b.name===n),bind=pose(bones),hips=pose(bones,clip,0)[id('Hips')],time=Float32Array.from({length:13},(_,i)=>i/4),tail=LAY.map((_,i)=>id('Tail_'+(i+1))),at=i=>TAIL_END[i]??bind[tail[i]].t,TAIL_END={5:[0,.84,-.4]},v=LAY.map(()=>[]);
 for(const t of time){let up=hips.r,delta=qmul(hips.r,conj(bind[id('Hips')].r));const sway=Math.sin(t/3*2*Math.PI);LAY.forEach(([x,y,z],i)=>{const to=unit([x+sway*[0,0,.02,.06,.12][i],y+Math.max(0,sway)*[0,0,0,.05,.14][i],z]),now=turn(delta,unit(sub(at(i+1),at(i))));delta=qmul(between(now,to),delta);const r=qmul(delta,bind[tail[i]].r);v[i].push(...qmul(conj(up),r));up=r})}
 return LAY.map((_,i)=>({name:'Tail_'+(i+1),path:'rotation',time,mode:'LINEAR',v:Float32Array.from(v[i])}))};
/** Перечисляет кости и движения. Повороты в покое остаются прежними, поэтому старые движения подходят без пересчёта. */
export const kittenRig=()=>{const glb=readGlb(fs.readFileSync(new URL('./kitten.glb',import.meta.url))),{json}=glb,at=n=>json.nodes.findIndex(q=>q.name===n),up={};json.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>up[c]=i));
 const bones=[],turnOf={},walk=(i,parent)=>{const n=json.nodes[i],to=JOINTS[n.name];if(!to)return;const r=n.rotation||[0,0,0,1],p=bones[parent],R=p?qmul(turnOf[p.name],r):r,t=p?turn(conj(turnOf[p.name]),sub(to,JOINTS[p.name])):to;turnOf[n.name]=R;const id=bones.length;bones.push({name:n.name,parent,t,r,was:n.translation||[0,0,0]});for(const c of n.children||[])walk(c,id)};walk(at('Root'),-1);
 // У кота Vuena в хвосте две кости, а здесь пять. Изгиб второй кости делится на остальные поровну.
 for(const n of [3,4,5]){const p=bones.findIndex(b=>b.name==='Tail_'+(n-1)),name='Tail_'+n;turnOf[name]=turnOf['Tail_2'];bones.push({name,parent:p,t:turn(conj(turnOf[name]),sub(JOINTS[name],JOINTS['Tail_'+(n-1)])),r:[0,0,0,1],was:[0,0,0]})}
 // Веко крутится вокруг оси глаза, поэтому кость стоит в центре глазного яблока и повёрнута вдоль взгляда.
 const head=bones.findIndex(b=>b.name==='Head'),back=conj(turnOf.Head),lids=[];for(const [s,k] of [['_L',1],['_R',-1]]){const {E}=eye,c=[k*E.ox,E.oy,E.oz],axis=turn(back,[E.a,k*E.b,k*E.c]);lids.push({name:'Lid'+s,axis});bones.push({name:'Lid'+s,parent:head,t:turn(back,sub(c,JOINTS.Head)),r:[0,0,0,1],was:[0,0,0]})}
 const clips=json.animations.map(a=>{const tracks=[];let blink=null;for(const c of a.channels){const name=json.nodes[c.target.node].name,path=c.target.path,s=a.samplers[c.sampler],time=values(glb,s.input),v=values(glb,s.output),mode=s.interpolation||'LINEAR',bone=bones.find(b=>b.name===name);
   if(name==='Lids'&&path==='translation')blink={time,v,mode};if(!bone||path==='scale')continue;
   if(path==='translation'){const {was,t}=bone,k=size(was)?size(t)/size(was):1,low=a.name==='sleep'&&name==='Hips'?SINK:0;tracks.push({name,path,time,mode,v:v.map((q,e)=>t[e%3]+(q-was[e%3])*k-(e%3===2?low:0))})}else if(name==='Tail_2'){const bend=Array.from(time,(_,i)=>portion(qmul(conj(bone.r),[...v.slice(i*4,i*4+4)]),1/4));tracks.push({name,path,time,mode,v:Float32Array.from(bend.flatMap(q=>qmul(bone.r,q)))});for(const n of [3,4,5])tracks.push({name:'Tail_'+n,path,time,mode,v:Float32Array.from(bend.flat())})}else tracks.push({name,path,time,mode,v})}
  const far=blink?Array.from({length:blink.time.length},(_,i)=>Math.hypot(...blink.v.slice(i*3,i*3+3))/.0525):[0],time=blink?.time??Float32Array.of(0);
  for(const {name,axis} of lids){const shut=far.map(q=>Math.min(1,q));tracks.push({name,path:'rotation',time,mode:'LINEAR',v:Float32Array.from(shut.flatMap(q=>around(axis,-OPEN*(1-q))))},{name,path:'scale',time,mode:'LINEAR',v:Float32Array.from(shut.flatMap(q=>Array(3).fill(HIDDEN+(SHUT-HIDDEN)*q)))})}
  if(a.name==='sleep')tracks.splice(0,tracks.length,...tracks.filter(t=>!/^Tail/.test(t.name)),...curled(bones,{tracks:tracks.filter(t=>t.path!=='scale')}));
  return {name:a.name,tracks:tracks.filter(t=>{if(t.path==='scale')return true;const b=bones.find(b=>b.name===t.name),r=t.path==='rotation'?b.r:b.t;return !t.v.every((q,e)=>Math.abs(q-r[e%r.length])<1e-5)})}});
 return {bones:bones.map(({was,...b})=>b),clips}};
