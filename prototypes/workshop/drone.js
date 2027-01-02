// Квадрокоптер человека. Он похож на ската: низкий корпус с чёрной маской, как лицо у роботов, переходит в крыло, которое обтекает четыре винта в кольцах. Сзади два киля и полоса света, снизу полозья и камера на подвесе. Нос смотрит вдоль Z.
// Ноль стоит в середине корпуса. userData.live двигает винты, камеру и огни.
import * as THREE from 'three';import {V,loft,solid,plate,turn,put,slab,rounded,pill} from './robot-parts.js';import {mesh,box,join} from './robot-props.js';import {front} from './robot-form.js';import {assemble} from './robot-steel.js';import {materials} from './robot-look.js';import {shadow} from './city-light.js';
const {PI,sin,cos,min,max,sqrt,abs,atan2}=Math,BOTH=[1,-1],UPWARD=.5,DOWNWARD=0;
/** Середина винта, радиус кольца и высота полозьев. */
const ROTOR={x:.43,y:.05,z:.41,r:.285},LEG=.215;
/** Насколько полозья ниже середины корпуса. На такой высоте дрон стоит на площадке. */
export const FEET=LEG;
/** Тело лежит вдоль Z. Строка: [место по длине, половина ширины, вниз, вверх]. n — угловатость, chamfer — срез углов, lift — насколько тело приподнято. */
const along=(rows,{n,chamfer=0,lift=0})=>loft(rows.map(([z,w,d,u])=>[z,w,d,u,-lift,n,0,chamfer])),lay=g=>g.rotateX(PI/2),mirror=p=>p.map(([x,y,r])=>[-x,y,r]),sides=pts=>[pts,mirror(pts)];
/** Лист обшивки на теле body: рисунок [вбок, вдоль], если смотреть сверху или снизу. */
const skinned=(body,view,pts,{r=.008,...o}={})=>lay(plate(body.from(view),r?rounded(pts,r):pts,{rings:9,up:.006,bevel:.003,...o}));
// ─── Крыло ───
/** Насколько крыло заходит под кольца винтов и где его концы. */
const HUG=ROTOR.r+.006,TIP=.474;
/** Половина ширины крыла в месте z: оно повторяет дуги колец, а к носу и хвосту сужается. */
const span=z=>{const q=abs(abs(z)-ROTOR.z),arc=q<HUG?ROTOR.x-sqrt(HUG*HUG-q*q):TIP,end=z>.24?.02+.13*sqrt(max(0,1-((z-.24)/.2)**2)):TIP;return min(TIP,arc,end)};
const WING=along([-.5,-.46,-.41,-.36,-.3,-.25,-.21,-.18,-.158,-.14,-.127,-.118,-.1,-.05,0,.05,.1,.118,.127,.14,.158,.18,.21,.25,.29,.33,.37,.4,.42,.435].map(z=>[z,span(z),.026,.032]),{n:2.1,lift:.008});
/** Край крыла у переднего кольца на расстоянии x от середины, если отступить от кольца на gap. */
const hem=(x,gap)=>ROTOR.z-sqrt(max(0,(HUG+gap)**2-(x-ROTOR.x)**2));
/** Кусок крыла между x0 и x1: спереди и сзади он повторяет дуги колец. */
const slice=(x0,x1,gap)=>{const n=10,xs=Array.from({length:n+1},(_,i)=>x0+(x1-x0)*i/n);return [...xs.map(x=>[x,-hem(x,gap)]),...xs.reverse().map(x=>[x,hem(x,gap)])]};
const wing=()=>({dark:[lay(solid(WING,{seg:56,rows:56,cap:.004}))],
 // Сверху на каждом крыле белый щит и синий конец, между ними светящийся шов. Снизу серый щит.
 shell:sides(slice(.176,.318,.036)).map(p=>skinned(WING,UPWARD,p,{r:0,up:.007})),paint:sides(slice(.338,.462,.03)).map(p=>skinned(WING,UPWARD,p,{r:0,up:.007})),line:sides(slice(.324,.3315,.036)).map(p=>skinned(WING,UPWARD,p,{r:0,up:.004,bevel:.001})),hull:sides(slice(.158,.45,.036)).map(p=>skinned(WING,DOWNWARD,p,{r:0,up:.005})),
 // На щите прорезь с сеткой и болты.
 comb:sides([[.172,-.118],[.236,-.088],[.236,.03],[.172,.03]]).map(p=>skinned(WING,UPWARD,p,{up:.0078,bevel:.0006})),rail:sides([[.168,-.124],[.24,-.092],[.24,.034],[.168,.034]]).map(p=>skinned(WING,UPWARD,p,{up:.0073,bevel:.001})),
 gun:BOTH.flatMap(k=>[[.18,.15],[.18,-.17],[.3,.075],[.3,-.075]].map(([x,z])=>stud(WING,[k*x,z],.007))),
 // Конец крыла светится: слева и справа одинаково, как фонари на улице.
 glow:BOTH.map(k=>box(.006,.007,.1,.002,[k*(TIP+.001),.008,0]))});
/** Маленькая заклёпка. Их много, поэтому она проще болтов на роботах. */
const rivet=()=>turn([[0,0],[.0058,0],[.0042,.0036],[0,.0036]],{seg:12,round:.0006});
/** Заклёпка на листе обшивки. */
const stud=(body,at,up)=>{const {p,n}=body.from(UPWARD)(at);return lay(put(rivet(),p.addScaledVector(n,up).toArray(),n.toArray()))};
// ─── Корпус ───
const BODY=along([[-.505,.082,.026,.034],[-.47,.098,.04,.054],[-.36,.124,.056,.082],[-.18,.138,.066,.104],[.02,.134,.068,.112],[.18,.122,.064,.104],[.31,.104,.056,.084],[.42,.088,.05,.064],[.5,.073,.042,.05],[.545,.06,.034,.04],[.575,.046,.026,.031],[.59,.034,.019,.023]],{n:3.1,chamfer:.3});
/** Обхват носа. По нему маска заворачивает за бока. */
const GIRTH=.5,around=BODY.wrap(UPWARD,GIRTH),mask=(pts,{r=.012,...o}={})=>lay(plate(around,rounded(pts,r),{rings:10,...o})),
 /** Рисунок маски: сверху она клином заходит на лоб, а впереди закрывает почти весь нос. */
 VISOR=[[-.158,.318],[-.06,.305,.03],[0,.268,.02],[.06,.305,.03],[.158,.318],[.17,.4,.03],[.125,.52,.04],[.06,.572,.02],[-.06,.572,.02],[-.125,.52,.04],[-.17,.4,.03]];
const hullParts=()=>{const back=[[.056,-.36,.01],[.112,-.345,.02],[.126,-.16,.05],[.12,.03,.05],[.056,.072,.01]],brow=[[.008,.1,.006],[.118,.052,.014],[.11,.2,.03],[.1,.288,.012],[.062,.276,.02],[.008,.238,.006]];
 return {dark:[lay(solid(BODY,{seg:56,rows:30,cap:.014})),...BOTH.flatMap(k=>[0,1,2].map(i=>skinned(BODY,UPWARD,pill(k*.073,-.315+i*.022,.03,.007),{r:0,up:.0118,bevel:.0006,rings:3})))],shell:[...sides(back).map(p=>skinned(BODY,UPWARD,p,{r:.01,up:.011,bevel:.005})),...sides(brow).map(p=>skinned(BODY,UPWARD,p,{up:.011,bevel:.005}))],glass:[mask(VISOR,{up:.0095,bevel:.004})],rail:[skinned(BODY,UPWARD,[[-.049,-.35],[.049,-.35],[.049,.052],[-.049,.052]],{up:.0085,bevel:.002})],
  // Посередине спины лежит батарея в углепластике: сетка для воздуха и четыре деления заряда.
  carbon:[skinned(BODY,UPWARD,[[-.07,-.49],[.07,-.49],[.088,-.382],[-.088,-.382]],{r:.012,up:.007}),skinned(BODY,UPWARD,[[-.045,-.346],[.045,-.346],[.045,.048],[-.045,.048]],{up:.0105,bevel:.0015})],comb:[skinned(BODY,UPWARD,[[-.032,-.33],[.032,-.33],[.032,-.17],[-.032,-.17]],{r:.006,up:.0112,bevel:.0004}),...sides([[.066,.118],[.104,.1],[.1,.172],[.066,.19]]).map(p=>skinned(BODY,UPWARD,p,{r:.006,up:.0118,bevel:.0004}))],
  line:[...[0,1,2,3].map(i=>skinned(BODY,UPWARD,pill(0,-.13+i*.03,.05,.011),{r:0,up:.0114,bevel:.0008,rings:3})),mask([[-.15,.3035],[-.06,.2885,.03],[0,.252,.02],[.06,.2885,.03],[.15,.3035],[.151,.309],[.06,.295,.03],[0,.259,.02],[-.06,.295,.03],[-.151,.309]],{r:.002,up:.0095,bevel:.001,rings:3}),
   // Глаза за стеклом маски: узкие и скошенные, как фары. Под ними две маленькие камеры, которыми дрон видит дорогу.
   ...sides([[.03,.512],[.052,.512],[.108,.452],[.116,.424],[.108,.428],[.094,.448],[.046,.499]]).map(p=>mask(p,{r:.003,up:.0105,bevel:.001,rings:3}))],
  metal:BOTH.map(k=>{const {p,n}=around([k*.034,.537]);return lay(put(turn([[0,0],[.0082,0],[.0082,.0028],[.0056,.0028],[.0048,.0008],[0,.0008]],{seg:30,round:.0006}),p.addScaledVector(n,.0092).toArray(),n.toArray()))}),
  // Синий клин над маской повторяет накладки на плечах роботов.
  paint:[skinned(BODY,UPWARD,[[-.046,.078],[0,.06],[.046,.078],[.0045,.1],[.0045,.235],[-.0045,.235],[-.0045,.1]],{r:.004,up:.0112}),...sides([[.0865,-.33],[.104,-.322],[.1165,-.16],[.1105,.02],[.098,.03],[.103,-.16]]).map(p=>skinned(BODY,UPWARD,p,{r:.005,up:.0125,bevel:.0012}))],
  gun:BOTH.flatMap(k=>[[.066,.055],[.066,-.345],[.1,.265],[.04,.04],[.04,-.337]].map(at=>stud(BODY,[k*at[0],at[1]],at[0]<.05?.0102:.0108)))}};
/** Хвост срезан ровно. Сзади дрон видно чаще всего, поэтому там чёрная панель с широкой полосой света и решёткой под ней. */
const tail=()=>{const z=-.5135,w=k=>.071-.008*k;return {dark:[front(rounded([[-.076,-.021],[.076,-.021],[.068,.028],[-.068,.028]],.01),.008,z-.004,{bevel:.002})],rail:[front(rounded([[-.079,-.024],[.079,-.024],[.0705,.031],[-.0705,.031]],.012),.005,z-.001,{bevel:.0015})],
 line:[box(2*w(.5),.0055,.004,.0015,[0,.012,z-.009]),...BOTH.map(k=>box(.0055,.02,.004,.0015,[k*w(.5),.0045,z-.009]))],gun:[0,1,2].map(i=>box(.1,.0026,.004,.001,[0,-.0005-i*.0062,z-.0085]))}};
/** Кили: наклонены наружу, верх синий, сзади по краю идёт свет. */
const fins=()=>{const lean=(g,k)=>g.rotateZ(-k*.42).translate(k*.088,.048,-.4),cutout=(pts,w,out=0)=>k=>lean(slab(rounded(pts,.006,4),w,{bevel:min(.003,w*.3)}).translate(k*out,0,0),k),body=cutout([[-.07,-.02],[.085,-.02],[.03,.07],[-.062,.07]],.013),top=cutout([[-.0635,.076],[.0265,.076],[-.006,.13],[-.07,.13]],.013),edge=cutout([[-.0755,-.01],[-.0715,-.01],[-.0735,.126],[-.0775,.126]],.007);return {shell:BOTH.map(body),paint:BOTH.map(top),line:BOTH.map(edge),dark:BOTH.map(cutout([[-.064,.06],[.03,.06],[.022,.086],[-.066,.086]],.008))}};
/** Полозья: гнутые трубки под корпусом с резиновыми накладками, где они касаются площадки. Снизу ещё крышка и посадочный огонь. */
const belly=()=>{const o={gun:[],rubber:[],metal:[],shell:[]},low=-LEG+.012;for(const k of BOTH){const path=new THREE.CatmullRomCurve3([[.1,-.04,.215],[.17,-.1,.262],[.222,-.175,.262],[.236,low,.2],[.238,low,.1],[.238,low,-.1],[.236,low,-.2],[.222,-.175,-.262],[.17,-.1,-.262],[.1,-.04,-.215]].map(([x,y,z])=>V(k*x,y,z)),false,'centripetal');o.gun.push(new THREE.TubeGeometry(path,90,.0082,10));
  for(const q of BOTH){o.rubber.push(new THREE.CapsuleGeometry(.0115,.1,4,12).rotateX(PI/2).translate(k*.238,low,q*.12));o.metal.push(put(turn([[0,0],[.02,0],[.0165,.02],[.0105,.026],[0,.026]],{seg:24}),[k*.108,-.048,q*.219],[k*.72,-.66,q*.5]))}}
 o.dark=[skinned(BODY,DOWNWARD,[[-.07,-.34],[.07,-.34],[.078,.1],[-.078,.1]],{up:.008})];o.comb=[skinned(BODY,DOWNWARD,[[-.05,-.3],[.05,-.3],[.05,-.16],[-.05,-.16]],{up:.0088,bevel:.0005})];const at=[0,-.0755,-.04],down=[0,-1,0];o.rail=[put(turn([[.026,0],[.038,0],[.036,.007],[.028,.007]],{seg:44}),at,down)];o.glow=[put(turn([[0,0],[.025,0],[.024,.004],[0,.0045]],{seg:40}),at,down)];return o};
// ─── Винты ───
const STEPS=14;
/** Часть кольца: профиль [радиус, высота], который обошёл ось на угол long вокруг направления mid. */
const arc=(profile,mid,long)=>new THREE.LatheGeometry(profile.map(q=>new THREE.Vector2(...q)),max(2,Math.ceil(long*STEPS)),mid-long/2,long);
/** Лопатка или лопасть: полоса от r0 до r1 вдоль X. wide(t): ширина, twist(t): наклон, sweep(t): поворот вокруг оси. */
const blade=(r0,r1,thick,wide,twist,sweep)=>{const g=new THREE.BoxGeometry(1,thick,1,14,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=p.getX(i)+.5,r=r0+(r1-r0)*t,w=p.getZ(i)*wide(t),a=twist(t),y=p.getY(i)*cos(a)+w*sin(a),z=w*cos(a)-p.getY(i)*sin(a),q=sweep(t);p.setXYZ(i,r*cos(q)+z*sin(q),y,z*cos(q)-r*sin(q))}g.computeVertexNormals();return g};
const ducts=()=>{const o={shell:[],metal:[],disc:[],gun:[],glow:[],dark:[],paint:[],rail:[],line:[],carbon:[]},R=ROTOR.r;for(const a of BOTH)for(const b of BOTH){const x=a*ROTOR.x,y=ROTOR.y,z=b*ROTOR.z,out=atan2(a,b),to=g=>g.translate(x,y,z),ring=(p,seg=80)=>to(turn(p,{seg})),part=(p,mid,long)=>to(arc(p,mid,long));
  // Кольцо: белая губа сверху, тёмная юбка снизу и светящийся шов между ними.
  const lip=d=>[[R-.02,.004],[R+.012+d,.004],[R+.0135+d,.021],[R+.006+d,.037+d],[R-.006,.043+d],[R-.016-d,.037+d],[R-.021-d,.021],[R-.02-d,.004]];o.shell.push(ring(lip(0)));o.line.push(ring([[R-.006,-.0025],[R+.0098,-.0025],[R+.0098,.0035],[R-.006,.0035]]));
  o.dark.push(ring([[R-.015,-.05],[R-.004,-.054],[R+.006,-.04],[R+.0105,-.003],[R-.02,-.003],[R-.015,-.05]]));o.rail.push(ring([[R-.0165,-.057],[R-.003,-.059],[R-.001,-.052],[R-.0155,-.0495]]));
  for(const q of [-1.15,1.15,2.3,-2.3])o.dark.push(part(lip(.0007),out+q,.011));
  // Снаружи синий щит, как наплечник у робота. На нём огонь: впереди тёплый белый, сзади голубой. Красных нет, потому что красный в цехе значит сбой.
  o.paint.push(part([[R-.002,-.05],[R+.0115,-.042],[R+.0185,-.012],[R+.0195,.012],[R+.0165,.027],[R+.006,.0405],[R-.002,.044]],out,1.5));for(const q of [-.765,.765])o.rail.push(part([[R-.002,-.0505],[R+.012,-.0425],[R+.019,-.012],[R+.02,.012],[R+.017,.0275],[R+.006,.041],[R-.002,.0445]],out+q,.03));(b>0?o.glow:o.line).push(part([[R+.017,-.006],[R+.0212,-.006],[R+.0212,.006],[R+.017,.006]],b>0?a*.45:PI-a*.45,.5));for(const q of [.62,.5])o.gun.push(to(put(rivet(),[sin(out+q*a*b)*(R+.019),.004,cos(out+q*a*b)*(R+.019)],[sin(out+q*a*b),0,cos(out+q*a*b)])));
  // Мотор держат главная балка от корпуса и шесть изогнутых лопаток.
  o.gun.push(ring([[0,-.07],[.026,-.07],[.041,-.052],[.044,-.018],[.036,-.006],[0,-.006]],40));o.rail.push(ring([[.0425,-.044],[.0465,-.043],[.0465,-.034],[.043,-.033]],40));o.line.push(ring([[.0437,-.029],[.0455,-.029],[.0455,-.0255],[.0437,-.0255]],40));o.disc.push(ring([[0,-.0765],[.019,-.0765],[.0225,-.07],[0,-.07]],30));
  const home=out+PI;for(let k=1;k<6;k++)o.dark.push(to(blade(.04,R-.014,.0035,t=>.03-.012*t,()=>PI/2-.3,t=>-.42*a*b*t*t).rotateY(home+k*PI/3-PI/2).translate(0,-.036,0)));
  const beam=loft([[.03,.017,.014,.012,0,3.4,0,.3],[.12,.02,.0125,.011,0,3.4,0,.3],[R-.012,.03,.0165,.0145,0,3.4,0,.3]]),dir=[sin(home),0,cos(home)];o.shell.push(to(put(solid(beam,{seg:28,rows:10,cap:.003}),[0,-.032,0],dir)));o.line.push(to(box(.0035,.003,.15,.001,[0,-.0195,.13]).rotateY(home)));
  // Колпак винта: сталь и синий диск, как на шарнирах робота.
  o.metal.push(ring([[.0,-.004],[.03,-.004],[.031,.006],[.025,.018],[0,.018]],36));o.disc.push(ring([[0,.018],[.019,.018],[.016,.0245],[0,.026]],32))}return o};
/** Пять лопастей, загнутых назад, как у тихого вентилятора. */
const blades=way=>join(Array.from({length:5},(_,k)=>blade(.024,ROTOR.r-.024,.0042,t=>.03+.062*t-.058*t*t,t=>(.62-.42*t)*way,t=>.62*t*t*way).rotateY(k*2*PI/5)));
/** Быстрый винт глаз не различает, поэтому вместо мелькающих лопастей виден прозрачный круг. У края он чуть голубее. По кругу медленно бегут пять размытых следов от лопастей: по ним видно, что винт вращается. */
const blur=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{on:{value:0},tone:{value:new THREE.Color('#8fa0b4')}},vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float on;uniform vec3 tone;varying vec2 p;void main(){float r=length(p),a=fract(atan(p.y,p.x)*.795775-.5*r*r),trail=smoothstep(0.,.75,a)*(1.-smoothstep(.9,1.,a));gl_FragColor=vec4(mix(mix(tone,vec3(.13,.17,.23),trail),vec3(.35,.8,1.),.5*smoothstep(.8,.97,r)),on*(.12+.14*smoothstep(.55,.95,r)+.5*trail)*smoothstep(1.,.985,r)*smoothstep(.1,.16,r));}'});
/** С какой скоростью бегут следы по кругу, радиан в секунду. Настоящая скорость винта на экране только мелькала бы. */
const TRAIL=5;
// ─── Камера ───
/** Камера висит под носом в вилке. Ноль в оси, вокруг которой она наклоняется. */
const EYE=[0,-.105,.3],lens=()=>({shell:[turn([[0,-.05],[.03,-.046],[.048,-.022],[.05,.012],[.04,.04],[0,.046]],{seg:40,round:.008}).rotateX(PI/2)],dark:[turn([[0,.04],[.036,.04],[.037,.062],[.032,.066],[.027,.06],[0,.06]],{seg:40}).rotateX(PI/2)],glass:[new THREE.SphereGeometry(.03,28,14,0,2*PI,0,1).rotateX(PI/2).translate(0,0,.044)],line:[turn([[.037,.05],[.0395,.05],[.0395,.055],[.037,.055]],{seg:40,round:.001}).rotateX(PI/2)]});
const yoke=()=>({gun:[...BOTH.map(k=>slab(rounded([[-.018,-.018],[.018,-.018],[.016,.07],[-.016,.07]],.012,4),.012,{bevel:.003}).translate(k*.06+EYE[0],EYE[1],EYE[2])),box(.135,.014,.034,.005,[0,EYE[1]+.07,EYE[2]])],metal:[turn([[0,0],[.026,0],[.026,.03],[0,.03]],{seg:28}).translate(0,EYE[1]+.07,EYE[2])],disc:BOTH.map(k=>put(turn([[0,0],[.014,0],[.013,.005],[0,.005]],{seg:24}),[k*.066,EYE[1],EYE[2]],[k,0,0]))});
/** Краски как у роботов, но белая чуть темнее: на солнце обычная белая сливается со своим бликом. */
const outside=look=>{const m=materials(look.finish,look.color);m.shell=m.shell.clone();m.shell.color.multiplyScalar(.62);m.shell.clearcoat*=.5;return m};
/** Крупные детали. Тень складывается только из них, мелочь в ней не видна. */
const BULK=['dark','shell','gun'];
/** Готовый дрон. look: отделка и цвет, как у роботов. */
export const drone=look=>{const g=new THREE.Group(),skins=outside(look),parts=()=>{const o={};for(const list of [wing(),hullParts(),tail(),fins(),belly(),ducts(),yoke()])for(const [k,l] of Object.entries(list))(o[k]??=[]).push(...l);return o},body=assemble('drone body',parts,skins),eye=assemble('drone eye',lens,skins),rotors=[];eye.position.set(...EYE);
 const fans=new Map(BOTH.map(way=>[way,blades(way)])),disc=new THREE.CircleGeometry(ROTOR.r-.018,48).rotateX(-PI/2),haze=blur.clone();for(const a of BOTH)for(const b of BOTH){const o=mesh(fans.get(a*b),skins.dark),q=new THREE.Mesh(disc,haze);o.position.set(a*ROTOR.x,ROTOR.y+.006,b*ROTOR.z);q.position.copy(o.position);q.renderOrder=4;q.scale.z=a*b;rotors.push([o,a*b,q]);g.add(o,q)}g.add(body,eye);
 // Тень падает на землю, как от домов и деревьев.
 const dark=new THREE.Mesh(join(body.children.filter(o=>BULK.some(k=>o.material===skins[k])).map(o=>{const q=o.geometry.clone();for(const k of Object.keys(q.attributes))if(k!=='position')q.deleteAttribute(k);return q})),shadow);dark.renderOrder=-1;dark.frustumCulled=false;g.add(dark);
 const own=[['line',1.5],['glow',2.4]].map(([k,v])=>[skins[k],v]);let angle=0,drift=0;
 g.userData={eye,shade:dark,
  /** spin: скорость винтов от 0 до 1, tilt: наклон камеры, glow: яркость огней. */
  live:(dt,{spin,tilt=0,glow=1})=>{angle+=dt*(2+26*spin)*min(1,spin*6);drift+=dt*TRAIL*spin;for(const [o,way,q] of rotors){o.rotation.y=angle*way;q.rotation.y=drift*way;o.visible=spin<.72}haze.uniforms.on.value=min(1,Math.max(0,(spin-.35)/.4));eye.rotation.x=tilt;for(const [m,v] of own)m.emissiveIntensity=v*glow},
  dress:next=>{const fresh=outside(next);for(const part of [body,eye])for(const o of part.children)for(const k in skins)if(o.material===skins[k]){if(k!=='line'&&k!=='glow')o.material=fresh[k];break}for(const k in fresh)if(k!=='line'&&k!=='glow')skins[k]=fresh[k];for(const [o] of rotors)o.material=skins.dark}};return g};
