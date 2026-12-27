// Ботинки. Ступня у всех гномов одинаковая, поэтому любая пара подходит любому гному.
import {clamp,mix,step,smin,smax,cut,sphere,ellipsoid,capsule,box,disc,shell,noise,fbm,hit} from './sdf.mjs';import {rgb,put,over,leather,brass,steel,buckle,buckleO,stitch,thread,LEATHER,DARK} from './paint.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,floor}=Math,LX=.155,CUFF=.352;
/** cap — латунный носок, plated — латунные полосы вместо ремней и стальная подошва, fur — меховая опушка, rubber — высокие резиновые сапоги. */
export const BOOTS={brass:{hide:'#5b372b',cap:true},leather:{hide:'#6e4430'},plated:{hide:'#4a2d24',cap:true,plated:true},fur:{hide:'#7d4a35',fur:true},rubber:{hide:'#17645f',rubber:true}};
const crease=(u,v,w,k)=>{const q=noise(u*k,v*3.2,w*3.2)+.5*noise(u*k*1.9+7,v*5,w*5);return 1-abs(q)*1.7};
const foot=(x,y,z)=>{let d=smin(capsule(x,y,z,LX+.004,.105,-.045,LX+.012,.1,.15,.092,.108),ellipsoid(x,y,z,LX+.014,.105,.185,.122,.098,.125),.06);d=smin(d,capsule(x,y,z,LX,.12,-.035,LX,.345,-.012,.092,.1),.07);return smax(d,-(y-.035),.012)};
const sole=(x,y,z)=>{const q=min(capsule(x,0,z,LX+.004,0,-.05,LX+.012,0,.15,.108,.122),ellipsoid(x,0,z,LX+.014,0,.187,.137,.1,.14)),b=abs(y-.029)-.029+.007,a=q+.007,p=max(a,0),r=max(b,0);let d=sqrt(p*p+r*r)+min(max(a,b),0)-.007;d=smax(d,-box(x,y,z,LX,0,.03,.2,.02,.03,.004),.008);const s=.052,k=z-floor(z/s+.5)*s;return smax(d,-max(abs(k)-.0085,y-.021,-(q+.024)),.004)};
const far=(x,z)=>sqrt((x-LX)**2+(z+.01)**2);
export const boots=()=>{const P=[];for(const [id,B] of Object.entries(BOOTS)){const add=(name,o)=>P.push({name,set:'boots-'+id,mirror:true,k:1,h:.01,limit:.6,...o,tris:Math.round(o.tris*.72),put:[{node:'Boots-'+id}]});
 const skin=[rgb(B.hide),LEATHER[1],LEATHER[2]],metal=(x,y,z,c,o)=>brass(o,x,y,z,c);
 if(B.rubber){const G=rgb(B.hide),light=rgb('#7fd6c2'),dark=rgb('#062b2c'),R=y=>mix(.103,.146,step(.17,.41,y));
  // Голенище полое: у стройных гномов между ним и штанами остаётся зазор.
  const top=(x,y,z)=>shell(far(x,z)-R(y),0,.009,max(y-.425,.2-y),.007),rim=(x,y,z)=>shell(far(x,z)-R(.418),.004,.011,abs(y-.417)-.015,.008),f=(x,y,z)=>min(smin(smax(foot(x,y,z),y-.27,.02),max(far(x,z)-R(y),abs(y-.24)-.05),.05),top(x,y,z),rim(x,y,z)),wave=(x,y,z)=>f(x,y,z)-.006*crease(y*1.5-z*.3,x,z,11)*step(.15,.2,y)*step(.33,.27,y);
  const paint=(x,y,z,c,o)=>{put(o,G);const s=fbm(x*7,y*7,z*7,3);over(o,dark,clamp(-c.cw*1.1)*.6);over(o,dark,clamp(.1-s)*.35);over(o,light,clamp(c.cw)*.35+clamp(c.cv)*.25);over(o,rgb('#5b4630'),step(.13,.05,y+s*.05)*.55);o.metal=0;o.rough=.27+clamp(-s)*.3};
  add('сапог',{keep:true,f:wave,min:[-.03,.0,-.19],max:[.34,.45,.38],h:.0085,tris:2500,k:.95,mat:(x,y,z,c,o)=>{paint(x,y,z,c,o);if(y>.4){put(o,rgb('#d8a13c'));over(o,rgb('#7a4f16'),clamp(-c.cv)*.6)}}});
  add('подошва',{f:sole,min:[-.02,-.01,-.19],max:[.32,.075,.36],h:.0068,tris:1100,k:.6,mat:(x,y,z,c,o)=>{put(o,rgb('#d8a13c'));over(o,rgb('#6b4314'),clamp(-c.cv*1.4)*.7+clamp(.1-fbm(x*20,y*20,z*20,2))*.5);o.rough=.6}});continue}
 add('ботинок',{f:(x,y,z)=>foot(x,y,z)-.008*crease(y*1.2-z*.5,x*2,z*2,13)*step(.32,.26,y)*step(.1,.16,y)*step(.16,.06,z),min:[-.03,.0,-.19],max:[.34,.48,.38],h:.0095,tris:1400,k:.95,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,skin);const e=abs(z-.075-(y-.1)*-.35);over(o,thread,(1-step(.002,.0035,abs(e-.004)))*step(.14,.24,.5-abs((x*30+y*30)-floor(x*30+y*30)-.5))*.5*step(.24,.18,y))}});
 add('подошва',{f:sole,min:[-.02,-.01,-.19],max:[.32,.075,.36],h:.0068,tris:1100,k:.6,mat:(x,y,z,c,o)=>B.fur?(put(o,rgb('#d9c7a0')),over(o,rgb('#6d5636'),clamp(-c.cv*1.4)*.7+clamp(-fbm(x*20,y*20,z*20,2))*.5),o.rough=.85):B.plated?(steel(o,x,y,z,c),over(o,rgb('#4c4f59'),.5)):leather(o,x,y,z,c,DARK)});
 // Голенище, ремни и носок.
 const strap=(x,y,z)=>shell(foot(x,y,z),.007,.009,max(abs(y-.165-z*.55)-.021,z-.1),.005),shaft=(x,y,z)=>shell(far(x,z)-.121-.012*step(.33,.39,y),0,.011,abs(y-CUFF)-.036,.008),straps=B.fur?strap:(x,y,z)=>min(shaft(x,y,z),strap(x,y,z));
 add('ремни ботинка',{keep:true,f:straps,min:[-.04,.05,-.2],max:[.34,.42,.19],h:.0078,tris:1200,k:.9,mat:(x,y,z,c,o)=>{if(B.plated)return metal(x,y,z,c,o);leather(o,x,y,z,c);if(y>.3)over(o,thread,stitch(abs(y-CUFF)-.041,atan2(x-LX,z)*.13)*.75)}});
 const outer=(x,y,z)=>min(straps(x,y,z),foot(x,y,z)),b1=hit(outer,[LX+.35,CUFF,.24],[-.75,0,-.55]),b2=hit(outer,[LX+.4,.19,.05],[-1,0,-.08]),b3=hit(outer,[LX-.06,CUFF,.4],[.15,0,-1]);
 if(B.fur){const wool=(x,y,z)=>{const r=far(x,z),a=atan2(x-LX,z+.01),c=cos(a),s=sin(a),q=sqrt((r-.117)**2+((y-.362)*.8)**2)-.037;return q-.016*fbm(c*7,y*30,s*7,3)-.005*noise(c*26,y*60,s*26)};
  add('опушка',{keep:true,soft:true,f:wool,min:[-.05,.28,-.2],max:[.35,.45,.2],h:.007,tris:2400,k:1,mat:(x,y,z,c,o)=>{put(o,rgb('#eadbbd'));over(o,rgb('#8d7049'),clamp(-c.cw*1.2)*.75+clamp(-c.cv)*.3);over(o,rgb('#fffaf0'),clamp(c.cw)*.6);o.rough=.95}})}
 if(B.cap){const rivets=[...Array(9)].map((_,i)=>{const a=(i-4)*.33,F=hit(foot,[LX+.012+sin(a)*.5,.074,.15+cos(a)*.5],[-sin(a),0,-cos(a)]);return [F.ox+sin(a)*.013,F.oy,F.oz+cos(a)*.013]});
  add('носок ботинка',{keep:true,f:(x,y,z)=>{let q=shell(foot(x,y,z),.004,.009,max(.155-z+(y-.1)*.18,.045-y),.006);for(const p of rivets)q=min(q,sphere(x,y,z,...p,.0095));return q},min:[-.02,.03,.12],max:[.32,.24,.36],h:.0068,tris:900,k:1.1,mat:metal})}
 add('пряжки ботинка',{keep:true,f:(x,y,z)=>{if(B.plated){let d=9;for(const F of [b1,b2,b3]){const L=F.at(x,y,z);d=min(d,disc(L.X,L.Y,L.Z,0,0,.004,.026,.009,.004),sphere(L.X,L.Y,L.Z,0,0,.01,.013))}return d}
  const L=b2.at(x,y,z);let d=id==='leather'?buckle(L,.026,.03):buckleO(L,.028);if(B.fur)return d;d=min(d,buckle(b1.at(x,y,z),.034,.041));const q=b3.at(x,y,z);return min(d,sphere(q.X,q.Y,q.Z,0,0,.002,.013))},min:[.02,.1,-.12],max:[.34,.42,.2],h:.0048,tris:B.fur?300:900,k:1.3,mat:metal})}
 return P};
