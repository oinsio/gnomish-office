// Витрина котят: все окрасы сразу или один крупно, а кнопки включают каждое движение.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import * as THREE from 'three';
import {r,s,cam,ctl,PANEL} from './showroom.js';import {performer} from './performers.js';import {SETS,CATS,CAT_COMMANDS} from './catalog.js';import {CATBEDS} from './outfits.js';
const MOVES={idle:'Стоит',walk:'Идёт',run:'Бежит',jump:'Прыгает',leap:'Прыгает через ленту',inspect:'Проверяет работу',approve:'Всё хорошо',refuse:'Нашёл ошибку',sleep:'Спит'},NAMES={cat:'Рыжий полосатый',catB:'Серый полосатый',catC:'Чёрный',catD:'Белый',catE:'Белый с чёрным',catF:'Коричневый полосатый',catG:'Трёхцветный',catH:'Дымчатый',catI:'Сиамский',catJ:'Черепаховый',catK:'Белый с серым',catL:'Чёрный с белой грудкой',catM:'Белый в чёрных пятнах',catN:'Серо-рыжий с белым',catO:'Полосатый кёрл'};
/** Как котёнок повёрнут к зрителю. Во сне мордочка уже смотрит чуть в сторону, поэтому лежанку доворачиваем меньше. */
const AWAKE=.45,ASLEEP=.15;
/** Сколько котят в ряду, расстояние между ними через сколько секунд повторить движение, которое играет один раз, и на сколько секунд каждый котёнок отстаёт от соседа, чтобы они не моргали хором. */
const ROW=5,GAP=1.95,AGAIN=2.2,LAG=.45;
const $=id=>document.getElementById(id);
try{const model=await new GLTFLoader().loadAsync('gnomes/kitten.glb'),BED=i=>SETS.brass.props[CATBEDS[i%CATBEDS.length]];let cmd='idle',one='',since=0;
 const cast=CATS.map((role,i)=>{const a=performer(SETS.brass.actors[role],()=>model),place=new THREE.Group(),bed=BED(i).make();a.root.traverse(m=>{if(m.isMesh)m.receiveShadow=true});place.add(a.root,bed);s.add(place);const row=i/ROW|0;return Object.assign(a,{role,place,bed,at:[(i%ROW-(ROW-1)/2+(row%2-.5)*.5)*GAP,-row*2.05]})});
 const press=()=>{for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.c?b.dataset.c===cmd:b.dataset.role===one)};
 const go=c=>{cmd=c;since=0;const bed=c==='sleep';for(const [i,a] of cast.entries()){a.cmd=null;a.do(c);if(!a.move.once)a.update(i*LAG);a.bed.visible=bed;a.place.rotation.y=bed?ASLEEP:AWAKE;const f=bed&&a.fit('sleep');a.root.position.set(0,bed?BED(i).top-f.low:0,bed?-f.mid:0)}press()};
 /** Показывает одного котёнка крупно, а без имени всех. */
 const show=role=>{one=role;for(const a of cast){a.place.visible=!role||a.role===role;a.place.position.set(role?0:a.at[0],0,role?0:a.at[1])}const wide=role?1.3:(ROW+.5)*GAP+.6,aspect=Math.max(innerWidth/2,innerWidth-PANEL)/innerHeight,far=Math.max(role?2.6:4.6,wide/aspect/2/Math.tan(cam.fov*Math.PI/360));cam.position.set(0,far*(role?.2:.4)+.3,far);ctl.target.set(0,.4,role?0:-1.2);press()};
 const button=(text,data,act)=>{const b=document.createElement('button');b.textContent=text;Object.assign(b.dataset,data);b.onclick=act;return b},group=(title,buttons)=>{const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=title;f.append(l,...buttons);return f};
 $('wear').append(group('Окрас',[button('Все',{role:''},()=>show('')),...CATS.map(role=>button(NAMES[role],{role},()=>show(role)))]));$('wear').hidden=false;$('moves').append(group('Движение',CAT_COMMANDS.map(c=>button(MOVES[c]??c,{c},()=>go(c)))));
 show('');go('idle');window.go=go;window.show=show;$('note').textContent='Мышью можно вращать и приближать.';const clock=new THREE.Timer();
 r.setAnimationLoop(t=>{clock.update(t);const dt=Math.min(.05,clock.getDelta());since+=dt;if(cast[0].move.once&&since>AGAIN)go(cmd);for(const a of cast)if(a.place.visible)a.update(dt);ctl.update();r.render(s,cam)});
}catch(e){console.error(e);$('note').textContent='Котята не загрузились: '+e.message}
