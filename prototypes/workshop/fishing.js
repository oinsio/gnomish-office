// Рыбалка на прогулке: удочка в руке посетителя, поплавок, поклёвка и улов. Какие бывают рыбы, записано в fish.js, а какие водятся в этом озере, говорит файл гор.
import * as THREE from 'three';
import {mix,smooth} from './soft.js';import {tinted,tube,ball} from './facets.js';import {FISH,cog,long,model,silhouette} from './fish.js';

const {PI,sin,cos,max,min,hypot,random,atan2}=Math;
/** Сколько секунд длится каждый шаг. bite: сколько есть времени, чтобы подсечь. */
const LAST={cast:1.05,bite:2.6,pull:1.15,release:.8};
/** Когда на замахе поплавок отрывается от удочки. */
const FLY=.45;
/** Сколько ждать поклёвки: самое меньшее и самое большее. Короткое ожидание выпадает так же часто, как длинное: половина рыб клюёт за 19 секунд, а каждая десятая заставляет сидеть дольше минуты. */
const PATIENCE=[4,90];
/** После скольких секунд подсказка напоминает, что удочку можно перебросить. */
const SLOW=30;
/** Через сколько секунд поплавок вздрагивает, хотя никто не клюёт. */
const NODS=[5,14];
/** За сколько до поклёвки под водой показывается тень рыбы и сколько видно, что рыба ушла или сорвалась. */
const COMES=2.6,SAD=3;
/** Как часто вместо рыбы попадается шестерёнка. */
const LUCK=.1;
/** Как часто рыба срывается с крючка, пока её тянут: самая мелкая и самая тяжёлая. Тяжёлой считается рыба от HEAVY килограммов. Шестерёнка не срывается. */
const LOOSE=[.15,.55],HEAVY=2.5;
/** На какой части пути она срывается: рыба уже показалась из воды, но ещё не над берегом. Второе: самое меньшее, сколько секунд она падает обратно. */
const BREAKS=[.2,.48],DROP=.75;
/** Отойдя дальше или отвернувшись от поплавка, посетитель сматывает удочку. Второе число: насколько он ещё смотрит в ту сторону, единица значит прямо на поплавок. */
const LEASH=.4,GLANCE=.25;
/** Сразу после заброса и после ушедшей рыбы удочку не смотать, чтобы поздняя подсечка не закончила рыбалку. */
const HUSH=1;
/** Как далеко должен улететь поплавок, чтобы заброс и рыба стали лететь дольше обычного, и насколько дольше на каждый метр. Вторая пара: на сколько выше они летят. */
const CLOSE=6,SLOWER=.03,HIGHER=.1;
/** Дальше этого поплавок, круги и брызги растут вместе с расстоянием, иначе с высокого берега их не разглядеть. */
const CLEAR=9;
/** Насколько мимо поплавка и рыбы можно щёлкнуть, в точках экрана: мышкой и пальцем. Поплавок под водой видно хуже, поэтому во время поклёвки место шире. */
const MISS={mouse:14,touch:28},WIDER=2.2;
/** Удочка в руке: где рукоять и куда смотрит кончик, если считать от глаз, и из скольких колен она сложена. */
const GRIP=new THREE.Vector3(.36,-.4,-.62),AIM=new THREE.Vector3(-.16,.62,-2.1).normalize(),REACH=2.35;
export const JOINTS=12;
/** Длина одного колена и толщина удочки на границе колена номер k. */
export const LINK=REACH/JOINTS,thick=k=>mix(.017,.0045,k/JOINTS);
/** Удочка гномов: пробковая рукоять, бамбуковые колена с тёмными узлами, катушка из латунной шестерёнки и красный поплавок. paint превращает форму в деталь. */
export const bamboo=paint=>{const joints=Array.from({length:JOINTS},(_,i)=>{const o=new THREE.Group();o.add(paint(tinted(tube(thick(i+1),thick(i),LINK*1.04,7),i%2?'#c9924c':'#d5a05a')),paint(tinted(tube(thick(i)*1.35,thick(i)*1.35,.014,7),i%4?'#8a5a2c':'#d9a441')));if(!i)o.add(paint(tinted(tube(.026,.022,.34,8,-.26),'#d8a878')));return o}),bob=new THREE.Group();
 bob.add(paint(tinted(ball(.085,2),(c,x,y)=>c.set(y>.012?'#e2472f':y>-.012?'#5a3a2a':'#fbf4e4'))),paint(tinted(tube(.009,.013,.17,6,.07),'#f2b33c')));return {joints,reel:paint(cog(.075,10,.03)),bob}};
/** Где висит пойманная рыба, если считать от кончика удочки: на леске и чуть ближе к посетителю. */
const HANG=new THREE.Vector3(-.05,-.68,.62);
const UP=new THREE.Vector3(0,1,0),SIDE=new THREE.Vector3(1,0,0);
const lerp=(a,b,k,high)=>{const p=a.clone().lerp(b,k);p.y+=high*4*k*(1-k);return p};

export class Fishing{
 /** kit: снасти, paint: краска пейзажа, light: свет неба и солнца, чтобы леска и круги темнели вместе с ним. */
 constructor(kit,paint,light){
  this.g=new THREE.Group();this.paint=paint;this.kinds=[];this.models={};this.rings=[];this.phase='idle';this.t=0;this.count=0;this.note=null;this.pool=null;this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const film=(color,alpha,o)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,...o,uniforms:{...light,tone:{value:new THREE.Color(color)},alpha:{value:alpha}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform vec3 tone,above,sunCol;uniform float alpha;void main(){gl_FragColor=vec4(tone*min(vec3(1.),above+sunCol*.6),alpha);
 #include <colorspace_fragment>
}`}),solid=g=>new THREE.Mesh(g,paint);
  // Из чего сделана удочка, решает мастерская, а гнётся и летает она у всех одинаково.
  const {joints,reel,bob}=kit(solid);this.rod=new THREE.Group();this.rod.add(...joints);Object.assign(this,{joints,reel,bob});joints[0].add(reel);reel.position.set(-.05,.04,.03);reel.rotation.y=.5;
  this.line=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(25*3),3)),film('#f4f1e6',.85));
  this.shade=new THREE.Mesh(silhouette(),film('#0c2a38',0));
  this.waves=Array.from({length:6},()=>new THREE.Mesh(new THREE.RingGeometry(.9,1,44).rotateX(-PI/2),film('#ffffff',0)));this.next=0;
  this.drops=Array.from({length:18},()=>solid(tinted(new THREE.OctahedronGeometry(.035),'#dff1fb')));this.drops.forEach(o=>o.visible=false);
  this.tackle=new THREE.Group();this.tackle.add(this.rod,this.bob,this.line);this.tackle.visible=false;this.g.add(this.tackle,this.shade,...this.waves,...this.drops)}
 get busy(){return this.phase!=='idle'}
 /** Во сколько раз крупнее показать то, что лежит на воде. */
 get big(){return max(1,this.spot.far/CLEAR)}
 /** Насколько тяжела рыба: ноль значит совсем лёгкая, единица значит самая тяжёлая. */
 get heavy(){return min(1,(this.kg??0)/HEAVY)}
 /** Сколько секунд длится шаг: издалека поплавок и рыба летят дольше. */
 last(phase){return phase==='slip'?this.fall:LAST[phase]+(phase==='bite'?0:SLOWER*max(0,this.spot.far-CLOSE))}
 go(phase){this.phase=phase;this.t=0}
 stop(){if(!this.busy)return;this.go('idle');this.tackle.visible=false;this.shade.material.uniforms.alpha.value=0;this.drop();this.note=null}
 drop(){if(this.fish)this.g.remove(this.fish);this.fish=null}
 /** Что сделает клавиша действия прямо сейчас. Ответа нет, если до воды не добросить. */
 get offer(){const text={idle:this.pool&&'cast',wait:this.t>HUSH&&'reel',bite:'hook',show:this.gear?'take':'release'}[this.phase];return text?'fishing.'+text:null}
 act(){const deed=this.offer?.split('.')[1];if(deed==='cast')this.cast(this.pool);else if(deed==='hook')this.hook();else if(deed==='release'){this.note=null;this.go('release')}else if(deed)this.stop()}
 cast(spot){this.spot=spot;this.stand=null;this.tackle.visible=true;this.note=['fishing.wait'];this.go('cast')}
 /** Двойной щелчок забрасывает удочку туда, куда показали. Пока рыба не клюёт, так же её перебрасывают в другое место. ray: луч из глаз посетителя через курсор. */
 toss({origin,direction:d},walk,country){if(this.busy&&!(this.phase==='wait'&&this.t>HUSH)||!this.steady(walk))return;
  const flat=hypot(d.x,d.z),wish=d.y<0?(country.level-origin.y)/d.y*flat:undefined,yaw=atan2(d.x,d.z),spot=country.pool(origin,yaw,wish);if(spot)return this.cast(spot);
  const x=origin.x+sin(yaw)*wish,z=origin.z+cos(yaw)*wish;if(!this.busy&&wish&&!walk.apart(x,z)&&country.deep(x,z)){this.note=['fishing.far'];this.t=0}}
 steady(walk){return !walk.seat&&walk.firm}
 /** Показывает ли курсор на поплавок или на улов. screen переводит место в цехе в точки экрана. */
 under(e,screen){const o={wait:this.bob,bite:this.bob,show:this.fish}[this.phase];if(!o)return false;const {min:a,max:b}=new THREE.Box3().setFromObject(o),at=[a.x,b.x].flatMap(x=>[a.y,b.y].flatMap(y=>[a.z,b.z].map(z=>screen(x,y,z)))),miss=MISS[e.pointerType==='touch'?'touch':'mouse']*(this.phase==='bite'?WIDER:1);
  return [e.clientX,e.clientY].every((c,i)=>{const all=at.map(q=>q[i]);return c>min(...all)-miss&&c<max(...all)+miss})}
 /** Кто клюнет, известно заранее, чтобы тень в воде была нужного размера. */
 lure(){this.gear=random()<LUCK;this.kind=this.gear?'gear':this.kinds[Math.floor(random()*this.kinds.length)];if(!this.gear){const [a,b]=FISH[this.kind].kg;this.kg=mix(a,b,random()**1.8)}this.long=this.gear?.34:long(this.kg);const [soon,late]=PATIENCE;this.delay=soon*(late/soon)**random();this.nods=[];for(let k=mix(...NODS,random())/2;k<this.delay-1;k+=mix(...NODS,random()))this.nods.push(k);this.from=random()*2*PI;this.go('wait')}
 hook(){this.fish=this.models[this.kind]??=model(this.kind,this.paint);this.fish.scale.setScalar(this.long);this.fish.traverse(o=>o.frustumCulled=false);this.g.add(this.fish);this.splash(1);this.note=['fishing.pull'];this.breaks=!this.gear&&random()<mix(...LOOSE,this.heavy)?mix(...BREAKS,random()):null;this.go('pull')}
 wave(size){const {x,y,z}=this.spot,o=this.waves[this.next++%this.waves.length];o.position.set(x,y+.012,z);o.userData={t:0,size:size*this.big}}
 splash(k){this.wave(1.1*k);this.wave(.6*k);if(this.calm)return;const high=k*Math.sqrt(this.big);for(const o of this.drops){const a=random()*2*PI,v=random()*1.1*high;o.scale.setScalar(this.big);o.visible=true;o.position.set(this.spot.x,this.spot.y,this.spot.z);o.userData={x:cos(a)*v,y:mix(1.4,3.4,random())*high,z:sin(a)*v}}}
 /** Рыба сорвалась: она падает в воду, а пустая удочка распрямляется. Чем выше рыба, тем дольше она падает. */
 slip(){this.torn={fish:this.fish.position.clone(),bob:this.bob.position.clone(),lift:this.lift,bent:this.bent};this.fall=max(DROP,1.1*Math.sqrt(max(0,this.torn.fish.y-this.spot.y)/4.5));this.wave(.7);this.note=['fishing.slipped',{fish:['fishing.'+this.kind],kg:this.kg}];this.go('slip')}
 /** walk: посетитель, country: земля вокруг цеха. */
 update(dt,walk,country){
  for(const o of this.waves){const q=o.userData;if(q.size===undefined)continue;q.t+=dt/1.6;o.scale.setScalar(q.size*mix(.12,1,1-(1-min(1,q.t))**2));o.material.uniforms.alpha.value=.75*max(0,1-q.t)}
  for(const o of this.drops)if(o.visible){const v=o.userData;v.y-=9*dt;o.position.x+=v.x*dt;o.position.y+=v.y*dt;o.position.z+=v.z*dt;if(o.position.y<this.spot.y)o.visible=false}
  if(!this.busy){this.pool=this.steady(walk)?country.pool({x:walk.x,y:walk.y+walk.eye,z:walk.z},walk.yaw):null;if(this.note&&(this.t+=dt)>SAD)this.note=null;return}
  this.stand??={x:walk.x,z:walk.z};const dx=this.spot.x-walk.x,dz=this.spot.z-walk.z,away=!this.fish&&(dx*sin(walk.yaw)+dz*cos(walk.yaw))/hypot(dx,dz)<GLANCE,gone=away||hypot(walk.x-this.stand.x,walk.z-this.stand.z)>LEASH;if(gone&&this.phase==='show')this.act();if(gone&&!['release','slip'].includes(this.phase))return this.stop();
  const was=this.t,t=this.t+=dt,past=k=>was<k&&t>=k,{phase}=this;
  if(phase==='cast'&&t>=this.last(phase)){this.wave(.8);this.wave(.4);this.lure()}
  else if(phase==='wait'){if(this.nods.some(past))this.wave(.35);if(past(SAD))this.note=['fishing.wait'];if(past(SLOW))this.note=['fishing.slow'];if(t>=this.delay){this.note=['fishing.bite'];this.wave(.7);this.go('bite')}}
  else if(phase==='bite'){if([.5,1,1.5,2].some(past))this.wave(.6);if(t>=LAST.bite){this.note=['fishing.lost'];this.lure()}}
  else if(phase==='pull'&&this.breaks&&t>=this.breaks*this.last(phase))this.slip();
  else if(phase==='pull'&&t>=this.last(phase)){if(!this.gear)this.count++;this.note=this.gear?['fishing.gear']:['fishing.caught',{fish:['fishing.'+this.kind],kg:this.kg,n:this.count}];this.go('show')}
  else if(phase==='release'&&t>=this.last(phase)){this.splash(.8);this.stop()}
  else if(phase==='slip'&&t>=this.last(phase)){const {note}=this;this.splash(1);this.stop();this.note=note}
 }
 /** Ставит всё на места, когда уже известно, где глаза посетителя. */
 pose(cam){
  if(!this.busy)return;const {phase,t,spot,big}=this,last=this.last(phase),arc=HIGHER*max(0,spot.far-CLOSE),eye=cam.position,turn=cam.quaternion,world=v=>v.clone().applyQuaternion(turn).add(eye),shake=this.calm?0:1,pulling=phase==='pull'?smooth(0,.12,t)*(1-.6*smooth(.4,last,t)):0,shown=phase==='show'?1:phase==='pull'?smooth(.35,last,t):phase==='release'?1-smooth(0,.3,t):0;
  // Замах: удочка уходит назад, резко идёт вперёд и успокаивается. С рыбой она поднята, а без сорвавшейся рыбы дрожит и опускается.
  const swing=phase==='cast'?(t<FLY?1.25*smooth(0,.36,t)*(1-.75*smooth(.36,FLY,t)):.31*(1-smooth(FLY,FLY+.14,t))-.3*sin(PI*min(1,(t-FLY)/.5))):phase==='slip'?this.torn.lift*(1-smooth(.1,.75,t)):.8*shown+.55*pulling,heavy=this.gear?.25:this.heavy;
  const bend=phase==='cast'?.25*sin(min(1,t/FLY)*PI):phase==='bite'?.45+.12*shake*sin(t*31):phase==='pull'?mix(1.5,.5+.5*heavy,shown):phase==='show'?.45+.5*heavy+.03*shake*sin(t*2.3):phase==='release'?.45*shown:phase==='slip'?this.torn.bent*Math.exp(-6*t)*(this.calm?1:cos(24*t)):.06;
  if(phase==='pull'){this.lift=swing;this.bent=bend}
  const aim=AIM.clone().applyAxisAngle(SIDE,swing),at=GRIP.clone();this.joints.forEach((o,i)=>{const d=aim.clone().applyAxisAngle(SIDE,-bend*((i+.5)/JOINTS)**1.6);o.position.copy(world(at));o.quaternion.setFromUnitVectors(UP,d).premultiply(turn);at.addScaledVector(d,LINK)});
  const tip=world(at);if(phase==='pull')this.reel.rotation.z=-t*14;
  // Рыба вылетает из воды и повисает перед глазами боком, а отпущенная летит обратно. Сорвавшаяся падает с того места, где была.
  const level=atan2(-new THREE.Vector3(0,0,-1).applyQuaternion(turn).x,-new THREE.Vector3(0,0,-1).applyQuaternion(turn).z),held=HANG.clone().applyAxisAngle(UP,level).add(tip),water=new THREE.Vector3(spot.x,spot.y,spot.z);let mouth=held;
  if(this.fish){const slip=phase==='slip',back=slip||phase==='release',k=slip?t/last:back?smooth(0,1,t/last)**1.4:phase==='pull'?smooth(.1,last,t):1;mouth=slip?lerp(this.torn.fish,water,k,1.125*last*last):back?lerp(held,water,k,.7+arc):lerp(water,held,k,.9+arc);const flap=this.calm?0:phase==='show'?.35+.65*max(0,sin(t*.9))**8:1;this.fish.position.copy(mouth);this.fish.rotation.set(-PI/2+(back?PI*.8*k:0),0,0);this.fish.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP,level+PI/2+.35*sin(t*.8)*shake+.12*flap*sin(t*17)));const {tail}=this.fish.userData;if(tail)tail.rotation.y=.5*flap*sin(t*17)}
  // Поплавок.
  const nod=phase==='wait'?this.nods.reduce((a,k)=>max(a,smooth(k-.12,k,t)*(1-smooth(k,k+.35,t))),0):0,start=tip.clone().add(new THREE.Vector3(0,-.4,0)),bob=this.bob;
  if(phase==='cast')bob.position.copy(t<FLY?start:lerp(start,water,(t-FLY)/(last-FLY),1.3+arc));else if(phase==='wait'||phase==='bite'){const down=phase==='bite'?-.13-.09*smooth(0,.2,t)+.05*shake*sin(t*13):-.07*nod+.012*shake*sin(t*2.1);bob.position.copy(water);bob.position.y+=down*big;if(phase==='bite'){bob.position.x+=.16*big*sin(t*3.1)*shake;bob.position.z+=.16*big*sin(t*2.3)*shake}}else if(phase==='slip')bob.position.copy(lerp(this.torn.bob,start,smooth(0,.7,t),.25));else bob.position.lerpVectors(mouth,tip,.4);
  const grown=max(1,bob.position.distanceTo(eye)/CLEAR);bob.scale.setScalar(grown);bob.visible=phase!=='release';bob.rotation.set(phase==='wait'?.12*shake*sin(t*1.7):phase==='bite'?.5:0,0,phase==='wait'?.1*shake*sin(t*1.3+1):0);
  // Леска провисает, пока никто не тянет.
  const end=phase==='release'?start:this.fish&&phase!=='slip'?mouth:bob.position.clone().add(new THREE.Vector3(0,.12*grown,0)),slack=phase==='wait'||phase==='slip'?.22:phase==='cast'?.3*smooth(FLY,last,t):0,p=this.line.geometry.attributes.position;for(let i=0;i<p.count;i++){const k=i/(p.count-1),q=lerp(tip,end,k,-slack);p.setXYZ(i,q.x,max(q.y,spot.y+.01),q.z)}p.needsUpdate=true;
  // Тень рыбы подплывает к поплавку перед самой поклёвкой.
  const left=phase==='wait'?this.delay-t:phase==='bite'?0:1e3,seen=this.gear?0:.42*smooth(COMES,COMES*.6,left),far=.35*this.long+2.4*smooth(0,COMES,left),a=this.from+.7*smooth(0,COMES,left);this.shade.material.uniforms.alpha.value=seen;this.shade.position.set(spot.x+sin(a)*far,spot.y+.008,spot.z+cos(a)*far);this.shade.rotation.y=a+PI+.12*sin(t*9)*shake;this.shade.scale.setScalar(this.long??1)}
}
