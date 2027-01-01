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
export const river=()=>({near:-36-site.z,far:-90-site.z,level:-1.7});
