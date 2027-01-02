// Место города. Все его размеры посчитаны для цеха HOME, а цех побольше раздвигает вокруг себя площадь, улицы и реку.
const {sign}=Math,HOME={w:18.2,d:13,door:3.9};
/** На сколько раздвинут город: в стороны, вперёд и назад, а door говорит, насколько сдвинуты ворота. */
export const site={x:0,z:0,door:0};
/** Готовит место для цеха шириной W и глубиной D. door: место ворот в левой стене. Вызывать до постройки города. */
export const settle=({W,D},door)=>Object.assign(site,{x:(W-HOME.w)/2,z:(D-HOME.d)/2,door:door-HOME.door});
/** Сдвигает точку города наружу. */
export const out=(x,z)=>[x+sign(x)*site.x,z+sign(z)*site.z];
/** То же для вещей на площади. Те, что стоят слева у дорожки, идут за воротами. */
export const beside=(x,z)=>x<0&&z>-7&&z<10?[x-site.x,z+site.door]:out(x,z);
/** Ставит промежуточные вещи, если город раздвинулся: сколько их поместится между from и to с шагом step. */
export const between=(from,to,step,make)=>{const n=Math.round((to-from)/step);return Array.from({length:Math.max(0,n-1)},(_,i)=>make(from+(to-from)*(i+1)/n,i))};
/** Где идут улицы: середины улиц вдоль каждой оси и половина их ширины вместе с тротуарами. Вокруг площади улица идёт кольцом. */
export const streets=()=>{const far=[39,85,131];return {x:far.map(v=>v+site.x),z:far.map(v=>v+site.z),half:5,quay:-30-site.z}};
/** Половина проезжей части и скругление бордюра на перекрёстке. Там, где улица выходит на мост, скругление меньше, иначе оно повисло бы над водой. */
export const LANE=3.6,CORNER={street:3.4,quay:1.2};
export const river=()=>({near:-36-site.z,far:-90-site.z,level:-1.7});
/** На сколько перила набережной отступают от воды. */
export const BANK_RAIL=.3;
/** Мосты через реку. Они продолжают вторые от цеха улицы. half: половина ширины полотна, rail: где стоят перила, from и to: где полотно начинается и кончается. */
export const bridges=()=>{const {near,far}=river(),{x:[,x]}=streets();return {x,half:5.9,rail:5.65,from:near+1,to:far-1}};
/** Середина города. Вдали от неё город растворяется в дымке, поэтому у него нет видимого края. */
export const heart=()=>[0,-32-site.z];
// ─── Парк ───
/** Парк вокруг площади. Домов здесь нет, поэтому они не заслоняют цех, с какой бы стороны его ни осматривали. Слева парк такой же, как справа. x и z: середина участка, w и d: половины его сторон. Через участок идёт дорожка волной, её размах — amp, частота — wave. */
export const parks=()=>{const {x:[A,B],z:[F,R],quay,half}=streets(),e=half+.5,plot=(x0,x1,z0,z1)=>{const w=(x1-x0)/2-e,d=(z1-z0)/2-e;return {x:(x0+x1)/2,z:(z0+z1)/2,w,d,amp:Math.min(w,d)*.42,wave:Math.PI*2/Math.max(w,d)/1.3}};return [plot(A,B,quay,F),plot(-A,A,F,R),plot(A,B,F,R)]};
/** Ширина дорожек парка пополам и радиус площадки посередине участка. */
export const PATH={main:1.5,cross:1.2,round:5};
/** Место на участке: s вдоль дорожки и t поперёк неё. */
export const along=({x,z,w,d},a,b)=>d>w?[b-z,a-x]:[a-x,b-z];
/** Обратно: точка города по месту на участке. */
export const spot=({x,z,w,d},s,t)=>d>w?[x+t,z+s]:[x+s,z+t];
/** Где дорожка идёт на расстоянии s от середины участка. */
export const bend=({amp,wave},s)=>amp*Math.sin(s*wave);
