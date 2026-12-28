import {ui} from './i18n.js';
// Прогулка по цеху от первого лица: шаги, взгляд, столкновения с мебелью, «сесть» и «подойти и посмотреть».
const KEYS={KeyW:[0,1],ArrowUp:[0,1],KeyS:[0,-1],ArrowDown:[0,-1],};
const LEFT=['KeyA','ArrowLeft'],RIGHT=['KeyD','ArrowRight'];
export class Walk{
 x=0;z=0;yaw=0;pitch=-.08;eye=1.6;keys=new Set();stick=[0,0];seat=null;bob=0;
 enter(L){this.L=L;this.stand();[this.x,this.z]=[L.door.x+1,L.door.z];this.yaw=Math.PI*.68;this.pitch=-.1;this.keys.clear()}
 stand(){if(!this.seat)return;const s=this.seat;this.seat=null;s.taken=null;[this.x,this.z]=[s.front.x,s.front.z]}
 sit(s){this.seat=s;s.taken='you';this.x=s.x;this.z=s.z;this.yaw=s.yaw;this.pitch=-.05}
 turn(dx,dy){this.yaw-=dx*.0042;this.pitch=Math.max(-1.2,Math.min(1.1,this.pitch-dy*.0042))}
 update(dt){
  let r=this.stick[0],f=this.stick[1];for(const k of this.keys)if(KEYS[k]){r+=KEYS[k][0];f+=KEYS[k][1]}if(LEFT.some(k=>this.keys.has(k)))this.yaw+=2.2*dt;if(RIGHT.some(k=>this.keys.has(k)))this.yaw-=2.2*dt;
  const m=Math.hypot(r,f);if(m>.1){if(this.seat)this.stand();const v=(this.keys.has('ShiftLeft')?7.5:4)*dt/Math.max(1,m),s=Math.sin(this.yaw),c=Math.cos(this.yaw),dx=(s*f-c*r)*v,dz=(c*f+s*r)*v;
   if(!this.L.nav.hit(this.x+dx,this.z,.3))this.x+=dx;if(!this.L.nav.hit(this.x,this.z+dz,.3))this.z+=dz;this.bob+=dt*9}
  const h=this.seat?1.25:1.6+(m>.1?Math.sin(this.bob)*.03:0);this.eye+=(h-this.eye)*Math.min(1,dt*9)}
 place(cam){if(cam.fov!==64){cam.fov=64;cam.near=.1;cam.updateProjectionMatrix()}const c=Math.cos(this.pitch);cam.position.set(this.x,this.eye,this.z);cam.lookAt(this.x+Math.sin(this.yaw)*c,this.eye+Math.sin(this.pitch),this.z+Math.cos(this.yaw)*c)}
 /** Что перед посетителем: задача, персонаж, доска или свободное место для отдыха. */
 near(sim){if(this.seat)return {text:ui('walk.stand'),act:'stand'};let best=null,bs=1e9;const s=Math.sin(this.yaw),c=Math.cos(this.yaw),look=(x,z,r,o)=>{const dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz);if(d>r)return;const a=(dx*s+dz*c)/(d||1);if(a<.75)return;const k=d*(2.2-a);if(k<bs){bs=k;best=o}};
  for(const t of sim.tasks)if(t.desk&&!t.moving&&t.status==='work')look(t.desk.x,t.desk.z,3,{text:ui('walk.task',{n:t.n}),task:t});
  for(const t of sim.shown)if(t.cube)look(t.cube.x,t.cube.z,2.2,{text:ui('walk.task',{n:t.n}),task:t});
  for(const p of Object.values(sim.people))if(p.waiting)look(p.x,p.z,3.2,{text:ui('walk.answer',{name:p.name}),task:p.task});else if(!p.task)look(p.x,p.z,2.4,{text:ui('walk.meet',{name:p.name}),person:p.id});
  for(const h of sim.L.rest)if(!h.taken)look(h.x,h.z,2.6,{text:ui(h.role==='couch'?'walk.sitCouch':'walk.sitSeat'),seat:h});
  for(const q of sim.L.safes)look(q.x,q.z,3.4,{text:ui('walk.safe'),safe:q.role});
  if(Math.abs(this.x)<5.5&&this.z<sim.L.board.z+6&&c<-.6)look(this.x+s,this.z+c,9,{text:ui('walk.board'),board:true});return best}
}
