// Движения, которых у KayKit нет или которые гномам не подошли: работа за верстаком и на полу, жесты и отдых.
// Каждое движение — это функция: по доле времени она говорит, где таз, куда наклонён корпус и что держат руки. Повороты рук и ног считаются по этим точкам, поэтому инструмент попадает точно в куб.
// Мерки в единицах лепки: X — влево от гнома, Y — вверх, Z — вперёд. Повороты [наклон вперёд, поворот влево, крен вправо] в градусах.
import {D,clamp,add,sub,mul,dot,cross,size,unit,qmul,conj,turn,around,between,facing,pose,length} from './motion.mjs';import {SCALE,PLACE,SET,JUMP,SCROLL} from '../../moves.js';
const {sin,sqrt,atan2,abs,max,min,ceil,PI}=Math;
const RATE=24,UP=[0,1,0],AHEAD=[0,0,1],SIDES=[['l',1],['r',-1]];
const mirror=([x,y,z])=>[-x,y,z],spin=([p,y,r])=>qmul(around(UP,y*D),qmul(around([1,0,0],p*D),around(AHEAD,r*D)));
/** Часть направления a, перпендикулярная b. */
const across=(a,b)=>unit(sub(a,mul(b,dot(a,b))));
// ─── Время ───
/** Волна: n раз за движение, с опозданием на долю lag. */
const wave=(u,n=1,lag=0)=>sin((u*n-lag)*2*PI);
/** Значение между опорными кадрами [доля, число или точка, ход]. Ход 2 разгоняется к кадру, как удар, а ход .5 тормозит. Без хода движение плавное. */
const key=(u,...list)=>{let i=list.findLastIndex(k=>k[0]<=u);const a=i<0?[list.at(-1)[0]-1,list.at(-1)[1]]:list[i],b=list[i+1]??[list[0][0]+1,...list[0].slice(1)],t=clamp((u-a[0])/max(1e-9,b[0]-a[0]),0,1),k=b[2]?t**b[2]:t*t*(3-2*t);return a[1].map?a[1].map((v,e)=>v+(b[1][e]-v)*k):a[1]+(b[1]-a[1])*k};
/** Поворот на доле w между a и b. */
const blend=(a,b,w)=>{const k=a.reduce((n,v,i)=>n+v*b[i],0)<0?-1:1,q=a.map((v,i)=>v+(b[i]*k-v)*w),l=sqrt(q.reduce((n,v)=>n+v*v,0));return q.map(v=>v/l)},near=(a,b,w)=>a.map((v,i)=>v+(b[i]-v)*w);
// ─── Скелет ───
/** Сгибает руку или ногу так, чтобы конец встал в точку to. bend — куда смотрит локоть или колено. Отдаёт направления двух костей и то, сколько не хватило. */
const reach=(from,to,a,b,bend)=>{const v=sub(to,from),far=size(v),d=clamp(far,abs(a-b)+.02,(a+b)*.998),dir=unit(v),x=(a*a-b*b+d*d)/(2*d),h=sqrt(max(0,a*a-x*x)),mid=add(mul(dir,x),mul(across(bend,dir),h));return {first:unit(mid),second:unit(sub(mul(dir,d),mid)),short:max(0,far-(a+b)*.998)}};
/** Собирает движение. shot(u) описывает кадр, base — исходное движение, из которого берутся ноги и таз. В кадре stand говорит, на какую долю корпус, руки и ноги стоят так, как у гнома, который просто стоит. */
const film=({bones,clips,seats},G)=>{const id=Object.fromEntries(bones.map((b,i)=>[b.name,i])),bind=pose(bones),STAND=pose(bones,clips.find(c=>c.name==='Idle'),0),
 standing=n=>qmul(conj(STAND[bones[id[n]].parent].r),STAND[id[n]].r),rest=n=>bones[id[n]],long=n=>size(rest(n).t);
 return (name,seconds,shot,{base,once=false}={})=>{const from=base&&clips.find(c=>c.name===base),n=ceil(seconds*RATE),time=Float32Array.from({length:n+1},(_,i)=>seconds*i/n),tracks={},miss={};
  const put=(bone,path,v)=>{const t=tracks[bone+path]??={name:bone,path,time,v:[],mode:'LINEAR'},w=path==='rotation'?4:3;if(w===4&&t.v.length&&dot(t.v.slice(-4,-1),v)+t.v.at(-1)*v[3]<0)v=mul(v,-1);t.v.push(...v)};
  for(let i=0;i<=n;i++){const u=i/n,s=shot(once?u:u%1),still=s.stand||{},W=from?pose(bones,from,length(from)*(u%1)):bind.map(b=>({...b}));
   /** Ставит кость: поворот в мире, место по родителю. */
   const set=(bone,r)=>{const b=rest(bone),p=W[b.parent<0?0:b.parent],k=id[bone];W[k]={r,t:add(p.t,turn(p.r,b.t))};put(bone,'rotation',qmul(conj(p.r),r))},follow=bone=>{const b=rest(bone),p=W[b.parent];W[id[bone]]={r:qmul(p.r,b.r),t:add(p.t,turn(p.r,b.t))}};
   // Корпус. Наклон делят таз, поясница и грудь, а голова держит взгляд сама.
   const lean=s.body||[0,0,0],hip=from?W[id.hips]:{r:blend(spin(mul(lean,.2)),STAND[id.hips].r,still.body||0),t:near(add(rest('hips').t,s.hips||[0,0,0]),STAND[id.hips].t,still.body||0)};W[id.hips]=hip;put('hips','translation',hip.t);put('hips','rotation',hip.r);
   const part=k=>from?qmul(hip.r,spin(mul(lean,k))):spin(mul(lean,k));set('spine',part(.6));set('chest',part(1));
   // Бороде нужно место, поэтому дед опускает голову меньше.
   const [p,y,r]=s.head||lean,bow=G.belly?18:26;set('head',spin([clamp(p,lean[0]-30,lean[0]+bow),y,r]));
   if(s.hold){const {p,r=[0,0,0]}=s.hold;W[id.hold]={t:p,r:spin(r)};put('hold','translation',p);put('hold','rotation',W[id.hold].r)}
   // Руки. Точка задана в мире или на кости on: тогда рука движется вместе с ней.
   for(const [q,k] of SIDES){const arm=s[q==='l'?'left':'right'];const on=arm.on&&W[id[arm.on]],home=arm.on&&bind[id[arm.on]],held=arm.on==='hold',at=v=>on?add(on.t,turn(on.r,held?v:sub(v,home.t))):v,way=v=>unit(on?turn(on.r,v):v),up=`upperarm.${q}`,low=`lowerarm.${q}`,hand=`hand.${q}`,top=W[id.chest],S=add(top.t,turn(top.r,rest(up).t));
    const bend=way(arm.elbow||[k*.8,-.75,-.35]),L=long(low),fore=add(rest(`wrist.${q}`).t,turn(rest(`wrist.${q}`).r,rest(hand).t)),M=size(fore);let f=arm.fingers&&way(arm.fingers),t=arm.thumb&&way(arm.thumb),H=arm.wrist&&at(arm.wrist),limb;
    /** Кисть: пальцы вдоль f, большой палец вдоль t. У правой руки те же оси смотрят в другую сторону. */
    let palm=()=>facing(mul(t,k),f,mul(cross(t,f),k));
    // Предмет лежит в ладони на своей кости held: известно, где эта точка, куда смотрит рабочий конец, а thumb говорит, с какой стороны большой палец.
    if(arm.held){const seat=seats[arm.held],y=way(arm.point),x=across(t,y),P=qmul(facing(x,y,cross(x,y)),conj(seat.r));palm=()=>P;H=sub(at(arm.grip),turn(P,seat.t));limb=reach(S,H,L,M,bend)}
    else if(H){t=t?across(t,f):across(cross(f,way(arm.back)),f);if(!arm.thumb&&k<0)t=mul(t,-1);limb=reach(S,H,L,M,bend)}
    else{// Известно, где рукоять и куда она смотрит. Пальцы продолжают предплечье, насколько позволяет рукоять, поэтому запястье почти не гнётся.
     const grip=at(arm.grip),slot=rest(`handslot.${q}`).t;f=across(sub(grip,S),t);for(let n=0;n<8;n++){H=sub(grip,turn(palm(),slot));limb=reach(S,H,L,M,bend);f=across(limb.second,t)}}
    miss[q]=max(miss[q]||0,limb.short);
    const aim=(bone,along,dir)=>{const b=rest(bone),r0=qmul(W[b.parent].r,b.r);return qmul(between(unit(turn(r0,along)),dir),r0)};set(up,aim(up,UP,limb.first));let r=aim(low,fore,limb.second);set(low,r);follow(`wrist.${q}`);
    // Скручивание делят предплечье и кисть, иначе запястье сминается.
    const P=palm(),d=qmul(P,conj(qmul(W[id[`wrist.${q}`]].r,rest(hand).r))),twist=2*atan2(dot(d.slice(0,3),limb.second),d[3]),half=((twist+3*PI)%(2*PI)-PI)*.6;tracks[low+'rotation'].v.splice(-4);set(low,qmul(around(limb.second,half),r));follow(`wrist.${q}`);set(hand,P)}
   // Готовые повороты приближаем к обычной стойке. Руки висят на груди, поэтому их не нужно пересчитывать.
   for(const [names,w] of [[['spine','chest','head'],still.body],[['upperarm','lowerarm','hand'].flatMap(n=>[n+'.l',n+'.r']),still.arms]])if(w)for(const n of names)put(n,'rotation',blend(tracks[n+'rotation'].v.splice(-4),standing(n),w));
   // Ноги. Стопа стоит, где сказано, а колено находится само.
   if(!from)for(const [q,k] of SIDES){const F=s.feet?.[q]||{},up=`upperleg.${q}`,low=`lowerleg.${q}`,foot=`foot.${q}`,S=add(hip.t,turn(hip.r,rest(up).t)),w=still.feet||0,to=near(F.p||bind[id[foot]].t,STAND[id[foot]].t,w),limb=reach(S,to,long(low),long(foot),near(F.knee||[k*.25,0,1],sub(STAND[id[low]].t,STAND[id[up]].t),w));miss['нога '+q]=max(miss['нога '+q]||0,limb.short);
    const aim=(bone,along,dir)=>{const b=rest(bone),r0=qmul(W[b.parent].r,b.r);return qmul(between(unit(turn(r0,along)),dir),r0)};set(up,aim(up,rest(low).t,limb.first));set(low,aim(low,rest(foot).t,limb.second));set(foot,blend(qmul(spin(F.r||[0,0,0]),bind[id[foot]].r),STAND[id[foot]].r,w))}
  }
  if(from)for(const t of from.tracks)if(/leg|foot|toes|root/.test(t.name))tracks[t.name+t.path]=t;
  const bad=Object.entries(miss).filter(([,v])=>v>.03).map(([q,v])=>q+' '+v.toFixed(2));if(bad.length)console.warn(`${G.name}, движение ${name}: не дотягивается ${bad.join(', ')}`);
  return {name,once,tracks:Object.values(tracks).map(t=>({...t,v:Float32Array.from(t.v)}))}}};
// ─── Движения ───
/** Куб перед гномом: где ближняя грань и половина стороны. SEAT — насколько ниже таз, когда гном сидит, PENCIL и IRON — сколько от пальцев до острия карандаша и до жала паяльника. */
const FRONT=(PLACE.reach-PLACE.cube/2)/SCALE,HALF=PLACE.cube/2/SCALE,SEAT=.67,PENCIL=.115,IRON=.23,
 /** На каком расстоянии от себя гном держит лупу и чертёж. От куба он для этого отступает (PLACE.back), поэтому между ними и кубом остаётся просвет. */
 LENS=.6,SHEET=.5;
/** Рука, которая упёрлась в пояс. */
const hip=k=>({on:'hips',wrist:[k*.32,1.02,.03],fingers:[-k*.5,-.75,.35],back:[k*.8,-.45,.2],elbow:[k,-.1,-.6]});
/** far — насколько дальше от себя и от середины дед держит руки: впереди у него живот и борода. bust — насколько гномиха отводит вперёд руки, которые проходят перед грудью. */
export const acts=(rig,G)=>{const make=film(rig,G),far=G.belly?.1:0,bust=G.bust?.05:0,list=[];
 const stand={l:{p:[.19,.247,.0],r:[0,14,0]},r:{p:[-.19,.247,-.06],r:[0,-14,0]}};
 /** Гном сидит на полу, а куб стоит у него между сапогами. */
 const floor={l:{p:[.46,.206,.5],r:[-66,24,0],knee:[.35,1,.1]},r:{p:[-.46,.206,.5],r:[-66,-24,0],knee:[-.35,1,.1]}};
 /** Работа над кубом. Одно описание даёт два движения: стоя у верстака и сидя на полу. */
 const work=(name,seconds,shot)=>{for(const low of [false,true]){const dy=low?-SEAT:0,mid=((low?PLACE.floor:PLACE.top)+PLACE.cube/2)/SCALE;
  list.push(make(name+(low?'_Floor':''),seconds,u=>{const s=shot(u,{low,mid,Y:v=>v+dy});return {...s,hips:add(s.hips||[0,-.03,0],[0,dy,0]),feet:low?floor:s.feet||stand}}))}};
 /** Левая ладонь придерживает куб сбоку. */
 const steady=({low,mid})=>({wrist:[HALF+.06,mid+(low?.14:-.03),FRONT-.15],fingers:[-.04,.1,1],back:[1,0,0],elbow:[.7,-.8,0]});
 work('Hammer',1.7,(u,at)=>{const {Y}=at,up=[-.53-far*.5,Y(1.45),.2],way=[-.44-far*.5,Y(1.2),.42],hit=[-.15-far*.6,Y(1.1),FRONT-.29],back=[-.5,.74,-.45],down=[.06,.88,.47];
  return {body:key(u,[0,[13,5,0]],[.12,[10,2,0]],[.34,[3,-13,-2]],[.5,[14,5,0],2.2],[.6,[10,1,0]],[.86,[0,-17,-3]],[1,[13,5,0],2.2]),head:[17+2*wave(u,2,.1),3,-3],
   right:{grip:key(u,[0,hit],[.17,way,.8],[.34,up],[.5,hit,2.4],[.68,way,.8],[.86,add(up,[-.02,.05,-.02])],[1,hit,2.4]),thumb:key(u,[0,down],[.1,[-.02,.97,.2]],[.34,back],[.5,down,2.6],[.6,[-.02,.97,.2]],[.86,[-.52,.6,-.6]],[1,down,2.6]),elbow:[-.9,-.5,-.3]},left:steady(at)}});
 // Отвёртку крутит не кисть, а предплечье: большой палец лежит вдоль рукояти сверху и вместе с ней уходит вправо, по часовой стрелке.
 work('Screw',1.8,(u,at)=>{const {Y}=at,a=unit([.42+far*.5,.3,.85]),tip=[-.05-far*.8,Y(1.32-far*.4),FRONT-.004],turned=key(u,[0,-6],[.32,52],[.5,-6],[.82,52],[1,-6]),push=key(u,[0,0],[.08,.012],[.32,.012],[.42,0],[.5,0],[.58,.012],[.82,.012],[.92,0]);
  return {body:[11+push*220,-4-turned*.05,-turned*.03],head:[17,3,-7],right:{held:'driver',grip:sub(tip,mul(a,.36-push)),point:a,thumb:turn(around(a,(turned-far*300)*D),UP),elbow:[-1,-.35,-.1]},left:steady(at)}});
 // Паяльник держит, как ручку: жало смотрит вниз и от себя, как на рисунках, и идёт вдоль нижней рамки куба.
 work('Solder',4.2,(u,at)=>{const {Y}=at,x=key(u,[.04,-.17],[.42,.01,1],[.54,.01],[.94,-.17,1]),off=key(u,[.04,0],[.42,0],[.48,.06],[.54,0],[.94,0],[1,.05]),iron=unit([.62,-.42,.66]),tip=[x-far*1.2,Y(1.2)+.012*wave(u,3),FRONT-.006-off];
  return {body:[14,-6+x*22,-3],head:[17,5+x*50,-6],right:{held:'pen',grip:sub(tip,mul(iron,IRON)),point:iron,thumb:[.6,.75,0],elbow:[-.9,-.7,-.1]},left:steady(at)}});
 // Чертёж держит на вытянутых руках у пояса: гном не близорукий, а очки у него защитные.
 work('Read',5,(u,{Y,low})=>{const lift=low?.13:0,off=low?0:far*.5,scan=key(u,[0,8],[.27,-8,1],[.34,8],[.6,-8,1],[.67,8],[.93,-8,1],[1,8]),near=key(u,[0,0],[.6,0],[.74,1],[.9,1],[1,0]),grip=k=>({on:'hold',grip:[k*.3,-.07,0],thumb:[0,1,0],elbow:[k*.9,-.7,-.2]}),foot=q=>({...stand[q],p:add(stand[q].p,[0,0,-off])});
  return {body:[(low?-11:-3)+near*3,scan*.12,0],head:[(low?15:23)+u*2,scan,0],hips:[0,-.03,-off],feet:{l:foot('l'),r:foot('r')},hold:{p:[0,Y(1)+lift+near*.03+.006*wave(u,2),SHEET],r:[48-near*4,scan*.1,0]},left:grip(1),right:grip(-1)}});
 work('Inspect',4.6,(u,{Y,low})=>{const x=key(u,[0,-.13],[.3,.1],[.5,.12],[.75,-.05],[1,-.13]),y=key(u,[0,.03],[.3,.05],[.5,-.08],[.75,-.06],[1,.03]);
  return {body:[3-y*30,x*50,x*18],head:[13-y*80,x*70,6],hips:[x*.12,-.04,0],right:{grip:[x*(1-far*4)-.04-far*1.6,Y(1.24)+y,LENS],thumb:[.12,.97,.18],elbow:[-.8,-.8,-.1]},left:low?{wrist:[.34,Y(1.17),.28],fingers:[.1,-.45,.9],back:[.1,.9,.4]}:hip(1)}});
 // Между делами: гном сидит у своего куба и ждёт проверку.
 list.push(make('Idle_Floor',4,u=>{const knee=k=>({wrist:[k*.35,.475+.006*wave(u),.3],fingers:[k*.15,-.55,.8],back:[k*.1,.85,.5],elbow:[k,-.3,-.3]});return {hips:[0,-SEAT,0],body:[4+1.5*wave(u),2*wave(u,1,.2),0],head:[8+2*wave(u,1,.1),key(u,[0,-10],[.4,-10],[.55,12],[.85,12],[1,-10]),3],feet:floor,left:knee(1),right:knee(-1)}}));
 // Куб в руках. Ноги идут, как при ходьбе, а корпус откинут назад из-за тяжести.
 list.push(make('Carry',1.0667,u=>{const bob=.012*wave(u,2,.1),z=.265+far+HALF,grip=k=>({on:'hold',wrist:[k*(HALF+.06),-.06,-.2-far],fingers:[-k*.06,.12,1],back:[k,0,0],elbow:[k*.8,-.6,-.4]});return {body:[-8,2.5*wave(u),1.5*wave(u,1,.25)],head:[-2,-2*wave(u),0],hold:{p:[0,.97+bob,z],r:[-5,0,2*wave(u)]},left:grip(1),right:grip(-1)}},{base:'Walking_A'}));
 // Ставит куб на стол. Сначала несёт его выше края (HIGH), потом тянется вперёд, опускает (THERE), отпускает и выпрямляется. Берёт тем же движением наоборот. Hoist: идёт с кубом, поднятым над столом.
 {const HIGH=[0,(PLACE.top+PLACE.cube/2)/SCALE+.06,.3+far+HALF],THERE=[0,(PLACE.top+PLACE.cube/2)/SCALE,PLACE.reach/SCALE],f=SET.free/SET.long,
   grip=(k,free=0)=>({on:'hold',wrist:[k*(HALF+.06+.12*free),-.14-.2*free,-.25-far*.4-.35*free],fingers:[-k*.06,.3-.5*free,1],back:[k,0,0],elbow:[k*.8,-.7,-.3]}),
   set=u=>{const go=key(u,[0,0],[f*.75,1],[f+.06,1],[1,0]),free=key(u,[0,0],[f,0],[f+.25,1],[1,1]),over=add(HIGH,mul(sub([THERE[0],HIGH[1],THERE[2]],HIGH),key(u,[0,0],[f*.75,1],[1,1]))),y=key(u,[0,HIGH[1]],[f*.55,HIGH[1]],[f,THERE[1]],[1,THERE[1]]);
    return {stand:{body:key(u,[0,0],[f,0],[1,1]),arms:key(u,[0,0],[f+.12,0],[1,1])},hips:[0,-.03-.03*go,.13*go],body:[-5+23*go,0,0],head:[-2+14*go,0,0],feet:stand,hold:{p:[0,y,over[2]]},left:grip(1,free),right:grip(-1,free)}};
  list.push(make('Set',SET.long,set,{once:true}),make('Grab',SET.long,u=>set(1-u),{once:true}),
   make('Hoist',1.0667,u=>({body:[-5,2*wave(u),1.2*wave(u,1,.25)],head:[-2,-2*wave(u),0],hold:{p:add(HIGH,[0,.01*wave(u,2,.1),0]),r:[0,0,1.5*wave(u)]},left:grip(1),right:grip(-1)}),{base:'Walking_A'}))}
 // Прыжок. Высоту полёта добавляет цех, здесь только само тело: присел, распрямился, поджал ноги, приземлился.
 // Прыжок начинается с обычной стойки и ею заканчивается. Руки отходят назад в приседе, взмахивают вперёд при толчке, а к касанию пола уже висят расслабленно. В цехе следующее движение начинается сразу после касания, поэтому позже опускать их нельзя.
 {const T=JUMP.ready+JUMP.fly+JUMP.land,a=JUMP.ready/T,b=(JUMP.ready+JUMP.fly)/T,m=v=>a+(b-a)*v,soft=b+(1-b)*.35,foot=(k,p,r)=>({p:[k*p[0],p[1],p[2]],r:[r,k*8,0]});
  list.push(make('Jump',T,u=>{const p=key(u,[0,[.2,.247,-.07]],[a,[.2,.247,-.07]],[m(.15),[.17,.255,-.1]],[m(.5),[.2,.42,.06]],[m(.9),[.2,.27,.02]],[b,[.2,.247,-.04]],[1,[.2,.247,-.07]]),r=key(u,[0,0],[a,0],[m(.15),34],[m(.5),18],[m(.9),8],[b,0],[1,0]),
    wrist=key(u,[0,[.46,.95,-.1]],[a*.7,[.45,.95,-.27]],[a,[.44,.97,.1]],[m(.25),[.42,1.36,.38]],[m(.45),[.48,1.3,.32]],[m(.8),[.56,1.0,.12]],[1,[.56,1.0,.12]]),
    fingers=key(u,[0,[.1,-.9,-.2]],[a*.7,[.1,-.75,-.6]],[a,[.1,-.7,.6]],[m(.25),[0,.35,1]],[m(.45),[.25,.1,1]],[m(.8),[.4,-.8,.3]],[1,[.4,-.8,.3]]),
    back=key(u,[0,[.95,.2,0]],[a,[.95,.2,0]],[m(.25),[.55,.8,-.3]],[m(.45),[.5,.8,-.3]],[m(.8),[.9,.5,0]],[1,[.9,.5,0]]),
    arm=k=>{const side=([x,y,z])=>[k*x,y,z];return {wrist:side(wrist),fingers:side(fingers),back:side(back),elbow:[k,-.4,-.5]}};
   return {stand:{body:key(u,[0,1],[a*.7,0],[soft,0],[1,1]),arms:key(u,[0,1],[a*.6,0],[m(.45),0],[b,1],[1,1]),feet:key(u,[0,1],[a,1],[m(.3),0],[m(.6),0],[b,1],[1,1])},
    hips:[0,key(u,[0,0],[a,-.2],[m(.15),.0],[m(.5),.0],[b,-.03],[soft,-.17],[1,0]),0],body:key(u,[0,[4,0,0]],[a,[24,0,0]],[m(.2),[-2,0,0]],[m(.6),[8,0,0]],[b,[6,0,0]],[soft,[14,0,0]],[1,[2,0,0]]),head:key(u,[0,[0,0,0]],[a,[4,0,0]],[m(.2),[-10,0,0]],[m(.7),[6,0,0]],[soft,[6,0,0]],[1,[0,0,0]]),feet:{l:foot(1,p,r),r:foot(-1,p,r)},left:arm(1),right:arm(-1)}},{once:true}))}
 // Берёт карточку с доски: тянется на носках, снимает и рассматривает.
 list.push(make('Take',1.7,u=>{const up=key(u,[.06,0],[.34,1],[.48,1],[.68,0]),G0=key(u,[.06,[-.3,.98,.28]],[.2,[-.42,1.36,.44]],[.34,[-.34,1.74,.34]],[.48,[-.34,1.72,.36]],[.72,[-.14-far,.95,.56+far*.1]],[.94,[-.14-far,.95,.56+far*.1]]);return {hips:[0,-.03+.05*up,.02*up],body:[4-7*up,-6*up,0],head:key(u,[.06,[2,0,0]],[.3,[-20,-6+far*140,-far*60]],[.48,[-18,-6+far*140,-far*60]],[.7,[23,-3,4]],[.94,[23,-3,4]]),feet:{l:{p:[.17,.247+.06*up,-.02],r:[24*up,8,0]},r:{p:[-.17,.247+.06*up,-.04],r:[24*up,-8,0]}},right:{grip:G0,thumb:key(u,[.06,[.2,.6,.8]],[.34,[.1,1,.15]],[.48,[.1,1,.1]],[.72,[.24,.8,.42]],[.94,[.24,.8,.42]])},left:hip(1)}}));
 // Судья ставит отметки в списке, потом смотрит на работу справа от себя. Доска лежит на левой руке, а правая пишет на ней. Карандаш обводит галочки, нарисованные на листе: коротко вниз, потом длиннее вверх. Ведут его пальцы, поэтому сама ладонь почти стоит.
 {const BOX=.112,LINES=[.136,.073,.01],away=.035,line=[[.13,LINES[0]],[.2,LINES[1]],[.3,LINES[1]],[.37,LINES[2]],[.84,LINES[2]],[1,LINES[0]]],
   /** Галочка: на сколько остриё ушло от середины квадратика влево и вверх и насколько поднято над листом. */
   mark=[.07,.23,.4].flatMap(t=>[[t-.025,[.018,.004,away]],[t,[.016,0,0]],[t+.022,[.002,-.016,0]],[t+.075,[-.024,.024,0]],[t+.1,[-.03,.03,away]]]);
  list.push(make('Judge',5,u=>{const look=key(u,[0,0],[.5,0],[.58,1],[.88,1],[.96,0]),[x,y,off]=key(u,...mark),pen=unit([.5+x*3,.25+y*3,.83]),tip=[BOX+x-look*(.1+far*.6),key(u,...line)+y+look*.03,-.004-off-look*(.05-far*.3)];
   return {body:[5-look*2,-(7+far*80)*look+2,0],head:key(u,[0,[21,4,3]],[.2,[22,4,3]],[.5,[24,4,3]],[.58,[8,-38+far*130,-3]],[.72,[13,-34+far*130,4]],[.88,[8,-38+far*130,-3]],[.96,[21,4,3]]),feet:stand,hold:{p:[.04-far*.8,.97,.56+far*.7+bust],r:[54,3,-3]},left:{on:'hold',grip:[.175,-.05,.0],thumb:[0,1,0],elbow:[.9,-.7,-.2]},right:{on:'hold',held:'pen',grip:sub(tip,mul(pen,PENCIL)),point:pen,thumb:[.75,.35,-.55],elbow:[-.8,-.9,-.1]}}}))}
 // Сверяется со свитком: берёт его за два края, разворачивает, читает, поднимает глаза на работу, дочитывает и сворачивает. Пока свиток свёрнут, один кулак держит его снизу, а другой сверху.
 list.push(make('Consult',6.4,u=>{const k=SCROLL.parted(u),x=.016+(SCROLL.half-.016)*k,scan=k*key(u,[.2,9],[.29,-9,1],[.33,9],[.42,-9,1],[.6,9],[.68,-9,1],[.72,0],[1,0]),up=key(u,[0,.5],[.12,0],[.44,0],[.49,1],[.55,1],[.6,0],[.86,0],[1,.5]),nod=key(u,[.7,0],[.74,1],[.78,0],[.82,1],[.86,0]),grip=s=>({on:'hold',grip:[s*x,s*.125*(1-k)-.07*k,0],thumb:[s*.12*k,1,0],elbow:[s*.9,-.7,-.2]});
  return {body:[-3+2*nod,scan*.12-up*3,0],head:[24-up*20+nod*7,scan-up*10,up*3],hips:[0,-.03,-.03-far*.4],feet:stand,hold:{p:[0,1.0+.03*k+.005*wave(u,3),FRONT-.27+far*.3],r:[20+28*k,scan*.1,(1-k)*12]},left:grip(1),right:grip(-1)}}));
 // Стоит со свитком: правая рука держит его перед собой, как жезл, а левая упёрлась в пояс.
 list.push(make('Keep',5,u=>{const b=wave(u,2),turned=key(u,[0,-8],[.35,-8],[.48,14],[.82,14],[.95,-8]);return {hips:[.015,-.03,0],body:[-1+.6*b,turned*.2,0],head:[2+b,turned,2],feet:stand,right:{on:'chest',grip:[-.235-far*.35,1.03+.006*b,.34+far*.8+bust],thumb:[-.42,.88,.16],elbow:[-.9,-.75,-.15]},left:hip(1)}}));
 // Думает: кулак у подбородка, вторая рука поддерживает локоть.
 list.push(make('Think',4.4,u=>{const h=key(u,[0,[2,-12,8]],[.4,[-6,-14,9]],[.52,[4,13,-4]],[.86,[-4,14,-6]],[1,[2,-12,8]]),tap=max(0,wave(u,4))*(u<.5?1:0);return {hips:[-.03,-.035,0],body:[1,h[1]*.25,2],head:h,feet:{l:{p:[.19,.247,.05],r:[0,18,0]},r:{p:[-.17,.247,-.03],r:[-14*tap,-12,0]}},right:{on:'chest',wrist:[-.13-far*.3,1.235+.008*wave(u,2),.35+far*1.3],fingers:[.45,.85,-.1],back:[-.35,.1,.95],elbow:[-.5,-1,.1]},left:{on:'chest',wrist:[-.02+bust*.4,1.06-bust*.8,.29+far+bust*1.4],fingers:[-1,.12,.05],back:[0,.15,1],elbow:[.8+bust*4,-.7+bust*6,.1-bust*4]}}}));
 // Зовёт: машет раскрытой ладонью над головой.
 list.push(make('Call',1.5,u=>{const w=wave(u,2);return {hips:[.02,-.03+.02*abs(wave(u,1)),0],body:[-2,-5,4+1.5*w],head:[-5,-4+far*80,-5-far*50+2*wave(u,2,.1)],feet:stand,right:{wrist:[-.45-far*.2-.07*w,1.67-far*.5,.25+far*.3],fingers:[-.42*w-.05,1,.08],back:[0,.05,-1],elbow:[-1,-.35,.2]},left:hip(1)}}));
 // Одобряет: большой палец вверх и два кивка.
 list.push(make('Approve',1.6,u=>{const nod=max(0,wave(u,2,.05)),pump=key(u,[0,0],[.14,1],[.3,.2],[.5,.5],[.64,1],[.8,.2],[1,0]);return {hips:[0,-.03-.012*nod,0],body:[2+3*nod,6,0],head:[1+15*nod,3,-5],feet:stand,right:{wrist:[-.36,1.2+.05*pump,.36+.04*pump],fingers:[.25,.02,1],thumb:[.05,1,-.05],elbow:[-.6,-1,-.2]},left:hip(1)}}));
 // Отказывает: мотает головой, а ладони перед собой говорят «нет».
 list.push(make('Refuse',1.3,u=>{const w=wave(u,2,.05),x=.21+far*.6-.13*w,palm=k=>({wrist:[k*x,1.16,.4+far*.6+k*.055],fingers:[-k*.35*w,1,.12],back:[0,.1,-1],elbow:[k,-.8,0]});return {body:[-4,-3*wave(u),0],head:[4,24*wave(u),0],feet:stand,left:palm(1),right:palm(-1)}}));
 // Радуется: подпрыгивает и вскидывает руки.
 list.push(make('Cheer',.95,u=>{const h=key(u,[0,-.16],[.2,.03],[.45,.3,.5],[.7,.0,2],[.82,-.12],[1,-.16]),air=max(0,h),up=key(u,[0,0],[.3,1],[.65,1],[1,0]),arm=k=>({wrist:[k*(.4+.08*up),1.44+.27*up+air,.2],fingers:[k*(.45-.2*up),1,.1],back:[0,.1,-1],elbow:[k,-.3,.1]}),foot=k=>({p:[k*(.17+air*.35),.247+air*1.05,-.02-air*.3],r:[air*110,k*10,0]});return {hips:[0,h,0],body:[key(u,[0,12],[.3,-4],[.65,-3],[1,12]),0,0],head:[-6-6*up,5*wave(u),4*wave(u)],feet:{l:foot(1),r:foot(-1)},left:arm(1),right:arm(-1)}}));
 // Отдыхает на диване: откинулся на спинку, ноги вытянул, руки на животе. Насколько он проминает подушку, говорит top у мебели в catalog.js.
 list.push(make('Rest',7,u=>{const b=wave(u,2),doze=key(u,[0,0],[.35,0],[.5,1],[.6,1],[.66,0]),toe=8*wave(u,3),hand=k=>({on:'spine',wrist:[k*.16,1.0-k*.035,.27+far*1.15+.008*b],fingers:[-k*.95,-.12,.12],back:[0,.3,1],elbow:[k,-.6,-.1]});return {hips:[0,-SEAT-.04,0],body:[-23+b,0,0],head:key(u,[0,[-8,10,4]],[.3,[-6,-8,-3]],[.5,[10,-4,-6]],[.6,[12,-4,-7]],[.66,[-10,0,0]],[1,[-8,10,4]]).map((v,e)=>e?v:v-doze),feet:{l:{p:[.19,.24,.61],r:[-72+toe,16,0],knee:[.2,1,0]},r:{p:[-.19,.24,.61],r:[-72-toe,-16,0],knee:[-.2,1,0]}},left:hand(1),right:hand(-1)}}));
 // Спит на боку. Движение взято у KayKit, но голова у гнома большая, и на ней он висел бы над полом. Поэтому таз опущен, а голова наклонена к верхнему плечу.
 {const DROP=.155,TILT=around(AHEAD,9*D);list.push({name:'Sleep',tracks:rig.clips.find(c=>c.name==='Lie_Idle').tracks.map(t=>{const spot=t.name+' '+t.path,v=Float32Array.from(t.v);if(spot==='hips translation')for(let i=1;i<v.length;i+=3)v[i]-=DROP;if(spot==='head rotation')for(let i=0;i<v.length;i+=4)v.set(qmul([...v.slice(i,i+4)],TILT),i);return {...t,v}})})}
 return list};
