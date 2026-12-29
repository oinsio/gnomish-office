// Лепка гномов: голова, руки, штаны и сумки. Сменные вещи лежат отдельно: goggles.mjs, shirts.mjs, aprons.mjs, gloves.mjs и boots.mjs.
import {clamp,mix,step,smin,smax,cut,sphere,ellipsoid,capsule,box,disc,tube,shell,gear,noise,fbm,random,Frame,hit,V} from './sdf.mjs';import {socket} from './face.mjs';
import {rgb,put,over,leather,brass,steel,cloth,stitch,thread,buckle,buckleO,LEATHER,DARK,GLOVE,BRASS} from './paint.mjs';import {NECK,KINDS,LOOK,HOLDS,PALM,BELT as BY,belt as beltOf,crease} from './figure.mjs';import {hem,beardBones} from './motion.mjs';import {beard} from './beards.mjs';import {laughing} from './laugh.mjs';import {KITS} from './kits.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,PI,exp,floor}=Math;

export const sculpt=kind=>{const G=KINDS[kind],like=G.like??kind,boy=like==='boy',girl=like==='girl',elder=like==='elder',sage=kind==='sage',jolly=kind==='jolly',O=NECK,P=[],{chin,cheek,jowl,bridge,wings,eye:slit,lips,shade,glow,freckles}={...LOOK,...G.look};
 const add=(name,node,o)=>P.push({name,node,k:1,h:.01,limit:.6,...o,tris:Math.round((o.tris||1000)*(node==='Body'?.72:.85))});
 const SK=rgb(G.skin),blush=rgb('#d9482f'),deep=rgb('#93401f'),lit=rgb('#f3b080');
 // ─── Голова ───
 const skull=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,O+.375,-.03,girl?.322:.335,.31,.325),ellipsoid(x,y,z,0,O+(girl?.168:.165),.05,G.jaw,girl?.182:.195,girl?.245:.25),.17);
  d=smin(d,sphere(x,y,z,0,O+(girl?chin[0]:jolly?-.028:sage?.014:boy?.022:.03),girl?chin[1]:jolly?.192:.2,girl?chin[2]:jolly?.082:boy?.07:.078),girl?.14:.12);d=smin(d,sphere(a,y,z,girl?cheek[0]:.15,O+(girl?cheek[1]:jolly?.152:.14),.185,girl?cheek[2]:jolly?.107:.102),.1);return girl&&jowl?smin(d,sphere(a,y,z,jowl[0],O+jowl[1],.15,jowl[2]),.1):d};
 const [lipY,bend,mouthW]=G.mouth??(girl?[.054,6.2,.07]:[.043,4.4,.098]),mouthY=x=>lipY+bend*x*x;
 const nose=(x,y,z)=>{const a=abs(x),r=G.nose;let d=smin(sphere(x,y,z,0,O+.148,.318+r*.45,r),girl?capsule(x,y,z,0,O+.165,.3,0,O+.27,.262,r*bridge,r*(bridge-.15)):capsule(x,y,z,0,O+.17,.32,0,O+.3,.295,r*.62,r*.5),.045);return smin(d,sphere(a,y,z,r*(girl?wings[0]:.82),O+(girl?.139:.135),.31+r*.2,r*(girl?wings[1]:.55)),.022)};
 const earF=new Frame([.292,O+.205,-.045],[.42,-.02,1],[-.1,1,0]);
 const EL=girl?.41:.4,earIn=(u,v,w)=>capsule(u,v,(w-.036)*1.55,.05,-.004,0,EL*.84,.032,0,girl?.098:.09,.006),ear=(x,y,z)=>{const L=earF.at(x,y,z),u=L.X,v=L.Y,w=L.Z+u*u*.9;const up=.1*u/EL+.09*(u/EL)**2,W=(w+.008)*2.3;let d=capsule(u,v-up*.9,W,.02,.0,0,EL,.035,0,girl?.128:.118,.014);d=smin(d,capsule(u,v,W,-.03,-.055,0,.09,-.035,0,.06,.055),.06);
  const inn=earIn(u,v-up*.9,w);d=smax(d,-inn,.018);d=smin(d,capsule(u,v,w*1.4,.07,-.04,.0,.14,.03,.0,.016,.012),.04);d=smin(d,sphere(u,v,w,.055,-.02,.012,.018),.02);return d*.45};
 const neck=(x,y,z)=>smin(capsule(x,y,z,0,O-.17,-.03,0,O+.05,-.015,girl?.085:.1),ellipsoid(x,y,z,0,O-.17,.02,.115,.1,.112),.06);
 const base=(x,y,z)=>smin(smin(smin(skull(x,y,z),neck(x,y,z),.045),nose(x,y,z),.028),ear(abs(x),y,z),.03);
 const eye=socket(skull,girl?{x:.145,y:O+.243,r:.118,yaw:.23,out:.012,...slit}:jolly?{x:.15,y:O+.25,r:.119,yaw:.23,w:.088,up:.061,low:.05,tilt:.002,out:.012}:boy?{x:.148,y:O+.246,r:.115,yaw:.23,w:.082,up:.044,low:.051,tilt:.004,out:.01}:{x:.15,y:O+.246,r:.11,yaw:.23,w:.077,up:.031,low:.043,tilt:-.006,out:.008}),lipZ=hit(skull,[0,O+(G.mouth?lipY:.05),.9],[0,0,-1]).oz,laugh=G.laugh&&laughing(G,skull,lipZ);
 /** fine добавляет складку рта и ямку на подбородке. На сетке они слишком узкие и рвутся, поэтому живут только в рельефе. calm — рот закрыт у того, кто умеет смеяться. */
 const face0=(x,y,z,fine,calm)=>{let d=base(x,y,z);
  if(z>.05)d=eye.lids(d,abs(x),y,z);
  if(girl){if(z>.05){if(z>.1&&y<O+.17){const q=y-O-mouthY(x),t=abs(x)/mouthW;
    // Верхняя губа тоньше нижней, а уголки рта утоплены, поэтому улыбка видна и без краски.
    d=smin(d,ellipsoid(x,q,z,0,lips.up[1],lipZ-.012,...lips.up),.012);d=smin(d,ellipsoid(x,q,z,0,-lips.low[1]-.001,lipZ-.012,...lips.low),.014);
    if(fine)d+=.0055*exp(-(q*q)/.00002)*step(1.08,.6,t)+.003*exp(-((abs(x)-mouthW)**2+q*q)/.00016)+.0025*exp(-(x*x/.0005+(q+lips.h[1]+.014)**2/.00016))}}return d}
  // У смеющегося гнома рот вырезан в лице.
  if(laugh&&!calm)return z>.08&&y<O+.2?laugh.carve(d,x,y,z):d;
  // Губы и улыбка.
  if(z>.1&&y<O+.2){const q=y-O-mouthY(x),e=abs(x)/mouthW,k=clamp(1-e*e);d=smin(d,ellipsoid(x,q,z,0,.008,lipZ-.012,.05,.008,.022),.012);d=smin(d,ellipsoid(x,q,z,0,-.0135,lipZ-.012,.042,.012,.026),.014);
   if(fine)d+=.006*exp(-(q*q)/.000022)*step(1.08,.6,e)+.0035*exp(-((abs(x)-mouthW)**2+q*q)/.0002)+.003*exp(-(x*x/.0007+(q+.042)**2/.0002))}
  return d};
 const HR=G.hair.map(rgb),HL=x=>{const a=abs(x);return sage?O+.52+.085*step(.015,.13,a)-.1*step(.17,.27,a):girl?O+.53-.9*a*a+.06*exp(-a*a/.002):O+.5+.055*step(.02,.14,a)-.03*step(.0,.03,.03-a)};
 // Лоб, виски и затылок: выше этой линии растут волосы.
 const hairline=(x,y,z)=>{const a=abs(x),front=HL(x)-1.6*max(0,a-.17)**1.35*2.4,back=O+.02,t=step(.06,-.1,z);return y-mix(max(front,O+.2),back,t)};
 const strap=(x,y,z)=>shell(skull(x,y,z),.016,.008,max(abs(y-O-.262)-.034,z-.235,-z-.32),.005);
 const dots=(()=>{const R=random(5),l=[];while(l.length<46){const u=(R()*2-1)*.26,v=.115+R()*.085;if(abs(u)<.05&&R()<.6)continue;if(((abs(u)-.15)/.11)**2+((v-.155)/.045)**2<1||abs(u)<.05&&v>.15)l.push([u,O+v,0.0018+R()*.0018,.25+R()*.35])}return l})();
 /** Тени и складка на веках, тёмный край у ресниц. У закрытых век краска верхнего тянется вниз до места, где они сходятся. */
 const lidPaint=(a,y,z,o,shut)=>{const L=eye.E.at(a,y,z),u=L.X,v=L.Y,ov=v-eye.top(u),un=eye.bottom(u)-v,k=step(1.2,.7,abs(u-.004)/eye.w)*step(-.01,.03,L.Z),sl=eye.slit(u,v);if(girl&&shade)over(o,rgb(shade[0]),step(-.004,.004,ov)*step(.046,.012,ov)*step(1.25,.85,abs(u-.004)/eye.w)*step(-.01,.03,L.Z)*shade[1]);
   over(o,rgb('#a94a26'),(shut?step(-.003,.003,v-eye.seam(u)):step(-.004,.004,ov))*step(.05,.026,ov)*k*.6);over(o,lit,exp(-(((ov-.023)/.01)**2))*step(.8,.2,abs(u-.01)/eye.w)*.35*k);over(o,rgb('#6b2412'),exp(-(((ov-.041)/.005)**2))*k*.6);
   over(o,blush,step(-.004,.003,un)*step(.034,.008,un)*k*.35);if(shut){over(o,lit,exp(-(((v-eye.seam(u)-.03)/.014)**2))*step(1,.3,abs(u)/eye.w)*.5);over(o,rgb('#3a120c'),exp(-(((v-eye.seam(u))/.0035)**2))*step(1.1,.9,abs(u)/eye.w)*.9);return}
   over(o,rgb('#3a120c'),step(.0045,-.001,sl)*k*(v>0?.95:.55))};
 const girlSkin=(x,y,z,c,o,s,shut)=>{const a=abs(x),f=step(.04,.16,z);over(o,lit,clamp(s*.4+.08)*.6);over(o,lit,step(.33,.5,y-O)*.12*f);
  // Румянец: кончик носа, щёки, веки, подбородок и уши.
  over(o,rgb('#e0452a'),exp(-(x*x+(y-O-.144)**2)/.0021)*step(.27,.34,z)*glow.nose);over(o,rgb('#de5638'),exp(-(((a-.19)/.09)**2+((y-O-cheek[1]+.017)/.058)**2))*f*glow.cheek);over(o,blush,exp(-(x*x+(y-O-.0)**2)/.003)*f*.16);
  over(o,lit,exp(-((x+.012)**2+(y-O-.163)**2)/.00013)*step(.3,.36,z)*.75);
  const e=step(.3,.35,a)*step(O-.04,O+.03,y);if(e){over(o,blush,e*.34);const L=earF.at(a,y,z),w=L.Z+L.X*L.X*.9,up=.1*L.X/EL+.09*(L.X/EL)**2,inn=earIn(L.X,L.Y-up*.9,w),fr=step(-.25,.3,c.n[2]);over(o,rgb('#b23c1f'),step(.012,-.014,inn)*.72*fr);over(o,rgb('#5e1a10'),step(.0,-.024,inn)*step(.24,.03,L.X)*.66*fr);over(o,lit,clamp(c.cw*.9)*.45)}
  if(f&&y<O+.2){const q=y-O-mouthY(x),t=a/mouthW,h=sqrt(max(0,1-(a/lips.w)**2)),bow=1-lips.bow*exp(-x*x/.00008),up=lips.h[0]*h*bow,lo=lips.h[1]*h**.8;
   const m=q>0?step(up+.0025,up-.0035,q):step(lo+.004,lo-.005,-q);over(o,rgb(lips.tone[0]),m*(q>0?lips.tone[1]:lips.tone[2])*step(1.02,.75,a/lips.w));over(o,rgb(lips.shine),exp(-(x*x/.00024+(q+lips.h[1]*.52)**2/.00002))*.65);
   over(o,rgb('#4a120f'),exp(-q*q/.00001)*step(1.1,.5,t)*.92);over(o,deep,exp(-(((a-mouthW)/.012)**2+(q/.012)**2))*.4);over(o,deep,exp(-(x*x/.0012+(q+lips.h[1]+.017)**2/.00012))*.28)}
  if(f&&y<O+.16){for(const s of [-1,1])over(o,rgb('#5a1a10'),exp(-(((x-s*.0175)/.0085)**2+((y-O-.115)/.006)**2))*step(.31,.33,z)*.75)}
  if(f)lidPaint(a,y,z,o,shut);
  if(f&&freckles&&y<O+.215){for(const [u,v,r,k] of dots){const q=((x-u)**2+(y-v)**2)/(r*r);if(q<4)over(o,rgb('#8f3512'),step(1.6,.5,q)*k)}}
  over(o,rgb('#b0452a'),clamp(-c.cw*.8)*.4);over(o,rgb('#b0452a'),step(O+.03,O-.06,y)*.4*step(.24,.1,z));over(o,rgb('#d9603a'),step(.24,.06,y-O)*f*.24);over(o,HR[0],hairline(x,y,z)>.02&&a<.32?.85:0);o.rough=.58-exp(-(x*x+(y-O-.145)**2)/.002)*step(.3,.35,z)*.16};
 /** Краска кожи. shut — глаза закрыты, calm — рот закрыт у того, кто умеет смеяться. */
 const skin=(shut,calm)=>(x,y,z,c,o)=>{const a=abs(x);put(o,SK);const s=fbm(x*8,y*8,z*8,3);if(girl)return girlSkin(x,y,z,c,o,s,shut);over(o,lit,clamp(s*.5+.05));over(o,lit,step(.3,.5,y-O)*.14*step(.0,.2,z));
   const n=exp(-(x*x+(y-O-.14)**2)/(.0011+G.nose*.04)*.8)*step(.27,.35,z);over(o,rgb('#df4428'),n*(elder?.8:.72));over(o,lit,exp(-((x-.018)**2+(y-O-.172-G.nose*.2)**2)/.00022)*step(.3,.36,z)*.65);
   over(o,blush,exp(-((a-.19)**2*55+(y-O-.115)**2*110))*step(.05,.2,z)*(girl?.55:.46));
   const e=step(.31,.36,a)*step(O-.02,O+.05,y);if(e){over(o,blush,e*.38);const L=earF.at(a,y,z),w=L.Z+L.X*L.X*.9,up=.1*L.X/EL+.09*(L.X/EL)**2,inn=earIn(L.X,L.Y-up*.9,w),fr=step(-.25,.3,c.n[2]);over(o,rgb('#c2553a'),step(.012,-.012,inn)*.72*fr);over(o,rgb('#7e2a1e'),step(.0,-.02,inn)*step(.2,.04,L.X)*.6*fr);over(o,lit,clamp(c.cw*.8)*.3)}
   if(laugh&&!calm){if(z>.08&&y<O+.2&&laugh.paint(o,x,y,z,-base(x,y,z)))return}else if(z>.12&&y<O+.2){const q=y-O-mouthY(x),t=step(1.08,.9,a/mouthW),h=sqrt(max(0,1-(a/.06)**2)),m=q>0?step(.0145*h+.0025,.0145*h-.0035,q):step(.024*h**.8+.004,.024*h**.8-.005,-q);over(o,rgb('#b8402c'),m*t*(kind==='elder'?.3:.42));over(o,rgb('#4a140f'),exp(-q*q/.000012)*step(1.1,.5,a/mouthW)*.92);over(o,deep,exp(-(((a-mouthW)/.014)**2+(q/.014)**2))*.5);over(o,lit,exp(-(x*x/.0004+(q+.014)**2/.00003))*.4);for(const s of [-1,1])over(o,rgb('#5a1a10'),exp(-(((x-s*G.nose*.5)/.011)**2+((y-O-.112)/.007)**2))*step(.31,.34,z)*(kind==='elder'?0:.7))}
   if(z>.05){const r=sqrt((a-.155)**2+(y-O-.25)**2);over(o,deep,step(.165,.1,r)*(elder?.24:.14));lidPaint(a,y,z,o,shut)}
   over(o,deep,clamp(-c.cw*.9)*.35);over(o,deep,step(O+.03,O-.05,y)*.4*step(.2,.1,z));over(o,rgb(G.hair[1]).map(v=>v*.45),hairline(x,y,z)>.02&&a<.32?.9:0);
   // Край короткой бороды мягкий: рядом с ней сквозь кожу проступает щетина.
   if(jolly&&z>0){const e=P.head.beard(x,y,z);over(o,HR[1].map((v,i)=>mix(v,SK[i],.3)),step(.04,.004,e)*(.6+.4*clamp(s))*step(.004,.024,laugh.mouth(x,y)))}
   o.rough=.56-n*.16};
 add('лицо','Head',{keep:true,apart:['закрытые веки','ресницы закрытых век'],f:face0,min:[-.8,O-.32,-.42],max:[.8,O+.75,.48],h:girl?.0054:.0066,tris:girl?9500:6400,k:girl?1.75:1.5,soft:true,e:girl?.0014:.002,
  g:(x,y,z)=>{const d=face0(x,y,z,true);if(elder&&y>O+.36&&z>.15){let f=0;for(const k of [.42,.452,.482])f+=exp(-((y-O-k-.012*sin(x*16)-.03*x*x*8)**2)/.00001)*step(.17,.08,abs(x));return d+.0028*f}return d},
  mat:skin(false)});
 const lashes=({f,lo,hi},tris)=>({mirror:true,keep:true,f,min:lo,max:hi,h:.0026,tris,k:.5,mat:(x,y,z,c,o)=>{put(o,rgb(elder?'#2a1a1c':'#170a0e'));o.rough=.6;o.metal=0}});
 add('ресницы','Lashes',{...lashes(eye.lashes,girl?1300:420),set:'open'});
 // Закрытые веки спящего. Кожа под ними та же, поэтому тени от лица на них не нужны: они легли бы ободком.
 add('закрытые веки','Lids',{mirror:true,keep:true,set:'shut',apart:['лицо'],f:eye.cover.f,g:(x,y,z)=>{const L=eye.E.at(x,y,z);return eye.cover.f(x,y,z)+.004*exp(-(((L.Y-eye.seam(L.X))/.0035)**2))*step(1.1,.9,abs(L.X)/eye.w)},min:eye.cover.lo,max:eye.cover.hi,h:.0045,tris:700,k:1.5,soft:true,mat:skin(true)});
 add('ресницы закрытых век','Lids',{...lashes(eye.shutLashes,girl?1100:360),set:'shut'});
 // ─── Подложка волос ───
 const HC=[O+.4,-.05];
 const cap=(x,y,z)=>{const a=atan2(x,z+.02),d=skull(x,y,z)-.017-(girl?.018:.024)*step(0,.16,hairline(x,y,z));return smax(d,-hairline(x,y,z)-.004*sin(a*38)-.004*sin(a*61),.03)};
 add('волосы у корней','Head',{f:cap,g:(x,y,z)=>{const a=atan2(x,z+.05);return cap(x,y,z)+.0022*sin(a*90+noise(x*9,y*9,z*9)*5)},min:[-.42,O-.05,-.45],max:[.42,O+.78,.36],h:.0105,tris:1700,k:.7,mat:(x,y,z,c,o)=>{put(o,HR[1]);const a=atan2(x,z+.05),s=noise(a*22,y*5,z*3);over(o,HR[0],.5+s*.35);over(o,HR[2],clamp(s-.3)*.4);o.rough=.62},under:true});
 P.head={O,skull,face:(x,y,z)=>face0(x,y,z,false,true),hairline,eye,ear};
 // Резинка хвоста: кожаная полоска между двумя латунными кольцами и шестерёнка сбоку.
 if(G.tail){const ax=V.unit([-.16,.72,-.62]),B=[-.02,O+.655,-.248],tie=new Frame(B,ax,[0,0,1]),cog=new Frame(tie.out(.052,.052,.004),V.unit([.5,.5,.7]),ax),ringD=(x,y,z)=>{const L=tie.at(x,y,z);return min(tube(L.X,L.Y,L.Z,0,0,-.026,.079,.011,.008,.004),tube(L.X,L.Y,L.Z,0,0,.026,.077,.011,.008,.004))},bandD=(x,y,z)=>{const L=tie.at(x,y,z);return tube(L.X,L.Y,L.Z,0,0,0,.073,.011,.026,.006)};P.head.tie={B,ax};
  add('резинка хвоста','Head',{f:(x,y,z)=>{const L=cog.at(x,y,z);return min(bandD(x,y,z),ringD(x,y,z),gear(L.X,L.Y,L.Z-.03,.042,.008))},min:[-.16,O+.53,-.38],max:[.12,O+.79,-.12],h:.0048,tris:1500,k:1.3,mat:(x,y,z,c,o)=>bandD(x,y,z)<ringD(x,y,z)-.001&&bandD(x,y,z)<.004?leather(o,x,y,z,c,DARK):brass(o,x,y,z,c)})}
 if(G.chin){const {f:whole,node,low,tones,ring}=beard[G.chin](G,skull),f=laugh?(x,y,z)=>smax(whole(x,y,z),.022-laugh.mouth(x,y),.01):whole;P.head.beard=f;add('основа бороды',node,{f,g:(x,y,z)=>f(x,y,z)+.003*sin(atan2(x,z)*70+noise(x*12,y*12,z*12)*5),min:[-.36,low,-.08],max:[.36,O+(jolly?.42:.3),.42],h:.0105,tris:900,k:.7,soft:true,mat:(x,y,z,c,o)=>{put(o,rgb(tones[0]));const s=noise(atan2(x,z)*24,y*6,1);over(o,rgb(tones[1]),clamp(.35-s*.5));o.rough=.7}});
  if(ring)add('кольцо бороды','Beard',{keep:true,...ring,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)})}
 if(laugh){add(laugh.part.name,'Head',laugh.part);
  // Закрытый рот лежит на лице накладкой и по краю полого уходит под кожу, как закрытые веки.
  const cover=fine=>(x,y,z)=>{const m=laugh.mouth(x,y),d=face0(x,y,z,fine,true);return max(d-.0022+.012*step(.008,.024,m),m-.026,-d-.009,.12-z)};
  add('закрытый рот','Mouth',{keep:true,set:'calm',apart:['лицо','зубы и язык'],f:cover(),g:cover(true),min:[-.18,O-.11,.12],max:[.18,O+.15,.36],h:.0052,tris:900,k:1.5,soft:true,mat:skin(false,true)})}
 if(kind==='elder')
  add('рот','Head',{f:(x,y,z)=>ellipsoid(x,y,z,0,O+.052,.268,.062,.03,.04),min:[-.1,O,.18],max:[.1,O+.11,.34],h:.006,tris:160,k:1,soft:true,mat:(x,y,z,c,o)=>{put(o,rgb('#4a1512'));over(o,rgb('#d8715c'),step(O+.045,O+.033,y));over(o,rgb('#f3e6d2'),step(O+.062,O+.066,y)*.9);o.rough=.35}});
 // ─── Руки ───
 // Рукав закрывает локоть, поэтому голое только запястье между рукавом и крагой. Сама крага лежит в gloves.mjs.
 const AY=1.286,arm=(x,y,z)=>capsule(x,y,z,.5,AY,-.01,.68,AY,0,girl?.058:elder?.074:.066,girl?.052:.058);
 add('предплечье','Body',{mirror:true,keep:true,f:arm,min:[.4,1.18,-.11],max:[.77,1.4,.11],h:.01,tris:260,k:.8,soft:true,mat:(x,y,z,c,o)=>{put(o,SK);over(o,blush,.14);over(o,lit,clamp(c.n[1])*.25);o.rough=.58}});
 /** Точка на пальце, который прижат к предмету: side к большому пальцу, top к тыльной стороне, on вдоль предмета, gap — от оси предмета до середины пальца. */
 const pad=({at,along,side,top},gap,a,b,on=0)=>V.add(at,V.add(V.mul(along,on),V.add(V.mul(side,a*gap),V.mul(top,b*gap)))),PEN=HOLDS.pen;
 /** Согнутые пальцы от указательного до мизинца и большой: толщина и суставы. */
 const FINGERS={
  // Как ручку: указательный палец лежит сверху, большой прижимает сбоку, средний подпирает снизу, а безымянный и мизинец подогнуты под ладонь.
  write:[[.0262,[.9,.008,.061],[.972,.026,.066],pad(PEN,.044,-.2,.98,.004)],[.027,[.9,.008,.021],[.99,.0,.024],pad(PEN,.044,-.78,-.62,.012)],[.026,[.9,.008,-.02],[.972,-.02,-.014],[.955,-.088,.004],[.915,-.092,0]],[.0235,[.9,.006,-.059],[.955,-.024,-.05],[.935,-.084,-.034],[.9,-.086,-.03]],[.032,[.805,-.012,.052],[.882,-.046,.124],pad(PEN,.044,.92,-.4,-.02)]],
  // Как отвёртку: пальцы обнимают рукоять наискосок, а большой вытянут вдоль неё к стержню.
  turn:[[.0262,[.9,.008,.061],[.992,-.004,.074],[1.012,-.075,.088],[.968,-.126,.092]],[.027,[.9,.008,.021],[.975,-.014,.03],[.978,-.092,.04],[.918,-.13,.045]],[.026,[.9,.008,-.02],[.952,-.03,-.014],[.932,-.105,-.004],[.872,-.13,.002]],[.0235,[.9,.004,-.059],[.932,-.036,-.05],[.9,-.1,-.042],[.845,-.12,-.036]],[.032,[.805,-.012,.052],[.868,-.026,.108],pad(HOLDS.driver,.06,.86,.5,.125)]]};
 const finger=(x,y,z,[r,...path])=>{let d=9;for(let i=1;i<path.length;i++)d=smin(d,capsule(x,y,z,...path[i-1],...path[i],r*(1-(i-1)*.05),r*(1-i*.05)),.01);return d};
 // Ладонь бывает пяти видов: кулак держит рукоять, раскрытая машет и носит куб, у третьей большой палец смотрит вверх, четвёртая держит карандаш, а пятая отвёртку. Движение включает нужную.
 const GS=G.hand,hc=PALM,glove0=pose=>(x,y,z)=>{const X=(x-hc[0])/GS+.775,Y=(y-AY)/GS,Z=z/GS;let d=smin(box(X,Y,Z,.848,.002,0,.056,.04,.074,.034),capsule(X,Y,Z,.74,0,0,.8,0,0,.05,.05),.05);
  if(pose==='open'){for(let i=0;i<4;i++){const q=[.061,.021,-.02,-.059][i],s=[.97,1.04,1,.88][i],l=[.15,.17,.158,.125][i],w=q*1.55;d=smin(d,smin(capsule(X,Y,Z,.895,.004,q,.895+l*.5,.002,(q+w)/2,.0265*s,.0255*s),capsule(X,Y,Z,.895+l*.5,.002,(q+w)/2,.895+l,-.008,w,.0255*s,.0225*s),.012),.009)}
   return smin(d,smin(capsule(X,Y,Z,.8,-.008,.052,.845,-.014,.108,.034,.029),capsule(X,Y,Z,.845,-.014,.108,.9,-.016,.146,.029,.0235),.012),.022)*GS}
  if(FINGERS[pose]){const [thumb,...rest]=FINGERS[pose].toReversed();for(const f of rest.reverse())d=smin(d,finger(X,Y,Z,f),.009);return smin(d,finger(X,Y,Z,thumb),.022)*GS}
  for(let i=0;i<4;i++){const q=[.063,.022,-.02,-.06][i],s=[.97,1.04,1,.88][i],a=.9+.006*(i===1);let f=smin(capsule(X,Y,Z,a,.008,q,.952*1,-.016*s,q*1.02,.0265*s,.0265*s),capsule(X,Y,Z,.952,-.016*s,q*1.02,.948,-.066*s,q*1.0,.0265*s,.025*s),.012);f=smin(f,capsule(X,Y,Z,.948,-.066*s,q,.9,-.083*s,q*.98,.025*s,.0225*s),.012);d=smin(d,f,.009)}
  let t=pose==='thumb'?smin(capsule(X,Y,Z,.82,-.006,.05,.842,-.004,.115,.036,.031),capsule(X,Y,Z,.842,-.004,.115,.832,.008,.18,.031,.026),.012):smin(capsule(X,Y,Z,.805,-.012,.052,.852,-.034,.1,.034,.029),capsule(X,Y,Z,.852,-.034,.1,.905,-.058,.088,.029,.0245),.012);return smin(d,t,.022)*GS};
 const gl=pose=>{const palm=glove0(pose);return (x,y,z)=>min(palm(x,y,z),max(sqrt((y-AY)**2+z*z)-G.wrist+.004,.63-x,x-.8))};
 for(const pose of ['fist','open','thumb','write','turn']){const f=gl(pose);add('перчатка','Hand-'+pose,{mirror:true,sided:true,set:'hand '+pose,keep:true,f:(x,y,z)=>f(x,y,z)-.0035*crease(x,y,z,13)*step(.74,.79,x)*step(.88,.82,x),min:[.58,1.08,-.19],max:[{open:1.18,write:1.13,turn:1.13}[pose]??1.06,1.42,.28],h:.0072,tris:pose==='open'?2500:2100,k:1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,GLOVE);over(o,GLOVE[2],step(.008,-.01,c.cv)*.1)}})}
 // ─── Штаны ───
 const LX=.155,leg=(x,y,z)=>{let d=smin(capsule(x,y,z,.118,.86,-.005,LX,.5,.008,girl?.112:.12,girl?.102:.112),ellipsoid(x,y,z,LX+.004,.415,-.004,girl?.115:.128,.085,girl?.12:.136),.06);return d};
 const trousers=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,.86,0,G.waist*.98,.13,G.waist*.84),leg(a,y,z),.05);return d-.011*crease(y+a*.35,x*1.5,z*1.5,10)*step(.88,.7,y)-.007*crease(y-a*.5,x,z,17)*step(.56,.44,y)};
 const TR=rgb(G.trousers);add('штаны','Body',{f:trousers,min:[-.34,.3,-.26],max:[.34,1.02,.26],h:.0105,tris:2400,k:.75,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,TR);const a=abs(x);if(y<.75)over(o,TR.map(v=>v*.45),exp(-((z+.01)**2)/.000012)*(a>LX?.6:0))}});
 // ─── Пояс ───
 const belt=beltOf(G),beltF=(x,z,up)=>hit(belt,[x*4,BY,z*4],[-x,0,-z],up);
 add('ремень','Body',{f:belt,min:[-.34,.86,-.34],max:[.34,1.01,.38],h:.0078,tris:1300,k:1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,DARK);over(o,thread,stitch(abs(y-BY-z*.05)-.042,atan2(x,z)*.25)*.6)}});
 if(KITS[kind]){for(const {name,...o} of KITS[kind](G))add(name,'Body',o);return P}
 const b1=beltF(boy?-.05:girl?.06:0,.3),b2=beltF(.16,.27),b3=beltF(girl?-.12:-.27,.25),b5=beltF(-.3,-.02),b6=beltF(0,-.3);
 add('пряжки ремня','Body',{keep:true,f:(x,y,z)=>{let L=b1.at(x,y,z),d=girl?buckleO(L,.043):buckle(L,.053,.052,.01);if(boy){L=b2.at(x,y,z);d=min(d,buckle(L,.047,.048,.01))}else{L=b3.at(x,y,z);d=min(d,box(L.X,L.Y,L.Z,0,0,.006,.032,.044,.008,.004),sphere(L.X,L.Y,L.Z,0,0,.015,.012))}
  L=b6.at(x,y,z);d=min(d,box(L.X,L.Y,L.Z,0,0,.005,.035,.043,.008,.004));L=b5.at(x,y,z);return min(d,box(L.X,L.Y,L.Z,0,0,.005,.026,.043,.008,.004))},min:[-.42,.86,-.36],max:[.42,1.02,.42],h:.0052,tris:1500,k:1.35,e:.0008,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)});
 // ─── Сумки и инструменты на ремне ───
 const side=girl?-1:1,pA=new Frame([side*(G.waist+.105),.79,.075],[side*1,.12,.42]),pB=new Frame([side*(G.waist+.085),.8,-.085],[side*1,.12,-.5]),pC=new Frame([-side*(G.waist+.075),.81,.0],[-side*1,.1,.1]);
 const pouch=(L,w,h,t)=>{const k=1-.12*(L.Y/h);return box(L.X/k,L.Y,L.Z,0,0,0,w,h,t,.02)},flap=(L,w,h,t)=>{const e=max(abs(L.X)-w-.006,L.Y-h-.012,h*.25-L.Y+.35*abs(L.X)*abs(L.X)/w);return shell(box(L.X,L.Y,L.Z,0,0,0,w,h,t,.022),.006,.0075,e,.005)};
 const open=(L,w,h,t)=>cut(pouch(L,w,h,t),box(L.X,L.Y,L.Z,0,h,0,w-.014,.05,t-.014,.012),.006);
 const bags=(x,y,z)=>{let L=pA.at(x,y,z),d=boy?open(L,.058,.088,.043):elder?open(L,.05,.075,.04):min(pouch(L,.062,.08,.043),flap(L,.062,.08,.043));d=min(d,box(L.X,L.Y,L.Z,0,.13,-.032,.02,.06,.009,.005));if(boy)d=min(d,shell(pouch(L,.058,.088,.043),.004,.006,abs(L.Y-.055)-.018,.004));L=pB.at(x,y,z);d=min(d,boy?open(L,.05,.092,.042):elder?min(pouch(L,.068,.088,.048),flap(L,.068,.088,.048)):open(L,.052,.092,.04));d=min(d,box(L.X,L.Y,L.Z,0,.13,-.03,.02,.05,.009,.005));if(boy)d=min(d,shell(pouch(L,.05,.092,.042),.004,.006,abs(L.Y-.06)-.018,.004));L=pC.at(x,y,z);d=min(d,pouch(L,.05,.062,.034),flap(L,.05,.062,.034));return min(d,box(L.X,L.Y,L.Z,0,.1,-.022,.02,.05,.009,.005))};
 add('сумки','Body',{keep:true,f:bags,min:[-.42,.66,-.2],max:[.42,1.0,.2],h:.006,tris:2900,k:1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,[rgb('#7a4a30'),LEATHER[1],LEATHER[2]])}});
 add('кнопки сумок','Body',{keep:true,f:(x,y,z)=>{let L=pA.at(x,y,z),d=sphere(L.X,L.Y,L.Z,0,boy?.055:.03,.052,.013);d=min(d,box(L.X,L.Y,L.Z,0,-.078,0,.05,.012,.045,.004));L=pB.at(x,y,z);d=min(d,sphere(L.X,L.Y,L.Z,0,boy?.06:.035,elder?.06:.05,.013));L=pC.at(x,y,z);return min(d,sphere(L.X,L.Y,L.Z,0,.02,.046,.011))},min:[-.42,.66,-.2],max:[.42,.93,.2],h:.0055,tris:700,k:1.1,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)});
 const wrench=(L,s=1)=>{const u=L.X,v=L.Y,w=L.Z;let d=box(u,v,w,0,.0,0,.0115,.11,.0055,.003);const r=disc(u,v,w,0,.118,0,.031,.0075,.003);d=smin(d,r,.012);d=cut(d,box(u,v,w,.004,.14,0,.0125,.026,.03,.002),.003);return min(d,cut(disc(u,v,w,0,-.12,0,.021,.0075,.003),disc(u,v,w,0,-.12,0,.01,.03,.001),.002))};
 const wF=elder?new Frame(pA.out(.095,.015,.018),pA.dir(.2,0,1)):new Frame(pA.out(-.018,.105,.0),pA.dir(0,.05,1),pA.dir(-.16,1,0)),cF=new Frame(pB.out(.0,.14,0),pB.dir(0,0,1),pB.dir(.1,1,0));
 add('инструменты','Body',{keep:true,f:(x,y,z)=>{let d=wrench(wF.at(x,y,z));const L=cF.at(x,y,z);if(!elder)d=min(d,girl?capsule(L.X,L.Y,L.Z,0,-.06,0,0,.03,0,.011,.011):min(box(L.X,L.Y,L.Z,0,.02,0,.024,.048,.013,.01),capsule(L.X,L.Y,L.Z,0,-.12,0,0,-.02,0,.0095)));if(girl){const q=wF.at(x,y,z);d=min(d,capsule(q.X,q.Y,q.Z,.045,-.06,0,.05,.06,0,.0095,.0095))}return d},min:[-.5,.62,-.24],max:[.5,1.1,.22],h:.0052,tris:900,k:1.1,mat:(x,y,z,c,o)=>steel(o,x,y,z,c)});
 return P};
/** Какие кости ведут точку. Возвращает пары «кость, вес». side — сторона парной вещи: широкий сапог может заходить за середину, но ведёт его своя нога. */
export const weigh=(name,node,x,y,z,side=x>=0?1:-1)=>{if(node==='Gnome_Beard')return name==='кольцо бороды'?[['beard.m',1]]:beardBones(x,y,z,'tied');if(/^(Gnome_(Head|Lashes|Lids|Mouth)|Goggles)/.test(node)){const h=name==='лицо'?step(1.32,1.43,y+max(0,z-.05)*1.3+max(0,abs(x)-.12)):1;return [['head',h],['chest',1-h]]}
 const s=side>0?'.l':'.r',a=abs(x),spine=()=>{const c=step(1.0,1.16,y),h=step(1.0,.87,y);return [['chest',c],['hips',h],['spine',1-c-h]]};
 if(/^Boots/.test(node)){const f=step(.29,.2,y),t=step(.1,.2,z)*f;return [['lowerleg'+s,1-f],['foot'+s,f-t],['toes'+s,t]]}
 // Подол ведут свои кости, и всё, что на нём лежит, идёт за ними: кайма, заклёпки и петли. Мерные инструменты висят в петлях, поэтому берут доли с их высоты.
 const tools=name==='мерные инструменты';if(tools||/юбка/.test(name)||/^Apron/.test(node)&&/заклёпки|окантовка/.test(name)&&y<.93){const [l,r,h]=hem(x,tools?.858:y);return [['apron.l',l],['apron.r',r],['hips',h]]}
 // Рука поворачивает только то, что лежит снаружи от проймы, иначе подмышка заходит в бок. Живот деда шире проймы, но рука его не тянет, поэтому у него ниже подмышки её вес пропадает. У остальных от этого на боках вмятины.
 if(/^(рубашка|жилет)$/.test(name)){const u=step(-.035,.085,(a-.225)*.958+(y-1.16)*.287)*(/-elder$/.test(node)?step(1.1,1.18,y):1);return [['upperarm'+s,u],...spine().map(([b,w])=>[b,w*(1-u)])]}
 // Всё, что ниже локтя, ведёт предплечье. Гнётся только запястье.
 if(/рукав|предплечье|перчатка|краг/.test(name)){const h=step(.755,.815,a);return [['lowerarm'+s,1-h],['hand'+s,h]]}
 if(name==='штаны'){const u=step(.93,.8,y),k=step(.56,.44,y),e=mix(.006,.05,step(.72,.84,y)),b=step(-e,e,x)*u;return [['hips',1-u],['upperleg.l',b*(1-k)],['lowerleg.l',b*k],['upperleg.r',(u-b)*(1-k)],['lowerleg.r',(u-b)*k]]}
 if(/сумки|кнопки|инструменты/.test(name)){const w=step(.86,.72,y)*.35;return [['upperleg'+s,w],['hips',1-w]]}
 return /ремень|ремня/.test(name)?[['hips',1]]:/тубус/.test(name)?[['chest',1]]:spine()};
