// Скелет и движения. Кости, их повороты и анимации взяты у человечков KayKit, а длины костей подогнаны под гномов.
import fs from 'node:fs';
export const LEG=1.7,TORSO=.85,HAND=1.22;
const longer=n=>/leg|foot|toes|hips/.test(n)?LEG:/spine|chest|head/.test(n)?TORSO:/handslot/.test(n)?HAND:/upperarm/.test(n)?[1,TORSO,1]:1;
const keep=n=>n==='root'||/^(hips|spine|chest|head|(upperarm|lowerarm|wrist|hand|handslot|upperleg|lowerleg|foot|toes)\.[lr])$/.test(n);
export const readGlb=b=>{const n=b.readUInt32LE(12);return {json:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)}};
const values=({json,bin},i)=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView],T={5126:Float32Array,5122:Int16Array,5123:Uint16Array,5121:Uint8Array,5120:Int8Array}[a.componentType],w={SCALAR:1,VEC3:3,VEC4:4}[a.type],s=v.byteStride||w*T.BYTES_PER_ELEMENT,o=(v.byteOffset||0)+(a.byteOffset||0),k=a.normalized?{5122:32767,5120:127,5123:65535,5121:255}[a.componentType]:1,r=new Float32Array(a.count*w);for(let e=0;e<a.count;e++){const q=new T(bin.buffer.slice(bin.byteOffset+o+e*s,bin.byteOffset+o+e*s+w*T.BYTES_PER_ELEMENT));for(let c=0;c<w;c++)r[e*w+c]=q[c]/k}return r};
/** Берёт скелет и движения из файла KayKit и отдаёт кости с новыми длинами и подогнанные движения. */
export const rig=glb=>{const {json}=glb,bones=[],scale={},rest={};
 const walk=(i,parent)=>{const n=json.nodes[i];if(!keep(n.name))return;const t=n.translation||[0,0,0],k=longer(n.name),s=[].concat(k).length===3?k:[k,k,k],id=bones.length,T=t.map((v,e)=>v*s[e]);if(/upperleg/.test(n.name))T[0]=Math.sign(t[0])*.155;scale[n.name]=s;rest[n.name]=[t,T];bones.push({name:n.name,parent,t:T,r:n.rotation||[0,0,0,1]});for(const c of n.children||[])walk(c,id)};
 walk(json.nodes.findIndex(n=>n.name==='root'),-1);
 const clips=json.animations.map(a=>({name:a.name,tracks:a.channels.filter(c=>keep(json.nodes[c.target.node].name)&&c.target.path!=='scale').map(c=>{const name=json.nodes[c.target.node].name,s=a.samplers[c.sampler],time=values(glb,s.input);let v=values(glb,s.output);if(c.target.path==='translation'){const [o,t]=rest[name],k=scale[name];v=v.map((q,e)=>t[e%3]+(q-o[e%3])*k[e%3])}return {name,path:c.target.path,time,v,mode:s.interpolation||'LINEAR'}})
  // Дорожки, которые повторяют исходное положение кости, ничего не двигают, поэтому их не пишем.
  .filter(t=>{const b=bones.find(b=>b.name===t.name),r=t.path==='rotation'?b.r:b.t,w=r.length;return !t.v.every((q,e)=>Math.abs(q-r[e%w])<1e-5)})}));
 apron(bones,clips);return {bones,clips}};
/** Косточки подола. Бедро не может само поднять фартук: он висит далеко от сустава. Поэтому подол вращается у ремня и ложится на бёдра, когда гном садится. */
const HEM=[.12,.88,.115],turn=([x,y,z,w],[a,b,c])=>{const t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];return [a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]]};
const apron=(bones,clips)=>{const hips=bones.findIndex(b=>b.name==='hips'),H=bones[hips].t[1];
 for(const [side,s] of [['l',1],['r',-1]]){const name='apron.'+side,leg='upperleg.'+side;bones.push({name,parent:hips,t:[s*HEM[0],HEM[1]-H,HEM[2]],r:[0,0,0,1]});
  for(const c of clips){const t=c.tracks.find(t=>t.name===leg&&t.path==='rotation');if(!t)continue;const v=[];for(let i=0;i<t.time.length;i++){const d=turn(t.v.subarray(i*4,i*4+4),[0,1,0]),lift=Math.atan2(d[2],-d[1])*180/Math.PI,a=-Math.max(lift*.3,Math.min(80,lift*1.05))*Math.PI/360,b=Math.max(-.35,Math.min(.35,d[0]*.35))/2*Math.max(0,Math.cos(a*2));v.push(Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),Math.cos(a)*Math.sin(b),Math.cos(a)*Math.cos(b))}c.tracks.push({name,path:'rotation',time:t.time,v:Float32Array.from(v),mode:'LINEAR'})}}};
export const fromAssets=file=>{const w={};new Function('window',fs.readFileSync(file,'utf8'))(w);return rig(readGlb(Buffer.from(w.ASSETS.barbarian,'base64')))};
const mul=(a,b)=>{const r=Array(16).fill(0);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r};
const mat=({r:[x,y,z,w],t})=>[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,...t,1];
export const worlds=bones=>{const W=[];bones.forEach((b,i)=>W[i]=b.parent<0?mat(b):mul(W[b.parent],mat(b)));return W};
export const inverse=m=>{const r=[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0],t=[m[12],m[13],m[14]];return [...r,-(r[0]*t[0]+r[4]*t[1]+r[8]*t[2]),-(r[1]*t[0]+r[5]*t[1]+r[9]*t[2]),-(r[2]*t[0]+r[6]*t[1]+r[10]*t[2]),1]};
