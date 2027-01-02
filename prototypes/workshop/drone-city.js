// Город для дрона: дома, мосты, деревья, фонари, река, край города и то, что по нему едет и летит.
import {Space} from './drone-space.js';import {GROUND,shadow} from './city-light.js';import {site,river} from './city-site.js';
const {max,min,hypot,abs}=Math;
/** Где летать можно: середина и половины сторон прямоугольника, скругление его углов и потолок. Дальше город кончается. */
export const REALM={x:0,z:-18,r:40,top:62,get w(){return 176+site.x},get d(){return 194+site.z}};
/** Насколько точка снаружи разрешённого места. Внутри число отрицательное. */
export const beyond=(x,z)=>{const a=abs(x-REALM.x)-REALM.w+REALM.r,b=abs(z-REALM.z)-REALM.d+REALM.r;return hypot(max(a,0),max(b,0))+min(max(a,b),0)-REALM.r};
// Сетка сдвинута на доли кубика, чтобы ровные стены города не попадали на границу между кубиками.
const grid=()=>({x:[-200.13-site.x,200+site.x],y:[-3.11,77],z:[-240.17-site.z,205+site.z]});
export class City extends Space{
 water=river();mid=REALM;top=REALM.top;
 /** world: город и цех, post: стойка у площадки, коробка [x0, x1, y0, y1, z0, z1], things: отдаёт то, что сейчас едет и летит: [x, y, z, радиус], hall: сам цех. */
 constructor(world,post,things,hall){super(grid(),hall);this.things=things;world.updateMatrixWorld(true);world.traverse(o=>{if(o.isMesh&&o.geometry.attributes.tint&&o.material!==shadow&&!o.userData.moving)o.isInstancedMesh?this.leaves(o):this.faces(o)});this.block(post)}
 movers(p){return [...this.things(p),...this.hall.movers(p)]}
 beyond(x,z){return beyond(x,z)}
 /** Пол цеха, земля или вода под кругом радиуса r. У берега считается земля, чтобы дрон поднялся до стенки набережной. */
 ground(x,z,r=0){if(this.hall.raised(x,z))return 0;const {near,far,level}=this.water;return z+r<near&&z-r>far?level:GROUND}
}
