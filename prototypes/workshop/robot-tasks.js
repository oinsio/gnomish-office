// Задачи: экран, выдача кубов, витрина сданных кубов и сигнальная стойка с местом ожидания.
// Новая задача появляется на экране, робот берёт для неё куб в выдаче, а сданные кубы стоят в витрине. Кто ждёт человека, тот стоит у сигнальной стойки.
import * as THREE from 'three';import {CUBE_COLORS} from './moves.js';import {DESK} from './robot-pose.js';import {Post} from './robot-post.js';import {screen} from './robot-screen.js';import {showcase} from './robot-racks.js';import {beacon,waiting} from './robot-signal.js';
const STAGES=6,C=CUBE_COLORS;
/** Задачи для примера: состояние, название и сколько этапов пройдено. */
const SAMPLE=[['queue','Добавить тёмную тему'],['queue','Искать по номеру заказа'],['queue','Печатать накладные'],['work','Показать ошибку сети',2],['work','Ускорить загрузку списка',4],['work','Хранить историю цен',5],['wait','Отправлять чеки по почте',3],['wait','Перенести даты',1],['done','Собрать отчёт за месяц'],['done','Починить вход'],['done','Сжать картинки'],['done','Обновить библиотеки']].map(([status,title,stage],i)=>({n:i+1,status,title,stage,stages:STAGES,color:C[i%C.length]}));
/** Кто ждёт человека: роль, движение и знак над кубом. */
const ASKING=[['worker','call','escalation'],['arbiter','call','checkpoint']];
const put=(o,x,z,turn=0)=>{o.position.set(x,0,z);o.rotation.y=turn;return o};
/** Вся сцена. wait говорит, сколько роботов ждёт человека, dress переодевает роботов, live показывает один кадр. */
export const tasks=(dressed,count)=>{const g=new THREE.Group(),board=put(screen(),.65,-3.4),shelf=put(showcase(),-5.15,-1.2,.42),tower=put(beacon(),4.9,-.55),pad=put(waiting(ASKING.length),4.35,.95,-.2),taker=new Post(dressed('worker'),'13'),asking=ASKING.map(([role,move,sign],i)=>{const p=new Post(dressed(role),'0'+(7+i));p.do(move,{sign});p.paint(C[(6+i)%C.length]);put(p.place,pad.userData.at(i)-DESK.side[0],-DESK.side[1]);pad.add(p.place);return p});
 taker.do('fetch');put(taker.place,-3.2,-.35,2.45);taker.paint(C[0]);board.userData.paint({tasks:SAMPLE});shelf.userData.fill(SAMPLE.filter(t=>t.status==='done').map(t=>t.color).concat(C.slice(1,5)));g.add(board,shelf,tower,pad,taker.place);
 let t=0,here=0,since=99,lit=0;const wait=n=>{if(n>here)since=0;here=n;asking.forEach((p,i)=>{p.place.visible=i<n})};wait(count);
 g.userData={wait,dress:dressed=>{taker.dress(dressed('worker'));asking.forEach((p,i)=>p.dress(dressed(ASKING[i][0])))},live:(dt,eye)=>{t+=dt;since+=dt;lit+=((here?1:0)-lit)*Math.min(1,dt*4);taker.update(dt,eye);for(const p of asking)if(p.place.visible)p.update(dt,eye);board.userData.live(t);tower.userData.live(t,lit,since);pad.userData.live(t,asking.map((_,i)=>i<here))}};return g};
