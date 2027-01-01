// Витрина роботов: три роли и робособака рядом или по одному, кнопки движений и варианты вида.
import * as THREE from 'three';import {s,cam,ctl,draw,roll,backdrop} from './robot-stage.js';import {Robot,MOVES,DESK,PACE} from './robot-moves.js';import {Robodog,TRICKS} from './robodog.js';import {ROLES,FINISHES} from './robot-look.js';import {cube,desk,driver,scanner,cards} from './robot-props.js';import {robotSign} from './robot-signs.js';
try{
 const CREW=['judge','worker','arbiter'],SPOTS={judge:[-1.45,-.25],worker:[0,0],arbiter:[1.45,-.25],dog:[.78,.95]},cast={},look={who:'all',finish:'white',roles:'color',sign:'escalation',back:'hall'},SIGNS={escalation:'Эскалация',infra:'Сбой',checkpoint:'Контрольная точка'};
 /** Цвет корпуса: у каждой роли свой или один на всех. */
 const dressed=role=>({role,finish:look.finish,color:look.roles==='color'?ROLES[role].color:ROLES.worker.color});
 for(const [i,role] of CREW.entries()){const place=new THREE.Group(),a=new Robot(dressed(role)),table=desk(),box=cube('0'+(5+i)),ask=new THREE.Group(),options=cards();for(const kind in SIGNS){const sign=robotSign(kind);sign.name=kind;ask.add(sign)}a.give('driver',driver());a.give('scanner',scanner());place.add(a.root,table,box,ask,options);s.add(place);cast[role]={a,place,table,box,ask,options}}
 {const place=new THREE.Group(),a=new Robodog(dressed('dog')),box=cube('08');box.scale.setScalar(.7);place.add(a.root,box);s.add(place);cast.dog={a,place,box}}
 /** «Каждый за своим делом»: у ролей разная работа, а собака везёт куб или ждёт рядом. */
 const DUTY={worker:'screw',judge:'scan',arbiter:'choose'},doing=role=>MOVES[move==='duty'?DUTY[role]:move];let move='idle',trick='idle';
 const go=(kind,name)=>{if(kind==='dog'){trick=name;if(!!TRICKS[name].moves!==!!MOVES[move]?.moves)move=TRICKS[name].moves?'walk':'idle'}else{move=name;if(!!MOVES[name]?.moves!==!!TRICKS[trick].moves)trick=MOVES[name]?.moves?'trot':'idle'}
  for(const role of CREW){const {a,table,box,ask,options}=cast[role],at=doing(role).cube;a.do(move==='duty'?DUTY[role]:move);options.visible=!!doing(role).cards;table.visible=at==='desk'||at==='side';box.visible=!!at;ask.visible=at==='side';for(const sign of ask.children)sign.visible=sign.name===look.sign;const [x,z]=at==='side'?[.66,.42]:[0,DESK.reach];table.position.set(x,0,z);if(at!=='hands'){box.position.set(x,DESK.top+DESK.cube/2,z);box.quaternion.identity()}ask.position.set(x,DESK.top+DESK.cube,z);box.userData.tint('#ffffff',0)}
  cast.dog.a.do(trick);cast.dog.box.visible=TRICKS[trick].cube==='back';pressed()};
 /** Расставляет роботов. У тумбы они стоят боком, иначе куб закрывает корпус. */
 const seat=()=>{for(const role of [...CREW,'dog']){const c=cast[role],at=role==='dog'?doing('worker').cube:doing(role).cube,turned=at==='desk'?-.62:0,on=look.who==='all'||look.who===role;c.place.visible=on;const [x,z]=look.who==='all'?SPOTS[role]:[0,0];c.goal=[x*(MOVES[move]&&!at?1:1.22),role==='dog'&&at==='desk'&&look.who==='all'?z+.5:z,role==='dog'?0:turned]}};
 const view=()=>{const solo=look.who!=='all',dog=look.who==='dog';ctl.target.set(0,dog?.4:solo?.9:.82,0);cam.position.set(...dog?[1.7,1.0,2.7]:solo?[2.1,1.5,5.2]:[1.9,1.75,7.5])};
 // ─── Кнопки ───
 const wear=document.getElementById('wear'),nav=document.getElementById('moves'),button=(text,data,act)=>{const b=document.createElement('button');b.type='button';b.textContent=text;Object.assign(b.dataset,data);b.onclick=()=>{act();pressed()};return b},row=(to,title,list)=>{const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=title;f.append(l,...list);to.append(f)};
 const pressed=()=>{seat();for(const b of document.querySelectorAll('button')){const {key,value,kind,name}=b.dataset;b.setAttribute('aria-pressed',key?look[key]===value:name===(kind==='dog'?trick:move))}for(const f of nav.children)f.hidden=look.who!=='all'&&(f.dataset.kind==='dog')!==(look.who==='dog')};
 const choice=(title,key,names,act)=>row(wear,title,Object.entries(names).map(([value,name])=>button(name,{key,value},()=>{look[key]=value;act?.()}))),redress=()=>{for(const role of [...CREW,'dog'])cast[role].a.dress(dressed(role))};
 choice('Кого показать','who',{all:'Всех',worker:'Работника',judge:'Судью',arbiter:'Арбитра',dog:'Робособаку'},view);choice('Корпус','finish',Object.fromEntries(Object.entries(FINISHES).map(([k,f])=>[k,f.name])),redress);choice('Цвет ролей','roles',{color:'У каждой роли свой',same:'Все синие'},redress);choice('Почему робот зовёт человека','sign',SIGNS,()=>go('robot','call'));choice('Фон','back',{hall:'Цех',studio:'Студия'},()=>backdrop(look.back));
 for(const [kind,title,list] of [['robot','Робот',MOVES],['dog','Робособака',TRICKS]]){row(nav,title,[...kind==='robot'?[button('Каждый за своим делом',{kind,name:'duty'},()=>go(kind,'duty'))]:[],...Object.entries(list).map(([name,m])=>button(m.name,{kind,name},()=>go(kind,name)))]);nav.lastChild.dataset.kind=kind}
 go('robot','idle');for(const c of Object.values(cast)){c.place.position.set(c.goal[0],0,c.goal[1]);c.place.rotation.y=c.goal[2]}view();wear.hidden=false;document.getElementById('note').textContent='Мышью можно вращать и приближать.';
 // ─── Кадр ───
 const local=new THREE.Matrix4(),one=new THREE.Vector3();
 const tick=dt=>{for(const role of [...CREW,'dog']){const c=cast[role],k=Math.min(1,dt*5);c.place.position.x+=(c.goal[0]-c.place.position.x)*k;c.place.position.z+=(c.goal[1]-c.place.position.z)*k;c.place.rotation.y+=(c.goal[2]-c.place.rotation.y)*k;if(!c.place.visible)continue;c.a.update(dt);c.place.updateMatrixWorld(true);
   const kind=c.a.move.cube;if(kind==='hands'||kind==='back'){local.copy(c.place.matrixWorld).invert().multiply(c.a.carried());local.decompose(c.box.position,c.box.quaternion,one);if(kind==='back')c.box.position.add(new THREE.Vector3(0,DESK.cube*.35,0).applyQuaternion(c.box.quaternion))}
   if(c.ask?.visible)for(const sign of c.ask.children)sign.userData.live(dt,cam.position);
   if(c.options?.visible)c.options.userData.pick(c.a.shown?.picked??0,c.a.t);
   // Пока луч идёт по кубу, куб зеленеет, а потом свет возвращается.
   if(c.a.name==='scan'){const u=c.a.t/c.a.move.long*2%1;c.a.tools.scanner.userData.beam.material.uniforms.t.value=c.a.t;c.box.userData.tint('#4dff9a',Math.max(0,Math.min(1,(u-.6)*8))*(1-Math.max(0,(u-.94)*16)))}}
  if(MOVES[move]?.moves)roll(PACE*dt)};
 const clock=new THREE.Timer();window.lab={cast,go,look,view,tick,cam,ctl,redress,pressed,draw};let hold=false;window.lab.hold=v=>hold=v;(function loop(t){requestAnimationFrame(loop);clock.update(t);if(!hold)tick(Math.min(.05,clock.getDelta()));draw()})(performance.now())
}catch(e){console.error(e);document.getElementById('note').textContent='Роботы не собрались: '+e.message}
