// Лепка котёнка: голова, туловище с лапами и хвостом, веки. Мерки те же, что у гномов: X — влево от котёнка, Y — вверх, Z — вперёд, а рост с ушами около единицы.
import {clamp,mix,step,smin,smax,sphere,ellipsoid,capsule,noise,fbm,Frame,V,curve} from './sdf.mjs';import {socket} from './face.mjs';import {rgb,put,over} from './paint.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,exp,PI}=Math;
/** Где стоят суставы. По ним двигается скелет, а лепка повторяет их места. */
export const JOINTS={Root:[0,0,0],Hips:[0,.29,-.178],Spine:[0,.29,0],Neck:[0,.37,.124],Head:[0,.45,.142],Ear_L:[.165,.8,.14],Ear_R:[-.165,.8,.14],FrontUpperLeg_L:[.1,.25,.133],FrontLowerLeg_L:[.1,.108,.133],FrontUpperLeg_R:[-.1,.25,.133],FrontLowerLeg_R:[-.1,.108,.133],BackUpperLeg_L:[.113,.25,-.187],BackLowerLeg_L:[.113,.108,-.187],BackUpperLeg_R:[-.113,.25,-.187],BackLowerLeg_R:[-.113,.108,-.187]};
/** Середина головы и кончик носа. */
export const HEAD=[0,.63,.165],NOSE=[0,.566,.452];
// ─── Голова ───
const skull=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(x,y,z,0,.645,.155,.278,.225,.232),ellipsoid(a,y,z,.135,.555,.2,.15,.118,.16),.12);
 return smin(d,capsule(x,y,z,0,.6,.35,0,.68,.3,.05,.06),.09)};
/** Носогубная часть: подушечки усов, спинка носа и подбородок. */
const muzzle=(x,y,z)=>{const a=abs(x);let d=smin(ellipsoid(a,y,z,.036,.53,.392,.054,.044,.054),capsule(x,y,z,0,.575,.4,0,.65,.34,.03,.04),.05);return smin(d,ellipsoid(x,y,z,0,.487,.372,.046,.032,.045),.022)};
const nose=(x,y,z)=>{const a=abs(x),t=(y-.566)/.02;return smin(ellipsoid(x,y,z,0,.57,.44,.026,.014,.016),sphere(a,y,z,.011,.571,.442,.012),.012)};
const face=(x,y,z)=>smin(smin(skull(x,y,z),muzzle(x,y,z),.045),nose(x,y,z),.012);
/** Рот: от носа вниз, а потом двумя дугами к щекам. Отдаёт расстояние до линии. */
const mouth=(x,y)=>{const a=abs(x),q=y-.512-7*(a-.03)**2;return min(max(abs(x),y-.556,.516-y),sqrt(q*q+max(0,a-.062)**2))};
export const EAR={F:new Frame([.158,.79,.135],[.42,.12,1],[.36,1,-.02]),long:.25,wide:.108};
/** Ухо: загнутый лепесток. u — поперёк, v — к кончику, w — вперёд. */
const earAt=(x,y,z)=>{const {F,long,wide}=EAR,L=F.at(x,y,z),u=L.X,v=L.Y,w=L.Z-4.2*u*u*(1-.5*clamp(v/long))+.32*v*v,half=wide*max(0,1-max(0,(v+.02)/(long+.02))**1.25)**.72;return {u,v,w,half,rim:v>long?sqrt(u*u+(v-long)**2):(abs(u)-half)*.82}};
const ear=(x,y,z)=>{const e=earAt(x,y,z),thick=mix(.02,.009,clamp(e.v/EAR.long));return smax(smax(e.rim,abs(e.w)-thick,.014),-.05-e.v,.02)*.72};
/** Внутренность уха: насколько точка глубоко в раковине. */
const earIn=(x,y,z)=>{const e=earAt(x,y,z);return {...e,inside:step(-.008,-.026,e.rim)*step(-.002,.006,e.w)*step(.0,.045,e.v)}};
export const eye=socket(skull,{x:.127,y:.632,r:.1,yaw:.3,w:.079,up:.066,low:.07,tilt:.007,out:.014});
const head0=(x,y,z,fine)=>{const a=abs(x);let d=smin(face(x,y,z),ear(a,y,z),.03);if(z>.1)d=eye.lids(d,a,y,z);
 if(z>.3&&fine){const m=mouth(x,y);d+=.0065*exp(-m*m/.000016)*step(.6,.55,y);d+=.004*exp(-((a-.0125)**2/.00002+(y-.566)**2/.000012))}return d};
// ─── Туловище ───
/** Линия хвоста от крестца до кончика. */
export const TAIL=curve([[0,.335,-.235],[0,.345,-.36],[0,.41,-.485],[0,.53,-.545],[0,.66,-.53],[0,.77,-.465],[0,.84,-.4]]);
/** Где на хвосте суставы, в долях его длины. Их пять, поэтому хвост гнётся плавно и может обнять спящего котёнка. */
const BENDS=[.05,.3,.46,.62,.79];
BENDS.forEach((t,i)=>JOINTS['Tail_'+(i+1)]=TAIL(t));
const line=Array.from({length:19},(_,i)=>TAIL(i/18)),girth=t=>mix(mix(.034,.043,step(0,.5,t)),.02,step(.75,1,t));
/** Расстояние до хвоста и доля его длины. */
export const tailAt=(x,y,z)=>{let best=9,t=0;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],u=V.sub(b,a),p=[x-a[0],y-a[1],z-a[2]],k=clamp(V.dot(p,u)/V.dot(u,u)),d=V.len(V.sub(p,V.mul(u,k)));if(d<best){best=d;t=(i-1+k)/18}}return {d:best,t}};
const paw=(x,y,z,cx,cz,s)=>{let d=ellipsoid(x,y,z,cx,.044,cz,.054*s,.044,.066);for(const [u,w] of [[-.036,.04],[-.0125,.056],[.0125,.056],[.036,.04]])d=smin(d,ellipsoid(x,y,z,cx+u*s,.03,cz+w,.0165*s,.026,.026),.012);return d};
const legs=(x,y,z)=>{const a=abs(x);let f=capsule(a,y,z,.093,.27,.12,.1,.075,.135,.062,.045);f=smin(f,paw(a,y,z,.102,.155,1),.03);let b=smin(ellipsoid(a,y,z,.1,.235,-.175,.072,.108,.112),capsule(a,y,z,.112,.17,-.19,.115,.095,-.21,.055,.043),.05);b=smin(b,paw(a,y,z,.116,-.178,1),.03);return min(f,b)};
const torso=(x,y,z)=>{let d=smin(ellipsoid(x,y,z,0,.315,-.055,.148,.128,.235),ellipsoid(x,y,z,0,.325,.115,.125,.138,.105),.08);return smin(d,capsule(x,y,z,0,.38,.105,0,.52,.14,.105,.12),.07)};
const body0=(x,y,z)=>{let d=smin(torso(x,y,z),legs(x,y,z),.05);const q=tailAt(x,y,z);d=smin(d,q.d-girth(q.t),.035);return smax(d,.0015-y,.012)};
// ─── Шерсть и окрас ───
/** Куда лежит шерсть: на голове от носа, на туловище от плеч к хвосту, на лапах вниз, на хвосте к кончику. */
export const flow=(part,x,y,z)=>{if(part==='голова'){const e=ear(abs(x),y,z);if(e<.012&&y>.74)return EAR.F.dir(0,1,0).map((v,i)=>i||x>0?v:-v);const back=step(.12,-.08,z);return V.unit([x*mix(1,.4,back),mix(y-NOSE[1]+.02*sin(x*20),-.35,back),mix(min(0,z-.42)*.55,-.12,back)])}
 const q=tailAt(x,y,z);if(q.t>.04&&q.d<.08)return V.unit(V.sub(TAIL(min(1,q.t+.03)),TAIL(max(0,q.t-.03))));
 const low=step(.27,.17,y),front=step(.1,.2,z)*step(.1,.22,y);return V.unit([x*.9*front,mix(-.28-.5*step(.36,.24,y),-1,max(low,front)),mix(mix(-1,-.12,low),.16,front)])};
/** Волоски: тонкие вытянутые вдоль шерсти чёрточки. */
const hairs=(part,x,y,z)=>{if(part==='голова'){const a=atan2(x,y-.56),r=V.len([x,y-.56,(z-.4)*.8]);return noise(a*15,r*11,3)*.55+noise(a*34,r*17,8)*.45}
 const q=tailAt(x,y,z);if(q.t>.05&&q.d<.09){const a=atan2(x,(y-TAIL(q.t)[1])*.8-(z-TAIL(q.t)[2])*.6);return noise(a*5,q.t*16,2)*.55+noise(a*11,q.t*26,5)*.45}
 const low=step(.24,.16,y);if(low>.5){const s=z>-.02?.133:-.187,a=atan2(abs(x)-.1,z-s);return noise(a*7,y*22,4)*.5+noise(a*16,y*34,9)*.5}const a=atan2(x,y-.3);return noise(a*9,z*15,6)*.55+noise(a*20,z*24,1)*.45};
const blob=(x,y,z,s,k)=>fbm(x*k+s,y*k+s*.7,z*k-s,2);
/** Приметы окраса в точке, каждая от 0 до 1, а граница пятна проходит по .5. Цвет им даёт coat.js, поэтому новый окрас не требует новой лепки.
    Порядок: полоски, белое, тёмные кончики, первые пятна, вторые пятна, голая кожа. */
export const marks=(part,x,y,z)=>{const a=abs(x),j=.055*noise(x*22,y*22,z*22),W=(d,w)=>clamp(.5-d/w*.5+j);let stripe=0,white=0,point=0,skin=0;
 if(part==='голова'){const e=earIn(a,y,z),onEar=step(.004,-.004,ear(a,y,z)-.004)*step(.76,.82,y);
  // Три полоски на лбу, как буква «М», две на щеке и полоски на макушке.
  const top=step(.7,.74,y)*step(-.1,.0,z),fade=step(.93,.86,y+max(0,.15-z)*.6);
  stripe=max(W(abs(a-.043-.12*max(0,y-.73))-.0095,.014)*step(.715,.735,y),W(a-.0085,.014)*step(.745,.765,y))*top;stripe=max(stripe,W(abs(a-.098-.2*max(0,y-.74))-.009,.014)*step(.735,.75,y)*top);
  for(const [y0,k] of [[.6,.25],[.55,.1]])stripe=max(stripe,W(abs(y-y0-k*(a-.24))-.0095*step(.17,.24,a),.014)*step(.195,.225,a)*step(-.05,.02,z));
  stripe=max(stripe,W(abs(sin((z+.03*cos(a*9))*30+1.2))*.032-.012,.02)*step(.06,-.0,z)*step(.6,.68,y));stripe*=1-onEar;
  // Белое растёт от губ: сначала подбородок и подушечки, потом нос и полоса на лбу, потом щёки.
  const m=sqrt((a/.085)**2+((y-.515)/.052)**2),blaze=max(a/.05,(y-.6)/.24+.35),low=sqrt((a/.24)**2+((y-.47)/.16)**2);white=max(1.42-m*.42,.98-blaze*.38,.8-low*.35)*step(.16,.26,z);white=max(white,(.62-step(.44,.58,y)*.6)*step(.05,.2,z));
  point=max(onEar,step(.2,.06,sqrt(x*x+(y-.585)**2))*step(.22,.32,z));
  skin=max(e.inside*.98,step(.0025,-.0015,nose(x,y,z)-.0015)*step(.4,.42,z))}
 else{const q=tailAt(x,y,z),tail=step(.03,.09,q.t)*step(.13,.09,q.d),leg=step(.26,.17,y),up=step(.24,.4,y);
  const ring=abs(sin(q.t*PI*5.2+.5));stripe=tail*max(W(.55-ring,.5),step(.86,.9,q.t));
  const band=abs(sin((z+.05*cos(x*11)+.02*noise(x*6,y*9,z*4))*18+.9));stripe=max(stripe,(1-tail)*(1-leg)*max(W((.55-band)*.1-.03*up+.02,.05)*step(.2,.3,y),W(a-.013,.02)*step(.38,.42,y)*step(.12,.05,z)));
  const cuff=abs(sin((y+.06*a)*46+.3));stripe=max(stripe,leg*W((.8-cuff)*.06,.03)*step(.06,.085,y));
  // Белые носочки, грудка и живот, потом бока, а кончик хвоста отдельно.
  const sock=1.12-y*3.3,chest=1.18-sqrt((a/.14)**2+((y-.36)/.22)**2+(max(0,.24-z)/.13)**2)*.42,belly=.98-max(0,y-.17)*3.2-abs(z+.02)*.4;white=max(leg*sock,chest*(1-leg*.4),belly*step(.32,.2,y));white=mix(white,mix(0,.78,step(.78,.86,q.t)),tail);
  point=max(tail*step(.05,.4,q.t),leg*step(.2,.07,y));
  if(y<.012){for(const s of [.155,-.178]){const px=a-(s>0?.102:.116),pz=z-s,main=sqrt((px/.026)**2+((pz+.012)/.02)**2);let t=9;for(const [u,w] of [[-.034,.032],[-.012,.046],[.012,.046],[.034,.032]])t=min(t,sqrt((px-u)**2+(pz-w)**2)/.0095);skin=max(skin,step(1.08,.95,min(main,t)))}}}
 // Под подбородком и на грудке полосок и пятен нет: тёмное там похоже на грязь.
 const clean=part==='голова'?step(.52,.47,y)*step(-.06,.04,z):step(.08,.16,z)*step(.17,.24,y),spot=(seed,size,less)=>clamp(.5+(blob(x,y,z,seed,size)-less)*2.2+j-clean);
 const one=spot(7.3,3.6,.1),two=spot(31.7,3.9,.12);return [stripe*(1-clean),clamp(white+j*.6),point,one,two,skin].map(v=>clamp(v))};
// ─── Краска ───
const PINK=rgb('#e58f86'),DEEP=rgb('#8a3a3c'),LIP=rgb('#4a2226');
/** Шерсть красим серым: окрас ляжет поверх. Своего цвета здесь только нос, уши, подушечки, губы и тёмный ободок глаз. */
const pelt=part=>(x,y,z,c,o)=>{const a=abs(x),s=hairs(part,x,y,z),k=clamp(.8+s*(part==='голова'?.21:.28)+clamp(c.cw)*.12-clamp(-c.cw)*.2);put(o,[k,k,k]);o.rough=.86;o.metal=0;const skin=marks(part,x,y,z)[5];
 if(skin>.01){const own=PINK.slice(),p={r:own[0],g:own[1],b:own[2]};if(part==='голова'){const e=earIn(a,y,z);if(y>.75){over(p,DEEP,step(.1,-.02,e.v)*.75+step(.0,-.05,e.rim)*.25);over(p,rgb('#f6b9a6'),step(-.03,-.008,e.rim)*.5)}else{over(p,rgb('#f7b3a8'),step(.568,.582,y)*.6);over(p,DEEP,exp(-((a-.0125)**2/.00003+(y-.565)**2/.00002)))}}over(o,[p.r,p.g,p.b],skin);o.rough=mix(o.rough,part==='голова'&&y<.7?.38:.6,skin)}
 if(part==='голова'&&z>.1){if(y<.6){const m=mouth(x,y);over(o,LIP,exp(-m*m/.000014)*step(.33,.36,z)*.95);
   // Тёмные точки, откуда растут усы.
   for(const [u,v] of [[.05,.541],[.066,.535],[.057,.527],[.074,.521],[.047,.522]])over(o,LIP,step(.0045,.002,sqrt((a-u)**2+(y-v)**2))*.55)}
  const L=eye.E.at(a,y,z),sl=eye.slit(L.X,L.Y),near=step(-.01,.03,L.Z)*step(eye.w+.006,eye.w-.004,abs(L.X));over(o,LIP.map(v=>v*.4),step(.0085,.0015,sl)*near*.96);over(o,[1,1,1],step(.026,.012,sl)*step(.009,.014,sl)*near*.35)}
 if(part==='туловище'){if(y<.05){const s=z>0?.155:-.178,cx=s>0?.102:.116;for(const u of [-.024,0,.024])over(o,[.42,.38,.38],exp(-((a-cx-u)**2)/.000008)*step(s+.035,s+.055,z)*step(.045,.03,y)*.7)}}};
/** Рельеф шерсти: виден только вблизи и в бликах. */
const relief=(part,f,deep)=>(x,y,z)=>{const d=f(x,y,z);return d>.03||d<-.03?d:d-deep*hairs(part,x,y,z)};
// ─── Веки ───
/** Точка на глазу: u — поперёк, v — вверх, h — высота над яблоком. */
const onEye=(u,v,h)=>eye.E.out(u,v,sqrt(max(0,(eye.r+h)**2-u*u-v*v)));
/** Веко. Оно вылеплено опущенным и накрывает весь разрез вместе с тёмным ободком. Открывает его кость: она поворачивает веко вверх, под бровь, и чуть сжимает, чтобы оно не вылезало из-под кожи. */
const LID=.0075,lidMesh=side=>{const nu=26,nv=20,P=[],F=[],W=eye.w+.027;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=mix(-W,W,i/nu),v=mix(eye.bottom(u)-.03,eye.top(u)+.032,j/nv),e=min(i,nu-i,j,nv-j);const [x,y,z]=onEye(u,v,e?e>1?LID:LID*.7:-.008);P.push(side*x,y,z)}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;F.push(...side>0?[a,a+1,b+1,a,b+1,b]:[a,b+1,a+1,a,b,b+1])}return {P:Float64Array.from(P),F:Int32Array.from(F)}};
/** Где сходятся закрытые веки: дуга провисает вниз. */
const seam=u=>eye.bottom(u)*.72+.004;
/** Тёмный ободок вокруг глаза: гладкая трубочка по краю разреза, у внешнего уголка она толще. */
export const rims=()=>{const M={P:[],N:[],uv:[],F:[]},n=56,m=6,{w,top,bottom}=eye,at=q=>{const a=q/n*2*PI,u=(w+.001)*cos(a),t=sin(a);return onEye(u,mix(bottom(u)-.0015,top(u)+.0015,t*.5+.5),.0072)},ring=Array.from({length:n},(_,q)=>at(q));
 for(const s of [1,-1]){const V0=M.P.length/3;ring.forEach((p,q)=>{const T=V.unit(V.sub(ring[(q+1)%n],ring[(q+n-1)%n])),out=V.unit(V.sub(p,[eye.E.ox,eye.E.oy,eye.E.oz])),B=V.cross(T,out),a=q/n*2*PI,r=.0036+.0018*step(-.2,1,sin(a))+.001*step(.4,1,cos(a));for(let j=0;j<m;j++){const b=j/m*2*PI,d=V.add(V.mul(out,cos(b)*.8),V.mul(B,sin(b))),c=V.add(p,V.mul(d,r)),k=V.unit(d);M.P.push(s*c[0],c[1],c[2]);M.N.push(s*k[0],k[1],k[2]);M.uv.push(.5,.5)}});
  for(let q=0;q<n;q++)for(let j=0;j<m;j++){const a=V0+q*m+j,b=V0+q*m+(j+1)%m,c=V0+(q+1)%n*m+j,d=V0+(q+1)%n*m+(j+1)%m;s>0?M.F.push(a,c,d,a,d,b):M.F.push(a,d,c,a,b,d)}}return M};
/** k — насколько подробна картинка в этом месте: под прядями краску не видно, поэтому место на картинке отдано мордочке, ушам и лапам. */
export const kitten=()=>{const P=[],add=(name,node,o)=>P.push({name,node,h:.008,limit:.6,dim:.66,keep:true,mat:pelt(name),marks:(x,y,z)=>marks(name,x,y,z),...o});
 add('голова','Head',{f:(x,y,z)=>head0(x,y,z),g:relief('голова',(x,y,z)=>head0(x,y,z,true),.0016),min:[-.42,.38,-.12],max:[.42,1.1,.5],h:.0052,tris:7600,k:(x,y,z)=>y>.8?1.5:z>.2?3:.6,e:.0016,apart:['веко']});
 add('туловище','Body',{f:body0,g:relief('туловище',body0,.0018),min:[-.24,-.02,-.62],max:[.24,.92,.29],h:.0072,tris:5200,k:(x,y)=>y<.2?1.7:.55});
 // Веко рисуем шерстью, а там, где веки сходятся, идёт тёмная дуга ресниц.
 // Краска у каждого века своя, потому что пятно может лежать только на одной стороне мордочки.
 for(const side of [1,-1])add('веко','Lids',{mesh:lidMesh(side),f:(x,y,z)=>sphere(x*side,y,z,eye.E.ox,eye.E.oy,eye.E.oz,eye.r+LID),min:side>0?[.02,.5,.2]:[-.26,.5,.2],max:side>0?[.26,.76,.47]:[-.02,.76,.47],k:1.6,apart:['голова'],marks:(x,y,z)=>marks('голова',x,y,z),mat:(x,y,z,c,o)=>{const L=eye.E.at(x*side,y,z),v=L.Y-seam(L.X),s=hairs('голова',x,y,z),k=clamp(.8+s*.22-.1*step(.03,.0,v)*step(-.002,.0,v));put(o,[k,k,k]);over(o,LIP.map(q=>q*.4),step(.0052,.0028,abs(v))*step(eye.w+.003,eye.w-.006,abs(L.X)));o.rough=.86}});
 P.head={f:(x,y,z)=>head0(x,y,z),ear,earAt};P.body=body0;return P};
/** Какие кости ведут точку котёнка. */
export const weighKitten=(name,x,y,z,side)=>{const s=(side??(x>=0?1:-1))>0?'_L':'_R',a=abs(x);if(name==='веко')return [['Lid'+s,1]];
 if(name==='голова'){const e=EAR.F.at(a,y,z),w=step(-.01,.07,e.Y)*step(.13,.09,abs(e.X))*step(.1,.05,abs(e.Z));return [['Ear'+s,w],['Head',1-w]]}
 const q=tailAt(x,y,z),t=step(-.01,.1,q.t)*step(.16,.08,q.d);if(t>.999||z<-.3)return [...BENDS.map((_,i)=>{const on=k=>k<1?1:k>4?0:step(BENDS[k]-.075,BENDS[k]+.075,q.t);return ['Tail_'+(i+1),t*(on(i)-on(i+1))]}),['Hips',1-t]];
 const front=step(-.06,.03,z),cz=mix(-.187,.133,z>-.03?1:0),leg=step(.3,.19,y)*step(.02,.06,a)*step(.15,.09,abs(z-cz)),knee=step(.145,.07,y),n=step(.38,.47,y)*step(.0,.08,z),[u,l]=z>-.03?['FrontUpperLeg','FrontLowerLeg']:['BackUpperLeg','BackLowerLeg'],r=(1-leg)*(1-t);
 return [[u+s,leg*(1-knee)*(1-t)],[l+s,leg*knee*(1-t)],['Neck',r*n],['Spine',r*(1-n)*front],['Hips',r*(1-n)*(1-front)],['Tail_1',t]]};
