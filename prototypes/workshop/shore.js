// Берег для рыбалки: куда посетитель может забросить удочку. Какая там земля, вода и препятствия, говорит сама улица: озеро гномов описано в country.js, а река роботов в city-walk.js.
import {mix} from './soft.js';
/** Заброс удочки. near и far: на каком расстоянии от посетителя может упасть поплавок, handy: ближе он сам не бросает, past: насколько дальше края глубины он целится, deep: какая глубина нужна рыбе, step: через сколько метров проверяют дорогу до воды. */
const CAST={near:4,handy:6,far:30,past:2.5,deep:.5,step:.75};
const {max,min,abs,sin,cos}=Math;
/** Улице нужны level (высота воды), height(x,z) (высота земли и дна) и touch(x,z) (что стоит в этом месте). */
export class Shore{
 /** Достаточно ли здесь глубоко для рыбы. */
 deep(x,z){return this.height(x,z)<this.level-CAST.deep}
 /** На какие расстояния поплавок долетит в эту сторону: там глубоко, а леску по дороге не задевают ни земля, ни деревья. eye: посетитель и высота его глаз. */
 casts({x,y,z},yaw){const water=this.level,road=[],out=[];for(let far=1;far<=CAST.far;far+=CAST.step){const ax=x+sin(yaw)*far,az=z+cos(yaw)*far,line=d=>mix(y,water,d/far);
   if(far>=CAST.near&&this.deep(ax,az)&&!road.some(({d,land,posts})=>land>line(d)||posts.some(q=>line(d)>q.low&&line(d)<q.top)))out.push(far);
   road.push({d:far,land:this.height(ax,az),posts:this.touch(ax,az)})}return out}
 /** Место на воде, куда посетитель забросит удочку. wish: на какое расстояние он показал; без просьбы поплавок летит чуть дальше края глубины. */
 pool(eye,yaw,wish){const casts=this.casts(eye,yaw);if(!casts.length)return null;const aim=min(CAST.far,wish??max(CAST.handy,casts[0]+CAST.past)),best=casts.reduce((a,b)=>abs(b-aim)<abs(a-aim)?b:a),far=abs(best-aim)<CAST.step?aim:best;return {x:eye.x+sin(yaw)*far,y:this.level,z:eye.z+cos(yaw)*far,far}}
}
