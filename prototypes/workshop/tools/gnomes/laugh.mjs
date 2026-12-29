// Радостная улыбка: приоткрытый рот с зубами. Он вырезан в лице, а сомкнутый рот, с которым гном ходит почти всегда, лежит поверх отдельным куском.
import {clamp,step,smax,ellipsoid,shell} from './sdf.mjs';import {rgb,put,over} from './paint.mjs';import {NECK as O} from './figure.mjs';
const {abs,max,min,sqrt,exp,floor}=Math,BACK=.165,TOOTH=.0265;
/** skull — череп без носа и ушей, lipZ — где проходит поверхность лица у губ. */
export const laughing=({laugh:[W,end,lip,open]},skull,lipZ)=>{
 /** Край верхней губы: посередине ниже, к уголкам поднимается. */
 const top=x=>O+lip+(end-lip)*(x/W)**2,low=O+end-open;
 /** Расстояние до края рта, если смотреть спереди: минус внутри. Снизу рот круглый, сверху почти прямой. */
 const mouth=(x,y)=>{const u=x/W,v=(y-O-end)/open,l=sqrt(u*u+v*v),g=sqrt((u/W)**2+(v/open)**2);return smax(g<1e-6?-W:l*(l-1)/g,(y-top(x))*.95,.012)};
 const teeth=(x,y,z)=>{const t=top(x),e=max(y-t-.012,t-.043*(1-.4*(x/W)**2)-y,abs(x)-W+.004);return shell(skull(x,y,z),-.0165,.0065,e,.003)},tongue=(x,y,z)=>ellipsoid(x,y,z,0,low+.014,lipZ-.088,.062,.024,.052),gap=x=>abs(x/TOOTH-floor(x/TOOTH+.5))*TOOTH;
 return {mouth,
  /** Вырезает рот в лице: d — расстояние до лица без рта. Губы чуть приподняты. */
  carve(d,x,y,z){const m=mouth(x,y);return m>.05?d:smax(d-.003*exp(-(((m-.004)/.007)**2)),-max(m,BACK-z),.007)},
  /** Красит рот изнутри и губы. depth — насколько точка глубже лица. Отдаёт true, если кожи здесь уже нет. */
  paint(o,x,y,z,depth){const m=mouth(x,y);if(m>.05)return false;over(o,rgb('#b5432f'),exp(-(((m-.007)/.0085)**2))*.55);const k=step(.002,.007,depth)*step(.012,.004,m);over(o,rgb('#5c1613'),k);over(o,rgb('#16050a'),step(.012,.075,depth)*k*.9);if(k<.99)return false;o.rough=.5;o.metal=0;return true},
  // Без soft: у кожи тень тёплая, а зубы от неё желтеют.
  part:{name:'зубы и язык',keep:true,dim:.86,f:(x,y,z)=>min(teeth(x,y,z),tongue(x,y,z)),g:(x,y,z)=>min(teeth(x,y,z)+.0022*exp(-((gap(x-TOOTH/2)/.0016)**2)),tongue(x,y,z)+.004*exp(-((x/.006)**2))),min:[-W-.01,low-.02,.14],max:[W+.01,O+end+.02,lipZ+.03],h:.0045,tris:1100,k:1.4,
   mat:(x,y,z,c,o)=>{o.metal=0;if(teeth(x,y,z)<tongue(x,y,z)){put(o,rgb('#fffaf0'));over(o,rgb('#c9ae92'),exp(-((gap(x-TOOTH/2)/.0014)**2))*.4);over(o,rgb('#c98f78'),step(-.004,.008,y-top(x))*.6);o.rough=.28}else{put(o,rgb('#d8524a'));over(o,rgb('#8a2224'),exp(-((x/.005)**2))*.5);over(o,rgb('#ff9a86'),clamp(c.n[1])*.25);o.rough=.35}}}}};
