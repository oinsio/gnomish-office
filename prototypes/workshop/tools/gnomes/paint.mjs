// Краски и мелкие детали, общие для тела и одежды.
import {clamp,step,box,cut,ring,noise,fbm} from './sdf.mjs';
const {abs,min,sin,floor}=Math;
export const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
export const put=(o,c)=>{o.r=c[0];o.g=c[1];o.b=c[2]},over=(o,c,t)=>{o.r+=(c[0]-o.r)*t;o.g+=(c[1]-o.g)*t;o.b+=(c[2]-o.b)*t};
// Краски. Каждая знает основной цвет, свет, тень и то, как материал стареет.
export const LEATHER=['#573829','#a36c42','#281713'].map(rgb),DARK=['#432a22','#86583b','#1f120f'].map(rgb),GLOVE=['#5a3b2d','#a06f50','#2a1916'].map(rgb),BRASS=['#ad6b1e','#f6b953','#3e2009'].map(rgb),STEEL=['#8d929c','#dfe5ee','#41444e'].map(rgb);
export const spots=(x,y,z,k)=>fbm((x*.8+y*.5-z*.33)*k,(y*.83-x*.45+z*.33)*k,(z*.88+x*.4-y*.25)*k,3)*1.35;
export const leather=(o,x,y,z,c,[b,l,d]=LEATHER)=>{put(o,b);const s=spots(x,y,z,8),f=spots(x+4,y,z,38);over(o,d,clamp(.18-s*.9)*.62);over(o,l,clamp(s*1.1-.12)*.42);over(o,l,clamp(f*1.5-.5)*.55);over(o,d,clamp(-f*1.5-.5)*.45);over(o,d,clamp(-c.cv*1.5)*.7);over(o,l,clamp(c.cv*1.5-.1)*.75);over(o,l,clamp(c.cw*.9)*.22);o.rough=.56-clamp(c.cv)*.15+s*.12;o.metal=0};
export const brass=(o,x,y,z,c,[b,l,d]=BRASS)=>{put(o,b);const s=spots(x+3,y,z,11),p=spots(x,y+9,z,34);over(o,d,step(.02,-.34,s)*.72);over(o,d,step(.3,.48,p)*.6);over(o,l,clamp(s*1.2)*.4);over(o,d,clamp(-c.cv*1.6)*.8);over(o,l,clamp(c.cv*1.7-.12)*.95);o.metal=.72;o.rough=.34+clamp(-s)*.35-clamp(c.cv)*.1};
export const steel=(o,x,y,z,c)=>{brass(o,x,y,z,c,STEEL);o.metal=.7;o.rough=.34};
export const cloth=(o,x,y,z,c,b)=>{put(o,b);const s=spots(x,y,z,3.2),d=b.map((v,i)=>v*[.6,.54,.5][i]),l=b.map(v=>min(1,v*1.18+.05));over(o,d,clamp(-c.cw*1.1)*.75);over(o,d,clamp(-c.cv*.9)*.35);over(o,l,clamp(c.cw*1.1)*.75);over(o,s<0?d:l,abs(s)*.12);const w=sin(x*620+z*300)*sin(y*640);over(o,d,clamp(w)*.05);o.rough=.92};
/** Стежки вдоль края: edge — расстояние до края, s — длина вдоль края. */
export const stitch=(edge,s)=>{const a=1-step(.0011,.0025,abs(edge+.0165)),q=s*42;return a*step(.16,.26,.5-abs(q-floor(q)-.5))};
export const thread=rgb('#c08a4e');
/** Прямоугольная и круглая пряжки в системе координат L. */
export const buckle=(L,w,h,t=.009)=>{const d=cut(box(L.X,L.Y,L.Z,0,0,.008,w,h,t,.004),box(L.X,L.Y,L.Z,0,0,.012,w-.0125,h-.0125,.03,.002),.003);return min(d,box(L.X,L.Y,L.Z,w*.25,0,.014,w*.75,.0052,.005,.002))};
export const buckleO=(L,r)=>min(ring(L.X,L.Y,L.Z,0,0,.008,r,.0085),box(L.X,L.Y,L.Z,r*.2,0,.012,r*.9,.005,.005,.002));
