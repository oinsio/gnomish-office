// Лента роботов: тёмное стекло в белых бортах, над которым кубы парят. Её держат гнутые опоры, как у столов, а над проходом она поднимается горкой.
// Путь ленты считает track.js. Сама лента неподвижна и не мерцает: вместе с кубом по краям едет только свет.
import * as THREE from 'three';import {slab,rounded,put} from './robot-parts.js';import {BELT,DESK} from './robot-pose.js';import {box} from './robot-props.js';import {light,assemble,repeat,TEAL} from './robot-steel.js';import {pedestal,sheet,inset,sweep,front} from './robot-form.js';
const {PI,sin,cos,max,min,abs,round}=Math,BOTH=[1,-1],{half,low:T,hover}=BELT,V=(...a)=>new THREE.Vector3(...a),BLUE='#35e0ff';
/** Зелёный свет кольца сканера. Им же светится куб, который прошёл проверку. */
export const OK='#3dff7c';
/** Насколько днище ниже стекла. */
const KEEL=.17;
// ─── Свет по краям ───
/** Карта света вдоль ленты: сколько в ней точек и как далеко от куба светится край. */
const DOTS=1024,NEAR=.5;
/** Края горят ровно, а рядом с кубом становятся ярче и берут его цвет. Где какой свет, записано в карте: её точки идут вдоль пути длиной long, поэтому кубов может быть сколько угодно. */
const glowing=long=>{const map=new THREE.DataTexture(new Float32Array(DOTS*4),DOTS,1,THREE.RGBAFormat,THREE.FloatType),d=map.image.data,c=new THREE.Color();map.needsUpdate=true;
 /** cubes: [место на ленте, яркость, цвет]. */
 const set=cubes=>{d.fill(0);for(const [s,k,color] of cubes){const rgb=[...c.set(color).toArray(),1],at=s/long*DOTS,far=3*NEAR/long*DOTS;for(let i=Math.max(0,Math.floor(at-far));i<=Math.min(DOTS-1,at+far);i++){const q=(((i+.5)/DOTS)*long-s)/NEAR,w=k*Math.exp(-q*q);for(let j=0;j<4;j++)d[i*4+j]+=w*rgb[j]}}map.needsUpdate=true};
 const edging=k=>{const m=light(BLUE,k);m.onBeforeCompile=s=>{Object.assign(s.uniforms,{lit:{value:map}});s.vertexShader='varying float way;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nway=uv.x;');s.fragmentShader='uniform sampler2D lit;varying float way;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`float at=way*${(DOTS/long).toFixed(5)}-.5;int i=int(floor(at));vec4 near=mix(texelFetch(lit,ivec2(clamp(i,0,${DOTS-1}),0),0),texelFetch(lit,ivec2(clamp(i+1,0,${DOTS-1}),0),0),fract(at));totalEmissiveRadiance=mix(totalEmissiveRadiance,near.rgb/max(near.a,1e-4)*2.2,min(near.a,1.));`)};m.customProgramCacheKey=()=>'edge'+long.toFixed(3);return m};return {set,edging}};
// ─── Сечение ───
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],flip=(k,o)=>o.map(([x,y])=>[k*x,y]);
/** Борт похож на крыло: сверху округлый, снизу подрезанный. */
const RAIL=rounded([[.298,-.07],[.298,.002],[.312,.014],[half,.0],[half+.004,-.03],[.322,-.078]],.012,3),HULL=rounded([[-.316,-.06],[-.3,-.088],[-.17,-.15],[-.09,-KEEL],[.09,-KEEL],[.17,-.15],[.3,-.088],[.316,-.06]],.03,3);
/** Место пути: точка, направления вдоль t, вбок r и вверх u, путь от начала s. */
const places=({dots,step})=>{const p=dots.map(d=>V(...d));return p.map((q,i)=>{const t=(p[i+1]??q).clone().sub(p[i-1]??q).normalize(),r=V(-t.z,0,t.x).normalize();return {p:q,t,r,u:r.clone().cross(t),s:i*step}})};
const basis=({p,t,r,u},y=p.y)=>new THREE.Matrix4().makeBasis(t,u,r).setPosition(p.x,y,p.z),upright=q=>{const t=V(q.r.z,0,-q.r.x);return basis({p:q.p,t,r:q.r,u:V(0,1,0)},0)};
// ─── Опоры ───
const PYLON=()=>({...pedestal({base:[.15,.21],waist:[.045,.075],top:[.13,.25],mid:.46,open:36,ribs:0,y1:T-KEEL+.012})});
/** Под горкой опоры высокие и узкие, как лопасти. Между ними проходят роботы. */
const SADDLE=.24,mast=(under,at,led)=>{const low=min(...under.map(q=>q.p.y))-KEEL,foot=low-.05,g=new THREE.Group(),post=assemble(null,()=>pedestal({base:[.19,.3],waist:[.065,.11],top:[.13,.26],mid:.34,open:34,ribs:0,y1:foot}),{led});
 // Лента здесь уже наклонена, а верх опоры ровный. Между ними лежит седло, верх которого повторяет наклон, и хомут вокруг днища.
 const seat=[[-.16,foot-.02],[.16,foot-.02],...under.map(q=>[q.p.z-at.z,q.p.y-KEEL+.03]).reverse()];post.add(...assemble(null,()=>({hull:[front(seat,.3,-.15,{bevel:.01})]})).children);post.applyMatrix4(upright({p:at,r:V(-1,0,0)}));
 g.add(post,...assemble(null,()=>({iron:[sweep(under,HULL.map(([x,y])=>[x*1.05,y<-.07?y*1.09:y-.014]))]})).children);return g};
/** Кольцо на днище: по ним видно, что лента собрана из секций. */
const COLLAR=()=>({hull:[sweep([{p:V(-.03,0,0),r:V(0,0,1),u:V(0,1,0),s:0},{p:V(.03,0,0),r:V(0,0,1),u:V(0,1,0),s:0}],HULL.map(([x,y])=>[x*1.03,y<-.07?y*1.06:y-.012]))]});
/** Округлый нос на конце ленты. */
const NOSE=()=>{const o=d=>[[-.01,-half],[.19+d,-half,.19],[.19+d,half,.19],[-.01,half]];return {white:[sheet(o(0),.08,T+.012,{r:.002,bevel:.014})],led:[sheet(inset(o(0),.01),.008,T-.07,{r:.002,bevel:.002})],iron:[sheet(inset(o(-.02),.03),.05,T-.074,{r:.002,bevel:.014})]}};
/** Собирает ленту по её пути. gates: места колец на пути. Ярче становятся края рядом с кубами, это делает live(кубы). */
export const beltway=(way,gates=[])=>{const g=new THREE.Group(),all=places(way),last=all.at(-1),turns=i=>!all[i-1]||!all[i+1]||all[i-1].t.angleTo(all[i].t)>1e-3||all[i].t.angleTo(all[i+1].t)>1e-3,stops=all.filter((_,i)=>turns(i)),run=(...o)=>o.map(q=>sweep(stops,q)),{set,edging}=glowing(last.s),edge=edging(1.5),under=edging(1.1),spot=s=>all[round(s/way.step)];
 const body=assemble(null,()=>({glass:run(rect(-.278,-.03,.278,-.006)),white:run(...BOTH.map(k=>flip(k,RAIL))),iron:run(HULL),edge:run(...BOTH.map(k=>flip(k,rect(.276,-.02,.3,.0)))),under:run(...BOTH.map(k=>flip(k,rect(.318,-.083,.33,-.074))),rect(-.014,-KEEL-.002,.014,-KEEL+.004))}),{edge,under});for(const o of body.children)if(o.material===edge||o.material===under)o.castShadow=false;g.add(body);
 const level=({p,t})=>abs(p.y-T)<.004&&(abs(t.x)>.9999||abs(t.z)>.9999),each=(gap,from,ok)=>{const l=[];for(let s=from;s<=last.s-from+.01;s+=gap)if(ok(spot(s)))l.push(spot(s));return l},clear=q=>level(q)&&!gates.some(s=>abs(s-q.s)<.8),led=light(BLUE,1);
 g.add(repeat('pylon',PYLON,each(way.gap??2.2,way.first??.55,clear).map(upright),{led}),repeat('collar',COLLAR,each(.55,.275,q=>!gates.some(s=>abs(s-q.s)<.3)).map(q=>basis(q))),repeat('nose',NOSE,[upright({p:all[0].p,r:all[0].r.clone().negate()}),upright(last)],{led}));
 for(const b of way.bridges??[])for(const k of BOTH){const z=(b.from+b.to)/2+k*(b.free+.16),under=all.filter(q=>abs(q.p.x-b.x)<.01&&abs(q.p.z-z)<SADDLE);g.add(mast(under,V(b.x,0,z),led))}
 g.userData.live=set;return g};
// ─── Кольцо сканера ───
/** Середина куба, который парит над лентой. Вокруг неё построено кольцо. Лента проходит сквозь него и его не касается. */
const MID=T+hover+DESK.cube/2,RING=.57,ROTOR=.5;
const across=g=>put(g,[0,MID,0],[1,0,0]),around=(a,r,g)=>g.translate(0,r,0).rotateX(a).translate(0,MID,0);
const gateParts=()=>{const post=pedestal({base:[.2,.27],waist:[.07,.1],top:[.12,.3],mid:.5,open:36,ribs:0,y1:MID-RING-.03}),arc=(a,b,r)=>Array.from({length:15},(_,i)=>{const q=-PI/2+a+(b-a)*i/14;return [r*cos(q),r*sin(q)]});
 return {...post,white:[...post.white,...[0,1,2].map(i=>across(new THREE.TorusGeometry(RING,.034,18,48,2*PI/3-.24).rotateX(-PI/2).scale(1,1.7,1).rotateY(i*2*PI/3+.12-PI/2)))],iron:[...post.iron,across(new THREE.TorusGeometry(RING,.027,14,120).rotateX(-PI/2).scale(1,1.6,1))],hull:[...post.hull,slab(rounded([...arc(-.44,.44,RING+.02),...arc(.36,-.36,RING+.07)],.004,2),.14,{bevel:.014}).rotateY(PI/2).translate(0,MID,0)],
  halo:BOTH.map(k=>across(new THREE.TorusGeometry(RING-.008,.006,8,140).rotateX(-PI/2).translate(0,k*.055,0)))}};
const rotorParts=()=>({iron:[across(new THREE.TorusGeometry(ROTOR,.011,10,120).rotateX(-PI/2).scale(1,2.2,1))],white:[0,1,2].map(i=>around(i*2*PI/3,ROTOR,box(.13,.05,.13,.018,[0,0,0]))),dark:[0,1,2].map(i=>around(i*2*PI/3,ROTOR-.026,box(.06,.012,.09,.004,[0,0,0]))),eye:[0,1,2].map(i=>around(i*2*PI/3,ROTOR-.031,box(.026,.008,.066,.003,[0,0,0])))});
/** Лучи: три луча от излучателей сходятся на кубе и чертят на нём светлую линию. Ниже стекла их нет. */
const rays=()=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateY(PI/2).translate(0,MID,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{on:{value:0},spin:{value:0},t:{value:0},color:{value:new THREE.Color(TEAL)}},vertexShader:`varying vec2 q;void main(){q=vec2(position.z,position.y-${MID.toFixed(4)});gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float on,spin,t;uniform vec3 color;varying vec2 q;void main(){float r=length(q);if(r>${(ROTOR-.034).toFixed(3)}||q.y<-${(hover+DESK.cube/2).toFixed(4)})discard;float a=atan(q.y,q.x),beam=pow(.5+.5*cos(3.*(a-spin)),5.),line=.75+.25*sin(r*130.+t*9.);gl_FragColor=vec4(color*on*line*(.1+1.1*beam*smoothstep(.02,.16,r)+.5*smoothstep(.42,.466,r)),1.);}`}));o.renderOrder=2;return o};
/** Кольцо над лентой между этапами. live(scan, ok, dt): scan включает лучи, ok перекрашивает свет в зелёный. Пока кубов нет, кольцо едва светит и медленно крутится. */
export const gate=()=>{const g=new THREE.Group(),led=light(BLUE,1),halo=light(TEAL,.5),eye=light(TEAL,.5),body=assemble('gate',gateParts,{led,halo}),axis=new THREE.Group(),rotor=assemble('rotor',rotorParts,{eye}),beams=rays(),rest=new THREE.Color(TEAL),good=new THREE.Color(OK);rotor.position.y=-MID;axis.position.y=MID;axis.add(rotor);g.add(body,axis,beams);let a=0,t=0;
 g.userData.live=(scan,ok,dt)=>{t+=dt;a+=dt*(.25+4.2*scan);axis.rotation.x=a;const u=beams.material.uniforms;beams.visible=scan>.01;u.on.value=scan;u.spin.value=PI/2-a;u.t.value=t;for(const c of [halo.emissive,eye.emissive,u.color.value])c.copy(rest).lerp(good,ok);halo.emissiveIntensity=.45+1.1*max(scan*.7,ok);eye.emissiveIntensity=.5+1.6*max(scan,ok*.6)};g.userData.live(0,0,0);return g};
/** Ставит кольцо на место s пути. */
export const stand=(thing,way,s)=>{thing.applyMatrix4(upright(places(way)[round(s/way.step)]));return thing};
/** Прямой отрезок ленты длиной long вдоль X. */
export const segment=long=>beltway({dots:Array.from({length:round(long/.1)+1},(_,i)=>[i*.1-long/2,T,0]),step:.1,gap:long-.6,first:.3});
