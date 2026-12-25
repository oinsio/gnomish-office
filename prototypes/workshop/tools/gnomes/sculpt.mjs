// Лепка гномов: голова, рубашка, руки, штаны и сумки. Сменные вещи лежат отдельно: goggles.mjs, boots.mjs и aprons.mjs.
import {clamp,mix,step,smin,smax,cut,sphere,ellipsoid,capsule,box,disc,tube,shell,gear,noise,fbm,random,Frame,hit,V} from './sdf.mjs';import {socket} from './face.mjs';
import {rgb,put,over,leather,brass,steel,cloth,stitch,thread,buckle,buckleO,LEATHER,DARK,GLOVE,BRASS} from './paint.mjs';import {NECK,KINDS,BELT as BY,torso,belt as beltOf} from './figure.mjs';import {hem} from './motion.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,PI,exp,floor}=Math;

export const sculpt=kind=>{const G=KINDS[kind],boy=kind==='boy',girl=kind==='girl',elder=kind==='elder',O=NECK,P=[];
 const add=(name,node,o)=>P.push({name,node,k:1,h:.01,limit:.6,...o,tris:Math.round((o.tris||1000)*(node==='Body'?.72:.85))});
 const SK=rgb(G.skin),blush=rgb('#d9482f'),deep=rgb('#93401f'),lit=rgb('#f3b080');
 // ─── Голова ───
 const skull=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,O+.375,-.03,girl?.322:.335,.31,.325),ellipsoid(x,y,z,0,O+(girl?.168:.165),.05,G.jaw,girl?.182:.195,girl?.245:.25),.17);
  d=smin(d,sphere(x,y,z,0,O+(girl?.026:boy?.022:.03),girl?.2:.2,girl?.06:boy?.07:.078),girl?.14:.12);d=smin(d,sphere(a,y,z,girl?.138:.15,O+(girl?.155:.14),girl?.185:.185,girl?.094:.102),girl?.1:.1);return d};
 const mouthY=x=>girl?.056+5.2*x*x+.1*x:.045+3.6*x*x+x*.13,mouthW=girl?.07:.098;
 const nose=(x,y,z)=>{const a=abs(x),r=G.nose;let d=smin(sphere(x,y,z,0,O+.148,.318+r*.45,r),girl?capsule(x,y,z,0,O+.165,.3,0,O+.27,.262,r*.55,r*.4):capsule(x,y,z,0,O+.17,.32,0,O+.3,.295,r*.62,r*.5),.045);return smin(d,sphere(a,y,z,r*(girl?.72:.82),O+(girl?.139:.135),.31+r*.2,r*(girl?.4:.55)),.022)};
 const earF=new Frame([.292,O+.205,-.045],[.42,-.02,1],[-.1,1,0]);
 const EL=girl?.41:.4,earIn=(u,v,w)=>capsule(u,v,(w-.036)*1.55,.05,-.004,0,EL*.84,.032,0,girl?.098:.09,.006),ear=(x,y,z)=>{const L=earF.at(x,y,z),u=L.X,v=L.Y,w=L.Z+u*u*.9;const up=.1*u/EL+.09*(u/EL)**2,W=(w+.008)*2.3;let d=capsule(u,v-up*.9,W,.02,.0,0,EL,.035,0,girl?.128:.118,.014);d=smin(d,capsule(u,v,W,-.03,-.055,0,.09,-.035,0,.06,.055),.06);
  const inn=earIn(u,v-up*.9,w);d=smax(d,-inn,.018);d=smin(d,capsule(u,v,w*1.4,.07,-.04,.0,.14,.03,.0,.016,.012),.04);d=smin(d,sphere(u,v,w,.055,-.02,.012,.018),.02);return d*.45};
 const neck=(x,y,z)=>smin(capsule(x,y,z,0,O-.17,-.03,0,O+.05,-.015,girl?.085:.1),ellipsoid(x,y,z,0,O-.17,.02,.115,.1,.112),.06);
 const base=(x,y,z)=>smin(smin(smin(skull(x,y,z),neck(x,y,z),.045),nose(x,y,z),.028),ear(abs(x),y,z),.03);
 const eye=socket(skull,girl?{x:.145,y:O+.243,r:.118,yaw:.23,w:.087,up:.041,low:.057,tilt:.008,out:.012,lashes:true}:boy?{x:.148,y:O+.246,r:.115,yaw:.23,w:.082,up:.044,low:.051,tilt:.004,out:.01}:{x:.15,y:O+.246,r:.11,yaw:.23,w:.077,up:.031,low:.043,tilt:-.006,out:.008}),lipZ=hit(skull,[0,O+.05,.9],[0,0,-1]).oz;
 const face0=(x,y,z)=>{let d=base(x,y,z);
  if(z>.05)d=eye.lids(d,abs(x),y,z);
  if(girl){if(z>.05){if(z>.1&&y<O+.17){const q=y-O-mouthY(x),t=abs(x)/mouthW;
    // Верхняя губа тоньше нижней, а уголки рта утоплены, поэтому улыбка видна и без краски.
    d=smin(d,ellipsoid(x,q,z,0,.0085,lipZ-.012,.042,.0085,.022),.012);d=smin(d,ellipsoid(x,q,z,0,-.013,lipZ-.012,.034,.012,.026),.014);
    d+=.0055*exp(-(q*q)/.000018)*step(1.08,.75,t)+.004*exp(-((abs(x)-mouthW)**2+q*q)/.00016);d+=.003*exp(-(x*x/.0004+(q+.04)**2/.00012))}}return d}
  // Губы и улыбка.
  if(z>.1&&y<O+.2){const q=y-O-mouthY(x),e=abs(x)/mouthW,k=clamp(1-e*e);d=smin(d,ellipsoid(x,q,z,0,.008,lipZ-.012,.05,.008,.022),.012);d=smin(d,ellipsoid(x,q,z,0,-.0135,lipZ-.012,.042,.012,.026),.014);
   d+=.006*exp(-(q*q)/.00002)*step(1.08,.75,e)+.005*exp(-((abs(x)-mouthW)**2+q*q)/.0002);d+=.004*exp(-(x*x/.0006+(q+.042)**2/.00016))}
  return d};
 const HR=G.hair.map(rgb),HL=x=>{const a=abs(x);return girl?O+.53-.9*a*a+.06*exp(-a*a/.002):O+.5+.055*step(.02,.14,a)-.03*step(.0,.03,.03-a)};
 // Лоб, виски и затылок: выше этой линии растут волосы.
 const hairline=(x,y,z)=>{const a=abs(x),front=HL(x)-1.6*max(0,a-.17)**1.35*2.4,back=O+.02,t=step(.06,-.1,z);return y-mix(max(front,O+.2),back,t)};
 const strap=(x,y,z)=>shell(skull(x,y,z),.016,.008,max(abs(y-O-.262)-.034,z-.235,-z-.32),.005);
 const dots=(()=>{const R=random(5),l=[];while(l.length<46){const u=(R()*2-1)*.26,v=.115+R()*.085;if(abs(u)<.05&&R()<.6)continue;if(((abs(u)-.15)/.11)**2+((v-.155)/.045)**2<1||abs(u)<.05&&v>.15)l.push([u,O+v,0.0018+R()*.0018,.25+R()*.35])}return l})();
 /** Тени и складка на веках, тёмный край у ресниц. */
 const lidPaint=(a,y,z,o)=>{const L=eye.E.at(a,y,z),u=L.X,v=L.Y,ov=v-eye.top(u),un=eye.bottom(u)-v,k=step(1.2,.7,abs(u-.004)/eye.w)*step(-.01,.03,L.Z),sl=eye.slit(u,v);
   over(o,rgb('#a94a26'),step(-.004,.004,ov)*step(.05,.026,ov)*k*.6);over(o,lit,exp(-(((ov-.023)/.01)**2))*step(.8,.2,abs(u-.01)/eye.w)*.35*k);over(o,rgb('#6b2412'),exp(-(((ov-.041)/.005)**2))*k*.6);
   over(o,blush,step(-.004,.003,un)*step(.034,.008,un)*k*.35);over(o,rgb('#3a120c'),step(.0045,-.001,sl)*k*(v>0?.95:.55))};
 const girlSkin=(x,y,z,c,o,s)=>{const a=abs(x),f=step(.04,.16,z);over(o,lit,clamp(s*.4+.08)*.6);over(o,lit,step(.33,.5,y-O)*.12*f);
  // Румянец: кончик носа, щёки, веки, подбородок и уши.
  over(o,rgb('#e0452a'),exp(-(x*x+(y-O-.144)**2)/.0021)*step(.27,.34,z)*.92);over(o,rgb('#de5638'),exp(-(((a-.19)/.09)**2+((y-O-.138)/.058)**2))*f*.62);over(o,blush,exp(-(x*x+(y-O-.0)**2)/.003)*f*.16);
  over(o,lit,exp(-((x+.012)**2+(y-O-.163)**2)/.00013)*step(.3,.36,z)*.75);
  const e=step(.3,.35,a)*step(O-.04,O+.03,y);if(e){over(o,blush,e*.34);const L=earF.at(a,y,z),w=L.Z+L.X*L.X*.9,up=.1*L.X/EL+.09*(L.X/EL)**2,inn=earIn(L.X,L.Y-up*.9,w),fr=step(-.25,.3,c.n[2]);over(o,rgb('#b23c1f'),step(.012,-.014,inn)*.72*fr);over(o,rgb('#5e1a10'),step(.0,-.024,inn)*step(.24,.03,L.X)*.66*fr);over(o,lit,clamp(c.cw*.9)*.45)}
  if(f&&y<O+.2){const q=y-O-mouthY(x),t=a/mouthW,h=sqrt(max(0,1-(a/.049)**2)),bow=1-.28*exp(-x*x/.00008),up=.0155*h*bow,lo=.026*h**.8;
   const m=q>0?step(up+.0025,up-.0035,q):step(lo+.004,lo-.005,-q);over(o,rgb('#b8322c'),m*(q>0?.72:.6)*step(1.02,.75,a/.049));over(o,rgb('#ff9f88'),exp(-((x+.008)**2/.00022+(q+.0135)**2/.00002))*.65);
   over(o,rgb('#4a120f'),exp(-q*q/.0000075)*step(1.1,.7,t)*.92);over(o,deep,exp(-(((a-mouthW)/.012)**2+(q/.012)**2))*.4);over(o,deep,exp(-(x*x/.0012+(q+.043)**2/.00012))*.28)}
  if(f&&y<O+.16){for(const s of [-1,1])over(o,rgb('#5a1a10'),exp(-(((x-s*.0175)/.0085)**2+((y-O-.115)/.006)**2))*step(.31,.33,z)*.75)}
  if(f)lidPaint(a,y,z,o);
  if(f&&y<O+.215){for(const [u,v,r,k] of dots){const q=((x-u)**2+(y-v)**2)/(r*r);if(q<4)over(o,rgb('#8f3512'),step(1.6,.5,q)*k)}}
  over(o,rgb('#b0452a'),clamp(-c.cw*.8)*.4);over(o,rgb('#b0452a'),step(O+.03,O-.06,y)*.4*step(.24,.1,z));over(o,rgb('#d9603a'),step(.24,.06,y-O)*f*.24);over(o,HR[0],hairline(x,y,z)>.02&&a<.32?.85:0);o.rough=.58-exp(-(x*x+(y-O-.145)**2)/.002)*step(.3,.35,z)*.16};
 add('лицо','Head',{f:face0,min:[-.8,O-.32,-.42],max:[.8,O+.75,.48],h:girl?.0054:.0066,tris:girl?9500:6400,k:girl?1.75:1.5,soft:true,e:girl?.0014:.002,
  g:(x,y,z)=>{const d=face0(x,y,z);if(elder&&y>O+.36&&z>.15){let f=0;for(const k of [.42,.452,.482])f+=exp(-((y-O-k-.012*sin(x*16)-.03*x*x*8)**2)/.00001)*step(.17,.08,abs(x));return d+.0028*f}return d},
  mat:(x,y,z,c,o)=>{const a=abs(x);put(o,SK);const s=fbm(x*8,y*8,z*8,3);if(girl)return girlSkin(x,y,z,c,o,s);over(o,lit,clamp(s*.5+.05));over(o,lit,step(.3,.5,y-O)*.14*step(.0,.2,z));
   const n=exp(-(x*x+(y-O-.14)**2)/(.0011+G.nose*.04)*.8)*step(.27,.35,z);over(o,rgb('#df4428'),n*(elder?.8:.72));over(o,lit,exp(-((x-.018)**2+(y-O-.172-G.nose*.2)**2)/.00022)*step(.3,.36,z)*.65);
   over(o,blush,exp(-((a-.19)**2*55+(y-O-.115)**2*110))*step(.05,.2,z)*(girl?.55:.46));
   const e=step(.31,.36,a)*step(O-.02,O+.05,y);if(e){over(o,blush,e*.38);const L=earF.at(a,y,z),w=L.Z+L.X*L.X*.9,up=.1*L.X/EL+.09*(L.X/EL)**2,inn=earIn(L.X,L.Y-up*.9,w),fr=step(-.25,.3,c.n[2]);over(o,rgb('#c2553a'),step(.012,-.012,inn)*.72*fr);over(o,rgb('#7e2a1e'),step(.0,-.02,inn)*step(.2,.04,L.X)*.6*fr);over(o,lit,clamp(c.cw*.8)*.3)}
   if(z>.12&&y<O+.2){const q=y-O-mouthY(x),t=step(1.08,.9,a/mouthW),h=sqrt(max(0,1-(a/.06)**2)),m=q>0?step(.0145*h+.0025,.0145*h-.0035,q):step(.024*h**.8+.004,.024*h**.8-.005,-q);over(o,rgb('#b8402c'),m*t*(elder?.3:.42));over(o,rgb('#4a140f'),exp(-q*q/.000009)*step(1.1,.7,a/mouthW)*.92);over(o,deep,exp(-(((a-mouthW)/.014)**2+(q/.014)**2))*.5);over(o,lit,exp(-((x+.01)**2/.0004+(q+.014)**2/.00003))*.4);for(const s of [-1,1])over(o,rgb('#5a1a10'),exp(-(((x-s*G.nose*.5)/.011)**2+((y-O-.112)/.007)**2))*step(.31,.34,z)*(elder?0:.7))}
   if(z>.05){const r=sqrt((a-.155)**2+(y-O-.25)**2);over(o,deep,step(.165,.1,r)*(elder?.24:.14));lidPaint(a,y,z,o)}
   over(o,deep,clamp(-c.cw*.9)*.35);over(o,deep,step(O+.03,O-.05,y)*.4*step(.2,.1,z));over(o,rgb(G.hair[1]).map(v=>v*.45),hairline(x,y,z)>.02&&a<.32?.9:0);o.rough=.56-n*.16}});
 add('ресницы','Lashes',{mirror:true,keep:true,f:eye.lashes,min:eye.lo,max:eye.hi,h:.0026,tris:girl?1300:420,k:.5,mat:(x,y,z,c,o)=>{put(o,rgb(elder?'#2a1a1c':'#170a0e'));o.rough=.6;o.metal=0}});
 // ─── Подложка волос ───
 const HC=[O+.4,-.05];
 const cap=(x,y,z)=>{const a=atan2(x,z+.02),d=skull(x,y,z)-.017-(girl?.018:.024)*step(0,.16,hairline(x,y,z));return smax(d,-hairline(x,y,z)-.004*sin(a*38)-.004*sin(a*61),.03)};
 add('волосы у корней','Head',{f:cap,g:(x,y,z)=>{const a=atan2(x,z+.05);return cap(x,y,z)+.0022*sin(a*90+noise(x*9,y*9,z*9)*5)},min:[-.42,O-.05,-.45],max:[.42,O+.78,.36],h:.0105,tris:1700,k:.7,mat:(x,y,z,c,o)=>{put(o,HR[1]);const a=atan2(x,z+.05),s=noise(a*22,y*5,z*3);over(o,HR[0],.5+s*.35);over(o,HR[2],clamp(s-.3)*.4);o.rough=.62},under:true});
 P.head={O,skull,face:face0,hairline,eye};
 // Резинка хвоста: кожаная полоска между двумя латунными кольцами и шестерёнка сбоку.
 if(girl){const ax=V.unit([-.16,.72,-.62]),B=[-.02,O+.655,-.248],tie=new Frame(B,ax,[0,0,1]),cog=new Frame(tie.out(.052,.052,.004),V.unit([.5,.5,.7]),ax),ringD=(x,y,z)=>{const L=tie.at(x,y,z);return min(tube(L.X,L.Y,L.Z,0,0,-.026,.079,.011,.008,.004),tube(L.X,L.Y,L.Z,0,0,.026,.077,.011,.008,.004))},bandD=(x,y,z)=>{const L=tie.at(x,y,z);return tube(L.X,L.Y,L.Z,0,0,0,.073,.011,.026,.006)};P.head.tie={B,ax};
  add('резинка хвоста','Head',{f:(x,y,z)=>{const L=cog.at(x,y,z);return min(bandD(x,y,z),ringD(x,y,z),gear(L.X,L.Y,L.Z-.03,.042,.008))},min:[-.16,O+.53,-.38],max:[.12,O+.79,-.12],h:.0048,tris:1500,k:1.3,mat:(x,y,z,c,o)=>bandD(x,y,z)<ringD(x,y,z)-.001&&bandD(x,y,z)<.004?leather(o,x,y,z,c,DARK):brass(o,x,y,z,c)})}
 if(elder){const beard=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,O+.0,.16,.225,.165,.16),capsule(a,y,z,.262,O+.2,.02,.17,O+.0,.12,.055,.085),.08);return smax(d,-sphere(x,y,z,0,O+.085,.37,.075),.03)};
  P.head.beard=beard;add('основа бороды','Head',{f:beard,g:(x,y,z)=>beard(x,y,z)+.003*sin(atan2(x,z)*70+noise(x*12,y*12,z*12)*5),min:[-.36,O-.22,-.08],max:[.36,O+.3,.4],h:.0105,tris:900,k:.7,soft:true,mat:(x,y,z,c,o)=>{put(o,rgb('#c9ccd8'));const s=noise(atan2(x,z)*24,y*6,1);over(o,rgb('#8f97b0'),clamp(.35-s*.5));o.rough=.7}});
  add('рот','Head',{f:(x,y,z)=>ellipsoid(x,y,z,0,O+.052,.268,.062,.03,.04),min:[-.1,O,.18],max:[.1,O+.11,.34],h:.006,tris:160,k:1,soft:true,mat:(x,y,z,c,o)=>{put(o,rgb('#4a1512'));over(o,rgb('#d8715c'),step(O+.045,O+.033,y));over(o,rgb('#f3e6d2'),step(O+.062,O+.066,y)*.9);o.rough=.35}})}
 // ─── Туловище и рубашка ───
 const bodyT=torso(G);
 const sr=girl?.088:elder?.108:.1,crease=(u,v,w,k)=>{const q=noise(u*k,v*3.2,w*3.2)+.5*noise(u*k*1.9+7,v*5,w*5);return (1-abs(q)*1.7)};
 const sleeve0=(x,y,z)=>smin(capsule(x,y,z,.16,1.262,-.005,.27,1.287,0,sr*.92,sr*1.08),capsule(x,y,z,.27,1.287,0,.4,1.284,0,sr*1.08,sr*.98),.04);
 const roll=(x,y,z)=>{const r=sqrt((y-1.284)**2+z*z),a=atan2(z,y-1.284);return min(sqrt(((x-.425)*.85)**2+(r-sr*.86)**2)-.031,sqrt(((x-.398)*.8)**2+(r-sr*.92-.004*sin(a*3))**2)-.03)};
 const shirt0=(x,y,z)=>{const a=abs(x),b=bodyT(x,y,z);let d=smin(b,sleeve0(a,y,z),.07);const w=crease(a*1.1+y*.6,y*1.4,z,9)*.011*step(.1,.2,a)*step(1.05,1.15,y)+crease(y,x*.8,z,8)*.006*step(1.2,1.0,y);d=smax(d-w+.004,a-.43,.01);
  // Расстёгнутый ворот.
  const open=max(abs(x)-(y-1.225)*.42,1.235-y,-z);return smax(smax(d,-smax(open,b-.03,.01),.012),.91-y,.01)};
 const SH=rgb(G.shirt),CU=rgb(G.cuff);
 add('рубашка','Body',{keep:true,f:shirt0,min:[-.54,.84,-.3],max:[.54,1.42,.3],h:.0095,tris:3000,k:.9,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,SH);if(z>0&&y<1.24&&y>1.1){over(o,SH.map(v=>v*.5),exp(-((x-.012)**2)/.000006)*.7)}}});
 const cuffs=(x,y,z)=>roll(x,y,z)-crease(atan2(z,y-1.284)*.25,x*2,0,9)*.004;
 add('закатанный рукав','Body',{mirror:true,f:cuffs,min:[.34,1.13,-.16],max:[.48,1.44,.16],h:.0075,tris:700,k:.9,mat:(x,y,z,c,o)=>cloth(o,x,y,z,c,CU)});
 // Воротник: коническая полоса вокруг шеи с двумя острыми уголками впереди.
 const collar=(x,y,z)=>{const r=sqrt(x*x+(z+.022)**2),a=abs(atan2(x,z+.022)),t=clamp((1.385-y)/.085,-1,3),R=.112+.07*clamp((1.385-y)/.085,0,1.6)**1.1+(girl?-.012:0),edge=max(y-1.392,1.392-y-(.07+.05*exp(-(((a-.62)/.2)**2))),(.2+.3*clamp(t,0,1.4)-a)*.13);return shell((r-R)*.78,0,.0085,edge,.006)};
 add('воротник','Body',{f:collar,min:[-.24,1.22,-.24],max:[.24,1.42,.24],h:.006,tris:900,k:1,keep:true,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,SH.map(v=>min(1,v*1.05)))}});
 // ─── Руки ───
 const AY=1.286,arm=(x,y,z)=>capsule(x,y,z,.34,AY,0,.64,AY,0,girl?.056:elder?.072:.064,girl?.05:.056);
 add('предплечье','Body',{mirror:true,keep:true,f:arm,min:[.24,1.18,-.11],max:[.75,1.4,.11],h:.01,tris:420,k:.8,soft:true,mat:(x,y,z,c,o)=>{put(o,SK);over(o,blush,.14+step(.46,.52,x)*step(.55,.5,x)*.22*clamp(-c.n[2]*2+.5));over(o,lit,clamp(c.n[1])*.25);o.rough=.58}});
 const GS=girl?1.08:1.2,hc=[.775,AY,0],glove0=(x,y,z)=>{const X=(x-hc[0])/GS+.775,Y=(y-AY)/GS,Z=z/GS;let d=smin(box(X,Y,Z,.848,.002,0,.056,.04,.074,.034),capsule(X,Y,Z,.74,0,0,.8,0,0,.05,.05),.05);
  for(let i=0;i<4;i++){const q=[.063,.022,-.02,-.06][i],s=[.97,1.04,1,.88][i],a=.9+.006*(i===1);let f=smin(capsule(X,Y,Z,a,.008,q,.952*1,-.016*s,q*1.02,.0265*s,.0265*s),capsule(X,Y,Z,.952,-.016*s,q*1.02,.948,-.066*s,q*1.0,.0265*s,.025*s),.012);f=smin(f,capsule(X,Y,Z,.948,-.066*s,q,.9,-.083*s,q*.98,.025*s,.0225*s),.012);d=smin(d,f,.009)}
  let t=smin(capsule(X,Y,Z,.805,-.012,.052,.852,-.034,.1,.034,.029),capsule(X,Y,Z,.852,-.034,.1,.905,-.058,.088,.029,.0245),.012);return smin(d,t,.022)*GS};
 const GR=girl?.062:elder?.076:.07,gaunt=(x,y,z)=>{const r=sqrt((y-AY)**2+z*z),R=GR+.026*step(.64,.535,x)+.006*step(.7,.74,x);return shell((r-R),0,.009,max(.535-x,x-.752),.006)};
 const gl=(x,y,z)=>min(glove0(x,y,z),max(sqrt((y-AY)**2+z*z)-GR+.004,.6-x,x-.8));
 add('перчатка','Body',{mirror:true,keep:true,f:(x,y,z)=>gl(x,y,z)-.0035*crease(x,y,z,13)*step(.74,.79,x)*step(.88,.82,x),min:[.58,1.12,-.18],max:[1.06,1.42,.2],h:.0072,tris:2300,k:1.1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,GLOVE);over(o,GLOVE[2],step(.008,-.01,c.cv)*.1)}});
 add('краги','Body',{mirror:true,keep:true,f:gaunt,g:(x,y,z)=>{const e=min(x-.535,.752-x);return gaunt(x,y,z)-.004*step(.016,.011,e)+.0035*exp(-((e-.0175)**2)/.000004)},min:[.52,1.14,-.13],max:[.77,1.43,.13],h:.0068,tris:900,k:1.1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,girl?LEATHER.map((v,i)=>v.map((q,e)=>mix(q,BRASS[i][e],.3))):LEATHER);const a=atan2(z,y-AY);over(o,thread,stitch(-(x-.535)-.008,a*.09)*.8);if(x<.55)over(o,BRASS[0],.55)}});
 const bands=girl?[.585,.655,.725]:[.71],cuffB=(x,y,z)=>{const r=sqrt((y-AY)**2+z*z),a=atan2(z,y-AY);let d=9;for(const b of bands){const R=GR+.026*step(.64,.535,b)+.006*step(.7,.74,b)+.011;d=min(d,shell(r-R,0,.007,abs(x-b)-(girl?.013:.019),.004));const n=8,s=PI*2/n,k=(a/s-floor(a/s+.5))*s;d=min(d,sphere(x,r*cos(k),r*sin(k),b,R+.006,0,.0088))}const n=6,s=PI*2/n,k=((a+.3)/s-floor((a+.3)/s+.5))*s;return girl?d:min(d,sphere(x,r*cos(k),r*sin(k),.575,GR+.026*step(.64,.535,.575)+.009,0,.0095))};
 add('ремешки краг','Body',{mirror:true,keep:true,f:cuffB,min:[.55,1.16,-.13],max:[.76,1.41,.13],h:.0055,tris:girl?1700:1000,k:1.1,mat:(x,y,z,c,o)=>{const r=sqrt((y-AY)**2+z*z);brass(o,x,y,z,c);if(!girl&&c.cv<.35&&x>.6)leather(o,x,y,z,c,DARK)}});
 // ─── Штаны ───
 const LX=.155,leg=(x,y,z)=>{let d=smin(capsule(x,y,z,.118,.86,-.005,LX,.5,.008,girl?.112:.12,girl?.102:.112),ellipsoid(x,y,z,LX+.004,.415,-.004,girl?.115:.128,.085,girl?.12:.136),.06);return d};
 const trousers=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,.86,0,G.waist*.98,.13,G.waist*.84),leg(a,y,z),.05);return d-.011*crease(y+a*.35,x*1.5,z*1.5,10)*step(.88,.7,y)-.007*crease(y-a*.5,x,z,17)*step(.56,.44,y)};
 const TR=rgb(G.trousers);add('штаны','Body',{f:trousers,min:[-.34,.3,-.26],max:[.34,1.02,.26],h:.0105,tris:2400,k:.75,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,TR);const a=abs(x);if(y<.75)over(o,TR.map(v=>v*.45),exp(-((z+.01)**2)/.000012)*(a>LX?.6:0))}});
 // ─── Пояс ───
 const belt=beltOf(G),beltF=(x,z,up)=>hit(belt,[x*4,BY,z*4],[-x,0,-z],up);
 add('ремень','Body',{f:belt,min:[-.34,.86,-.34],max:[.34,1.01,.38],h:.0078,tris:1300,k:1,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,DARK);over(o,thread,stitch(abs(y-BY-z*.05)-.042,atan2(x,z)*.25)*.6)}});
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
export const weigh=(name,node,x,y,z,side=x>=0?1:-1)=>{if(/^(Gnome_(Head|Lashes)|Goggles)/.test(node)){const h=name==='лицо'?step(1.32,1.43,y+max(0,z-.05)*1.3+max(0,abs(x)-.12)):1;return [['head',h],['chest',1-h]]}
 const s=side>0?'.l':'.r',a=abs(x),spine=()=>{const c=step(1.0,1.16,y),h=step(1.0,.87,y);return [['chest',c],['hips',h],['spine',1-c-h]]};
 if(/^Boots/.test(node)){const f=step(.29,.2,y),t=step(.1,.2,z)*f;return [['lowerleg'+s,1-f],['foot'+s,f-t],['toes'+s,t]]}
 if(/юбка/.test(name)||/^Apron/.test(node)&&/заклёпки/.test(name)&&y<.93){const [l,r,h]=hem(x,y);return [['apron.l',l],['apron.r',r],['hips',h]]}
 if(name==='рубашка'){const u=step(.14,.275,a)*step(1.06,1.2,y),l=step(.43,.53,a);return [['upperarm'+s,u*(1-l)],['lowerarm'+s,u*l],...spine().map(([b,w])=>[b,w*(1-u)])]}
 if(/рукав|предплечье|перчатка|краг/.test(name)){const l=step(.43,.53,a),h=step(.755,.815,a);return [['upperarm'+s,1-l],['lowerarm'+s,l*(1-h)],['hand'+s,h]]}
 if(name==='штаны'){const u=step(.93,.8,y),k=step(.56,.44,y),e=mix(.006,.05,step(.72,.84,y)),b=step(-e,e,x)*u;return [['hips',1-u],['upperleg.l',b*(1-k)],['lowerleg.l',b*k],['upperleg.r',(u-b)*(1-k)],['lowerleg.r',(u-b)*k]]}
 if(/сумки|кнопки|инструменты/.test(name)){const w=step(.86,.72,y)*.35;return [['upperleg'+s,w],['hips',1-w]]}
 return /ремень|ремня/.test(name)?[['hips',1]]:spine()};
