// Фартуки. Каждый вылеплен один раз на фигуре зелёного гнома, а потом подогнан по остальным: точка остаётся на той же высоте над телом.
import {clamp,mix,step,smin,sphere,ellipsoid,box,disc,ring,shell,gear,fbm,grad,hit,V} from './sdf.mjs';import {rgb,put,over,leather,brass,cloth,buckle,stitch,thread,BRASS,LEATHER} from './paint.mjs';import {KINDS,torso,flare} from './figure.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,exp}=Math,BASE=KINDS.boy;
const tone=(k,l=LEATHER)=>[l[0].map((v,i)=>v*k[i]),l[1],l[2]],COPPER=['#a8552c','#f0a070','#3a170c'].map(rgb);
/** bib — нагрудник, end — где кончается подол, patch — карман на груди, pouch — карман на подоле, medal — медальоны, gear — шестерёнка, fabric — ткань вместо кожи. */
export const APRONS={
 medal:{bib:true,end:.575,medal:true,hide:tone([1,1,1])},
 gear:{bib:true,end:.6,patch:true,pouch:true,gear:true,hide:tone([.93,.9,.9])},
 pocket:{bib:true,end:.575,patch:true,hide:['#6b3a26','#b56f45','#2c140d'].map(rgb)},
 denim:{bib:true,end:.545,patch:true,pouch:true,fabric:'#34486b',hide:tone([1,1,1]),metal:COPPER},
 short:{end:.665,pouch:true,fabric:'#4a5a34',hide:tone([.95,.95,.95])}};
/** Переносит точку с одной фигуры на другую: высота над поверхностью не меняется. */
const fit=(from,to)=>q=>{const d=from(...q);let p=q;for(let i=0;i<14;i++){const e=to(...p)-d;if(abs(e)<.0002)break;p=V.sub(p,V.mul(grad(to,...p,.004),e))}return p};
export const aprons=()=>{const P=[],body=torso(BASE),hem=flare(BASE),SX=BASE.shoulder*.62+.022,TOP=1.19;
 const maps=Object.fromEntries(Object.entries(KINDS).map(([k,G])=>{const t=fit(body,torso(G)),h=fit(hem,flare(G)),same=G===BASE;return [k,{body:same?q=>q:t,hem:same?q=>q:h}]}));
 for(const [id,A] of Object.entries(APRONS)){const add=(name,on,o)=>P.push({name,set:'apron-'+id,k:1,h:.01,limit:.6,...o,tris:Math.round(o.tris*.72),put:Object.keys(KINDS).map(k=>({node:`Apron-${id}-${k}`,map:q=>maps[k][on(q)](q)}))}),onBody=()=>'body',onHem=()=>'hem',byHeight=q=>q[1]<.885?'hem':'body';
  const fabric=A.fabric&&rgb(A.fabric),seam=fabric?rgb('#e2ad62'):thread,skin=(x,y,z,c,o)=>{if(!fabric)return leather(o,x,y,z,c,A.hide);cloth(o,x,y,z,c,fabric);over(o,fabric.map(v=>min(1,v*1.7+.06)),clamp(c.cv*1.4)*.6);over(o,rgb('#5a3a22'),clamp(fbm(x*9,y*9,z*9,3)*1.6-.45)*.5)},metal=(x,y,z,c,o)=>brass(o,x,y,z,c,A.metal||BRASS);
  // Лямки. У короткого фартука вместо нагрудника обычные подтяжки до пояса.
  const wide=A.bib?.028:.021,low=A.bib?1.13:.92,back=y=>SX-clamp((1.27-y)*.62,0,.25),strapE=(x,y,z)=>{const a=abs(x),b=z<-.02,e=b?min(abs(a-back(y)),abs(-a-back(y))):abs(a-SX);return max(e*(b?.87:1)-wide,(b?.9:low)-y,y-1.37,-(sqrt(x*x+(z+.02)**2)-.085))},straps=(x,y,z)=>shell(body(x,y,z),A.bib?.031:.02,.0085,strapE(x,y,z),.005);
  add('лямки',onBody,{f:straps,g:(x,y,z)=>straps(x,y,z)-.0015*stitch(strapE(x,y,z)+.009,y+z),min:[-.28,.87,-.34],max:[.28,1.46,.32],h:.0075,tris:1900,k:.85,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,[LEATHER[0].map(v=>v*.82),LEATHER[1],LEATHER[2]]);over(o,thread,stitch(strapE(x,y,z)+.009,y+z)*.75)}});
  const bibW=y=>mix(.126,.188,step(1.2,.95,y)),bibE=(x,y,z)=>max(abs(x)-bibW(y),y-TOP,.9-y,-z*3),bib=(x,y,z)=>shell(body(x,y,z),.02,.009,bibE(x,y,z),.006),patch=(x,y)=>max(abs(x)-(fabric?.092:.08),abs(y-1.065)-.05);
  if(A.bib)add('нагрудник',onBody,{f:bib,g:(x,y,z)=>{const e=bibE(x,y,z);let d=bib(x,y,z)-.004*step(-.03,-.024,e)+.003*exp(-((e+.031)**2)/.000005);if(A.patch)d-=.004*step(.002,-.002,patch(x,y));return d-.0016*stitch(e,x+y)},min:[-.24,.88,0],max:[.24,1.23,.33],h:.0075,tris:1000,k:1.1,mat:(x,y,z,c,o)=>{skin(x,y,z,c,o);over(o,seam,stitch(bibE(x,y,z),x+y)*.85);if(A.patch)over(o,seam,stitch(patch(x,y)+.006,x+y)*.8)}});
  const E=(x,y,z)=>{const a=atan2(x,z*1.12);return max(A.end-.012*cos(a*2)-y,y-.93,(abs(a)-(1.18-.1*step(.9,.6,y)))*.24)},skirt=(x,y,z)=>shell(hem(x,y,z)+.004*sin(atan2(x,z)*7+1)*step(.9,.62,y),0,.0095,E(x,y,z),.006),mid=.825,pouch=(x,y)=>max(abs(x)-(fabric?.175:.155),fabric?max(y-.86,A.end+.075-y):abs(y-mid)-.012);
  add('юбка фартука',onHem,{keep:true,f:skirt,g:(x,y,z)=>{const e=E(x,y,z);let d=skirt(x,y,z)-(z>0?.0055*step(-.034,-.028,e)-.0035*exp(-((e+.036)**2)/.000005):0);if(A.pouch&&z>0){d-=.005*step(.004,-.001,pouch(x,y));if(fabric)d+=.0035*exp(-(x*x)/.000012)*step(.0,-.01,pouch(x,y))}return d-.0016*stitch(e,x+y)+.0015*fbm(x*24,y*24,z*24,2)},min:[-.4,A.end-.055,-.16],max:[.4,.96,.4],h:.0085,tris:1800,k:1.15,mat:(x,y,z,c,o)=>{skin(x,y,z,c,o);const e=E(x,y,z);if(e>-.03)over(o,fabric?LEATHER[0]:LEATHER[1],fabric?.92:.35);over(o,seam,stitch(e,x+y)*.9);if(A.pouch&&z>0)over(o,seam,stitch(fabric?pouch(x,y)+.004:abs(y-mid+.012)-.017,x+y)*.75*(fabric?1:step(.16,.15,abs(x))))}});
  // Латунь на фартуке.
  const chest=(x,y)=>hit((a,b,c)=>min(A.bib?bib(a,b,c):9,straps(a,b,c)),[x,y,.8],[0,0,-1]),at=(a,y)=>hit(skirt,[sin(a)*.9,y,cos(a)*.9],[-sin(a),0,-cos(a)]),pin=chest(SX,A.bib?TOP-.012:.985),clasp=chest(SX,A.bib?1.232:1.12),studs=[[-.98,.9],[.98,.9],[-.98,A.end+.055],[.98,A.end+.055],...(A.bib?[[-.93,.77],[.93,.77]]:[])].map(([a,y])=>at(a,y)),cog=A.gear&&at(-.42,.7);
  const stud=(F,x,y,z,r)=>{const L=F.at(x,y,z);return min(ellipsoid(L.X,L.Y,L.Z,0,0,.002,r,r,r*.75),disc(L.X,L.Y,L.Z,0,0,.001,r*1.35,.003,.002))};
  add('заклёпки фартука',byHeight,{keep:true,rigid:true,f:(x,y,z)=>{const a=abs(x);let L=pin.at(a,y,z),d=A.medal?min(disc(L.X,L.Y,L.Z,0,0,.008,.034,.009,.004),box(L.X,L.Y,L.Z,0,.03,.006,.026,.014,.007,.003),sphere(L.X,L.Y,L.Z,0,0,.012,.0165),ring(L.X,L.Y,L.Z,0,0,.016,.0265,.0045)):sphere(L.X,L.Y,L.Z,0,0,.004,.014);
    L=clasp.at(a,y,z);d=min(d,buckle(L,A.bib?.04:.03,A.bib?.028:.026));for(const s of studs)d=min(d,stud(s,x,y,z,.0125));if(cog){L=cog.at(x,y,z);d=min(d,gear(L.X,L.Y,L.Z-.012,.055,.0085))}return d},min:[-.42,.55,-.1],max:[.42,1.32,.42],h:.0052,tris:A.gear?2600:A.medal?2300:1700,k:1.35,e:.0008,mat:metal})}
 return P};
