// Скелет и движения котёнка. Кости и движения взяты у кота Vuena, а суставы переставлены под новую лепку. Веки там выдвигались из головы, а здесь опускаются поворотом.
import fs from 'node:fs';import {readGlb,values} from './rig.mjs';import {JOINTS,HEAD,BENDS,eye} from './kitten.mjs';import {add,sub,mul,dot,cross,turn,conj,qmul,around,size,unit,between,facing,clamp,mix,pose} from './motion.mjs';
const D=Math.PI/180,OPEN=118*D;
/** Во сколько раз веко больше, когда оно открыто и когда закрыто. */
const HIDDEN=.88,SHUT=1.085;
/** Часть k поворота q. */
const portion=([x,y,z,w],k)=>{if(w<0){x=-x;y=-y;z=-z;w=-w}const a=2*Math.acos(Math.min(1,w));return a<1e-5?[0,0,0,1]:around([x,y,z],a*k)};
// ─── Сон клубком ───
// У кота Vuena спящий котёнок лежал на животе и держал голову на весу. Здесь поза своя, по фотографиям: котёнок лежит на левом боку, спина свёрнута дугой, щека лежит на задних лапах, а хвост обнимает его спереди. Пол, то есть верх овчины, проходит на высоте ноль.
/** Кости спины и места на спине, которые они ведут. */
const BACK=[['Hips',-.19],['Waist',-.09],['Spine',.01],['Chest',.11]];
/** Мерки клубка. Дуга спины: радиус arc, угол at у середины спины, высота high, а tilt говорит, насколько котёнок завалился на бок у крестца и у плеч. Голова: место, куда смотрит нос и куда макушка. */
const NAP={arc:.18,at:-22*D,mid:[-.2,-.03],axis:.3,high:.14,tilt:[72*D,62*D],head:[.08,.262,.03],nose:[-.3,-.1,.95],crown:[.85,.55,.1],loop:6,
 legs:[['Back','_L',52,95,-26],['Back','_R',40,88,-14],['Front','_L',-20,60,-30],['Front','_R',-10,70,-20]]};
const facingTo=(nose,crown)=>{const z=unit(nose),x=unit(cross(crown,z));return facing(x,cross(z,x),z)};
const nap=bones=>{const id=n=>bones.findIndex(b=>b.name===n),bind=pose(bones),time=Float32Array.from({length:NAP.loop*4+1},(_,i)=>i/4),keys=new Map,{sin,cos,PI}=Math;
 for(const t of time){const breath=.5-.5*cos(t/3*2*PI),now={};
  /** Ставит кость так, чтобы точка from стоящего котёнка попала в to, а всё вокруг повернулось на q. */
  const place=(name,from,to,q)=>{const b=bind[id(name)];now[name]={r:qmul(q,b.r),t:add(to,turn(q,sub(b.t,from))),q}};
  const back=z=>{const a=NAP.at+z/NAP.arc,k=clamp((z+.19)/.3,0,1),lean=mix(NAP.tilt[0],NAP.tilt[1],k),out=[sin(a),0,-cos(a)],puff=.007*breath*sin(PI*clamp((z+.28)/.5,0,1)),T=[cos(a),0,sin(a)],U=[out[0]*sin(lean),cos(lean),out[2]*sin(lean)];return {c:[NAP.mid[0]+out[0]*(NAP.arc+puff),NAP.high+puff,NAP.mid[1]+out[2]*(NAP.arc+puff)],q:facing(cross(U,T),U,T)}};
  for(const [name,z] of BACK){const {c,q}=back(z);place(name,[0,NAP.axis,z],c,q)}
  const H=add(NAP.head,[0,.003*breath,0]);place('Head',HEAD,H,facingTo(NAP.nose,NAP.crown));
  {const {c,q}=back(.12),up=unit(sub(H,c)),x=unit(sub(turn(q,[1,0,0]),mul(up,dot(turn(q,[1,0,0]),up))));place('Neck',[0,.36,.12],add(c,mul(up,.05)),facing(x,up,cross(x,up)))}
  // Лапы сгибаются вперёд, к голове. Углы считаем от туловища: ноль — лапа смотрит от живота прямо.
  for(const [leg,side,a,b,c] of NAP.legs){const hold=leg==='Back'?'Hips':'Chest',u=id(leg+'UpperLeg'+side),l=id(leg+'LowerLeg'+side),h=now[hold],bent=q=>qmul(h.q,qmul(around([0,0,1],c*D),around([1,0,0],-q*D))),hip=add(h.t,turn(h.q,sub(bind[u].t,bind[id(hold)].t)));place(bones[u].name,bind[u].t,hip,bent(a));place(bones[l].name,bind[l].t,add(hip,turn(bent(a),sub(bind[l].t,bind[u].t))),bent(b))}
  // Хвост лежит на полу и огибает котёнка спереди.
  {const tail=BENDS.map((_,i)=>id('Tail_'+(i+1))),ends=[...tail.map(i=>bind[i].t),[0,.84,-.4]],h=now.Hips;let at=add(h.t,turn(h.q,sub(ends[0],bind[id('Hips')].t))),q=h.q;NAP_TAIL.forEach(([x,y,z],i)=>{const flick=Math.max(0,sin((t-3.4)/1.2*PI))*(t>3.4&&t<4.6?1:0)*[0,0,.02,.1,.3][i],to=unit([x,y+flick,z]),v=sub(ends[i+1],ends[i]);q=qmul(between(unit(turn(q,v)),to),q);place('Tail_'+(i+1),ends[i],at,q);at=add(at,turn(q,v))})}
  // Ухо иногда вздрагивает.
  const own=bones.map((b,i)=>now[b.name]??null);bones.forEach((b,i)=>{const p=own[b.parent];if(!own[i]){const twitch=b.name==='Ear_R'?Math.max(0,1-Math.abs(t-4.75)/.3)*.22:0,r=qmul(b.r,around([0,0,1],twitch));own[i]=p?{r:qmul(p.r,r),t:add(p.t,turn(p.r,b.t))}:{r,t:b.t}}const o=own[i],r=p?qmul(conj(p.r),o.r):o.r,v=p?turn(conj(p.r),sub(o.t,p.t)):o.t;if(/^(Lid|Root)/.test(b.name))return;for(const [path,q] of [['rotation',r],['translation',v]]){const k=b.name+' '+path;if(!keys.has(k))keys.set(k,[]);keys.get(k).push(...q)}})}
 return [...['Lid_L','Lid_R'].map(name=>({name,path:'scale',time:Float32Array.of(0),mode:'LINEAR',v:Float32Array.of(SHUT,SHUT,SHUT)})),...[...keys].map(([k,v])=>{const [name,path]=k.split(' ');return {name,path,time,mode:'LINEAR',v:Float32Array.from(v)}})]};
/** Куда смотрит каждая косточка хвоста у спящего. */
const NAP_TAIL=[[.05,-.42,.9],[.75,-.05,.65],[1,0,.1],[1,0,-.05],[.95,0,-.3]];
/** Перечисляет кости и движения. Повороты в покое остаются прежними, поэтому старые движения подходят без пересчёта. */
export const kittenRig=()=>{const glb=readGlb(fs.readFileSync(new URL('./kitten.glb',import.meta.url))),{json}=glb,at=n=>json.nodes.findIndex(q=>q.name===n),up={};json.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>up[c]=i));
 const bones=[],turnOf={},walk=(i,parent)=>{const n=json.nodes[i],to=JOINTS[n.name];if(!to)return;const r=n.rotation||[0,0,0,1],p=bones[parent],R=p?qmul(turnOf[p.name],r):r,t=p?turn(conj(turnOf[p.name]),sub(to,JOINTS[p.name])):to;turnOf[n.name]=R;const id=bones.length;bones.push({name:n.name,parent,t,r,was:n.translation||[0,0,0]});for(const c of n.children||[])walk(c,id)};walk(at('Root'),-1);
 // У кота Vuena в хвосте две кости, а здесь пять. Изгиб второй кости делится на остальные поровну.
 for(const n of [3,4,5]){const p=bones.findIndex(b=>b.name==='Tail_'+(n-1)),name='Tail_'+n;turnOf[name]=turnOf['Tail_2'];bones.push({name,parent:p,t:turn(conj(turnOf[name]),sub(JOINTS[name],JOINTS['Tail_'+(n-1)])),r:[0,0,0,1],was:[0,0,0]})}
 // Спина спящего котёнка гнётся дугой, поэтому костей в ней четыре. В остальных движениях новые кости просто повторяют за тазом и грудью.
 for(const [name,p] of [['Waist','Hips'],['Chest','Spine']]){turnOf[name]=turnOf[p];bones.push({name,parent:bones.findIndex(b=>b.name===p),t:turn(conj(turnOf[p]),sub(JOINTS[name],JOINTS[p])),r:[0,0,0,1],was:[0,0,0]})}
 // Веко крутится вокруг оси глаза, поэтому кость стоит в центре глазного яблока и повёрнута вдоль взгляда.
 const head=bones.findIndex(b=>b.name==='Head'),back=conj(turnOf.Head),lids=[];for(const [s,k] of [['_L',1],['_R',-1]]){const {E}=eye,c=[k*E.ox,E.oy,E.oz],axis=turn(back,[E.a,k*E.b,k*E.c]);lids.push({name:'Lid'+s,axis});bones.push({name:'Lid'+s,parent:head,t:turn(back,sub(c,JOINTS.Head)),r:[0,0,0,1],was:[0,0,0]})}
 const clips=json.animations.map(a=>{const tracks=[];let blink=null;for(const c of a.channels){const name=json.nodes[c.target.node].name,path=c.target.path,s=a.samplers[c.sampler],time=values(glb,s.input),v=values(glb,s.output),mode=s.interpolation||'LINEAR',bone=bones.find(b=>b.name===name);
   if(name==='Lids'&&path==='translation')blink={time,v,mode};if(!bone||path==='scale')continue;
   if(path==='translation'){const {was,t}=bone,k=size(was)?size(t)/size(was):1;tracks.push({name,path,time,mode,v:v.map((q,e)=>t[e%3]+(q-was[e%3])*k)})}else if(name==='Tail_2'){const bend=Array.from(time,(_,i)=>portion(qmul(conj(bone.r),[...v.slice(i*4,i*4+4)]),1/4));tracks.push({name,path,time,mode,v:Float32Array.from(bend.flatMap(q=>qmul(bone.r,q)))});for(const n of [3,4,5])tracks.push({name:'Tail_'+n,path,time,mode,v:Float32Array.from(bend.flat())})}else tracks.push({name,path,time,mode,v})}
  const far=blink?Array.from({length:blink.time.length},(_,i)=>Math.hypot(...blink.v.slice(i*3,i*3+3))/.0525):[0],time=blink?.time??Float32Array.of(0);
  for(const {name,axis} of lids){const shut=far.map(q=>Math.min(1,q));tracks.push({name,path:'rotation',time,mode:'LINEAR',v:Float32Array.from(shut.flatMap(q=>around(axis,-OPEN*(1-q))))},{name,path:'scale',time,mode:'LINEAR',v:Float32Array.from(shut.flatMap(q=>Array(3).fill(HIDDEN+(SHUT-HIDDEN)*q)))})}
  if(a.name==='sleep')tracks.splice(0,tracks.length,...nap(bones));
  return {name:a.name,tracks:tracks.filter(t=>{if(t.path==='scale')return true;const b=bones.find(b=>b.name===t.name),r=t.path==='rotation'?b.r:b.t;return !t.v.every((q,e)=>Math.abs(q-r[e%r.length])<1e-5)})}});
 return {bones:bones.map(({was,...b})=>b),clips}};
