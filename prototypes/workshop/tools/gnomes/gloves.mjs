// Перчатки. Кисть у всех одинаковая и лежит вместе с гномом, а вид перчатке даёт крага на запястье: её и меняют.
import {mix,step,shell,sphere} from './sdf.mjs';import {leather,brass,over,stitch,thread,LEATHER,DARK,BRASS} from './paint.mjs';import {KINDS,FIGURES} from './figure.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,PI,exp,floor}=Math,AY=1.286,CUFF=.604,END=.752;
/** bands — где на краге кольца, wide — половина их ширины, leather — кожаный ли ремешок между заклёпками, shine — сколько латуни в цвете кожи. */
export const GLOVES={strap:{bands:[.714],wide:.017,leather:true,shine:0},bands:{bands:[.638,.684,.73],wide:.011,shine:.3}};
/** Одна пара перчаток на запястье толщиной R. */
export const glove=(id,R0)=>{const G=GLOVES[id],hide=LEATHER.map((v,i)=>v.map((q,e)=>mix(q,BRASS[i][e],G.shine))),R=x=>R0+.026*step(CUFF+.09,CUFF,x)+.006*step(.71,.745,x),
 gaunt=(x,y,z)=>shell(sqrt((y-AY)**2+z*z)-R(x),0,.009,max(CUFF-x,x-END),.006),
 /** n заклёпок по кругу на расстоянии r от оси руки. */
 studs=(x,y,z,at,r,n,size,turn=0)=>{const q=sqrt((y-AY)**2+z*z),a=atan2(z,y-AY)+turn,s=PI*2/n,k=(a/s-floor(a/s+.5))*s;return sphere(x,q*cos(k),q*sin(k),at,r,0,size)},
 metal=(x,y,z)=>{const q=sqrt((y-AY)**2+z*z);let d=9;for(const b of G.bands)d=min(d,shell(q-R(b)-.011,0,.007,abs(x-b)-G.wide,.004),studs(x,y,z,b,R(b)+.017,8,.0088));return G.leather?min(d,studs(x,y,z,CUFF+.034,R(CUFF+.034)+.009,6,.0095,.3)):d};
 return [{name:'краги',mirror:true,keep:true,f:gaunt,g:(x,y,z)=>{const e=min(x-CUFF,END-x);return gaunt(x,y,z)-.004*step(.016,.011,e)+.0035*exp(-((e-.0175)**2)/.000004)},min:[.57,1.14,-.13],max:[.77,1.43,.13],h:.0068,tris:650,k:1.1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,hide);over(o,thread,stitch(-(x-CUFF)-.008,atan2(z,y-AY)*.09)*.8);if(x<CUFF+.013)over(o,BRASS[0],.55)}},
  {name:'ремешки краг',mirror:true,keep:true,f:metal,min:[.58,1.16,-.13],max:[.76,1.41,.13],h:.0055,tris:G.leather?720:1220,k:1.1,mat:(x,y,z,c,o)=>{brass(o,x,y,z,c);if(G.leather&&c.cv<.35&&x>.66)leather(o,x,y,z,c,DARK)}}]};
/** Все перчатки для гардероба, подогнанные по запястью каждого гнома. */
export const gloves=()=>{const base=KINDS.boy.wrist,fit=k=>{const s=KINDS[k].wrist/base;return s===1?undefined:([x,y,z])=>[x,AY+(y-AY)*s,z*s]};return Object.keys(GLOVES).flatMap(id=>glove(id,base).map(p=>({h:.01,limit:.6,...p,set:'gloves-'+id,put:Object.keys(FIGURES).map(k=>({node:`Gloves-${id}-${k}`,map:fit(k)}))})))};
