// Живые пряди: косы, хвосты и распущенные волосы. Здесь сказано, где стоят их кости и какие точки причёски они ведут, а движение им считает hair.js прямо на странице.
import {KNOTS,MANE,NECK as O} from './figure.mjs';import {step,sub} from './motion.mjs';import {curve} from './sdf.mjs';
const {min,floor}=Math;
/** Путь пряди, разрезанный на n звеньев. s=-1 отражает его на правую сторону. */
const cut=(line,n,s=1)=>Array.from({length:n+1},(_,i)=>{const [x,y,z]=line(i/n);return [s*x,y,z]}),loose=(path,s)=>cut(curve(path.map(([x,y,z])=>[x,O+y,z])),6,s);
/** Цепочки костей: из скольких звеньев они состоят и где эти звенья лежат, когда гномка стоит. Последняя точка отмечает кончик. У распущенных волос четыре цепочки: спереди и сзади, слева и справа. */
const CHAINS={tail:cut(KNOTS.high.line,8),low:cut(KNOTS.low.line,8),'plait.l':cut(KNOTS.braids.line,8),'plait.r':cut(KNOTS.braids.line,8,-1),'lock.fl':loose(MANE.front,1),'lock.fr':loose(MANE.front,-1),'lock.bl':loose(MANE.back,1),'lock.br':loose(MANE.back,-1)};
/** Добавляет цепочки к костям скелета. Все они растут из головы. */
export const strung=(skeleton,bind)=>{const {bones}=skeleton,head=bones.findIndex(b=>b.name==='head');for(const [id,path] of Object.entries(CHAINS))path.forEach((p,i)=>bones.push({name:`${id}.${i}`,parent:i?bones.length-1:head,t:sub(p,i?path[i-1]:bind[head].t),r:[0,0,0,1]}));return skeleton};
/** Кости, которые ведут точку цепочки id на расстоянии u звеньев от корня. Соседние звенья сменяют друг друга плавно, поэтому прядь гнётся дугой, а не ломается. k — доля этой цепочки. */
const along=(id,u,k=1)=>{const c=u-.5,i=floor(c),n=CHAINS[id].length-2,bone=j=>j<0?'head':`${id}.${min(j,n)}`;return k<.002?[]:[[bone(i),k*(1-c+i)],[bone(i+1),k*(c-i)]]};
/** Точка хвоста или косы в доле t длины. Всё, что выше, держится за голову. */
const tress=(id,t)=>t<0?[['head',1]]:along(id,t*(CHAINS[id].length-1));
/** Точка распущенных волос. Спереди и сзади они разделены ухом, а сзади левая половина плавно переходит в правую. */
const spread=(x,y,z)=>{const [top,next]=CHAINS['lock.fl'],u=(top[1]-y)/(top[1]-next[1]),f=step(-.16,-.04,z),l=step(-.13,.13,x);return [...along('lock.fl',u,f*l),...along('lock.fr',u,f*(1-l)),...along('lock.bl',u,(1-f)*l),...along('lock.br',u,(1-f)*(1-l))]};
/** Такая доля длины у волос, которые лежат прямо на голове и никогда от неё не отходят. */
export const STILL=-2;
const hanging=(p,t)=>t===STILL?[['head',1]]:spread(...p);
/** Какие кости ведут точку причёски hair. t — доля длины хвоста или косы, а у остальных волос она меньше нуля. У причёсок, которых здесь нет, волосы держатся за голову. */
export const LED={high:(p,t)=>tress('tail',t),low:(p,t)=>tress('low',t),braids:([x],t)=>tress(x<0?'plait.r':'plait.l',t),loose:hanging,bob:hanging};
