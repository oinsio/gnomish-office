// Общее для всех гор за окном: шум, из которого сложена земля, и места озера, деревни и мельницы. Сами горы лежат в valley.js и mynzhilki.js.
import {mix,smooth} from './soft.js';

const {abs,hypot,floor}=Math;
export const hash=(i,j,s)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,982451653)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
export const noise=(x,z,s=0)=>{const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v)};
/** Острые гребни, как у гор. */
export const ridge=(x,z,s)=>{let a=0,k=.6,f=1;for(let o=0;o<3;o++){a+=k*(1-abs(noise(x*f,z*f,s+o)*2-1));k*=.42;f*=2.1}return a};

/** Угол от направления на дальнюю стену: справа больше нуля, слева меньше. */
export const bearing=(x,z)=>Math.atan2(x,-z);
/** Озеро в долине прямо за дальней стеной: в нём отражается солнце. */
export const LAKE={x:10,z:-112,w:46,d:25};
export const inLake=(x,z)=>hypot((x-LAKE.x)/LAKE.w,(z-LAKE.z)/LAKE.d)+.16*(noise(x*.09,z*.09,4)-.5);
/** Дно озера вырезано в любой земле, какой бы высокой она ни была. */
export const dug=(y,x,z)=>mix(y,-2.6,smooth(1.35,.8,inLake(x,z)));
/** Деревня слева за цехом: к ней ведёт дорожка от двери. */
export const VILLAGE={x:-74,z:-52,r:25};
/** Ноль посреди деревни и единица за её околицей: там начинаются холмы и лес. */
export const calm=(x,z)=>smooth(VILLAGE.r*.8,VILLAGE.r*1.7,hypot(x-VILLAGE.x,z-VILLAGE.z));
/** Мельница на холме справа. */
export const MILL={x:78,z:-68};
