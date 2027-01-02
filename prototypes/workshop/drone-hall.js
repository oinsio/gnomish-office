// Цех глазами дрона: стены, двери, мебель и дорога наружу. Мерки здесь точные, а не по кубикам, как на улице, потому что в цехе тесно. Сами мерки дают robot-hull.js и gnome-hull.js.
const {hypot,max,min}=Math;
/** Дрон плоский: вверх и вниз от середины он занимает меньше места, чем в стороны. */
export const TALL=.4;
/** Насколько створки двери или люка должны разойтись, чтобы дрон прошёл. */
const AJAR=.8;
/** Ближе этого к середине проёма дрон по дороге домой летит прямо в него. */
const LINED=.5;
/** Жители цеха для дрона: столбик такой высоты и толщины. Котёнок и робособака ниже остальных. */
const BODIES={cat:{high:.9,r:.4}},TALLER={high:2.1,r:.42};
/** Задевает ли коробку [x0, x1, y0, y1, z0, z1] дрон или камера радиуса r. */
const meets=([x0,x1,y0,y1,z0,z1],x,y,z,r)=>hypot(max(x0-x,0,x-x1)/r,max(y0-y,0,y-y1)/min(r,TALL),max(z0-z,0,z-z1)/r)<1;
/** Наследник даёт коробки стен (walls), двери (doors), крышу для дороги поверху (roof) и отвечает, внутри ли точка (within), где потолок (lid), где приподнят пол (raised) и какие есть выходы (exits). */
export class Hall{
 /** inside: мебель и жители цеха, а если его нет, цех для дрона закрыт. over: высота, на которой внутри свободно над всей мебелью. */
 constructor(inside,over){Object.assign(this,{inside,over})}
 blocked(x,y,z,r){const hits=box=>meets(box,x,y,z,r);return this.walls.some(hits)||this.doors.some(({way,leaves})=>(!this.inside||way.open<AJAR)&&hits(leaves))||this.crowded(x,y,z,r)}
 /** Задевает ли дрон мебель, ленту, арку или куб. */
 crowded(x,y,z,r){const tall=min(r,TALL);return !!this.inside&&this.within({x,y,z})&&this.inside.touch(x,z,r).some(q=>q.low<y+tall&&q.top>y-tall)}
 /** Жители цеха рядом с точкой p: [x, y, z, радиус]. */
 movers(p){return this.inside&&this.within(p)?this.inside.folk().map(({x,z,kind})=>{const {high,r}=BODIES[kind]??TALLER;return [x,max(r,min(high-r,p.y)),z,r]}):[]}
 /** Куда лететь из цеха на улицу прямо сейчас. Сначала вверх, над мебелью к ближайшему выходу, там вровень с проёмом и наружу. На улице ответа нет. */
 out(p){const exits=this.exits(p),far=({from})=>hypot(p.x-from.x,p.z-from.z),open=exits.find(q=>q.entered&&!q.left);if(open)return open.to;if(!this.within(p))return null;
  const best=exits.reduce((a,b)=>far(b)<far(a)?b:a),{from}=best;return far(best)<LINED?from:{...from,y:this.over}}
 /** Выход через дверь в стене, которая смотрит против оси X. inner и outer: где дрон снижается перед дверью и где он уже на улице, y: высота пролёта. */
 through({x,y,z},door,{inner,outer,y:high}){return {from:{x:inner,y:high,z:door.z},to:{x:outer,y:high,z:door.z},entered:Math.abs(z-door.z)<LINED&&y<high+.8&&x<inner+.8,left:x<=outer+.5}}
 /** Выход через люк. top: высота крыши у люка, above: насколько дрон поднимается над ней, прежде чем лететь в сторону. */
 upward({x,y,z},hatch,top,above){return {from:{x:hatch.x,y:this.over,z:hatch.z},to:{x:hatch.x,y:top+2*above,z:hatch.z},entered:hypot(x-hatch.x,z-hatch.z)<LINED&&y>this.over-.8,left:y>top+above}}
}
