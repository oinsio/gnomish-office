// Глаза, когда очки сняты или подняты на лоб: веки, глазное яблоко и ресницы, а для спящего ещё и закрытые веки.
import {mix,Frame,V,hit,clamp,step,smin,smax,capsule} from './sdf.mjs';
const {abs,min,max,sin,cos,sqrt,exp}=Math;
/** Глазница на лице face. x и y — центр глаза, r — радиус яблока, w — половина ширины разреза, up и low — насколько он открыт вверх и вниз, tilt — насколько внешний уголок выше внутреннего, lashes — длина ресниц: у единицы есть ещё и стрелка у внешнего уголка, а без этого поля отдельных ресниц нет. */
export const socket=(face,{x,y,r,yaw,w,up,low,tilt,out,lashes:long})=>{const z=hit(face,[x,y,.9],[0,0,-1]).oz,E=new Frame([x,y,z-r+out],[sin(yaw),0,cos(yaw)]);
 const s=u=>clamp(abs(u)/w),mid=u=>tilt*clamp(u/w,-1.6,1.6),top=u=>mid(u)+up*(1-s(u+.004)**2.7),bottom=u=>mid(u)-low*(1-s(u+.006)**2.2);
 const slit=(u,v)=>max(max(v-top(u),bottom(u)-v)*.72,abs(u)-w);
 /** Толщина кожи над яблоком: над разрезом она поднимается складкой. */
 const thick=(u,v)=>{const over=v-top(u);return .0105+.0065*step(-.002,.008,over)*step(.05,.026,over)*step(w*1.12,w*.62,abs(u-.004))};
 /** Надевает веки на лицо: d — расстояние до лица без глаз, a — сторона без знака. За внешним уголком веки понемногу растворяются в лице, поэтому скула и висок ровные. Переход нарочно широкий: узкий оставляет вмятину, а краска кожи темнит её и выдаёт линией. */
 const lids=(face,a,Y,Z)=>{let d=face;const L=E.at(a,Y,Z),u=L.X,v=L.Y,q=L.Z,b=sqrt(u*u+v*v+q*q)-r;if(b>.09||q<-.08)return d;
  const over=v-top(u),wide=step(w*1.12,w*.62,abs(u-.004));d=smin(d,b-thick(u,v),.024);
  d+=.003*exp(-((over-.04)**2)/.00003)*wide;
  return mix(face,smax(d,-max(slit(u,v),-(b+.008),-q),.0055),step(-.08,.06,q)*step(w*2,w*1.05,u))};
 /** Линия ресниц: точка на краю верхнего века. */
 const edge=(u,h=.013)=>{const v=top(u),q=sqrt(max(0,(r+h)**2-u*u-v*v));return E.out(u,v,q)};
 const under=(u,h=.011)=>{const v=bottom(u),q=sqrt(max(0,(r+h)**2-u*u-v*v));return E.out(u,v,q)};
 const line=[];{const n=11;let p=null;for(let i=0;i<=n;i++){const u=-w*.86+w*1.84*i/n,c=edge(u),k=long?.0024+.0062*long*(i/n)**.9:.0022+.0022*sin(Math.PI*i/n);if(p)line.push([...p[0],...c,p[1],k]);p=[c,k]}
  // Стрелка у внешнего уголка и отдельные ресницы.
  if(long){if(long===1){const tip=E.out(w*1.34,tilt+.03,sqrt(max(0,(r+.008)**2-(w*1.3)**2)));line.push([...p[0],...tip,p[1],.0012])}
  for(const [t,l,a] of [[.6,.018,.3],[.71,.026,.5],[.81,.034,.7],[.9,.04,.9],[.97,.036,1.15]]){const u=-w+2*w*t,c=edge(u,.014);line.push([...c,...V.add(c,V.mul(E.dir(l*sin(a),l*cos(a),l*.4),long)),.0056,.0007])}
  for(const [t,l] of [[.72,.012],[.86,.014]]){const u=-w+2*w*t,c=under(u);line.push([...c,...V.add(c,V.mul(E.dir(l*.6,-l*.8,l*.35),long)),.0022,.0007])}}}
 /** Ресницы из отдельных чёрточек и границы, в которых они лежат. */
 const strokes=list=>{const lo=[9,9,9],hi=[-9,-9,-9];for(const c of list)for(const k of [0,3])for(let e=0;e<3;e++){lo[e]=min(lo[e],c[k+e]-.014);hi[e]=max(hi[e],c[k+e]+.014)}return {f:(X,Y,Z)=>{let d=9;for(const c of list)d=min(d,capsule(X,Y,Z,...c));return d},lo,hi}};
 /** Где сходятся закрытые веки: дуга провисает вниз, как у спящего. */
 const seam=u=>mid(u)-low*.7*(1-s(u+.006)**2.2),onSeam=(u,h=.0125)=>{const v=seam(u);return E.out(u,v,sqrt(max(0,(r+h)**2-u*u-v*v)))};
 /** Закрытое веко накрывает разрез вместе с его тёмным краем и повторяет складку, а у границы полого уходит под кожу. */
 const cover=(X,Y,Z)=>{const L=E.at(X,Y,Z),b=sqrt(L.X**2+L.Y**2+L.Z**2)-r;const s=slit(L.X,L.Y);return max(b-thick(L.X,L.Y)-.0022+.012*step(.005,.016,s),s-.018,-b-.007,r*.3-L.Z)};
 const shut=[];{const n=11;let p=null;for(let i=0;i<=n;i++){const u=-w*.95+w*1.9*i/n,c=onSeam(u),k=long?.0026+.0042*(i/n)**.9:.002+.0022*sin(Math.PI*i/n);if(p)shut.push([...p[0],...c,p[1],k]);p=[c,k]}
  for(const [t,l,a] of long?[[.4,.014,-.05],[.53,.02,.15],[.66,.027,.4],[.78,.033,.65],[.89,.037,.95],[.98,.036,1.25]]:[]){const c=onSeam(-w+2*w*t,.014);shut.push([...c,...V.add(c,V.mul(E.dir(l*sin(a),-l*cos(a),l*.45),long)),.0052,.0007])}}
 const reach=w+.03,far=E.out(0,0,0);
 return {E,r,w,yaw,top,bottom,slit,seam,lids,lashes:strokes(line),shutLashes:strokes(shut),cover:{f:cover,lo:far.map(v=>v-reach),hi:far.map(v=>v+reach+r*.3)}}};
