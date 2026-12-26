// Лепка котёнка: голова, туловище с лапами и хвостом, веки. Мерки те же, что у гномов: X — влево от котёнка, Y — вверх, Z — вперёд, а рост с ушами около единицы.
import {clamp,mix,step,smin,smax,sphere,ellipsoid,capsule,noise,fbm,Frame,V,curve} from './sdf.mjs';import {socket} from './face.mjs';import {rgb,put,over} from './paint.mjs';import {EAR_PLACE} from '../../curl.js';
const {abs,min,max,sin,cos,sqrt,atan2,exp,PI}=Math;
/** Где стоят суставы. По ним двигается скелет, а лепка повторяет их места. */
export const JOINTS={Root:[0,0,0],Hips:[0,.29,-.178],Waist:[0,.29,-.09],Spine:[0,.29,0],Chest:[0,.29,.09],Neck:[0,.37,.124],Head:[0,.45,.142],Ear_L:[.165,.8,.14],Ear_R:[-.165,.8,.14],FrontUpperLeg_L:[.1,.25,.133],FrontLowerLeg_L:[.1,.108,.133],FrontUpperLeg_R:[-.1,.25,.133],FrontLowerLeg_R:[-.1,.108,.133],BackUpperLeg_L:[.113,.25,-.187],BackLowerLeg_L:[.113,.108,-.187],BackUpperLeg_R:[-.113,.25,-.187],BackLowerLeg_R:[-.113,.108,-.187]};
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
export const EAR={F:new Frame(EAR_PLACE.at,EAR_PLACE.face,EAR_PLACE.up),long:EAR_PLACE.long,wide:EAR_PLACE.wide};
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
export const BENDS=[.05,.3,.46,.62,.79];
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
// Рисунки двух живых кошек сняты с фотографий, поэтому каждое пятно стоит на своём месте, а левый бок не похож на правый.
/** Пятна: [середина x, y, z, размеры по x, y, z]. Слева от котёнка x больше нуля. */
const PIED=[[.13,.32,.06,.08,.085,.047],[.15,.345,-.068,.09,.085,.05],[.15,.325,-.192,.09,.075,.046],[-.13,.325,.055,.08,.09,.044],[-.15,.325,-.1,.09,.068,.062],[0,.355,-.285,.05,.05,.05],[.113,.15,-.25,.045,.045,.035],[-.113,.15,-.25,.045,.045,.035],[-.055,.16,.14,.025,.04,.05]],
 GREY=[[.15,.29,-.2,.09,.1,.082],[-.15,.31,-.17,.09,.105,.078]],CREAM=[[.13,.34,.015,.075,.075,.04],[-.13,.345,.085,.075,.062,.04],[-.1,.41,-.045,.07,.06,.055],[.07,.45,.06,.04,.04,.035],[0,.41,-.25,.13,.075,.075],[.15,.17,-.2,.06,.045,.07],[-.15,.19,-.215,.06,.045,.06]];
/** Насколько точка в пятнах: больше нуля внутри. Край неровный, как у шерсти. */
const spotted=(list,x,y,z)=>{const rough=.1*fbm(x*13+3,y*13,z*13,2);let d=-9;for(const [a,b,c,u,v,w] of list)d=max(d,1-sqrt(((x-a)/u)**2+((y-b)/v)**2+((z-c)/w)**2)+rough);return d};
/** Маска на голове: выше нижней границы шерсть тёмная, а между глаз идёт белая полоса. slim — полоса узкая и извилистая. */
const mask=(x,y,z,slim)=>{const a=abs(x),rough=.01*fbm(x*24+9,y*24,z*24,2),front=step(.08,.2,z),under=y<.0?0:mix(mix(.6,.562,step(.07,.13,a)),.53,step(.17,.24,a)),nape=mix(.5,.62,step(.1,.2,a)*step(-.12,.0,z)),low=mix(nape,under,front);
 const t=clamp((y-.6)/(slim?.15:.2)),half=slim?mix(.05,.007,min(1,t*2.6)):mix(.07,.008,t**.8),middle=slim?.012*sin(t*9)+.006:.002+.022*t,stripe=min(half-abs(x-middle),(slim?.75:.8)-y);return min(y-low,mix(1,-stripe,front))+rough};
/** Пятнышко сердечком, обведённое по фотографиям: две дольки, круглый низ и узкий край в сторону носа. Дольки записаны как [вправо, вверх, радиус] от середины пятнышка, а s растягивает их до нужного размера. Ответ больше нуля внутри. */
const HEART=[[-.47,.27,.41],[.43,.09,.35],[-.12,-.24,.45],[.82,-.08,.16]];
const heart=(x,y,s)=>-HEART.reduce((d,[u,v,r])=>smin(d,sqrt((x-u*s)**2+(y-v*s)**2)-r*s,.38*s),9);
/** Чёрно-белая кошка, серое трёхцветной и рыжее трёхцветной. */
const portraits=(part,x,y,z)=>{const on=(d,w)=>clamp(.5+d/w*.5);
 if(part==='голова'){const a=abs(x),onEar=step(.004,-.004,ear(a,y,z)-.004)*step(.76,.82,y),dot=(cx,cy,rx,ry)=>1-sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2)+.5*fbm(x*26,y*26,4,2);
  // Справа от носа, если смотреть глазами котёнка, чёрное пятнышко сердечком. Сам нос снизу тоже чёрный, и клин сужается к губе. Край у пятен чуть рваный, потому что это шерсть.
  const rag=.0011*noise(x*150,y*330,3)+.0007*noise(x*330,y*500,8),under=.558-y,lip=max(heart(x+.0405,y-.5395,.0243)+rag,min(.0185*sqrt(max(0,1-under/.034))-abs(x+.003),under)+rag*.6);
  // У трёхцветной рыжее лежит на лбу слева и на щеках, между серым и белым.
  const comb=.45*noise(x*75-y*22,y*9,5),brow=max(dot(.05,.752,.03,.05),dot(.078,.79,.036,.036))+comb,tan=max(on(brow,.45)*step(.05,.12,z),on(dot(x<0?-.25:.255,.585,.06,.05),.45)*step(-.02,.06,z)*step(.3,.24,z),on(dot(-.1,.84,.06,.035),.45)*step(.1,.0,z));
  return [max(onEar,on(mask(x,y,z),.02),on(lip,.008)*step(.36,.38,z)),max(onEar,on(mask(x,y,z,true),.02)),tan*(1-onEar)]}
 const q=tailAt(x,y,z),tail=step(.02,.07,q.t)*step(.13,.09,q.d);return [max(tail,on(spotted(PIED,x,y,z),.3)),max(tail*step(.1,.25,q.t),on(spotted(GREY,x,y,z),.3)),max(tail*step(.3,.12,q.t),on(spotted(CREAM,x,y,z),.3))*(1-tail*step(.12,.3,q.t))]};
/** Узор кошечки породы кёрл с фотографий: тёмное, светлое и тёплое. Спина у неё почти чёрная с редкими светлыми штрихами, лапы в полосках, хвост светлый только у основания, а вокруг глаз белые «очки». */
const tabby=(part,x,y,z)=>{const a=abs(x),on=(d,w)=>clamp(.5+d/w*.5);
 if(part==='голова'){const rag=.007*noise(x*48,y*17,z*30),line=(d,half)=>on(half-abs(d)+rag,.007),e=earIn(a,y,z),onEar=step(.004,-.004,ear(a,y,z)-.004)*step(.76,.82,y),front=step(.06,.16,z);
  // На лбу две жирные полосы над глазами, между ними две узкие вытянутые петельки, открытые кверху. Выше они сливаются в тёмную шапочку, которая уходит на затылок.
  const low=max(0,.772-y),loop=on(.0062-abs(abs(a-.0265+.01*noise(y*30,x>0?2:7,1))-.0125*sqrt(max(0,1-(low/.034)**2)))+rag*1.3,.007)*step(.733,.742,y)*step(-.75,-.35,noise(x*30+3,y*26,2)),brow=line(a-.078-.12*(y-.76),.0125)*step(.728,.745,y),mid=line(a,.0045)*step(.775,.8,y),cap=on(min(.118-a,max(y-.848,.05-z))+.035*noise(x*22,y*9,z*22),.02);
  // От уголка глаза и из-под глаза назад идут полосы, а от внутреннего уголка вниз вдоль носа спускается дорожка.
  const back=.3-z,cheek=max(line(y-.64+.16*back,.0085)*step(.192,.206,a),line(y-.572+.2*back,.0085)*step(.15,.175,a),line(y-.52+.12*back,.006)*step(.18,.2,a)),tear=.8*clamp(.5+(.009-abs(a-.066+.3*(.615-y))+rag)/.016*.5)*step(.555,.59,y)*step(.63,.61,y)*step(.28,.32,z),spots=on(noise(x*10+4,y*13,z*10)-.32,.25)*step(.05,-.03,z);
  const L=eye.E.at(a,y,z),u=L.X,v=L.Y,sl=eye.slit(u,v),glasses=on(.021-sl+rag*.5,.008)*step(-.008,.002,sl)*step(-.01,.03,L.Z)*max(step(.0,-.025,v),step(-.025,-.055,u)),flare=clamp(.5+(mix(.013,.004,step(.68,.75,y))-abs(a-.064-.1*(y-.68))+rag*1.4)/.018*.5)*step(.63,.665,y)*step(.765,.73,y)*step(.2,.26,z);
  const chin=on(1-sqrt((a/.085)**2+((y-.49)/.045)**2),.5)*step(.27,.33,z),lips=on(1-sqrt((a/.07)**2+((y-.523)/.03)**2),.7)*step(.34,.38,z),bridge=clamp(1.25-sqrt((a/.034)**2+((y-.612)/.05)**2))*step(.33,.38,z),tip=step(.004,.0,nose(x,y,z))*step(.4,.42,z);
  const light=max(glasses,flare,chin,lips)*(1-onEar);return [max(max(loop,brow,mid)*front,cap,cheek,tear,spots)*(1-onEar)*(1-light)+onEar*step(.002,-.006,e.w),light,max(bridge*(1-onEar),tip)]}
 const q=tailAt(x,y,z),tail=step(.02,.07,q.t)*step(.13,.09,q.d),wob=.024*noise(x*11,y*15,z*13),rag=.007*noise(x*30,y*24,z*34),hip=sqrt((z+.2)**2+((y-.25)*.9)**2);
 // Спина и плечи тёмные, а светлые штрихи и дуги их разрезают.
 let dark=max(y-.28,min(.065-abs(z-.105),y-.19),.12-hip)+wob;for(const [at,tilt,top] of [[.038,.3,.405],[-.05,-.35,.4],[-.115,.25,.36]])dark=min(dark,max(abs(z-at-tilt*(y-.33))-.0085+rag,(y-top)*.6));if(z>-.24)dark=min(dark,abs(hip-.088)-.0075+rag);
 dark=max(on(dark,.02),on(noise(x*9,y*17,z*15)-.3,.3)*step(.2,.23,y));
 const limb=step(.225,.2,y),bands=z>-.03?[[.19,.022],[.139,.015],[.097,.011]]:[[.184,.02],[.133,.014],[.093,.01]];let ring=0;for(const [h,w] of bands)ring=max(ring,on(w-abs(y-h-.02*noise(x*15,h*40,z*15))+rag*1.6-.014*step(.25,.7,noise(x*16+h*90,3,z*16)),.01));dark=mix(dark,ring,limb);
 const chest=step(.14,.175,z)*step(.125,.1,a)*step(.19,.215,y);dark=mix(dark,.52*on(sin((y+.5*a*a)*88+1.6*noise(x*12,y*5,3))-.25,.6),chest);
 const spot=on(1-sqrt((x/.032)**2+((y-.33)/.042)**2),.5)*step(.15,.19,z),belly=step(.215,.2,y)*step(.15,.17,y)*step(.075,.05,a)*step(.09,.07,abs(z+.03));
 // На хвосте после светлого места кольца едва видны, а кончик чёрный.
 const rings=max(step(.19,.24,q.t)*(.5+.5*step(-.5,.1,sin(q.t*27+1.5))),step(.78,.84,q.t),step(.09,.06,q.t));return [mix(dark*(1-spot),rings,tail),max(spot,belly)*(1-tail),0]};
/** Приметы окраса в точке, каждая от 0 до 1, а граница пятна проходит по .5. Цвет им даёт coat.js, поэтому новый окрас не требует новой лепки.
    Порядок: полоски, белое, тёмные кончики, первые пятна, вторые пятна, голая кожа, рисунок чёрно-белой кошки, серое и рыжее в рисунке трёхцветной кошки, тёмное, светлое и тёплое в узоре кёрла. Последняя примета на голой коже отмечает нос. */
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
  const cuff=abs(sin((y+.06*a)*46+.3+1.1*noise(x*14+3,y*6,z*14)))+.3*step(-.1,.35,noise(x*19,y*9,z*19+7));stripe=max(stripe,leg*W((.8-cuff)*.06,.03)*step(.1,.125,y));
  // Белые носочки, грудка и живот, потом бока, а кончик хвоста отдельно.
  const sock=1.12-y*3.3,chest=1.18-sqrt((a/.14)**2+((y-.36)/.22)**2+(max(0,.24-z)/.13)**2)*.42,belly=.98-max(0,y-.17)*3.2-abs(z+.02)*.4;white=max(leg*sock,chest*(1-leg*.4),belly*step(.32,.2,y));white=mix(white,mix(0,.78,step(.78,.86,q.t)),tail);
  point=max(tail*step(.05,.4,q.t),leg*step(.2,.07,y));
  if(y<.012){for(const s of [.155,-.178]){const px=a-(s>0?.102:.116),pz=z-s,main=sqrt((px/.026)**2+((pz+.012)/.02)**2);let t=9;for(const [u,w] of [[-.034,.032],[-.012,.046],[.012,.046],[.034,.032]])t=min(t,sqrt((px-u)**2+(pz-w)**2)/.0095);skin=max(skin,step(1.08,.95,min(main,t)))}}}
 // Под подбородком и на грудке полосок и пятен нет: тёмное там похоже на грязь.
 const clean=part==='голова'?step(.52,.47,y)*step(-.06,.04,z):step(.08,.16,z)*step(.17,.24,y),spot=(seed,size,less)=>clamp(.5+(blob(x,y,z,seed,size)-less)*2.2+j-clean);
 const one=spot(7.3,3.6,.1),two=spot(31.7,3.9,.12);return [stripe*(1-clean),clamp(white+j*.6),point,one,two,skin,...portraits(part,x,y,z),...tabby(part,x,y,z)].map(v=>clamp(v))};
// ─── Краска ───
/** Край разреза глаза: точки на лучах из его середины. */
const EDGE=Array.from({length:72},(_,q)=>{const a=q/72*2*PI;let lo=0,hi=eye.r;for(let i=0;i<24;i++){const d=(lo+hi)/2;eye.slit(d*cos(a),d*sin(a))<0?lo=d:hi=d}return [lo*cos(a),lo*sin(a)]});
/** Настоящее расстояние от точки до края разреза, внутри глаза меньше нуля. Число из eye.slit у крутых краёв больше настоящего, поэтому кайма по нему выходит неровной. */
const fromEdge=(u,v)=>{let d=9;EDGE.forEach(([a,b],q)=>{const [c,e]=EDGE[(q+1)%72],x=c-a,y=e-b,t=clamp(((u-a)*x+(v-b)*y)/(x*x+y*y));d=min(d,(u-a-t*x)**2+(v-b-t*y)**2)});return sqrt(d)*(eye.slit(u,v)<0?-1:1)};
const PINK=rgb('#e58f86'),DEEP=rgb('#8a3a3c'),LIP=rgb('#4a2226');
/** Шерсть красим серым: окрас ляжет поверх. Своего цвета здесь только нос, уши, подушечки, губы и тёмный ободок глаз. */
const pelt=part=>(x,y,z,c,o)=>{const a=abs(x),s=hairs(part,x,y,z),k=clamp(.8+s*(part==='голова'?.21:.28)+clamp(c.cw)*.12-clamp(-c.cw)*.2);put(o,[k,k,k]);o.rough=.86;o.metal=0;const skin=marks(part,x,y,z)[5];
 if(skin>.01){const own=PINK.slice(),p={r:own[0],g:own[1],b:own[2]};if(part==='голова'){const e=earIn(a,y,z);if(y>.75){over(p,DEEP,step(.1,-.02,e.v)*.75+step(.0,-.05,e.rim)*.25);over(p,rgb('#f6b9a6'),step(-.03,-.008,e.rim)*.5)}else{over(p,rgb('#f7b3a8'),step(.568,.582,y)*.6);over(p,DEEP,exp(-((a-.0125)**2/.00003+(y-.565)**2/.00002)))}}over(o,[p.r,p.g,p.b],skin);o.rough=mix(o.rough,part==='голова'&&y<.7?.38:.6,skin)}
 if(part==='голова'&&z>.1){if(y<.6){const m=mouth(x,y);over(o,LIP,exp(-m*m/.000014)*step(.33,.36,z)*.95);
   // Тёмные точки, откуда растут усы.
   for(const [u,v] of [[.05,.541],[.066,.535],[.057,.527],[.074,.521],[.047,.522]])over(o,LIP,step(.0045,.002,sqrt((a-u)**2+(y-v)**2))*.55)}
  const L=eye.E.at(a,y,z),near=step(-.01,.03,L.Z);if(near&&eye.slit(L.X,L.Y)<.06){const d=fromEdge(L.X,L.Y);over(o,LIP.map(v=>v*.4),step(.0125,.0055,d)*near*.97);over(o,[1,1,1],step(.036,.018,d)*step(.0125,.019,d)*near*.35)}}
 if(part==='туловище'){if(y<.05){const s=z>0?.155:-.178,cx=s>0?.102:.116;for(const u of [-.024,0,.024])over(o,[.42,.38,.38],exp(-((a-cx-u)**2)/.000008)*step(s+.035,s+.055,z)*step(.045,.03,y)*.7)}}};
/** Рельеф шерсти: виден только вблизи и в бликах. */
const relief=(part,f,deep)=>(x,y,z)=>{const d=f(x,y,z);return d>.03||d<-.03?d:d-deep*hairs(part,x,y,z)};
// ─── Веки ───
/** Точка на глазу: u — поперёк, v — вверх, h — высота над яблоком. */
const onEye=(u,v,h)=>eye.E.out(u,v,sqrt(max(0,(eye.r+h)**2-u*u-v*v)));
/** Точка в стороне от края разреза: q — номер точки края, d — отступ наружу. */
const besideEdge=(q,d)=>{const n=EDGE.length,[u,v]=EDGE[(q+n)%n],[a,b]=EDGE[(q+n-1)%n],[c,e]=EDGE[(q+1)%n],k=d/sqrt((c-a)**2+(e-b)**2);return [u+(e-b)*k,v-(c-a)*k]};
/** Веко. Оно вылеплено опущенным и накрывает весь разрез вместе с ободком и тёмной каймой, с одинаковым запасом по всему кругу. Открывает его кость: она поворачивает веко вверх, под бровь, и чуть сжимает, чтобы оно не вылезало из-под кожи.
 * DOME — кольца века от середины к краю: доля пути и высота над яблоком. Последнее кольцо уходит под кожу. */
const LID=.0075,DOME=[...[.15,.3,.45,.6,.72,.82,.9].map(t=>[t,LID]),[.955,.005],[1,-.008]],lidMesh=side=>{const n=EDGE.length/2,P=[...onEye(0,0,LID)],F=[],turn=(a,b,c)=>side>0?F.push(a,b,c):F.push(a,c,b);P[0]*=side;
 for(const [t,h] of DOME)for(let q=0;q<n;q++){const [a,b]=besideEdge(q*2,.027),k=min(t,.97*(eye.r+h)/sqrt(a*a+b*b)),[x,y,z]=onEye(a*k,b*k,h);P.push(side*x,y,z)}
 for(let q=0;q<n;q++){const r=(q+1)%n;turn(0,1+q,1+r);for(let j=0;j<DOME.length-1;j++){const a=1+j*n+q,b=1+j*n+r;turn(a,a+n,b+n);turn(a,b+n,b)}}return {P:Float64Array.from(P),F:Int32Array.from(F)}};
/** Где сходятся закрытые веки: дуга провисает вниз. */
const seam=u=>eye.bottom(u)*.72+.004;
/** Тёмный ободок вокруг глаза: лента точно по краю разреза. Внутренний край ленты утоплен в глаз, а внешний накрывает неровный край кожи и уходит под неё, поэтому между ободком и шерстью не бывает щели. Сверху и у внешнего уголка лента шире.
 * RIM — поперечный срез ленты: отступ от края разреза наружу и высота над яблоком. */
const RIM=[[-.0036,-.002],[-.0034,.004],[-.0014,.0092],[.0028,.0112],[.0078,.0105],[.0125,.002]];
export const rims=()=>{const M={P:[],N:[],uv:[],F:[]},n=EDGE.length,m=RIM.length,{cross,sub,unit}=V,at=(q,j)=>{const t=q/n*2*PI,[out,h]=RIM[clamp(j,0,m-1)],o=out<0?out*(1+.6*step(-.2,1,sin(t))+.3*step(.4,1,cos(t))):out;return onEye(...besideEdge(q,o),h)};
 for(const s of [1,-1]){const V0=M.P.length/3;for(let q=0;q<n;q++)for(let j=0;j<m;j++){const p=at(q,j),k=unit(cross(sub(at(q,j+1),at(q,j-1)),sub(at(q+1,j),at(q-1,j))));M.P.push(s*p[0],p[1],p[2]);M.N.push(s*k[0],k[1],k[2]);M.uv.push(.5,.5)}
  for(let q=0;q<n;q++)for(let j=0;j<m-1;j++){const a=V0+q*m+j,b=a+1,c=V0+(q+1)%n*m+j,d=c+1;s>0?M.F.push(a,b,d,a,d,c):M.F.push(a,d,b,a,c,d)}}return M};
/** k — насколько подробна картинка в этом месте: под прядями краску не видно, поэтому место на картинке отдано мордочке, ушам и лапам. */
export const kitten=()=>{const P=[],add=(name,node,o)=>P.push({name,node,h:.008,limit:.6,dim:.66,keep:true,mat:pelt(name),marks:(x,y,z)=>marks(name,x,y,z),...o});
 add('голова','Head',{f:(x,y,z)=>head0(x,y,z),g:relief('голова',(x,y,z)=>head0(x,y,z,true),.0016),min:[-.42,.38,-.12],max:[.42,1.1,.5],h:.0052,tris:7600,k:(x,y,z)=>y>.8?1.5:z>.17?3:.6,e:.0016,apart:['веко']});
 add('туловище','Body',{f:body0,g:relief('туловище',body0,.0018),min:[-.24,-.02,-.62],max:[.24,.92,.29],h:.0072,tris:5200,k:(x,y)=>y<.2?1.7:.55});
 // Веко рисуем шерстью, а там, где веки сходятся, идёт тёмная дуга ресниц.
 // Краска у каждого века своя, потому что пятно может лежать только на одной стороне мордочки.
 for(const side of [1,-1])add('веко','Lids',{mesh:lidMesh(side),f:(x,y,z)=>sphere(x*side,y,z,eye.E.ox,eye.E.oy,eye.E.oz,eye.r+LID),min:side>0?[.02,.5,.2]:[-.26,.5,.2],max:side>0?[.26,.76,.47]:[-.02,.76,.47],k:1.6,apart:['голова'],marks:(x,y,z)=>marks('голова',x,y,z),mat:(x,y,z,c,o)=>{const L=eye.E.at(x*side,y,z),v=L.Y-seam(L.X),s=hairs('голова',x,y,z),k=clamp(.8+s*.22-.1*step(.03,.0,v)*step(-.002,.0,v));put(o,[k,k,k]);over(o,LIP.map(q=>q*.4),step(.0052,.0028,abs(v))*step(eye.w+.003,eye.w-.006,abs(L.X)));o.rough=.86}});
 P.head={f:(x,y,z)=>head0(x,y,z),ear,earAt};P.body=body0;return P};
/** Какие кости ведут точку котёнка. */
export const weighKitten=(name,x,y,z,side)=>{const s=(side??(x>=0?1:-1))>0?'_L':'_R',a=abs(x);if(name==='веко')return [['Lid'+s,1]];
 if(name==='голова'){const e=EAR.F.at(a,y,z),w=step(-.01,.07,e.Y)*step(.13,.09,abs(e.X))*step(.1,.05,abs(e.Z));return [['Ear'+s,w],['Head',1-w]]}
 const q=tailAt(x,y,z),t=step(-.01,.1,q.t)*step(.16,.08,q.d);if(t>.999||z<-.3)return [...BENDS.map((_,i)=>{const on=k=>k<1?1:k>4?0:step(BENDS[k]-.075,BENDS[k]+.075,q.t);return ['Tail_'+(i+1),t*(on(i)-on(i+1))]}),['Hips',1-t]];
 const between=(a,b)=>clamp((z-a)/(b-a)),front=between(-.09,.01),waist=between(-.19,-.09),chest=between(.01,.11),cz=mix(-.187,.133,z>-.03?1:0),leg=step(.3,.19,y)*step(.02,.06,a)*step(.15,.09,abs(z-cz)),knee=step(.145,.07,y),n=step(.38,.47,y)*step(.0,.08,z),[u,l]=z>-.03?['FrontUpperLeg','FrontLowerLeg']:['BackUpperLeg','BackLowerLeg'],r=(1-leg)*(1-t);
 return [[u+s,leg*(1-knee)*(1-t)],[l+s,leg*knee*(1-t)],['Neck',r*n],['Spine',r*(1-n)*front*(1-chest)],['Chest',r*(1-n)*front*chest],['Hips',r*(1-n)*(1-front)*(1-waist)],['Waist',r*(1-n)*(1-front)*waist],['Tail_1',t]]};
