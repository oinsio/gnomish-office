// Чем покрыты роботы: краска, сталь, карбон, стекло и свет. Ещё здесь цвета ролей.
import * as THREE from 'three';
const {PI,sin,cos}=Math;
/** Цвет роли. Оранжевого и красного здесь нет: оранжевым цех зовёт человека, а красный читается как ошибка. */
export const ROLES={worker:{name:'Работник',color:'#4364ad'},judge:{name:'Судья',color:'#1d7f5e'},arbiter:{name:'Арбитр',color:'#6446b0'},dog:{name:'Робособака',color:'#4364ad'}};
/** Отделка корпуса. shell — светлая обшивка, own — красить ли её в цвет роли, metal, gun, rail и calf — каркас, барабаны шарниров, кромки и голени. */
export const FINISHES={white:{name:'Белый с цветом',shell:'#dcd9da',metal:'#8a8886',gun:'#65635f',hull:'#9b9895',rail:'#cfcac5',calf:'#b9b8b9'},solid:{name:'Цветной',own:true,metal:'#6c6d73',gun:'#4d4e54',hull:'#85868c',rail:'#aeb0b5',calf:'#8f9197'},graphite:{name:'Графитовый',shell:'#2a2d35',metal:'#54555b',gun:'#393a3f',hull:'#5f6067',rail:'#c9a66a',calf:'#3a3c43'}};
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c},picture=(c,{repeat,color=true}={})=>{const t=new THREE.CanvasTexture(c);if(color)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat)}return t};
// ─── Рисунок материалов ───
/** Окно на груди: за тёмным стеклом видны дорожки и гнёзда трёх линз. */
const inside=()=>canvas(512,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#131820');g.addColorStop(1,'#070a0f');x.fillStyle=g;x.fillRect(0,0,w,h);x.strokeStyle='#8a5a24';x.lineWidth=4;x.lineJoin='round';const way=(...p)=>{x.beginPath();for(const [a,b] of p)x.lineTo(a,b);x.stroke()};
 for(const k of [1,-1]){const X=a=>w/2+k*a;way([X(196),66],[X(196),128],[X(176),148],[X(20),148]);way([X(222),86],[X(222),142],[X(196),166],[X(120),166]);way([X(68),148],[X(68),128])}
 for(const k of [-1,0,1]){const a=w/2+k*136,b=78,r=x.createRadialGradient(a,b,30,a,b,64);r.addColorStop(0,'#ff9d3c30');r.addColorStop(1,'#ff9d3c00');x.fillStyle=r;x.fillRect(a-66,b-66,132,132)}
 x.fillStyle='#8a5a24';for(const k of [1,-1])for(const [a,b] of [[196,66],[222,86],[120,166]]){x.beginPath();x.arc(w/2+k*a,b,6,0,2*PI);x.fill()}
 const c=x.createRadialGradient(w/2,198,4,w/2,198,150);c.addColorStop(0,'#1fb8e050');c.addColorStop(1,'#1fb8e000');x.fillStyle=c;x.fillRect(0,130,w,126)});
const carbon=()=>canvas(64,64,x=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){const up=(i+j)%4<2,g=up?x.createLinearGradient(0,j*16,0,j*16+16):x.createLinearGradient(i*16,0,i*16+16,0);g.addColorStop(0,'#1f2025');g.addColorStop(.5,up?'#5c5f69':'#3a3c44');g.addColorStop(1,'#1f2025');x.fillStyle=g;x.fillRect(i*16,j*16,16,16)}});
/** Соты: тёмные ячейки между светлыми перемычками. */
const comb=()=>canvas(120,208,(x,w,h)=>{x.fillStyle='#8f8a85';x.fillRect(0,0,w,h);const r=h/6;for(let j=-1;j<5;j++)for(let i=-1;i<3;i++){const a=i*w/2*1+(j%2?w/4:0),b=j*r*1.5;for(const X of [a,a+w])hex(x,X,b,r*.84)}});
const hex=(x,a,b,r)=>{const g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,'#050507');g.addColorStop(.8,'#0c0c0f');g.addColorStop(1,'#2b2b2e');x.fillStyle=g;x.beginPath();for(let k=0;k<6;k++)x.lineTo(a+r*sin(k*PI/3),b+r*cos(k*PI/3));x.fill()};
/** Диск, точенный по кругу: светлые и тёмные лучи расходятся от середины, а поверх лежат тонкие кольца от резца. */
const spun=()=>canvas(256,256,(x,w)=>{const g=x.createConicGradient(-.5,w/2,w/2);for(const [a,l] of [[0,60],[.09,92],[.17,60],[.3,74],[.4,56],[.52,62],[.6,100],[.69,60],[.8,76],[.9,56],[1,60]])g.addColorStop(a,`hsl(0 0% ${l}%)`);x.fillStyle=g;x.fillRect(0,0,w,w);
 for(let r=6;r<128;r+=5){x.strokeStyle=r%2?'#ffffff12':'#00000014';x.lineWidth=2;x.beginPath();x.arc(w/2,w/2,r,0,2*PI);x.stroke()}const e=x.createRadialGradient(w/2,w/2,60,w/2,w/2,128);e.addColorStop(0,'#00000000');e.addColorStop(.62,'#00000038');e.addColorStop(1,'#00000060');x.fillStyle=e;x.fillRect(0,0,w,w)});
let shared;const common=()=>shared??={carbon:picture(carbon(),{repeat:42}),comb:(t=>{t.repeat.set(30,17.3);return t})(picture(comb(),{repeat:1})),spun:picture(spun()),inside:picture(inside())};
const cache=new Map(),once=(key,f)=>cache.get(key)??(cache.set(key,f()),cache.get(key));
const P=o=>new THREE.MeshPhysicalMaterial(o);
export const WARM='#ffb968',CYAN='#35e0ff';
/** Все материалы робота. Краски общие, а свет у каждого робота свой: он показывает его состояние. */
export const materials=(finish,color)=>{const f=FINISHES[finish],T=common(),own=f.own,white=finish==='white',paint=()=>P({color,roughness:.42,metalness:own?.15:.3,clearcoat:.35,clearcoatRoughness:.28});
 const light=(c,k)=>new THREE.MeshStandardMaterial({color:'#000000',emissive:c,emissiveIntensity:k,roughness:.4}),steel=(name,roughness,metalness)=>once(name+finish,()=>P({color:f[name],metalness,roughness}));
 return {paint:once('paint'+finish+color,paint),shell:once('shell'+finish+(own?color:''),()=>own?paint():P({color:f.shell,roughness:.42,metalness:white?0:.5,clearcoat:white?.4:.7,clearcoatRoughness:white?.3:.14})),
  metal:steel('metal',.44,.6),gun:steel('gun',.42,.6),hull:steel('hull',.42,.6),rail:steel('rail',.36,.68),calf:steel('calf',.42,.4),dark:once('dark',()=>P({color:'#1b1b1e',metalness:.3,roughness:.6})),rubber:once('rubber',()=>P({color:'#383838',roughness:.82})),gold:once('gold',()=>P({color:'#dfa23a',metalness:1,roughness:.24})),
  carbon:once('carbon',()=>P({map:T.carbon,roughness:.5,metalness:.3,clearcoat:.35,clearcoatRoughness:.35})),comb:once('comb',()=>P({map:T.comb,roughness:.5,metalness:.5})),
  disc:once('disc'+finish+color,()=>P({color:new THREE.Color(color).multiplyScalar(2.2),map:T.spun,metalness:.3,roughness:.36,clearcoat:.4,clearcoatRoughness:.2})),
  glass:once('glass',()=>P({color:'#04050a',roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.02})),bulb:once('bulb',()=>P({color:'#2b221b',emissive:'#ff9a45',emissiveIntensity:.05,roughness:.07,metalness:.5,clearcoat:1,clearcoatRoughness:.03})),
  screen:once('screen',()=>P({color:'#ffffff',map:T.inside,emissive:'#ffffff',emissiveMap:T.inside,emissiveIntensity:.5,roughness:.12,clearcoat:1,clearcoatRoughness:.05})),
  glow:light(WARM,2.3),lamp:light('#ffab45',2.2),eye:P({color:'#081230',emissive:'#3f7dff',emissiveIntensity:EYE,roughness:.22,clearcoat:1}),line:light(CYAN,1.6),arc:light('#2fb4e6',1.15),beacon:light('#ff9a2a',1.6),beaconBase:once('beaconBase',()=>P({color:'#3a3a3e',metalness:.9,roughness:.35}))}};
/** Как ярко светятся глаза. */
export const EYE=.1;
