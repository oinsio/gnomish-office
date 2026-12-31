// Тело робота. Рост без маячка 2 меры. Он стоит прямо, руки опущены, X смотрит влево от робота, Y вверх, Z вперёд.
import {V,loft,ball,plate,band,solid,turn,rounded,pill,slab,seam,along,put,stick,forward,shift,Kit} from './robot-parts.js';import * as THREE from 'three';
const {PI,sin,cos,max,abs}=Math;
const HIP=.158,ARM=.262,NOD=[0,1.686,-.05];
/** Во сколько раз кисть крупнее первого наброска. Она растёт от запястья, поэтому суставы пальцев считаются той же мерой. */
export const BIG=1.24;const WRIST=.965,grown=y=>WRIST-(WRIST-y)*BIG,GAP=.0222*BIG,BACK=ARM+.012*BIG,TIP=.012*BIG;
/** Где у робота суставы: кость, родитель и место. Кость pad ведёт наплечник, а toe гнёт стопу. На руке два пальца и большой, который смыкается с ними. */
const side=(q,k)=>({['pad.'+q]:['chest',[k*ARM,1.51,0]],['upperarm.'+q]:['chest',[k*ARM,1.51,0]],['forearm.'+q]:['upperarm.'+q,[k*ARM,1.235,0]],['hand.'+q]:['forearm.'+q,[k*ARM,.965,0]],
 ...Object.fromEntries([-GAP,GAP].flatMap((z,i)=>FINGER.slice(0,3).map((y,j)=>[`f${i}${j}.${q}`,[j?`f${i}${j-1}.${q}`:'hand.'+q,[k*BACK,y,z]]]))),...Object.fromEntries(THUMB.slice(0,3).map(([x,y],j)=>[`t${j}.${q}`,[j?`t${j-1}.${q}`:'hand.'+q,[k*(ARM-x),y,TIP]]])),
 ['thigh.'+q]:['hips',[k*HIP,1.05,0]],['shin.'+q]:['thigh.'+q,[k*HIP,.61,.004]],['foot.'+q]:['shin.'+q,[k*HIP,.185,-.018]],['toe.'+q]:['foot.'+q,[k*HIP,.03,.075]]});
const FINGER=[.888,.835,.784,.733].map(grown),THUMB=[[.016,.925],[.055,.9],[.076,.858],[.078,.806]].map(([x,y])=>[x*BIG,grown(y)]);
export const JOINTS={hips:[null,[0,1.05,0]],spine:['hips',[0,1.15,0]],chest:['spine',[0,1.23,0]],neck:['chest',[0,1.6,-.01]],head:['neck',NOD],hold:[null,[0,1,.5]],...side('l',1),...side('r',-1)};
// ─── Мелочи ───
export const bolt=(r=.0085)=>turn([[0,0],[r,0],[r,r*.5],[r*.62,r*.85],[r*.55,r*.55],[0,r*.55]],{seg:16,round:r*.12});
/** Торец шарнира. Обойма сначала идёт ровным ободом, а потом чётким скосом сходится к синему диску. at — где обойма начинается, dir — куда смотрит. wide — где кончается скос. arc зажигает голубую дугу над диском. */
export const knob=(add,at,dir,r,{arc=false,deep=.5,wide=.775}={})=>{const h=r*deep,w=r*wide,seg=r<.02?24:r<.05?32:48;add('rail',put(turn([[0,0],[r*.93,0],[r,h*.14],[r,h*.46],[r*.975,h*.54],[w+r*.022,h*.985],[w-r*.012,h],[w-r*.035,h*.95],[w-r*.04,h*.7],[0,h*.7]],{seg,round:r*.012}),at,dir));
 add('dark',put(turn([[w-r*.115,h*.69],[w-r*.036,h*.69],[w-r*.036,h*.8],[w-r*.115,h*.8]],{seg,round:.0004}),at,dir));add('disc',put(turn([[0,h*.7],[w-r*.075,h*.7],[w-r*.08,h*.86],[w-r*.115,h*.93],[w-r*.14,h*.9],[0,h*.97]],{seg,round:r*.012}),at,dir));
 if(arc){const t=new THREE.TorusGeometry(w-r*.054,r*.031,8,34,PI*.7);t.rotateZ(PI*.14);t.rotateX(-PI/2);t.translate(0,h*.9,0);const d=V(...dir).normalize(),q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d),up=V(0,0,-1).applyQuaternion(q),want=V(0,1,0);t.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(d,Math.atan2(d.dot(up.clone().cross(want)),up.dot(want))).multiply(q));t.translate(...at);add('arc',t)}};
/** Шарнир вдоль X: барабан, у каждого торца тёмная щель и узкое кольцо, а на торцах обоймы. */
export const drum=(kit,bone,[x,y,z],r,half,{pair=true,arc=false,deep=.5}={})=>{const add=(m,...g)=>kit[pair?'pair':'add'](bone,m,...g),b=half-r*deep,X=[1,0,0],at=[x,y,z],g=Math.min(r*.07,b*.12),e=b-g*3.6;
 add('gun',put(turn([[0,-e],[r*.85,-e],[r*.88,-e+g*.6],[r*.88,e-g*.6],[r*.85,e],[0,e]],{round:.0004}),at,X));add('dark',put(turn([[0,-b],[r*.8,-b],[r*.8,b],[0,b]],{round:.0004}),at,X));
 for(const k of [1,-1]){add('gun',put(turn([[0,b-g*2.7],[r*.88,b-g*2.7],[r*.91,b-g*2.2],[r*.91,b-g*1.3],[r*.88,b-g*.8],[0,b-g*.8]],{round:.0003}),at,[k,0,0]));knob(add,[x+k*b,y,z],[k,0,0],r,{arc,deep})}};
/** Вставка с сотами в тёмной рамке. */
export const grille=(add,map,x,y,w,h,tilt)=>{add('shell',plate(map,pill(x,y,w+.016,h+.016,tilt),{up:.0034,bevel:.003,sink:.004}));add('dark',plate(map,pill(x,y,w+.003,h+.003,tilt),{up:.0037,bevel:.0004,sink:0}));add('comb',plate(map,pill(x,y,w,h,tilt),{up:.0042,bevel:.0004,sink:0}))};
/** Добавляет точки на длинные прямые стороны рисунка, чтобы лист точно лёг на изогнутое тело. */
const fine=(o,step=.012)=>o.flatMap(([x,y],i)=>{const [a,b]=o[(i+1)%o.length],n=max(1,Math.ceil(Math.hypot(a-x,b-y)/step));return Array.from({length:n},(_,k)=>[x+(a-x)*k/n,y+(b-y)*k/n])});
/** Гранёное тело: плоские стороны и срезанные углы. */
const facet=(rows,{n=13,cut=.36,x=0}={})=>loft(rows.map(([y,w,f,b,z=0,c=cut])=>[y,w,f,b,z,n,x,c]));
// ─── Робот ───
export const robot=()=>{const kit=new Kit(JOINTS),add=(b,m,...g)=>kit.add(b,m,...g),pair=(b,m,...g)=>kit.pair(b,m,...g);
 torso(add,pair);throat(add);skull(add);arm(kit,pair);hand(pair);leg(kit,pair);foot(kit,pair);return kit.done()};
/** Наклоняет верх груди вперёд, как ворот: спереди он ниже, а сзади выше. */
const SLOPE=.24,sunk=(p,n)=>{const t=max(0,Math.min(1,(p.y-1.5)/.1)),s=t*t*(3-2*t);n.y/=1-SLOPE*p.z*60*t*(1-t);n.z+=SLOPE*s*n.y;n.normalize();p.y-=SLOPE*p.z*s;return {p,n}};
const lean=g=>{const P=g.attributes.position,N=g.attributes.normal;for(let i=0;i<P.count;i++){const {p,n}=sunk(V(P.getX(i),P.getY(i),P.getZ(i)),V(N.getX(i),N.getY(i),N.getZ(i)));P.setY(i,p.y);N.setXYZ(i,n.x,n.y,n.z)}return g},leant=map=>q=>{const {p,n}=map(q);return sunk(p,n)};
const torso=(add,pair)=>{
 // Таз: узкий блок между барабанами. Кверху он плавно расходится в два тонких крыла.
 const P=facet([[.984,.038,.044,.038,0,.24],[.991,.045,.055,.047,0,.22],[1.01,.0505,.066,.055,0,.18],[1.045,.053,.071,.057,0,.16],[1.077,.055,.074,.06,0,.18],[1.097,.06,.076,.064,0,.25],[1.113,.071,.0775,.068,0,.37],[1.125,.094,.0785,.07,0,.47],[1.134,.12,.079,.072,0,.53],[1.141,.13,.079,.073,0,.54],[1.154,.13,.079,.073,0,.54],[1.159,.126,.075,.069,0,.54]],{n:18});add('hips','hull',solid(P,{cap:.0035,seg:112,rows:46}));
 for(const k of [1,-1])add('hips','dark',seam(P.from(0),along([k*.0565,1.156],[k*.0555,1.143],[k*.05,1.124],[k*.0445,1.108]),.0016,.0008));
 // Поясница: диск, светлое кольцо и точёная шея.
 add('spine','dark',put(turn([[0,0],[.079,0],[.079,.004],[0,.004]]),[0,1.16,0]));add('spine','gun',put(turn([[0,0],[.066,0],[.066,.006],[0,.006]]),[0,1.163,0]));add('spine','rail',put(turn([[.03,0],[.069,0],[.0725,.004],[.0725,.02],[.067,.027],[.03,.027]],{round:.003}),[0,1.167,0]));add('spine','metal',put(turn([[0,0],[.0495,0],[.0495,.03],[0,.03]]),[0,1.19,0]));add('spine','gun',put(turn([[0,0],[.056,0],[.066,.007],[.066,.03],[0,.03]],{round:.003}),[0,1.213,0]));
 // Грудь: цветной гранёный корпус, который сужается книзу. На нём лежит светлый щит.
 const S=facet([[1.23,.092,.08,.076],[1.24,.103,.09,.086],[1.3,.124,.112,.102],[1.4,.158,.137,.122],[1.475,.18,.148,.13],[1.522,.188,.148,.132],[1.553,.184,.14,.13],[1.571,.168,.126,.124],[1.583,.146,.108,.113],[1.593,.123,.091,.1]],{n:20,cut:.3}),f=leant(S.from(0)),b=leant(S.from(.5));add('chest','paint',lean(solid(S,{seg:120,rows:46,cap:.005})));
 const shield=k=>fine(rounded([[-.058-k,1.266-k,.03],[.058+k,1.266-k,.03],[.094+k,1.299],[.119+k,1.366],[.134+k,1.458],[.138+k,1.522,.04],[.134+k,1.563+k,.024],[-.134-k,1.563+k,.024],[-.138-k,1.522,.04],[-.134-k,1.458],[-.119-k,1.366],[-.094-k,1.299]],.05));
 add('chest','dark',plate(f,shield(.0065),{up:.0022,bevel:.0015,rings:14}));add('chest','shell',plate(f,shield(0),{up:.0095,bevel:.006,rings:18}));
 // Окно с тремя линзами и голубой полосой.
 const pane=k=>fine(rounded([[-.082-k,1.410-k],[.082+k,1.410-k],[.103+k,1.473],[.103+k,1.505+k],[-.103-k,1.505+k],[-.103-k,1.473]],.018));add('chest','dark',plate(f,pane(.0055),{up:.0125,bevel:.003,rings:9}));add('chest','screen',plate(f,pane(0),{up:.0129,bevel:.0005,rings:9,sink:0,uv:[-.104,1.41,.104,1.505]}));
 for(const x of [-.057,0,.057]){add('chest','gold',stick(turn([[.0145,0],[.0177,0],[.0174,.003],[.0154,.0042],[.0145,.003]],{seg:30,round:.0008}),f,[x,1.476],.0128));add('chest','bulb',stick(turn([[0,.0005],[.0148,.0005],[.0134,.0045],[.0091,.0078],[.0043,.0092],[0,.0095]],{seg:26,round:.002}),f,[x,1.476],.0128))}
 add('chest','line',plate(f,pill(0,1.431,.106,.0062),{up:.0142,bevel:.001,sink:.002}));for(const k of [1,-1])add('chest','line',stick(turn([[0,0],[.0026,0],[.002,.001],[0,.0014]],{seg:12,round:.0003}),f,[k*.06,1.431],.0132));
 for(const x of [-.029,0,.029])add('chest','lamp',stick(turn([[0,0],[.0058,0],[.0052,.0035],[0,.005]],{seg:16,round:.001}),f,[x,1.365],.0092));for(const y of [1.316,1.296])add('chest','dark',plate(f,pill(0,y,.082,.0098),{up:.0102,bevel:.0006,sink:.002}));for(const k of [1,-1])add('chest','gold',stick(bolt(.0105),f,[k*.113,1.534],.0085));
 // Бока: шов, который делит корпус на переднюю и заднюю половины.
 for(const k of [.25,-.25]){const q=Math.sign(k);add('chest','dark',seam(S.from(k),along([q*.034,1.44],[q*.03,1.37],[q*.024,1.3],[q*.022,1.238]),.0032,.0008))}
 // Спина: светлая плита с прорезями.
 const back=k=>fine(rounded([[-.066-k,1.3-k],[.066+k,1.3-k],[.106+k,1.41],[.1+k,1.53+k],[-.1-k,1.53+k],[-.106-k,1.41]],.028));add('chest','dark',plate(b,back(.006),{up:.0022,bevel:.0015,rings:11}));add('chest','shell',plate(b,back(0),{up:.0095,bevel:.006,rings:14}));for(const y of [1.485,1.463,1.441])add('chest','dark',plate(b,pill(0,y,.1,.0098),{up:.0102,bevel:.0006,sink:.002}));for(const k of [1,-1])for(const y of [1.506,1.324])add('chest','gold',stick(bolt(.0085),b,[k*(y>1.5?.083:.06),y],.0085));
 // Гнёзда плеч: тёмный раструб с кольцами.
 pair('chest','gun',put(turn([[0,0],[.073,0],[.076,.006],[.074,.02],[.067,.026],[0,.026]],{round:.003}),[.168,1.51,0],[1,0,0]));pair('chest','dark',put(turn([[0,0],[.064,0],[.064,.008],[.058,.01],[.058,.014],[.062,.016],[.062,.024],[0,.024]],{round:.002}),[.19,1.51,0],[1,0,0]));
 // Вырез ворота, из которого выходит шея.
 const hole=(rows,o)=>solid(loft(rows.map(([y,w,f,b])=>[y,w,f,b,0,5,0,.4])),o);for(const [m,d,y] of [['hull',.0055,1.5977],['dark',0,1.599]])add('chest',m,lean(hole([[1.585,.101+d,.072+d,.081+d],[y,.101+d,.072+d,.081+d]],{cap:.0008,seg:88,rows:3})))};
/** Шея: скоба, которая лежит в вороте, а её щёки уходят назад и вверх к шарниру. */
const throat=add=>{const Y=1.6,tilt=g=>shift(shift(g,0,-Y,0).rotateX(Math.atan(SLOPE)),0,Y,0);
 // Передняя губа скобы: гранёный брусок со скруглёнными углами.
 add('neck','hull',tilt(solid(loft([[1.59,.063,.013,.026],[1.594,.0675,.0165,.03],[1.611,.0675,.0165,.03],[1.6155,.0645,.0135,.027]].map(([y,w,f,b])=>[y,w,f,b,.044,8,0,.42])),{seg:88,rows:10,cap:.0025})));
 const bow=(...q)=>new THREE.CatmullRomCurve3(q.map(([x,y])=>V(x,y,0)),false,'centripetal').getPoints(26).map(({x,y})=>[x,y]);
 const cheek=[...bow([.034,1.586],[-.046,1.603],[-.071,1.63],[-.084,1.668],[-.082,1.7],[-.068,1.718],[-.046,1.722],[-.026,1.713],[-.014,1.69],[-.005,1.665],[.007,1.643],[.021,1.625],[.034,1.612])];for(const k of [1,-1]){add('neck','hull',shift(slab(cheek,.027,{bevel:.0055,soft:3}),k*.0535,0,0));knob((m,g)=>add('neck',m,g),[k*.064,NOD[1],NOD[2]],[k,0,0],.034,{deep:.6})}
 // Между щёк лежат два тёмных валика, а сзади стоит тёмная стенка.
 add('neck','dark',shift(new THREE.BoxGeometry(.084,.09,.02),0,1.632,-.062));for(const [r,y,z] of [[.026,NOD[1],NOD[2]],[.022,1.636,-.03]]){add('neck','gun',put(turn([[0,-.052],[r,-.052],[r,.052],[0,.052]],{seg:32}),[0,y,z],[1,0,0]));for(const x of [-.022,.022])add('neck','dark',put(turn([[r*.9,-.0016],[r*1.02,-.0016],[r*1.02,.0016],[r*.9,.0016]],{seg:32,round:.0003}),[x,y,z],[1,0,0]))}
 add('head','gun',shift(slab(rounded([[.012,1.745],[-.088,1.745],[-.08,1.694],[-.062,1.668],[-.036,1.668],[-.014,1.702]],.012),.074,{bevel:.005}),0,0,0))};
/** Голова тянется вдоль Z: спереди тёмное стекло в светлом кольце, сзади цветной затылок. */
const skull=add=>{const C=[0,1.848,-.012],set=g=>shift(forward(g),...C),R=(z,w,u,d)=>[z,w,d,u,0,2.15],S=loft([R(-.2,.001,.001,.001),R(-.192,.045,.045,.043),R(-.172,.083,.084,.08),R(-.138,.118,.12,.114),R(-.09,.146,.148,.139),R(-.03,.161,.161,.151),R(.035,.16,.159,.15),R(.09,.149,.148,.142),R(.128,.135,.135,.131)]),add2=(m,g)=>add('head',m,set(g));
 // Граница двух цветов: сверху белая обшивка далеко заходит на затылок, а по бокам остаётся узкой полосой у стекла.
 const v=z=>{let a=0,b=1;for(let i=0;i<24;i++){const m=(a+b)/2;if(S.row(m)[0]<z)a=m;else b=m}return a},edge=u=>{const t=max(0,Math.min(1,(-cos(u*2*PI)-.38)/.42));return .062-.15*t*t*(3-2*t)},cut=Array.from({length:193},(_,i)=>v(edge(i/192))),line=d=>u=>{const q=((u%1+1)%1)*192,i=q|0;return cut[i]+(cut[(i+1)%193]-cut[i])*(q-i)+d};
 add2('dark',band(S,0,.995,{up:0,bevel:0,rows:26}));add2('paint',band(S,0,line(-.006),{up:.007,rows:26,seg:96}));add2('shell',band(S,line(.006),.985,{up:.007,rows:16,seg:96}));
 // Прорези по бокам.
 for(const k of [.25,-.25])for(const y of [-.022,.009,.04])add2('dark',plate(S.from(k),pill(y,-.03,.056,.0135,90),{up:.0078,bevel:.0008}));
 // Стекло: стальная оправа, светящееся кольцо и выпуклое окно. Они наклонены вниз, поэтому робот смотрит на работу, а не поверх неё.
 const face=g=>shift(g.rotateX(PI/2),C[0],C[1]+.001,C[2]+.128);add('head','rail',face(turn([[.119,-.02],[.1415,-.012],[.142,.004],[.135,.0135],[.1255,.0135],[.1245,.004]],{seg:80,round:.003})));add('head','glow',face(turn([[.1185,.002],[.1255,.004],[.1245,.0125],[.1205,.0135],[.1185,.01]],{seg:80,round:.0018})));
 const D=ball([.1195,.03,.1195],[0,0,0],13),dome=band(D,.5,1,{up:0,bevel:0,sink:0,rows:18,seg:64});add('head','glass',face(dome));
 // Камеры: тёмная планка и два синих объектива.
 const at=([x,y])=>{const r=Math.min(1,Math.hypot(x,y)/.1195),z=.03*Math.sqrt(1-r*r)+.0005,n=V(x/.0143,y/.0143,z/.0009).normalize();return {p:V(C[0]+x,C[1]+.001+y,C[2]+.128+z),n}},up=.004;
 add('head','metal',plate(at,pill(0,up,.172,.053),{up:.0036,bevel:.002,sink:.004,rings:12}));add('head','dark',plate(at,pill(0,up,.164,.045),{up:.0046,bevel:.0006,sink:.001,rings:12}));
 for(const k of [1,-1]){add('head','metal',stick(turn([[.0135,0],[.0195,0],[.0195,.005],[.0165,.0072],[.014,.0045]],{seg:30,round:.0014}),at,[k*.055,up],.003));add('head','eye',stick(turn([[0,.001],[.0142,.001],[.0125,.0042],[.0075,.0066],[0,.0076]],{seg:28,round:.002}),at,[k*.055,up],.003))}
 // Маячок. Его можно снять, поэтому он держится на своих материалах.
 const dir=[.24,1,-.1],q=[.062,1.997,-.05];add('head','beaconBase',put(turn([[0,-.012],[.026,-.012],[.026,.008],[.021,.013],[0,.013]]),q,dir));add('head','beacon',put(turn([[0,.013],[.018,.013],[.018,.05],[.014,.056],[0,.056]]),q,dir));add('head','beaconBase',put(turn([[0,.056],[.0185,.054],[.0185,.06],[0,.062]],{round:.001}),q,dir))};
const arm=(kit,pair)=>{
 // Наплечник: толстая броня. Она начинается у ворота, выгибается над плечом и отвесно спускается снаружи, а спереди и сзади загибается к диску.
 const X=.112,Y=.108,Z=.117,over=X*PI/2,on=([z,a])=>{const at=(a,z)=>{const c=(1-Math.min(.999,abs(z/Z))**3)**(1/3),t=Math.min(a,over)/X;return V(ARM-.004+X*sin(t)*c,1.51+(a>over?over-a:Y*cos(t)*c),z)},e=.001,p=at(a,z),n=at(a,z+e).sub(at(a,z-e)).cross(at(a+e,z).sub(at(a-e,z))).normalize();return {p,n}};
 pair('pad','shell',plate(on,rounded([[-.092,-.07,.03],[.092,-.07,.03],[.098,.214,.05],[0,.224,.02],[-.098,.214,.05]],.03),{up:.006,bevel:.0055,sink:.009,rings:20,lining:true}));for(const z of [.062,.018])pair('pad','gold',stick(bolt(.0085),on,[z,.19],.005));
 // Плечо: барабан, который смотрит вперёд, с диском и голубой дугой.
 const add=(m,...g)=>pair('upperarm',m,...g);add('metal',put(turn([[0,-.046],[.064,-.046],[.067,-.04],[.067,.034],[0,.034]],{seg:48,round:.003}),[ARM,1.51,0],[0,0,1]));add('dark',put(turn([[.06,.018],[.0682,.018],[.0682,.022],[.06,.022]],{seg:48,round:.0005}),[ARM,1.51,0],[0,0,1]));knob(add,[ARM,1.51,.03],[0,0,1],.057,{arc:true,deep:.66});knob(add,[ARM,1.51,-.042],[0,0,-1],.052);
 // Верх руки: цветной гранёный рукав, сверху шире, а спереди с вырезом под барабан.
 const U=facet([[1.29,.036,.037,.036],[1.298,.041,.042,.041],[1.36,.046,.048,.046],[1.42,.052,.054,.052],[1.468,.055,.057,.055]],{x:ARM,cut:.4});add('paint',band(U,0,u=>.97-.17*max(0,cos(u*2*PI))**2-.1*max(0,-cos(u*2*PI))**2,{up:.002,bevel:.0045,sink:.008,lining:.007,rows:14,seg:72}));add('dark',solid(facet([[1.286,.03,.031,.03],[1.44,.043,.044,.043],[1.475,.04,.04,.04]],{x:ARM}),{cap:.004}));
 add('metal',solid(facet([[1.25,.025,.027,.027],[1.3,.028,.03,.03]],{x:ARM}),{cap:.003}));
 // Локоть и предплечье: светлый рукав шире у локтя, по бокам срезан под обоймы.
 drum(kit,'forearm',[ARM,1.235,0],.051,.058);const F=facet([[1.003,.034,.034,.033],[1.012,.04,.04,.039],[1.07,.047,.05,.046],[1.135,.056,.062,.056],[1.17,.057,.063,.058],[1.205,.052,.057,.053]],{x:ARM,cut:.42});pair('forearm','shell',band(F,0,u=>.985-.17*abs(sin(u*2*PI))**2,{up:.002,bevel:.005,sink:.008,lining:.007,rows:18,seg:80}));pair('forearm','dark',solid(facet([[1.0,.031,.031,.03],[1.17,.048,.053,.048],[1.19,.04,.044,.04]],{x:ARM}),{cap:.004}));
 grille((m,g)=>pair('forearm',m,g),F.from(.13),.0,1.1,.096,.026,90);
 // Запястье: светлая манжета и тёмная шейка.
 pair('forearm','dark',put(turn([[0,0],[.033,0],[.033,.02],[0,.02]]),[ARM,.99,0]));pair('forearm','rail',put(turn([[0,0],[.037,0],[.0415,.005],[.0415,.02],[.038,.025],[0,.025]],{round:.003}),[ARM,.972,0]));pair('hand','metal',put(turn([[0,0],[.027,0],[.027,.022],[0,.022]]),[ARM,.953,0]))};
/** Кисть: стальной узел, светлая накладка снаружи, два пальца и большой палец напротив них. */
const hand=whole=>{const pair=(bone,m,...g)=>whole(bone,m,...g.map(o=>bone==='hand'?o.translate(-ARM,-WRIST,0).scale(BIG,BIG,BIG).translate(ARM,WRIST,0):o)),H=loft([[.892,.021,.03,.03,0],[.902,.026,.039,.039,0],[.926,.026,.04,.038,0],[.95,.022,.028,.028,0],[.96,.018,.022,.022,0]].map(r=>[...r,6,ARM+.003,.5]));pair('hand','gun',solid(H,{cap:.005,seg:56}));pair('hand','dark',put(turn([[0,-.004],[.0185,-.004],[.0185,.012],[0,.012]],{seg:26}),[ARM-.012,.927,.012],[-1,-.7,0]));
 pair('hand','shell',plate(H.from(.25),rounded([[-.034,.8965],[.034,.8965],[.034,.932],[.022,.955],[-.022,.955],[-.034,.932]],.013),{up:.0105,bevel:.006,rings:8}));
 // Фаланга: гранёный стальной сегмент, а подушечка на конце резиновая.
 const link=(bone,a,b,r,tip)=>{const d=[0,1,2].map(i=>b[i]-a[i]),l=Math.hypot(...d),bar=(rows,o)=>put(solid(loft(rows.map(([y,w])=>[y,w,w,w,0,16,0,.5])),{seg:32,...o}),a,d);pair(bone,'dark',shift(new THREE.SphereGeometry(r*.88,16,12),...a));
  if(tip)pair(bone,'rubber',bar([[r*.2,r*.98],[r*.36,r*1.05],[l*.5,r*1.03],[l*.74,r*.9],[l*.9,r*.68]],{cap:r*.24,rows:9}));else{pair(bone,'gun',bar([[r*.12,r*.92],[r*.26,r*1.0],[l-r*.3,r*.98],[l-r*.16,r*.9]],{cap:r*.08,rows:6}));for(const s of [1,-1])pair(bone,'calf',put(slab(rounded([[-r*.4,r*.32],[r*.4,r*.32],[r*.4,l-r*.36],[-r*.4,l-r*.36]],r*.16,1),r*.16,{bevel:r*.05,soft:1}).rotateY(PI/2).translate(0,0,s*r*.98),a,d))}};
 const chain=(name,ends,r)=>ends.slice(0,-1).forEach((a,j)=>link(name+j,a,ends[j+1],r*(1-j*.03),j===2));[-GAP,GAP].forEach((z,i)=>chain('f'+i,FINGER.map(y=>[BACK,y,z]),.0196));chain('t',THUMB.map(([x,y])=>[ARM-x,y,TIP]),.02)};
const leg=(kit,pair)=>{
 // Бедренный шарнир держится за таз: диск, барабан, светлое кольцо и тёмный вал до самого таза.
 // Всё сходится ступенями и скосами: обойма к диску, а барабан к валу.
 const rod=(m,...q)=>pair('hips',m,put(turn(q,{seg:64,round:.0007}),[0,1.05,0],[1,0,0]));rod('gun',[0,.04],[.0515,.04],[.0515,.079],[.0545,.0815],[.0545,.086],[0,.086]);rod('dark',[0,.085],[.0515,.085],[.0515,.0885],[0,.0885]);rod('gun',[0,.088],[.0555,.088],[.0575,.0895],[.0655,.0995],[.0655,.101],[0,.101]);rod('rail',[0,.1],[.0675,.1],[.0697,.1022],[.0697,.1085],[.067,.1115],[0,.1115]);
 rod('dark',[0,.111],[.062,.111],[.062,.172],[0,.172]);rod('gun',[0,.1145],[.0665,.1145],[.0685,.1165],[.0685,.1585],[.0665,.1605],[0,.1605]);rod('gun',[0,.1632],[.0668,.1632],[.0692,.165],[.0692,.1675],[0,.1675]);knob((m,g)=>pair('hips',m,g),[.1705,1.05,0],[1,0,0],.0738,{arc:true,deep:.52,wide:.735});
 // Бедро: светлая гранёная обшивка. Спереди она поднимается перед барабаном, а по бокам глубоко срезана.
 const T=facet([[.664,.0405,.044,.04],[.672,.044,.048,.044],[.72,.0495,.055,.051],[.786,.0595,.068,.062],[.85,.068,.08,.073],[.92,.0745,.09,.081],[.97,.0735,.089,.08],[1.012,.066,.083,.074]],{x:HIP+.002,n:20,cut:.42});pair('thigh','dark',solid(facet([[.664,.029,.032,.029],[.8,.05,.058,.052],[.88,.056,.07,.063],[.91,.048,.06,.055]],{x:HIP+.002}),{cap:.004}));pair('thigh','gun',put(turn([[0,-.052],[.05,-.052],[.058,-.046],[.058,-.02],[.055,-.017],[.055,.03],[0,.03]],{seg:44,round:.003}),[HIP,.975,-.002],[1,0,0]));
 pair('thigh','shell',band(T,u=>{const t=max(0,Math.min(1,(abs(cos(u*2*PI))-.45)/.4));return .045*t*t*(3-2*t)},u=>{const t=max(0,Math.min(1,(abs(sin(u*2*PI))-.3)/.68));return .965-.23*t*t*(3-2*t)-.06*max(0,-cos(u*2*PI))},{up:.004,bevel:.006,sink:.01,lining:.009,rows:28,seg:112}));grille((m,g)=>pair('thigh',m,g),shell(T,.004),.0,.804,.138,.034,86);
 pair('thigh','gold',stick(bolt(.0092),T.from(0),[.012,.962],.003),stick(bolt(.0085),T.from(0),[.022,.71],.003),stick(bolt(.0085),T.from(.25),[0,.692],.003));
 pair('thigh','metal',solid(facet([[.63,.032,.034,.034],[.69,.036,.038,.036]],{x:HIP}),{cap:.003}));
 // Колено: большой диск смотрит вперёд, а малые — в стороны.
 const add=(m,...g)=>pair('shin',m,...g),K=[HIP,.607,.004];add('metal',put(turn([[0,-.05],[.044,-.05],[.05,-.042],[.05,.022],[0,.022]],{seg:44,round:.004}),K,[0,0,1]));knob(add,[HIP,.607,.024],[0,0,1],.055,{arc:true,deep:.62});add('metal',put(turn([[0,-.046],[.037,-.046],[.037,.046],[0,.046]],{seg:36}),[HIP,.609,-.012],[1,0,0]));for(const k of [1,-1])knob(add,[HIP+k*.04,.609,-.012],[k,0,0],.042,{deep:.6});
 // Голень изогнута волной: под коленом икра выгнута назад, спереди прогиб, а книзу нога снова расходится. Строка: высота, половина ширины, перед, зад.
 const S=facet([[.24,.036,.017,-.05],[.262,.036,.015,-.05],[.29,.0335,.008,-.046],[.333,.0305,-.002,-.042],[.365,.031,-.007,-.046],[.398,.035,-.009,-.057],[.463,.0435,-.006,-.081],[.509,.0485,.006,-.083],[.545,.0485,.02,-.069],[.578,.04,.03,-.046]].map(([y,w,f,b])=>[y,w,(f-b)/2,(f-b)/2,(f+b)/2]),{x:HIP,n:16,cut:.26});pair('shin','hull',solid(S,{rows:40,seg:88,cap:.005}));
 const strip=k=>fine(rounded([[-.0225-k,.262-k],[.0225+k,.262-k],[.0195+k,.3],[.0185+k,.34],[.0215+k,.39],[.029+k,.46],[.0335+k,.51],[.032+k,.562+k],[-.032-k,.562+k],[-.0335-k,.51],[-.029-k,.46],[-.0215-k,.39],[-.0185-k,.34],[-.0195-k,.3]],.012),.01);pair('shin','rail',plate(S.from(0),strip(.005),{up:.006,bevel:.0032,rings:12}));pair('shin','carbon',plate(S.from(0),strip(0),{up:.0064,bevel:.0004,sink:0,rings:12}));
 // Икра: светлый лист обнимает голень сзади.
 const calf=k=>fine(rounded([[-.036-k,.262-k],[.036+k,.262-k],[.046+k,.32],[.052+k,.39],[.056+k,.47],[.053+k,.54],[.03+k,.568+k],[-.03-k,.568+k],[-.053-k,.54],[-.056-k,.47],[-.052-k,.39],[-.046-k,.32]],.014),.01);pair('shin','dark',plate(S.wrap(.5,.25),calf(.0028),{up:.001,bevel:.0006,rings:12}));pair('shin','shell',plate(S.wrap(.5,.25),calf(0),{up:.0055,bevel:.0045,rings:12}));for(const k of [.25,-.25])pair('shin','gold',stick(bolt(.0048),S.from(k),[Math.sign(k)*.012,.272],.0045));
 pair('shin','metal',solid(facet([[.222,.026,.024,.024,-.016],[.25,.03,.026,.028,-.016]],{x:HIP}),{cap:.003}))};
/** Обшивка, поднятая над телом: по ней кладут детали, которые лежат на листе, а не под ним. */
const shell=(S,up)=>q=>{const s=S.from(.13)(q);s.p.addScaledVector(s.n,up);return s};
/** Стопа гнётся как ботинок: всё, что спереди, постепенно переходит от кости стопы к кости носка. */
const foot=(kit,pair)=>{drum(kit,'foot',[HIP,.185,-.018],.047,.058);
 const bend=(m,...g)=>kit.pair(['foot','toe',(x,y,z)=>{const t=max(0,Math.min(1,(z-.03)/.048));return t*t*(3-2*t)}],m,...g),lay=(rows,n=8,cut=.34)=>loft(rows.map(([z,w,up,down=.008])=>[z,w,down,up,-.05,n,0,cut])),down=g=>shift(forward(g),HIP,0,0);
 // Седло под щиколоткой: блок впереди и блок сзади, между ними лежит барабан.
 pair('foot','metal',down(solid(lay([[-.098,.038,.05],[-.076,.046,.082],[-.054,.047,.1],[-.018,.047,.094],[.012,.046,.1],[.022,.043,.116],[.044,.041,.114],[.064,.04,.092]],13,.4),{cap:.006,seg:64,rows:30})));
 // Пятка: светлая накладка огибает её сзади.
 const heel=loft([[.05,.062,.05,.064,-.044,6,HIP,.4],[.075,.06,.05,.061,-.044,6,HIP,.4],[.1,.053,.045,.053,-.043,6,HIP,.4],[.116,.044,.036,.042,-.04,6,HIP,.4]]);pair('foot','metal',solid(heel,{cap:.005}));pair('foot','shell',plate(heel.wrap(.5,.36),rounded([[-.112,.053],[.112,.053],[.106,.092,.02],[.07,.108,.02],[-.07,.108,.02],[-.106,.092,.02]],.008),{up:.0075,bevel:.005,rings:14}));for(const k of [.25,-.25])pair('foot','gold',stick(bolt(.0068),heel.from(k),[Math.sign(k)*.02,.078],.0065));
 // Носок: стальной бампер, на нём цветной гранёный колпак со скосом вперёд.
 const T=lay([[.012,.06,.084],[.03,.064,.087],[.05,.0665,.087],[.06,.067,.084],[.1,.0685,.065],[.146,.069,.0425],[.156,.0685,.0385],[.19,.066,.028],[.21,.05,.017]],26,.5);bend('metal',down(solid(T,{cap:.006,seg:80,rows:28})));
 bend('paint',down(plate(T.wrap(.5,.4),rounded([[-.096,.018],[.096,.018],[.1,.075],[.092,.16],[-.092,.16],[-.1,.075]],.009),{up:.0085,bevel:.0055,rings:24})));bend('gold',put(bolt(.006),[HIP,.1385,.048],[0,1,.1]));
 // Подошва: два толстых резиновых блока с канавками по краю.
 const wide=z=>z<.012?.062+.004*Math.min(1,(z+.112)/.03):.071-.027*max(0,(z-.178)/.036),block=(a,b,rows)=>{bend('rubber',down(solid(loft(Array.from({length:rows+1},(_,i)=>{const z=a+(b-a)*i/rows;return [z,wide(z)+.005,.0235,.0235,-.0285,12,0,.26]})),{cap:.005,seg:72,rows:rows*2})));
  const n=Math.round((b-a)/.036),l=(b-a)/n;for(let i=1;i<n;i++){const z=a+i*l;for(const k of [1,-1])bend('dark',shift(new THREE.BoxGeometry(.012,.024,.0055),HIP+k*(wide(z)-.0004),.0235,z));bend('dark',shift(new THREE.BoxGeometry(wide(z)*1.5,.003,.0055),HIP,.0052,z))}};
 block(-.108,.006,4);block(.014,.21,8);for(const i of [-1.5,-.5,.5,1.5])bend('dark',shift(new THREE.BoxGeometry(.0055,.024,.012),HIP+i*.026,.0235,.2092))};
