// Рубашки. Каждая вылеплена один раз на фигуре зелёного гнома, а потом подогнана по остальным.
import {clamp,mix,step,smax,capsule,ellipsoid,ring,shell,hit} from './sdf.mjs';import {rgb,put,over,brass,cloth,leather,stitch,thread} from './paint.mjs';import {KINDS,FIGURES,ELBOW,trunk,fitting,crease} from './figure.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,exp,PI,floor,hypot}=Math,BASE=KINDS.boy,AY=1.284,dark=(c,k)=>c.map(v=>v*k),line=(e,w)=>exp(-((e/w)**2)),part=v=>v-floor(v),band=(v,a,b,soft=.012)=>step(a-soft,a+soft,v)*step(b+soft,b-soft,v);
/** neck — вырез, turtle — высокий отвёрнутый ворот, end — край рукава, collar — отложной воротник, trim — цвет закатанных рукавов, edge — кайма ворота, front — что спереди, vest — цвет жилета спереди и на спине, patch — кожа на плечах. Пятен на рубашках нет, потому что гномы работают в чистоте. */
export const SHIRTS={
 linen:{color:'#d6cab4',trim:'#ddd2bd',neck:'slit',end:'roll',collar:true,front:'placket',button:'#6b4327'},
 wrap:{color:'#2a7787',trim:'#ddd3c0',edge:'#174a58',neck:'deep',end:'roll',front:'wrap',studs:true},
 plaid:{color:'#b3322a',trim:'#b3322a',neck:'slit',end:'roll',collar:true,front:'placket',button:'#e8d9b8',print:'plaid'},
 work:{color:'#56707f',trim:'#56707f',neck:'slit',end:'roll',collar:true,front:'placket',button:'brass',pockets:2,seam:'#d79a4c',patch:true},
 knit:{color:'#b57a24',trim:'#b57a24',neck:'none',end:'rib',print:'knit',patch:true},
 rib:{color:'#8f6f6c',trim:'#8f6f6c',neck:'none',turtle:true,end:'rib',print:'rib'},
 vest:{color:'#cfd6da',trim:'#d9dedf',neck:'slit',end:'roll',collar:true,front:'vest',vest:['#6e2331','#571d2b'],print:'pin'},
 navy:{color:'#cfd6da',trim:'#d9dedf',neck:'slit',end:'roll',collar:true,front:'vest',vest:['#23497c','#1c3b66'],print:'pin'}};
/** Вырезы: минус внутри выреза. */
const NECKS={slit:(x,y,z)=>max(abs(x)-(y-1.225)*.42,1.235-y,-z),deep:(x,y,z)=>(max(1.208+abs(x)*2,1.208+3.4*max(0,.03-z))-y)*.45,none:()=>9};
/** Граница рукава: плюс на рукаве, минус на туловище. */
const armhole=(x,y)=>abs(x)-.205-1.1*max(0,1.19-y);
/** Единица на рукаве, ноль на туловище. Глубокие складки бывают только на рукаве: сбоку от женской груди они выглядят как вмятины. */
const onSleeve=(x,y)=>step(-.03,.04,armhole(x,y));
/** Координаты ткани: p идёт поперёк нитей, q вдоль. На рукаве узор повёрнут вместе с тканью. */
const weave=(x,y,z)=>armhole(x,y)>0&&y>1.1?[atan2(z,y-AY)*.1,abs(x)+.013]:[atan2(x,z*1.2)*.235,y];
/** Вязка: петли ёлочкой и две косы спереди. Возвращает высоту узора. */
const knit=(x,y,z)=>{const [p,q]=weave(x,y,z),sleeve=armhole(x,y)>0&&y>1.1,b=abs(p)-.082;let loops=0;{const u=abs(part(p/.0165)-.5)*2,v=part(q/.0135+u*.75);loops=.0021*sqrt(max(0,sin(v*PI)))*step(0,.3,u)*step(1,.72,u)}
 if(sleeve||z<0||abs(b)>.036)return loops;const t=q*PI*2/.082;let rope=0;for(const s of [1,-1])rope=max(rope,(.0075+.002*s*cos(t))*sqrt(max(0,1-((b-s*.0125*sin(t))/.0145)**2)));return max(rope,line(abs(b)-.031,.0035)*.003)};
/** Рубчик: ровные выпуклые полоски сверху вниз, а на рукаве вдоль руки. */
const ribs=(x,y,z)=>.0022*sqrt(max(0,sin(weave(x,y,z)[0]/.0152*PI*2)*.5+.5));
/** Вязаные узоры: high — высота нити, deep — ниже какой высоты лежит тень, top — где начинается свет, dark и light — насколько они сильные. */
const KNITS={knit:{high:knit,deep:.0011,dark:.7,top:[.0045,.009],light:.5},rib:{high:ribs,deep:.0015,dark:.42,top:[.0015,.0023],light:.2}};
const PRINTS={
 plaid:(x,y,z,c)=>{const [p,q]=weave(x,y,z),pocket=inPocket(x,y,z)<0?.021:0;let k=1;const lines=v=>band(v,.08,.42),thin=v=>band(v,.68,.73,.01);for(const v of [part((p+pocket)/.092),part((q+pocket)/.092)])k*=mix(1,.36,lines(v));const t=max(thin(part((p+pocket)/.092)),thin(part((q+pocket)/.092)));return c.map((v,i)=>mix(v*k+(i===2?.02*(1-k):0),[.93,.82,.55][i],t*.62))},
 pin:(x,y,z,c)=>{const [p]=weave(x,y,z);return c.map((v,i)=>mix(v,rgb('#5f7f9c')[i],band(part(p/.019),.38,.62,.06)*.75))},
};
const inPocket=(x,y,z)=>z<0?9:max(abs(x-.098)-.04,abs(y-1.075)-.045-.008*(1-abs(x-.098)/.04));
/** Кожаная накладка на плече: минус внутри. В мастерской плечи протираются первыми. */
const patch=(x,y,z)=>max(hypot(max(abs(abs(x)-.2)-.05,0),max(abs(z+.005)-.05,0))-.026,1.272-y);
const BUTTONS=[1.185,1.105,1.025,.955];
/** Куски одной рубашки на фигуре G. */
export const sew=(id,G)=>{const A=SHIRTS[id],P=[],add=(name,o)=>P.push({name,k:1,h:.01,limit:.6,...o,tris:Math.round(o.tris*.72)}),body=trunk(G),CO=rgb(A.color),TR=rgb(A.trim),ED=rgb(A.edge||A.trim),neck=NECKS[A.neck],print=PRINTS[A.print]||((x,y,z,c)=>c),SE=rgb(A.seam||'#8a6a44'),pocketX=x=>A.pockets===2?abs(x):x,brassy=A.button==='brass',BU=brassy?null:rgb(A.button||'#6b4327'),r0=G.arm,knitted=KNITS[A.print],thick=A.print==='knit'?.007:knitted?.003:0,CUFF=.508;
 const folds=(x,y,z)=>{const a=abs(x);return crease(a*1.1+y*.6,y*1.4,z,9)*mix(.002,.011,onSleeve(x,y))*step(.1,.2,a)*step(1.05,1.15,y)+crease(y,x*.8,z,8)*.006*step(1.2,1.0,y)},f=(x,y,z)=>{const b=body(x,y,z),d=b-folds(x,y,z)*(thick?.45:1)+.004-thick;return smax(smax(d,-smax(neck(x,y,z),b-.03,.01),.012),.91-y,.01)};
 const placket=A.front==='placket',flap=(x,y)=>x-(1.185-y)*.42,buttons=(x,y)=>min(...BUTTONS.map(b=>sqrt((x-.002)**2+(y-b)**2))),sewn=(x,y,z)=>y>1.1?line(armhole(x,y),.0028):0;
 // Рукав состоит из двух жёстких кусков, а локоть — это шар, общий для обоих. Поэтому согнутая рука не сплющивается, как бы сильно она ни гнулась.
 const lower=(x,y,z)=>capsule(x,y,z,...ELBOW,CUFF,AY,-.008,r0*.98-.003,r0*.9)-crease(x*1.3+z,y*1.4,z,9)*.006-thick*.6;
 /** Ткань рубашки на форме f: складки, швы, карманы и узор. */
 const fabric=f=>({keep:true,f,h:.0095,k:.95,g:(x,y,z)=>{let d=f(x,y,z)+.0028*sewn(x,y,z);if(A.patch){const e=patch(x,y,z);if(e<0)return d-.0045*step(0,-.004,e)-.0014*stitch(e-.0075,x+z)}if(knitted)return d-knitted.high(x,y,z);
   if(z<0)d+=.002*line(y-1.262-.05*abs(x),.0025)*step(.2,.18,abs(x));
   if(z>0&&placket){if(y<1.235)d-=.0025*step(.0215,.0195,abs(x-.002))+.0035*step(.0105,.008,buttons(x,y));const X=pocketX(x),p=inPocket(X,y,z);d-=.003*step(.002,-.002,p)-.0022*line(y-1.092+.35*abs(X-.098),.0022)*step(0,-.004,p)}
   if(z>0&&A.front==='wrap'&&y<1.185)d-=.0045*step(.003,-.003,flap(x,y));return d},
  mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,print(x,y,z,CO));over(o,dark(CO,.55),sewn(x,y,z)*.4);if(A.patch){const e=patch(x,y,z);if(e<0){leather(o,x,y,z,c);over(o,thread,stitch(e-.0075,x+z)*.8);return}over(o,dark(CO,.35),step(.009,0,e)*.6)}if(knitted){const h=knitted.high(x,y,z);over(o,dark(CO,.38),step(knitted.deep,0,h)*knitted.dark);over(o,CO.map(v=>min(1,v*1.25+.05)),step(...knitted.top,h)*knitted.light);o.rough=.97;return}
   if(z<0)over(o,dark(CO,.5),line(y-1.262-.05*abs(x),.002)*step(.2,.18,abs(x))*.45);
   if(z>0&&placket){const e=abs(x-.002),button=(q,a,b)=>{if(brassy){brass(o,x,y,z,c);over(o,[.2,.1,.03],line(q-.0062,.0016)*.7);return}put(o,BU);over(o,dark(BU,.4),max(line(q-.0095,.0016),line(a,.0013)*line(abs(b)-.0032,.0013)*.0+step(.0022,.001,sqrt((abs(a)-.0026)**2+(abs(b)-.0026)**2))));o.rough=.42};if(y<1.235){over(o,dark(CO,.5),line(e-.0215,.0016)*.6);over(o,A.seam?SE:dark(CO,.62),stitch(e-.0325,y)*.7);const q=buttons(x,y);if(q<.0105)button(q,x-.002,y-BUTTONS.reduce((m,v)=>abs(v-y)<abs(m-y)?v:m))}
    const X=pocketX(x),p=inPocket(X,y,z);over(o,dark(CO,.45),max(line(p,.0016),line(y-1.092+.35*abs(X-.098),.0016)*step(0,-.004,p))*.6);if(A.seam&&p<0)over(o,SE,stitch(p-.0105,X+y)*.8);const q=sqrt((X-.098)**2+(y-1.0865)**2);if(q<.0085)button(q*1.2,(X-.098)*1.2,(y-1.0865)*1.2)}
   if(z>0&&A.front==='wrap'&&y<1.2){const e=flap(x,y);over(o,dark(CO,.4),line(e-.0035,.003)*.75);over(o,rgb('#8cc4c8'),stitch(-abs(e+.011)-.0165,y)*.7)}}});
 add('рубашка',{...fabric(f),min:[-.62,.84,-.3],max:[.62,1.44,.3],tris:2700,apart:['нарукавник','край рукава','предплечье','краги','ремешки краг','перчатка']});
 add('нарукавник',{...fabric(lower),mirror:true,min:[.3,1.12,-.18],max:[.66,1.45,.17],tris:520,apart:['рубашка']});
 if(A.studs){const pins=[1.165,1.105,1.045,.985].map(y=>hit(f,[(1.185-y)*.42-.024,y,.8],[0,0,-1]));add('заклёпки рубашки',{keep:true,f:(x,y,z)=>{let d=9;for(const p of pins){const L=p.at(x,y,z);d=min(d,ellipsoid(L.X,L.Y,L.Z,0,0,.003,.0115,.0115,.0065),ring(L.X,L.Y,L.Z,0,0,.004,.0115,.0026))}return d},min:[-.05,.95,.1],max:[.11,1.2,.36],h:.0036,tris:420,k:1.2,e:.0008,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)})}
 // Край выреза: полоска ткани на самом теле вдоль границы выреза.
 if(A.edge){const W=.017,trim=(x,y,z)=>shell(body(x,y,z),.004,.0085,abs(neck(x,y,z)-W*.8)-W,.006);add('кайма ворота',{keep:true,f:trim,min:[-.24,1.13,-.24],max:[.24,1.42,.26],h:.0055,tris:1500,k:1.1,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,ED);over(o,ED.map(v=>min(1,v*1.8+.12)),stitch(-abs(neck(x,y,z)-W*.8)+W-.0225,x+y+z)*.6)}})}
 if(A.collar){const f=(x,y,z)=>{const r=sqrt(x*x+(z+.022)**2),a=abs(atan2(x,z+.022)),t=clamp((1.385-y)/.085,-1,3),R=.112+.07*clamp((1.385-y)/.085,0,1.6)**1.1,edge=max(y-1.392,1.392-y-(.07+.05*exp(-(((a-.62)/.2)**2))),(.2+.3*clamp(t,0,1.4)-a)*.13);return shell((r-R)*.78,0,.0085,edge,.006)};
  // Отложной воротник: коническая полоса вокруг шеи с двумя острыми уголками впереди.
  add('воротник',{f,min:[-.24,1.22,-.24],max:[.24,1.42,.24],h:.006,tris:900,k:1.05,keep:true,mat:(x,y,z,c,o)=>cloth(o,x,y,z,c,print(x,y+z*.6,z,CO).map(v=>min(1,v*1.05)))})}
 // Ворот водолазки высокий: он закрывает шею и отвёрнут наружу, поэтому наверху у него мягкий сгиб.
 if(A.turtle){const lean=y=>-.012+.1*(y-1.33),f=(x,y,z)=>{const r=sqrt(x*x+(z-lean(y))**2),t=clamp((y-1.29)/.14),R=mix(.134,.112,t)+.0025*sin(y*60+x*9);return min(shell(r-R,0,.0125,max(y-1.462,1.265-y),.012),shell(r-R-.021,0,.0135,max(y-1.446,1.343+.012*sin(atan2(x,z)*2+.6)-y),.013))},stripes=(x,z)=>sin(atan2(x,z+.012)*40);
  add('ворот водолазки',{f,g:(x,y,z)=>f(x,y,z)-.0024*stripes(x,z),min:[-.21,1.24,-.22],max:[.21,1.47,.2],h:.006,tris:1700,k:1.1,keep:true,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,CO);over(o,dark(CO,.4),step(0,-.8,stripes(x,z))*.6);o.rough=.97}})}
 else if(A.neck==='none'){const f=(x,y,z)=>{const r=sqrt(x*x+(z+.012)**2),top=1.388-.13*max(0,z+.02),q=(y-(top-.036))/.036;return max(sqrt(((r-.121-.004*q)/.021)**2+q*q)*.021-.021,0)+min(sqrt(((r-.121)/.021)**2+q*q)-1,0)*.02};
  add('ворот свитера',{f,g:(x,y,z)=>f(x,y,z)-.0032*sin(atan2(x,z+.012)*44),min:[-.18,1.26,-.18],max:[.18,1.43,.18],h:.006,tris:1100,k:1.1,keep:true,mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,CO);over(o,dark(CO,.4),step(.1,-.8,sin(atan2(x,z+.012)*44))*.6);o.rough=.97}})}
 // Рукава кончаются под локтем: закатаны или связаны резинкой.
 const polar=(y,z)=>[sqrt((y-AY)**2+z*z),atan2(z,y-AY)],ends={
  roll:{f:(x,y,z)=>{const [r,a]=polar(y,z);return min(sqrt(((x-CUFF-.006)*.9)**2+(r-r0*.8)**2)-.029,sqrt(((x-CUFF+.02)*.8)**2+(r-r0*.87-.004*sin(a*3))**2)-.028)-crease(a*.25,x*2,0,9)*.004},mat:(x,y,z,c,o)=>cloth(o,x,y,z,c,print(x,y,z,TR))},
  rib:{f:(x,y,z)=>{const [r]=polar(y,z);return shell(r-r0*.92-.006*cos((x-CUFF)*60),0,.017,abs(x-CUFF)-.032,.014)},g:(x,y,z)=>ends.rib.f(x,y,z)-.003*sin(polar(y,z)[1]*30),mat:(x,y,z,c,o)=>{cloth(o,x,y,z,c,CO);over(o,dark(CO,.4),step(.1,-.8,sin(polar(y,z)[1]*30))*.6);o.rough=.97}}};
 add('край рукава',{mirror:true,keep:true,min:[.43,1.1,-.18],max:[.6,1.46,.18],h:.0075,tris:750,k:1,...ends[A.end]});
 if(A.front==='vest'){const [WO,LI]=A.vest.map(rgb),V=(x,y)=>(abs(x)-(y-1.12)*.56)*.87,edge=(x,y,z)=>max(armhole(x,y)+.034,y-1.335,.905-y,z>0?-V(x,y):-9,-(sqrt(x*x+(z+.02)**2)-.098)),f=(x,y,z)=>shell(body(x,y,z)-folds(x,y,z)*.8,.0045,.0065,edge(x,y,z),.004),welt=(x,y)=>max(abs(abs(x)-.115)-.034,abs(y-1.035-(abs(x)-.115)*.18)-.0075),F=(x,y)=>hit(f,[x,y,.8],[0,0,-1]);
  // Жилет с латунными пуговицами и цепочкой от часов.
  add('жилет',{keep:true,f,g:(x,y,z)=>f(x,y,z)-(z>0?.0028*step(.001,-.002,welt(x,y)):0)+(z>0&&y<1.13?.004*line(x-.002,.0025):0)-.0008*sin((abs(x)+y)*420)*(z>0),min:[-.32,.86,-.32],max:[.32,1.4,.34],h:.0078,tris:2300,k:1.1,mat:(x,y,z,c,o)=>{const front=z>0||y>1.315,p=atan2(x,z*1.2)*.235,h=part(p/.017+(part(p/.034)>.5?1:-1)*y/.017);cloth(o,x,y,z,c,front?WO:LI);if(front)over(o,dark(WO,.55),band(h,.1,.45,.08)*.45);const e=edge(x,y,z);over(o,rgb('#c9964e'),stitch(e+.002,x+y+z)*.8);over(o,dark(WO,.45),step(-.007,-.003,e)*.6);if(z>0&&y<1.13)over(o,dark(WO,.3),line(x-.002,.0022)*.9);if(front)over(o,dark(WO,.4),line(welt(x,y),.002)*.8)}});
  const pins=[1.098,1.045,.992].map(y=>F(.017,y)),links=[...Array(17)].map((_,i)=>{const t=i/16;return F(mix(.022,.112,t),mix(1.045,1.037,t)-.034*sin(PI*t))});
  add('пуговицы жилета',{keep:true,f:(x,y,z)=>{let d=9;for(const p of pins){const L=p.at(x,y,z);d=min(d,ellipsoid(L.X,L.Y,L.Z,0,0,.002,.0115,.0115,.007),ring(L.X,L.Y,L.Z,0,0,.004,.0105,.0028))}links.forEach((p,i)=>{const L=p.at(x,y,z);d=min(d,ellipsoid(L.X,L.Y,L.Z,0,0,.004,i%2?.0068:.0048,.0046,.0044))});return d},min:[-.02,.95,.1],max:[.15,1.13,.36],h:.0036,tris:1000,k:1.2,e:.0008,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)})}
 return P};
/** Низ рубашки не опускается ниже, чем был, иначе у деда он вылезает из-под ремня. */
const tuck=map=>q=>{const [x,y,z]=map(q);return [x,max(y,min(q[1],.94)),z]};
/** Все рубашки для гардероба, подогнанные по каждому гному. */
export const shirts=()=>{const shape=G=>trunk(G,[.62,AY,0]),curvy=fitting(shape,KINDS.girl),maps=Object.fromEntries(Object.entries(FIGURES).map(([k,G])=>[k,G===BASE?q=>q:tuck(fitting(shape,G).on)]));return Object.keys(SHIRTS).flatMap(id=>sew(id,BASE).map(p=>({...p,curvy:/^(рубашка|жилет)$/.test(p.name)&&curvy,set:'shirt-'+id,put:Object.keys(FIGURES).map(k=>({node:`Shirt-${id}-${k}`,map:maps[k]}))})))};
