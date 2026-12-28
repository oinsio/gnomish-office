// Общее для всех гор за окном: шум, из которого сложена земля, линии гор, скалы, обведённые по фотографиям, и места озера, деревни и мельницы. Сами горы лежат в valley.js, mynzhilki.js и almaty.js.
import {mix,smooth} from './soft.js';

const {abs,hypot,floor,min,max}=Math;
export const hash=(i,j,s)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,982451653)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
export const noise=(x,z,s=0)=>{const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v)};
/** Острые гребни, как у гор. */
export const ridge=(x,z,s)=>{let a=0,k=.6,f=1;for(let o=0;o<3;o++){a+=k*(1-abs(noise(x*f,z*f,s+o)*2-1));k*=.42;f*=2.1}return a};

/** Линия гор записана точками: азимут и угол над глазами в градусах. Здесь угол на любом азимуте. Там, где линии нет, гор тоже нет. */
export const along=(line,at)=>{if(at<line[0][0])return null;for(let i=1;i<line.length;i++)if(at<=line[i][0])return mix(line[i-1][1],line[i][1],(at-line[i-1][0])/(line[i][0]-line[i-1][0]));return null};
/** Скалы, которые видны среди снега. Они обведены по фотографиям: у каждой точки азимут и угол, как на линии гор. Ответ говорит, попадает ли точка в одну из скал. */
export const outlined=shapes=>{const list=shapes.map(line=>({line,from:min(...line.map(p=>p[0]))-1,to:max(...line.map(p=>p[0]))+1})),inside=(line,x,y)=>{let odd=false;for(let i=0,j=line.length-1;i<line.length;j=i++){const [a,b]=line[i],[c,d]=line[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd}return odd};
 return (at,up)=>list.some(({line,from,to})=>at>from&&at<to&&inside(line,at,up))};

/** Направление от цеха: ноль на севере, на востоке больше нуля, на западе меньше. Все горы и места записаны так, будто север лежит там, куда убывает z. Дальняя стена цеха смотрит на юг, поэтому готовый пейзаж поворачивает на пол-оборота outside.js. */
export const bearing=(x,z)=>Math.atan2(x,-z);
/** Озеро на севере, за спиной у того, кто смотрит на доску задач. */
export const LAKE={x:10,z:-112,w:46,d:25};
export const inLake=(x,z)=>hypot((x-LAKE.x)/LAKE.w,(z-LAKE.z)/LAKE.d)+.16*(noise(x*.09,z*.09,4)-.5);
/** Дно озера вырезано в любой земле, какой бы высокой она ни была. */
export const dug=(y,x,z)=>mix(y,-2.6,smooth(1.35,.8,inLake(x,z)));
/** Деревня: если смотреть на доску, она слева за цехом. К ней ведёт дорожка от двери. */
export const VILLAGE={x:74,z:52,r:25};
/** Ноль посреди деревни и единица за её околицей: там начинаются холмы и лес. */
export const calm=(x,z)=>smooth(VILLAGE.r*.8,VILLAGE.r*1.7,hypot(x-VILLAGE.x,z-VILLAGE.z));
/** Мельница на холме: если смотреть на доску, она справа за цехом. */
export const MILL={x:-78,z:68};
