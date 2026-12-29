// Тубус арбитра: светлая кожаная труба со свитками. Она висит за спиной на перевязи через левое плечо. Вылеплен на фигуре зелёного гнома и подогнан по остальным.
import {Frame,V,step,cut,sphere,box,discY,tube,shell,hit} from './sdf.mjs';import {rgb,put,over,leather,brass,buckle,stitch,thread,LEATHER} from './paint.mjs';import {KINDS,FIGURES,torso,fitting} from './figure.mjs';
const {abs,min,max,sqrt,atan2,PI,floor}=Math,BASE=KINDS.boy,HIDE=['#ad7a46','#cf9a5e','#8a5c32'].map(rgb),STRAP=[LEATHER[0].map(v=>v*.9),LEATHER[1],LEATHER[2]];
/** Перевязь идёт от левого плеча к правому боку: через какие точки, половина её ширины и как высоко над телом она лежит. */
const TOP=[.15,1.335],LOW=[-.225,.985],WIDE=.0225,OVER=.03;
/** Труба: радиус, половина длины, наклон к левому плечу и где на спине её середина. */
const R=.07,H=.215,LEAN=[.6,.8,0],AT=[.02,1.2];
/** Свитки в трубе: место, толщина и насколько каждый торчит. */
const ROLLS=[[-.022,.016,.029,.105],[.026,-.01,.026,.07],[-.006,-.034,.021,.045]];
const RED=rgb('#a3341f'),PAPER=rgb('#ecd8a8'),INK=rgb('#8a5c2c');
export const tubes=()=>{const body=torso(BASE),curvy=fitting(torso,KINDS.girl),maps=Object.fromEntries(Object.entries(FIGURES).map(([k,G])=>[k,G===BASE?q=>q:fitting(torso,G).on])),add=(name,o)=>({name,set:'back-tube',k:1,h:.01,limit:.6,keep:true,...o,put:Object.keys(FIGURES).map(k=>({node:`Back-tube-${k}`,map:maps[k]}))});
 const way=V.unit([TOP[0]-LOW[0],TOP[1]-LOW[1],0]),across=(x,y)=>(TOP[0]-x)*way[1]-(TOP[1]-y)*way[0],along=(x,y)=>x*way[0]+y*way[1],edge=(x,y)=>abs(across(x,y))-WIDE,strap=(x,y,z)=>shell(body(x,y,z),OVER,.0085,edge(x,y),.005);
 const clasp=hit(strap,[-.03,1.167,.8],[0,0,-1],way),back=hit(body,[...AT,-.8],[0,0,1]),T=new Frame(back.out(0,0,OVER+.013+R),[0,0,-1],LEAN),inTube=f=>(x,y,z)=>{const L=T.at(x,y,z);return f(L.X,L.Y,L.Z)};
 const pipe=inTube((X,Y,Z)=>cut(discY(X,Y,Z,0,0,0,R,H,.008),discY(X,Y,Z,0,H,0,R-.011,.09,.004),.003)),
  caps=inTube((X,Y,Z)=>{const a=atan2(X,Z),s=PI/4,k=(a/s-floor(a/s+.5))*s,r=sqrt(X*X+Z*Z),stud=y=>sphere(r*Math.sin(k),Y,r*Math.cos(k),0,y,R+.009,.0085);return min(discY(X,Y,Z,0,-H+.022,0,R+.009,.036,.012),tube(X,Z,Y,0,0,H-.016,R+.001,.0085,.021,.005),tube(X,Z,Y,0,0,-.03,R+.001,.006,.014,.004),stud(H-.016),stud(-H+.03))}),
  rolls=inTube((X,Y,Z)=>ROLLS.reduce((d,[x,z,r,h])=>min(d,discY(X,Y,Z,x,H-.03+h/2,z,r,.03+h/2,.004)),9));
 return [
  add('перевязь',{curvy,f:strap,g:(x,y,z)=>strap(x,y,z)-.0015*stitch(edge(x,y)+.007,along(x,y)+z),min:[-.32,.9,-.34],max:[.28,1.46,.34],h:.0075,tris:1900,k:.85,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,STRAP);over(o,thread,stitch(edge(x,y)+.007,along(x,y)+z)*.75)}}),
  add('пряжка перевязи',{rigid:true,f:(x,y,z)=>{const L=clasp.at(x,y,z);return min(buckle({X:L.Y,Y:L.X,Z:L.Z},.034,.032),box(L.X,L.Y,L.Z,0,.075,.004,.027,.007,.007,.003))},min:[-.13,1.07,.1],max:[.13,1.32,.36],h:.0052,tris:520,k:1.3,e:.0008,mat:(x,y,z,c,o)=>brass(o,x,y,z,c)}),
  add('тубус',{rigid:true,f:(x,y,z)=>min(pipe(x,y,z),caps(x,y,z),rolls(x,y,z)),min:[-.25,.92,-.46],max:[.32,1.56,-.14],h:.0062,tris:3000,k:1.1,e:.0008,mat:(x,y,z,c,o)=>{const p=pipe(x,y,z),m=caps(x,y,z),q=rolls(x,y,z),{X,Y,Z}=T.at(x,y,z);if(m<=min(p,q))return brass(o,x,y,z,c);
   if(p<q){leather(o,x,y,z,c,HIDE);const a=atan2(X,-Z)*R;over(o,rgb('#f0d3a0'),stitch(-abs(a)-.004,Y)*.8);return}
   // Бумага: снаружи лента с печатью, а на торце видно, как она скручена.
   const [i,r]=ROLLS.map(([x,z,r],i)=>[i,sqrt((X-x)**2+(Z-z)**2)/r]).sort((a,b)=>a[1]-b[1])[0],top=H+ROLLS[i][3]-.006;put(o,PAPER);o.rough=.9;o.metal=0;if(Y>top){over(o,INK,step(.3,.75,Math.sin(r*21+atan2(X-ROLLS[i][0],Z-ROLLS[i][1])))*.7)}else over(o,RED,step(.0105,.0085,abs(Y-top+.03)))}})]};
