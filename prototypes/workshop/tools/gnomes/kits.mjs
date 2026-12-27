// Ремни новых гномов: пряжки, сумки и инструменты по рисункам. У первых трёх гномов ремень описан прямо в sculpt.mjs.
import {Frame,step,smin,cut,sphere,capsule,box,disc,discY,tube,shell,hit} from './sdf.mjs';import {rgb,put,over,leather,brass,steel,buckle,LEATHER} from './paint.mjs';import {BELT,belt as beltOf,flare} from './figure.mjs';
const {abs,min,max,sin,cos}=Math;
const HIDE=[rgb('#6d4029'),LEATHER[1],LEATHER[2]];
/** Прямоугольная сумка и клапан на ней: w, h, t — половины ширины, высоты и толщины. */
const pouch=(L,w,h,t)=>box(L.X/(1-.1*(L.Y/h)),L.Y,L.Z,0,0,0,w,h,t,.02),flap=(L,w,h,t,low=.15)=>shell(box(L.X,L.Y,L.Z,0,0,0,w,h,t,.022),.006,.0075,max(abs(L.X)-w-.006,L.Y-h-.012,h*low-L.Y+.35*L.X*L.X/w),.005);
/** Пластина на ремне, в середине которой сидит заклёпка. */
const plate=(L,w)=>min(box(L.X,L.Y,L.Z,0,0,.006,w,.049,.0085,.005),sphere(L.X,L.Y,L.Z,0,0,.014,w*.42));
/** Рожковый ключ головой вверх: середина рукояти в начале координат. */
const wrench=L=>{const {X:u,Y:v,Z:w}=L;let d=box(u,v,w,0,-.02,0,.0145,.13,.007,.004);d=smin(d,disc(u,v,w,0,.125,0,.04,.0095,.004),.014);d=cut(d,box(u*.94+v*.34-.04,v*.94-u*.34,w,0,.152,0,.0165,.034,.04,.003),.003);return min(d,cut(disc(u,v,w,0,-.155,0,.026,.0095,.004),disc(u,v,w,0,-.155,0,.013,.04,.001),.003))};
/** Место на ремне или на юбке фартука: a — в какую сторону от середины живота (вправо со знаком минус), y — высота, out — насколько дальше от тела. */
const places=G=>{const belt=beltOf(G),skirt=flare(G),outer=(x,y,z)=>min(belt(x,y,z),max(skirt(x,y,z)-.01,y-.9));return (a,y,out=0)=>{const F=hit(outer,[sin(a)*.9,y,cos(a)*.9],[-sin(a),0,-cos(a)]);return new Frame([F.ox+sin(a)*out,y,F.oz+cos(a)*out],[sin(a),0,cos(a)])}};
const list=frames=>f=>(x,y,z)=>{let d=9;for(const F of frames)d=min(d,f(F.at(x,y,z)));return d};
const leathern=(x,y,z,c,o)=>leather(o,x,y,z,c,HIDE),metal=(x,y,z,c,o)=>brass(o,x,y,z,c),iron=(x,y,z,c,o)=>steel(o,x,y,z,c);
const AROUND={min:[-.5,.6,-.4],max:[.5,1.08,.48]},hung={keep:true,...AROUND};
export const KITS={
 // Седой гном: стальной стакан со стержнями, стеклянная трубка в латунной оправе и небольшие подсумки.
 sage(G){const at=places(G),plates=[at(-.42,BELT)],clamps=[.36,-.86,1.05,2.4,-2.4].map(a=>at(a,BELT)),back=at(Math.PI,BELT),cup=at(-1.02,.8,.075),vial=at(-.6,.8,.04),packs=[at(1.2,.8,.05),at(1.78,.8,.045),at(-1.75,.8,.045)];
  const rods=[[-.022,.012,.017,.155],[.02,.018,.0155,.175],[.002,-.022,.014,.14]],inCup=f=>(x,y,z)=>{const L=cup.at(x,y,z);return f(L.X,L.Y,L.Z)},inVial=f=>(x,y,z)=>{const L=vial.at(x,y,z);return f(L.X,L.Y,L.Z)};
  const tin=inCup((X,Y,Z)=>cut(discY(X,Y,Z,0,-.01,0,.05,.085,.006),discY(X,Y,Z,0,.09,0,.041,.06,.004),.003)),bands=inCup((X,Y,Z)=>min(tube(X,Z,Y,0,0,.062,.051,.0065,.016,.004),tube(X,Z,Y,0,0,-.08,.051,.0065,.018,.004),box(X,Y,Z,0,.1,-.056,.014,.05,.007,.004),sphere(X,Y,Z,0,.062,.058,.009))),stick=inCup((X,Y,Z)=>rods.reduce((d,[x,z,r,h])=>min(d,capsule(X,Y,Z,x,0,z,x*1.25,h,z*1.25,r)),9));
  const rail=inVial((X,Y,Z)=>min(discY(X,Y,Z,0,.066,0,.0265,.021,.005),discY(X,Y,Z,0,-.066,0,.0285,.027,.005),discY(X,Y,Z,0,.093,0,.0135,.012,.004),box(abs(X),Y,Z,.0225,0,0,.0042,.06,.0042,.002),sphere(X,Y,Z,0,-.066,.028,.0085))),glass=inVial((X,Y,Z)=>discY(X,Y,Z,0,0,0,.0185,.062,.006));
  return [
   {name:'пряжки ремня',...hung,f:(x,y,z)=>min(list(plates)(L=>plate(L,.047))(x,y,z),list(clamps)(L=>min(box(L.X,L.Y,L.Z,0,0,.006,.021,.05,.0085,.004),sphere(L.X,L.Y,L.Z,0,.028,.013,.0075),sphere(L.X,L.Y,L.Z,0,-.028,.013,.0075)))(x,y,z),list([back])(L=>plate(L,.036))(x,y,z)),h:.0052,tris:1500,k:1.35,e:.0008,mat:metal},
   {name:'сумки',...hung,f:(x,y,z)=>min(list(packs)(L=>min(pouch(L,.044,.072,.034),flap(L,.044,.072,.034),box(L.X,L.Y,L.Z,0,.09,-.036,.018,.05,.012,.005)))(x,y,z),list([vial])(L=>box(L.X,L.Y,L.Z,0,.105,-.03,.013,.035,.009,.004))(x,y,z)),h:.006,tris:1700,k:1,mat:leathern},
   {name:'кнопки сумок',...hung,f:list(packs)(L=>min(sphere(L.X,L.Y,L.Z,0,.022,.045,.011),box(L.X,L.Y,L.Z,0,-.062,0,.046,.011,.036,.004))),h:.0055,tris:600,k:1.1,mat:metal},
   {name:'инструменты',...hung,min:[-.5,.68,-.1],max:[.05,1.02,.45],f:(x,y,z)=>min(tin(x,y,z),bands(x,y,z),stick(x,y,z),rail(x,y,z),glass(x,y,z)),h:.0048,tris:2600,k:1.35,e:.0008,mat:(x,y,z,c,o)=>{const m=min(tin(x,y,z),bands(x,y,z),stick(x,y,z),rail(x,y,z)),g=glass(x,y,z);
    if(g<m){put(o,rgb('#7fc4d8'));over(o,rgb('#e9fbff'),step(.4,.9,c.n[1]*.3+c.n[2]*.5+.4)*.5);o.metal=0;o.rough=.1}else if(tin(x,y,z)<=m+1e-6){iron(x,y,z,c,o);over(o,rgb('#565c68'),.45)}else metal(x,y,z,c,o)}}]},
 // Гном с синей бородой: пряжка посередине, гаечный ключ в петле, латунные трубки и большая сумка.
 jolly(G){const at=places(G),middle=at(.02,BELT),studs=[-.55,.38,1.25].map(a=>at(a,BELT)),others=[2.4,-2.4].map(a=>at(a,BELT)),back=at(Math.PI,BELT),loop=at(.8,BELT,.01),bag=at(-1.32,.775,.066),tubes=at(1.42,.86,.045),small=at(2.05,.8,.045),key=new Frame(loop.out(0,-.015,.034),loop.dir(0,0,1),loop.dir(.06,1,0));
  const onBag=f=>(x,y,z)=>f(bag.at(x,y,z)),row=[-.036,0,.036],pipes=list([tubes])(L=>row.reduce((d,X,i)=>min(d,capsule(L.X,L.Y,L.Z,X,-.055-.008*i,0,X*1.15,.07+.018*(i%2),0,.0155),discY(L.X,L.Y,L.Z,X*1.15,.062+.018*(i%2),0,.0195,.01,.003)),9));
  return [
   {name:'пряжки ремня',...hung,f:(x,y,z)=>min(buckle(middle.at(x,y,z),.062,.056,.0105),list(studs)(L=>sphere(L.X,L.Y,L.Z,0,0,.004,.0135))(x,y,z),list(others)(L=>box(L.X,L.Y,L.Z,0,0,.005,.026,.046,.008,.004))(x,y,z),list([back])(L=>plate(L,.036))(x,y,z)),h:.0052,tris:1300,k:1.35,e:.0008,mat:metal},
   {name:'сумки',...hung,f:(x,y,z)=>min(onBag(L=>min(pouch(L,.082,.092,.05),flap(L,.082,.092,.05,.1),shell(box(L.X,L.Y,L.Z,0,0,0,.082,.092,.05,.022),.013,.006,max(abs(L.X)-.017,-.045-L.Y),.004),box(abs(L.X),L.Y,L.Z,.045,.115,-.05,.014,.055,.012,.005)))(x,y,z),list([small])(L=>min(pouch(L,.05,.07,.036),flap(L,.05,.07,.036),box(L.X,L.Y,L.Z,0,.09,-.036,.018,.05,.012,.005)))(x,y,z),
     // Петля для ключа и держатель трубок.
     list([loop])(L=>min(shell(box(L.X,L.Y,L.Z,0,0,.03,.022,.05,.012,.01),.006,.008,abs(L.Y)-.036,.005),shell(box(L.X,L.Y,L.Z,0,-.12,.03,.019,.05,.01,.01),.004,.006,abs(L.Y+.125)-.028,.005)))(x,y,z),list([tubes])(L=>shell(box(L.X,L.Y,L.Z,0,0,0,.05,.09,.0165,.015),.004,.0075,abs(L.Y+.01)-.028,.005))(x,y,z)),h:.006,tris:2600,k:1,mat:leathern},
   {name:'кнопки сумок',...hung,f:(x,y,z)=>min(onBag(L=>min(buckle({X:L.Y+.012,Y:L.X,Z:L.Z-.062},.02,.026,.0065),sphere(abs(L.X),L.Y,L.Z,.062,.028,.06,.009),cut(disc(L.X,L.Y,L.Z,-.03,-.118,0,.026,.012,.004),disc(L.X,L.Y,L.Z,-.03,-.118,0,.011,.05,.002),.003)))(x,y,z),list([small])(L=>sphere(L.X,L.Y,L.Z,0,.02,.047,.011))(x,y,z),list([loop])(L=>sphere(abs(L.X),L.Y,L.Z,.0215,0,.045,.0075))(x,y,z),pipes(x,y,z)),h:.0052,tris:1900,k:1.2,mat:metal},
   {name:'инструменты',...hung,min:[-.5,.68,-.2],max:[.45,1.1,.45],f:(x,y,z)=>min(wrench(key.at(x,y,z)),onBag(L=>[[-.05,.012],[.004,.014]].reduce((d,[X,r])=>min(d,capsule(L.X,L.Y,L.Z,X,.06,-.03,X*1.1,.142,-.034,r)),9))(x,y,z)),h:.0048,tris:1200,k:1.2,mat:iron}]}};
