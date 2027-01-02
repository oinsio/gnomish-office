// Управление дроном: клавиши, мышь, пальцы, два вида камеры и табло. Клавиши те же, что на прогулке, а пробел и X поднимают и опускают дрон.
import * as THREE from 'three';import {CRAFT} from './drone-flight.js';import {panel as board} from './drone-panel.js';import {sight} from './drone-sight.js';import {look,save} from './themes.js';
const {sin,cos,tan,abs,sign,min,max,hypot,exp,round}=Math,STEPS={KeyW:[0,1],ArrowUp:[0,1],KeyS:[0,-1],ArrowDown:[0,-1],KeyQ:[-1,0],KeyE:[1,0]},TURNS={KeyA:1,ArrowLeft:1,KeyD:-1,ArrowRight:-1},LIFTS={Space:1,KeyX:-1},BOTH=3,WHEEL=1,RIGHT=2;
/** Наклон взгляда, при котором дрон летит ровно. Пока правая кнопка зажата, на ходу вперёд он летит туда, куда смотрит человек: чем круче взгляд, тем быстрее подъём или спуск. slack: небольшой наклон высоту не меняет, иначе ровно не пролететь. */
const REST=-.15,GAZE={slack:.06,pull:1.9};
/** Сколько метров в одной мере макета: робот ростом 2 меры, то есть около 180 сантиметров. */
const METRE=.9;
/** Как далеко камера держится от дрона сзади и каким углом смотрит. slide: с какой скоростью она проходит сквозь крышу, когда дрон влетает в люк. chase: как быстро картинка из камеры догоняет поворот мыши. */
const REAR={far:3.5,near:2.2,most:9,up:.85,fov:56,slide:12},NOSE={fov:72,chase:5};
/** Что делает главная кнопка и о чём говорит подсказка, пока дрон занят этим делом. Сами слова лежат в файлах языков. */
const ACT={parked:'takeOff',rising:'sendBack',free:'sendBack',home:'takeOver',landing:'takeOver'},NEWS={home:'goingHome',landing:'landing'};
/** leave: человек закончил полёт, say: отдаёт текст по ключу. */
export const pilot=({cam,canvas,ctl,leave,say})=>{const $=id=>document.getElementById(id),panel=board(),circle=sight(canvas),act=$('fly-act'),eye=$('fly-eye'),note=$('fly-note'),hint=$('fly-keys'),meter=$('fly-meter'),stick=$('fly-stick'),keys=new Set(),at=new THREE.Vector3(),aim=new THREE.Vector3(),dir=new THREE.Vector3();
 let flight=null,craft=null,inside=false,pitch=REST,far=REAR.far,room=1,top=Infinity,pushed=false,held=false,cruise=false,push=[0,0],lift=0,shown={},lead={yaw:0,pitch:0};canvas.tabIndex=0;canvas.style.outline='none';
 const halt=()=>{keys.clear();pushed=cruise=held=false;push=[0,0];lift=0;lead={yaw:0,pitch:0}},toggle=()=>{flight.toggle();halt();canvas.focus({preventScroll:true})},swap=()=>{inside=!inside;canvas.focus({preventScroll:true})};
 // ─── Клавиши и мышь ───
 addEventListener('keydown',e=>{if(!flight||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)toggle();return}if(e.code==='KeyV'){if(!e.repeat)swap();return}if(e.code==='KeyZ'){if(!e.repeat){look.rush=!look.rush;save()}return}if(e.code==='Escape')return leave();
  if(e.code==='Space'&&document.activeElement.closest('button'))return;if(!(e.code in STEPS||e.code in TURNS||e.code in LIFTS||e.code.startsWith('Shift')))return;e.preventDefault();if(e.code==='Space'&&!e.repeat&&!flight.flying)flight.toggle();if(!e.repeat&&STEPS[e.code]?.[1])cruise=false;keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',halt);
 /** Две кнопки мыши ведут дрон вперёд, пока их держат, а колёсико включает и выключает полёт вперёд. */
 const mouse=e=>{pushed=(e.buttons&BOTH)===BOTH;held=(e.buttons&RIGHT)>0;if(pushed)cruise=false},
  /** Насколько взгляд просит вверх или вниз. */
  slope=()=>{const a=pitch-REST;return GAZE.pull*tan(sign(a)*max(0,abs(a)-GAZE.slack))};
 canvas.addEventListener('pointerdown',e=>{if(!flight)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);if(e.button===WHEEL){e.preventDefault();cruise=!cruise}mouse(e)});
 canvas.addEventListener('pointermove',e=>{if(!flight)return;mouse(e);if(e.buttons&BOTH){lead.yaw-=e.movementX*.0042;lead.pitch=max(-1.25,min(.9,pitch+lead.pitch-e.movementY*.0042))-pitch}});for(const n of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(n,mouse);canvas.addEventListener('contextmenu',e=>flight&&e.preventDefault());
 canvas.addEventListener('wheel',e=>{if(flight){e.preventDefault();far=max(REAR.near,min(REAR.most,far*exp(e.deltaY*.0012)))}},{passive:false});
 // ─── Пальцы ───
 const drag=e=>{const b=stick.getBoundingClientRect(),x=(e.clientX-b.x)/b.width*2-1,y=1-(e.clientY-b.y)/b.height*2,m=max(1,hypot(x,y));push=[x/m,y/m];stick.firstElementChild.style.transform=`translate(${x/m*34}px,${-y/m*34}px)`},drop=()=>{push=[0,0];stick.firstElementChild.style.transform=''};
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);drag(e)};stick.onpointermove=e=>e.buttons&&drag(e);stick.onpointerup=stick.onpointercancel=drop;
 for(const [id,k] of [['fly-up',1],['fly-down',-1]]){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);lift=k;if(k>0&&!flight.flying)flight.toggle()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>lift=0;b.oncontextmenu=e=>e.preventDefault()}
 act.onclick=toggle;eye.onclick=swap;$('fly-leave').onclick=()=>leave();
 // ─── Табло ───
 const put=(el,text)=>{if(shown[el.id]!==text)el.textContent=shown[el.id]=text},tell=()=>{const news=flight.back?'edge':NEWS[flight.phase];put(act,say(ACT[flight.phase]));put(eye,say(inside?'fromBehind':'fromNose'));put(note,news?say(news):'');put(hint,say('keys',{pace:say(look.rush?'fast':'normal')}));put(meter,say('meter',{high:round(flight.height*METRE),speed:round(flight.speed*METRE*3.6),charge:round(flight.charge*100)}));document.body.dataset.fly=inside?'nose':'rear'};
 /** Поворачивает дрон и взгляд вслед за мышью. Сзади это происходит сразу, а в виде из камеры картинка догоняет кружок. */
 const chase=dt=>{const k=inside?1-exp(-NOSE.chase*dt):1,yaw=lead.yaw*k,tilt=lead.pitch*k;flight.yaw+=yaw;pitch+=tilt;lead.yaw-=yaw;lead.pitch-=tilt};
 return {
  /** Сажает человека за управление. craft: сам дрон, который виден на экране. */
  on:(f,c)=>{if(flight===f)return;[flight,craft]=[f,c];inside=false;pitch=REST;halt();panel.setAttribute('aria-label',say('title'));for(const q of panel.querySelectorAll('[data-say]'))q.textContent=say(q.dataset.say);panel.hidden=false;ctl.enabled=false;at.set(f.p.x,f.p.y,f.p.z);canvas.focus({preventScroll:true});tell()},
  /** Человек ушёл. Дрон возвращается на площадку сам. */
  off:()=>{if(!flight)return;flight.recall();flight=null;craft.visible=true;panel.hidden=true;ctl.enabled=true;delete document.body.dataset.fly;halt()},
  get on_(){return !!flight},
  /** Чего человек хочет сейчас. */
  want:()=>{let [side,ahead]=push,turn=0,up=lift;if(pushed||cruise)ahead++;for(const k of keys){const [r,f]=STEPS[k]??[0,0];side+=r;ahead+=f;turn+=TURNS[k]??0;up+=LIFTS[k]??0}if(held&&ahead>0)up+=slope();return {ahead,side,turn,up:max(-1,min(1,up)),fast:look.rush||keys.has('ShiftLeft')||keys.has('ShiftRight')}},
  /** Ставит камеру. space не пускает её в стены: если дом загораживает дрон, она подъезжает ближе. */
  follow:dt=>{chase(dt);const {p,yaw,space,lean,speed}=flight,c=cos(pitch),k=1-exp(-9*dt);dir.set(sin(yaw)*c,sin(pitch),cos(yaw)*c);at.x+=(p.x-at.x)*k;at.y+=(p.y-at.y)*(1-exp(-16*dt));at.z+=(p.z-at.z)*k;craft.visible=!inside;craft.userData.tilt=-pitch-lean.pitch;
   if(inside){craft.updateMatrixWorld();craft.userData.eye.getWorldPosition(cam.position);cam.position.addScaledVector(dir,.07);aim.copy(cam.position).add(dir);cam.up.set(0,1,0);cam.lookAt(aim);cam.rotateZ(-lean.roll*.45)}
   else{const long=far*max(1,1.15/cam.aspect);let free=1;const lid=space.hall.lid(at),rise=(k,l)=>at.y+REAR.up*k-dir.y*l;for(let i=1;i<=12;i++){const t=i/12;if(space.blocked(at.x-dir.x*long*t,min(lid,rise(t,long*t)),at.z-dir.z*long*t,.3)){free=(i-1)/12;break}}room=free<room?free:room+(free-room)*(1-exp(-2.5*dt));const l=long*max(room,.12),y=rise(max(room,.35),l),slide=REAR.slide*dt;top=lid<Infinity?max(lid,min(top,y)-slide):top+slide;cam.position.set(at.x-dir.x*l,min(top,y),at.z-dir.z*l);cam.position.y=max(cam.position.y,space.ground(cam.position.x,cam.position.z)+.3);cam.lookAt(aim.copy(cam.position).add(dir))}
   const fov=(inside?NOSE.fov:REAR.fov)+7*min(1,speed/CRAFT.fast);if(abs(cam.fov-fov)>.01){cam.fov+=(fov-cam.fov)*(abs(cam.fov-fov)>9?1:k*.5);cam.updateProjectionMatrix()}if(inside)circle.live(cam,flight,pitch,lead);tell()}}};
