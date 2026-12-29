// Скелет и движения. Кости, ходьба и бег взяты у человечков KayKit, а длины костей подогнаны под гномов. Остальные движения описаны в acts.mjs.
import fs from 'node:fs';import {adapt,cross,facing} from './motion.mjs';import {acts} from './acts.mjs';import {HOLDS,PALM,KINDS} from './figure.mjs';
export const LEG=1.7,TORSO=.85,HAND=1.22;
const longer=n=>/leg|foot|toes|hips/.test(n)?LEG:/spine|chest|head/.test(n)?TORSO:/handslot/.test(n)?HAND:/upperarm/.test(n)?[1,TORSO,1]:1;
const keep=n=>n==='root'||/^(hips|spine|chest|head|(upperarm|lowerarm|wrist|hand|handslot|upperleg|lowerleg|foot|toes)\.[lr])$/.test(n);
export const readGlb=b=>{const n=b.readUInt32LE(12);return {json:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)}};
export const values=({json,bin},i)=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView],T={5126:Float32Array,5122:Int16Array,5123:Uint16Array,5121:Uint8Array,5120:Int8Array}[a.componentType],w={SCALAR:1,VEC3:3,VEC4:4}[a.type],s=v.byteStride||w*T.BYTES_PER_ELEMENT,o=(v.byteOffset||0)+(a.byteOffset||0),k=a.normalized?{5122:32767,5120:127,5123:65535,5121:255}[a.componentType]:1,r=new Float32Array(a.count*w);for(let e=0;e<a.count;e++){const q=new T(bin.buffer.slice(bin.byteOffset+o+e*s,bin.byteOffset+o+e*s+w*T.BYTES_PER_ELEMENT));for(let c=0;c<w;c++)r[e*w+c]=q[c]/k}return r};
/** Берёт скелет и движения из файла KayKit и отдаёт кости с новыми длинами и движения, подогнанные под гнома G. */
export const rig=(glb,G,still)=>{const {json}=glb,bones=[],scale={},rest={};
 const walk=(i,parent)=>{const n=json.nodes[i];if(!keep(n.name))return;const t=n.translation||[0,0,0],k=longer(n.name),s=[].concat(k).length===3?k:[k,k,k],id=bones.length,T=t.map((v,e)=>v*s[e]);if(/upperleg/.test(n.name))T[0]=Math.sign(t[0])*.155;scale[n.name]=s;rest[n.name]=[t,T];bones.push({name:n.name,parent,t:T,r:n.rotation||[0,0,0,1]});for(const c of n.children||[])walk(c,id)};
 walk(json.nodes.findIndex(n=>n.name==='root'),-1);
 const clips=json.animations.map(a=>({name:a.name,tracks:a.channels.filter(c=>keep(json.nodes[c.target.node].name)&&c.target.path!=='scale').map(c=>{const name=json.nodes[c.target.node].name,s=a.samplers[c.sampler],time=values(glb,s.input);let v=values(glb,s.output);if(c.target.path==='translation'){const [o,t]=rest[name],k=scale[name];v=v.map((q,e)=>t[e%3]+(q-o[e%3])*k[e%3])}return {name,path:c.target.path,time,v,mode:s.interpolation||'LINEAR'}})
  // Дорожки, которые повторяют исходное положение кости, ничего не двигают, поэтому их не пишем.
  .filter(t=>{const b=bones.find(b=>b.name===t.name),r=t.path==='rotation'?b.r:b.t,w=r.length;return !t.v.every((q,e)=>Math.abs(q-r[e%w])<1e-5)})}));
 // Кость hold ведёт то, что держат двумя руками: куб, чертёж, планшет.
 bones.push({name:'hold',parent:0,t:[0,1,.6],r:[0,0,0,1]});
 // Кости pen.r и driver.r ведут то, что гном держит не в кулаке. Они стоят последними, потому что гардероб узнаёт остальные кости по номеру.
 const seats=Object.fromEntries(Object.entries(HOLDS).map(([name,h])=>[name,seat(name,h,bones,G)])),made=adapt({bones,clips:G&&!still?[...clips.filter(c=>c.name!=='Lie_Idle'),...acts({bones,clips,seats},G)]:[]},G);return {...made,bones:[...made.bones,...Object.values(seats)]}};
/** Кость, на которой предмет лежит в правой ладони: ось Y смотрит на рабочий конец, ось X на большой палец. */
const seat=(name,{at,along,side},bones,{hand}=KINDS.boy)=>{const parent=bones.findIndex(b=>b.name==='hand.r'),wrist=PALM[0]-Math.abs(worlds(bones)[parent][12]),own=([x,y,z])=>[-z,x,y],[x,y]=[side,along].map(own);
 return {name:name+'.r',parent,t:own([(at[0]-PALM[0])*hand+wrist,at[1]*hand,at[2]*hand]),r:facing(x,y,cross(x,y))}};
/** Скелет и исходные движения лежат в kaykit.glb, их достаёт pick.mjs. Гардеробу и причёскам нужны только кости: still оставляет их без движений, а без гнома G движений нет и так. */
export const skeleton=(G,still)=>rig(readGlb(fs.readFileSync(new URL('./kaykit.glb',import.meta.url))),G,still);
const mul=(a,b)=>{const r=Array(16).fill(0);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r};
const mat=({r:[x,y,z,w],t})=>[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,...t,1];
export const worlds=bones=>{const W=[];bones.forEach((b,i)=>W[i]=b.parent<0?mat(b):mul(W[b.parent],mat(b)));return W};
export const inverse=m=>{const r=[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0],t=[m[12],m[13],m[14]];return [...r,-(r[0]*t[0]+r[4]*t[1]+r[8]*t[2]),-(r[1]*t[0]+r[5]*t[1]+r[9]*t[2]),-(r[2]*t[0]+r[6]*t[1]+r[10]*t[2]),1]};
