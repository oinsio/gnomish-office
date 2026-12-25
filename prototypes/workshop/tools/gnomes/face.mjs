// Открытые глаза: веки, глазное яблоко и ресницы. Их видно, когда очки сняты или подняты на лоб.
import {Frame,V,hit,clamp,step,smin,smax,capsule} from './sdf.mjs';
const {abs,min,max,sin,cos,sqrt,exp}=Math;
/** Глазница на лице face. x и y — центр глаза, r — радиус яблока, w — половина ширины разреза, up и low — насколько он открыт вверх и вниз, tilt — насколько внешний уголок выше внутреннего, lashes — длинные ли ресницы. */
export const socket=(face,{x,y,r,yaw,w,up,low,tilt,out,lashes:long})=>{const z=hit(face,[x,y,.9],[0,0,-1]).oz,E=new Frame([x,y,z-r+out],[sin(yaw),0,cos(yaw)]);
 const s=u=>clamp(abs(u)/w),mid=u=>tilt*clamp(u/w,-1.6,1.6),top=u=>mid(u)+up*(1-s(u+.004)**2.7),bottom=u=>mid(u)-low*(1-s(u+.006)**2.2);
 const slit=(u,v)=>max(max(v-top(u),bottom(u)-v)*.72,abs(u)-w);
 /** Надевает веки на лицо: d — расстояние до лица без глаз, a — сторона без знака. */
 const lids=(d,a,Y,Z)=>{const L=E.at(a,Y,Z),u=L.X,v=L.Y,q=L.Z,b=sqrt(u*u+v*v+q*q)-r;if(b>.09||q<-.02)return d;
  const over=v-top(u),wide=step(w*1.12,w*.62,abs(u-.004)),fold=step(-.002,.008,over)*step(.05,.026,over)*wide;d=smin(d,b-.0105-.0065*fold,.024);
  d+=.003*exp(-((over-.04)**2)/.00003)*wide;
  return smax(d,-max(slit(u,v),-(b+.008),-q),.0055)};
 /** Линия ресниц: точка на краю верхнего века. */
 const edge=(u,h=.013)=>{const v=top(u),q=sqrt(max(0,(r+h)**2-u*u-v*v));return E.out(u,v,q)};
 const under=(u,h=.011)=>{const v=bottom(u),q=sqrt(max(0,(r+h)**2-u*u-v*v));return E.out(u,v,q)};
 const line=[];{const n=11;let p=null;for(let i=0;i<=n;i++){const u=-w*.86+w*1.84*i/n,c=edge(u),k=long?.0024+.0062*(i/n)**.9:.0022+.0022*sin(Math.PI*i/n);if(p)line.push([...p[0],...c,p[1],k]);p=[c,k]}
  // Стрелка у внешнего уголка и отдельные ресницы.
  if(long){const tip=E.out(w*1.34,tilt+.03,sqrt(max(0,(r+.008)**2-(w*1.3)**2)));line.push([...p[0],...tip,p[1],.0012]);
  for(const [t,l,a] of [[.6,.018,.3],[.71,.026,.5],[.81,.034,.7],[.9,.04,.9],[.97,.036,1.15]]){const u=-w+2*w*t,c=edge(u,.014);line.push([...c,...V.add(c,E.dir(l*sin(a),l*cos(a),l*.4)),.0056,.0007])}
  for(const [t,l] of [[.72,.012],[.86,.014]]){const u=-w+2*w*t,c=under(u);line.push([...c,...V.add(c,E.dir(l*.6,-l*.8,l*.35)),.0022,.0007])}}}
 const lashes=(X,Y,Z)=>{let d=9;for(const c of line)d=min(d,capsule(X,Y,Z,...c));return d};
 const lo=[9,9,9],hi=[-9,-9,-9];for(const c of line)for(const k of [0,3])for(let e=0;e<3;e++){lo[e]=min(lo[e],c[k+e]-.014);hi[e]=max(hi[e],c[k+e]+.014)}
 return {E,r,w,yaw,top,bottom,slit,lids,lashes,lo,hi}};
