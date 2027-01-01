// Квадрокоптер человека: белый корпус с синим, как у роботов, четыре винта в кольцах, камера на подвесе и огни. Нос смотрит вдоль Z.
// Ноль стоит в середине корпуса. userData.live двигает винты, камеру и огни.
import * as THREE from 'three';import {loft,solid,plate,band,turn,put,slab,rounded,pill} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box,join} from './robot-props.js';import {front} from './robot-form.js';import {assemble} from './robot-steel.js';import {materials} from './robot-look.js';import {shadow} from './city-light.js';
const {PI,sin,cos,min,hypot}=Math,BOTH=[1,-1],UPWARD=.5;
/** Середина винта, радиус кольца и высота ног. */
const ROTOR={x:.43,y:.05,z:.41,r:.285},LEG=.215;
/** Насколько ноги ниже середины корпуса. На такой высоте дрон стоит на площадке. */
export const FEET=LEG;
// ─── Корпус ───
/** Тело лежит вдоль Z: [место по длине, половина ширины, вниз, вверх, угловатость, срез углов]. */
const BODY=loft([[-.44,.088,.05,.062],[-.41,.104,.06,.074],[-.27,.145,.08,.1],[-.05,.165,.09,.118],[.16,.15,.085,.11],[.31,.118,.068,.085],[.4,.08,.048,.054],[.436,.046,.028,.032],[.452,.012,.008,.01]].map(([z,w,d,u])=>[z,w,d,u,0,3,0,.22])),lay=g=>g.rotateX(PI/2);
const over=BODY.from(UPWARD),mirror=p=>p.map(([x,y,r])=>[-x,y,r]),skinned=(pts,o,r=.014)=>lay(plate(over,rounded(pts,r),{rings:9,...o}));
/** Хвост срезан ровно. На срезе тёмная ниша с полосой света, вокруг неё синий пояс. Сзади дрон видно чаще всего. */
const tail=()=>({paint:[lay(band(BODY,.02,.085,{up:.013,bevel:.005}))],dark:[front(rounded([[-.066,-.03],[.066,-.03],[.072,.012],[.05,.046],[-.05,.046],[-.072,.012]],.01),.01,-.456,{bevel:.003})],line:[box(.1,.011,.006,.002,[0,.006,-.4575])],gun:BOTH.map(k=>put(bolt(.007),[k*.03,.03,-.456],[0,0,-1]))});
const hullParts=()=>{const half=[[.03,-.345],[.098,-.345,.02],[.142,-.14,.06],[.138,.08,.06],[.096,.2],[.03,.235]],nose=[[-.09,.212],[-.03,.247],[.03,.247],[.09,.212],[.0845,.246],[.03,.28],[-.03,.28],[-.0845,.246]],visor=[[-.081,.256],[-.03,.29],[.03,.29],[.081,.256],[.064,.352,.03],[.034,.402],[-.034,.402],[-.064,.352,.03]];
 return {hull:[lay(solid(BODY,{seg:56,rows:30}))],shell:[skinned(half,{up:.014,bevel:.006}),skinned(mirror(half),{up:.014,bevel:.006})],paint:[skinned([[-.022,-.345],[.022,-.345],[.022,.212],[0,.232],[-.022,.212]],{up:.01},.006),skinned(nose,{up:.014,bevel:.004},.006)],glass:[skinned(visor,{up:.013,bevel:.005})],
  dark:BOTH.flatMap(k=>[0,1,2].map(i=>lay(plate(over,pill(k*.085,-.285+i*.028,.056,.011),{up:.0165,bevel:.001})))),
  gun:BOTH.flatMap(k=>[[.062,.19],[.118,-.02],[.108,-.2]].map(([x,y])=>{const {p,n}=over([k*x,y]),b=put(bolt(.0075),p.addScaledVector(n,.013).toArray(),n.toArray());return lay(b)})),
  // Полоса света идёт по борту от носа к хвосту.
  line:BOTH.map(k=>lay(plate(BODY.from(k>0?.25:.75),pill(.012*k,-.02,.44,.011,90),{up:.005,bevel:.001,rings:4})))}};
// ─── Лучи и винты ───
/** Луч идёт от корпуса к винту: белая балка с синим шарниром у корпуса, как на плече робота. */
const arms=()=>{const o={shell:[],metal:[],disc:[],gun:[],rubber:[],glow:[],dark:[],paint:[],rail:[]};for(const a of BOTH)for(const b of BOTH){const from=[a*.115,.012,b*.155],to=[a*ROTOR.x,ROTOR.y-.035,b*ROTOR.z],d=to.map((v,i)=>v-from[i]),l=hypot(...d),at=(g)=>put(g,from,d);
  const beam=loft([[0,.036,.024,.024,0,4,0,.3],[l*.3,.031,.021,.021,0,4,0,.3],[l*.75,.022,.017,.017,0,4,0,.3],[l,.026,.018,.018,0,4,0,.3]]);o.shell.push(at(solid(beam,{seg:32,rows:12,cap:.004})));
  o.metal.push(turn([[0,-.04],[.052,-.04],[.056,-.034],[.056,.034],[.05,.042],[0,.042]],{seg:40}).translate(...from.map((v,i)=>i===1?v+.008:v)));o.disc.push(turn([[0,.041],[.038,.041],[.036,.0475],[0,.0475]],{seg:36}).translate(...from.map((v,i)=>i===1?v+.008:v)));
  // Мотор под винтом и нога под мотором.
  const [x,y,z]=[a*ROTOR.x,ROTOR.y,b*ROTOR.z],m=(p,s=32)=>turn(p,{seg:s}).translate(x,y,z);o.gun.push(m([[0,-.075],[.03,-.075],[.04,-.062],[.042,-.01],[.034,0],[0,0]]));o.rail.push(m([[.0405,-.05],[.0445,-.048],[.0445,-.042],[.0405,-.04]]));
  const foot=[[-.034,-.06],[.03,-.06],[.02,-.13],[.013,-LEG-.02],[-.011,-LEG-.02],[-.014,-.15]].map(([u,v])=>[u*b,v+y-.005]);o.shell.push(slab(rounded(b>0?foot:[...foot].reverse(),.006,4),.022,{bevel:.004}).translate(x,0,z));o.rubber.push(box(.03,.018,.034,.007,[x,-LEG+.009,z]));
  // Огни: впереди тёплые белые, сзади голубые. Красных нет, потому что красный в цехе значит сбой.
  (b>0?o.glow:o.line??=[]).push(box(.03,.014,.008,.003,[x,y-.035,z+b*.0425]));
  // Кольцо вокруг винта, снизу в него утоплена светящаяся нить.
  const R=ROTOR.r;o.shell.push(m([[R-.014,-.026],[R+.004,-.03],[R+.011,-.012],[R+.009,.018],[R-.002,.028],[R-.012,.024],[R-.016,0],[R-.014,-.026]],96));(o.line??=[]).push(m([[R-.008,-.0335],[R+.0005,-.0335],[R+.0005,-.028],[R-.008,-.028]],96));
  for(let k=0;k<3;k++){const t=k*2*PI/3+Math.atan2(a,b)+PI;if(k)o.dark.push(box(.008,.008,R-.04,.002,[0,0,(R+.03)/2]).rotateY(t).translate(x,y-.03,z))}
  // Синяя накладка на внешней стороне кольца.
  o.paint.push(new THREE.CylinderGeometry(R+.0115,R+.0125,.022,28,1,true,Math.atan2(a,b)-.5,1).translate(x,y+.002,z))}return o};
/** Три лопасти с круткой: у втулки они стоят круче, чем на конце. */
const blades=()=>{const parts=[];for(let k=0;k<3;k++){const g=new THREE.BoxGeometry(ROTOR.r-.05,.005,.045,8,1,1).translate((ROTOR.r-.05)/2+.02,0,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),t=(x-.02)/(ROTOR.r-.05),w=(.55+1.1*t-1.25*t*t)*1.1,a=.5-.34*t,z=p.getZ(i)*w,y=p.getY(i);p.setY(i,y*cos(a)+z*sin(a));p.setZ(i,z*cos(a)-y*sin(a))}g.computeVertexNormals();parts.push(g.rotateY(k*2*PI/3))}return join(parts)};
/** Быстрый винт глаз не различает, поэтому вместо мелькающих лопастей виден ровный прозрачный круг. */
const blur=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{on:{value:0},tone:{value:new THREE.Color('#8fa0b4')}},vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float on;uniform vec3 tone;varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(tone,on*(.16+.2*smoothstep(.55,.95,r))*smoothstep(1.,.985,r)*smoothstep(.1,.16,r));}'});
// ─── Камера ───
/** Камера висит под носом в вилке. Ноль в оси, вокруг которой она наклоняется. */
const EYE=[0,-.105,.3],lens=()=>({shell:[turn([[0,-.05],[.03,-.046],[.048,-.022],[.05,.012],[.04,.04],[0,.046]],{seg:40,round:.008}).rotateX(PI/2)],dark:[turn([[0,.04],[.036,.04],[.037,.062],[.032,.066],[.027,.06],[0,.06]],{seg:40}).rotateX(PI/2)],glass:[new THREE.SphereGeometry(.03,28,14,0,2*PI,0,1).rotateX(PI/2).translate(0,0,.044)],line:[turn([[.037,.05],[.0395,.05],[.0395,.055],[.037,.055]],{seg:40,round:.001}).rotateX(PI/2)]});
const yoke=()=>({gun:[...BOTH.map(k=>slab(rounded([[-.018,-.018],[.018,-.018],[.016,.07],[-.016,.07]],.012,4),.012,{bevel:.003}).translate(k*.06+EYE[0],EYE[1],EYE[2])),box(.135,.014,.034,.005,[0,EYE[1]+.07,EYE[2]])],metal:[turn([[0,0],[.026,0],[.026,.03],[0,.03]],{seg:28}).translate(0,EYE[1]+.07,EYE[2])],disc:BOTH.map(k=>put(turn([[0,0],[.014,0],[.013,.005],[0,.005]],{seg:24}),[k*.066,EYE[1],EYE[2]],[k,0,0]))});
/** Краски как у роботов, но белая чуть темнее: на солнце обычная белая сливается со своим бликом. */
const outside=look=>{const m=materials(look.finish,look.color);m.shell=m.shell.clone();m.shell.color.multiplyScalar(.62);m.shell.clearcoat*=.5;return m};
/** Готовый дрон. look: отделка и цвет, как у роботов. */
export const drone=look=>{const g=new THREE.Group(),skins=outside(look),parts=()=>{const o={};for(const list of [hullParts(),tail(),arms(),yoke()])for(const [k,l] of Object.entries(list))(o[k]??=[]).push(...l);return o},body=assemble('drone body',parts,skins),eye=assemble('drone eye',lens,skins),rotors=[];eye.position.set(...EYE);
 const fan=blades(),disc=new THREE.CircleGeometry(ROTOR.r-.018,48).rotateX(-PI/2),haze=blur.clone();for(const a of BOTH)for(const b of BOTH){const o=mesh(fan,skins.dark),q=new THREE.Mesh(disc,haze);o.position.set(a*ROTOR.x,ROTOR.y+.006,b*ROTOR.z);q.position.copy(o.position);q.renderOrder=4;rotors.push([o,a*b]);g.add(o,q)}g.add(body,eye);
 // Тень падает на землю, как от домов и деревьев.
 const dark=new THREE.Mesh(join(body.children.map(o=>{const q=o.geometry.clone();for(const k of Object.keys(q.attributes))if(k!=='position')q.deleteAttribute(k);return q})),shadow);dark.renderOrder=-1;dark.frustumCulled=false;g.add(dark);
 const own=[['line',1.5],['glow',2.4]].map(([k,v])=>[skins[k],v]);let angle=0;
 g.userData={eye,shade:dark,
  /** spin: скорость винтов от 0 до 1, tilt: наклон камеры, glow: яркость огней. */
  live:(dt,{spin,tilt=0,glow=1})=>{angle+=dt*(2+26*spin)*min(1,spin*6);for(const [o,way] of rotors){o.rotation.y=angle*way;o.visible=spin<.72}haze.uniforms.on.value=min(1,Math.max(0,(spin-.35)/.4));eye.rotation.x=tilt;for(const [m,v] of own)m.emissiveIntensity=v*glow},
  dress:next=>{const fresh=outside(next);for(const part of [body,eye])for(const o of part.children)for(const k in skins)if(o.material===skins[k]){if(k!=='line'&&k!=='glow')o.material=fresh[k];break}for(const k in fresh)if(k!=='line'&&k!=='glow')skins[k]=fresh[k];for(const [o] of rotors)o.material=skins.dark}};return g};
