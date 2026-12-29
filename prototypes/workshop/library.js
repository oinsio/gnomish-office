// Полка из уголка арбитра: внизу свитки в решётке, выше книги, а наверху песочные часы. На корешках нет ни букв, ни знаков, только латунь.
import {block,bolt,collar,gear,item,link,pipe,put,sheet,turn,turned} from './metal.js';
import {BOTH,DARK,PAPER,four,roll,round,tinted} from './landmarks.js';
import {boxed,dice,mix,timber,velvet} from './soft.js';

const {PI,min}=Math;
/** Ширина, глубина и высота полки. rows: где лежат доски и сколько от каждой до следующей. */
const CASE={w:1.4,d:.44,rows:[[.11,.34],[.485,.4],[.92,.36]],top:1.32,board:.035,side:.05},{w,d,rows,top,board,side}=CASE,IN=w/2-side,FRONT=d/2-.045;
const oak=(size,at)=>boxed(block('oak',size,at,{bevel:.008,edge:1.35}),size[0]>size[1]?.8:1.5,2.2);
/** Корпус: дубовые доски, латунные углы и ножки, а наверху медный бортик, чтобы книги не падали. */
const frame=()=>[...BOTH.flatMap(s=>oak([side,top-.06,d],[s*(w/2-side/2),(top+.06)/2,0])),...oak([w-.04,top-.08,.022],[0,(top+.08)/2,-d/2+.014]),...rows.slice(1).flatMap(([y])=>oak([w-side*2,board,d-.03],[0,y-board/2,0])),...oak([w-side*2,.05,d-.02],[0,.085,0]),...oak([w+.07,.045,d+.05],[0,top+.0225,0]),
 ...rows.slice(1).flatMap(([y])=>block('brass',[w-side*2,.014,.012],[0,y-board/2,d/2-.012],{bevel:.004})),
 ...four(w/2-.03,d/2-.03,(x,z,a,b)=>[...put(turned('brass',[[.03,0],[.045,.012],[.045,.035],[.028,.055],[.028,.07],[0,.07]],{n:16}),x,0,z),...block('brass',[.075,.13,.075],[x,.125,z],{bevel:.012}),...block('brass',[.075,.1,.075],[x,top-.045,z],{bevel:.012}),...bolt('steel',.014,[x,.125,z+b*.0375],b>0?'z':'-z'),...bolt('steel',.014,[x+a*.0375,.125,z],a>0?'x':'-x'),...bolt('steel',.014,[x,top-.045,z+b*.0375],b>0?'z':'-z'),...bolt('steel',.014,[x+a*.0375,top-.045,z],a>0?'x':'-x'),
  ...put(turned('brass',[[.02,0],[.026,.008],[.014,.02],[.014,.085],[.026,.095],[.026,.115],[0,.13]],{n:14}),x,top+.045,z)]),
 ...pipe('copper',[[w/2-.03,top+.115,d/2-.03],[w/2-.03,top+.115,-d/2+.03],[-w/2+.03,top+.115,-d/2+.03],[-w/2+.03,top+.115,d/2-.03]],{r:.011,bend:.03,n:8,rings:null}),
 ...put(gear('brass',.075,{teeth:12,depth:.026}),0,top+.02,d/2+.03)];

// ─── Свитки ───
/** Решётка из косых досок. В её гнёздах торцом к зрителю лежат свитки. */
const lattice=()=>{const [y,h]=rows[0],n=4,step=IN*2/n,tilt=Math.atan2(h,step),long=Math.hypot(h,step),out=[],at=(x,up,r,seed)=>{const l=mix(.31,.36,seed%1),part=turn(turn(roll(r,l),0,seed*9),PI/2);out.push(...put([...part,...put(turn(collar(['red','brass','cyanPaint'][Math.floor(seed*7)%3],r+.003,.026,{n:16,b:.004}),PI/2),0,0,l-.06)],x,y+up,-d/2+.035))};
 for(let i=0;i<n;i++){const x=-IN+step*(i+.5);for(const s of BOTH)out.push(...put(turn(oak([long-.012,.016,d-.06],[0,0,0]),0,0,s*tilt),x,y+h/2,-.012))}
 // В ромбах между крестами лежит по три свитка, на крестах и под ними по одному.
 for(let i=1;i<n;i++){const x=-IN+step*i;at(x,.077,.05,i*.37);at(x-.056,.168,.047,i*.53);at(x+.05,.176,.05,i*.71)}
 for(let i=0;i<n;i++){const x=-IN+step*(i+.5);if(i!==1)at(x,h/2+.076,.045,i*.43+.2);if(i!==2)at(x+.01,.045,.043,i*.61+.1)}
 return out};

// ─── Книги ───
const COVERS=['#7a2320','#23406e','#2f5a3c','#a8742a','#6b4226','#1f6468','#59315f','#c9b48a','#8a3f1f'];
/** Книга стоит корешком к зрителю. t, h и deep: толщина, высота и ширина. */
const book=(t,h,deep,color,bands)=>{const spine=(paint,list,n=12)=>{const p=turned(paint,list,{n,edge:1.5});p.forEach(([,g])=>g.scale(1,1,.55));return p};
 return [...tinted([...BOTH.flatMap(s=>block('cover',[.008,h,deep],[s*(t/2-.004),h/2,-deep/2],{bevel:.003,edge:1.5})),...spine('cover',[[0,0],[t/2-.003,0],[t/2,.004],[t/2,h-.004],[t/2-.003,h],[0,h]])],color),...block('paper',[t-.014,h-.014,deep-.012],[0,h/2-.002,-deep/2],{bevel:.002,edge:1,tone:1.6}),...bands.flatMap(k=>put(spine('brass',[[0,-.004],[t/2+.0025,-.004],[t/2+.0025,.004],[0,.004]]),0,h*k,0))]};
/** Книги лежат стопкой. */
const pile=(list,r)=>{let y=0;return list.flatMap(([t,h,deep,color])=>{const p=put(turn(turn(put(book(t,h,deep,color,[.12,.88]),0,-h/2,deep/2),0,0,PI/2),0,mix(-.14,.14,r())),0,y+t/2,0);y+=t+.001;return p})};
/** Ряд на полке слева направо. Число говорит, сколько стоит разных книг, set: столько томов одного собрания, lean: книга прислонилась к соседней, gap: пустое место. */
const shelf=([y,high],from,plan,r)=>{let x=from;const out=[],any=l=>l[Math.floor(r()*l.length)],stand=(t,h,deep,color,bands,tip=0)=>{const wide=t*Math.cos(tip)+h*Math.sin(tip);out.push(...put(turn(put(book(t,h,deep,color,bands),-t/2,0,0),0,0,tip),x+wide,y,FRONT-mix(0,.03,r())));x+=wide+.002};
 for(const [kind,n] of plan){if(kind==='gap'){x+=n;continue}
  const one=()=>[mix(.036,.07,r()),mix(.66,.88,r())*high,mix(.24,.3,r())],set=one(),color=any(COVERS);for(let i=0;i<n;i++){const [t,h,deep]=kind==='set'?set:one();stand(t,h,deep,kind==='set'?color:any(COVERS),kind==='set'?[.1,.16,.84]:any([[.14,.86],[.1,.3,.5,.7,.9],[.2],[.08,.92]]),kind==='lean'?.16:0)}}
 if(x>IN)console.warn('Книги не поместились на полку',x-IN);return out};

// ─── Наверху ───
/** Песочные часы: пока песок сыплется, арбитр думает. */
const hourglass=()=>[...[0,.235].flatMap(y=>put(turned('brass',[[.06,0],[.07,.008],[.07,.02],[.06,.028],[0,.028]],{n:24}),0,y,0)),...round(()=>link('brass',[0,.02,.055],[0,.24,.055],.006),3),...turned('glass',[[.044,.03],[.047,.07],[.036,.105],[.007,.13],[.007,.135],[.036,.16],[.047,.195],[.044,.233]],{n:22}),...turned('warm',[[.041,.03],[.042,.05],[.02,.078],[0,.092]],{n:18,edge:1}),...turned('warm',[[.004,.137],[.032,.162],[.038,.182],[0,.18]],{n:18,edge:1}),...put(collar('warm',.0025,.05,{n:6,b:.001}),0,.112,0)];
const above=r=>{const y=top+.045;return [...put(turn(pile([[.055,.29,.22,COVERS[4]],[.045,.27,.2,COVERS[1]],[.05,.24,.18,COVERS[0]]],r),0,.1),-.38,y,0),...put(turn(gear('brass',.055,{teeth:11,depth:.02}),PI/2),-.38,y+.165,0),...put(hourglass(),.02,y,.02),...put(turn(turn(roll(.042,.36),0,2),0,0,PI/2),.5,y+.042,.06),...put(turn(turn(turn(roll(.038,.33),0,4),0,0,PI/2),0,.35),.48,y+.038,-.06)]};

const bookcase=()=>{const r=dice(12);return [...frame(),...lattice(),...shelf(rows[1],-IN+.01,[['set',5],['lean',1],['gap',.03],['mix',6],['set',4],['lean',1],['mix',3]],r),...shelf(rows[2],-IN+.01,[['mix',5],['lean',1],['gap',.33],['mix',3],['set',6]],r),...put(pile([[.05,.27,.22,COVERS[2]],[.06,.28,.21,COVERS[3]],[.04,.23,.18,COVERS[6]]],r),-.12,rows[2][0],.02),...above(r)]};
export const LIBRARY={bookcase:item(bookcase,DARK,{...PAPER,oak:timber('#74452a'),cover:velvet('#ffffff',{roughness:.55,sheen:.1})})};
