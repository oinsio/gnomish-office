// Двое часов на дальней стене, по обе стороны доски: время UTC и время этого компьютера. Макет открывают там же, где работает фабрика, поэтому это и есть её местное время.
// Часы идут по-настоящему: выбранное в настройках время суток меняет только свет и небо. Начало координат на полу посередине куска стены, лицо смотрит по Z.
import * as THREE from 'three';
import {block,bolt,canvas,collar,gear,picture,put,sheet,turn,turned} from './metal.js';
import {FACE,cog,cubeMark,paints,roomItem} from './room.js';
import {ui} from './i18n.js';

const {PI,sin,cos,floor,min}=Math,TURN=2*PI,BOTH=[-1,1],FONT='"Yanone Kaffeesatz",sans-serif';
const SECOND=1000,MINUTE=60*SECOND,HOUR=60*MINUTE,Y=2.4,R=.76,Z=FACE+.02,PLATE={w:1.62,h:.32,y:1.43,z:Z+.21};
const up=part=>turn(part,PI/2),plain=(color,o)=>()=>new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.42,metalness:.1,...o});

// ─── Циферблаты ───
const globe=x=>{x.lineWidth=5;const oval=(a,b)=>{x.beginPath();x.ellipse(0,0,a,b,0,0,7);x.stroke()};oval(104,104);oval(50,104);for(const y of [-52,0,52]){const half=Math.sqrt(104**2-y**2);x.beginPath();x.moveTo(-half,y);x.lineTo(half,y);x.stroke()}x.beginPath();x.moveTo(0,-104);x.lineTo(0,104);x.stroke()};
const workshop=x=>{cog(x,0,0,150,{teeth:18,hole:.74});cubeMark(x,0,0,54,['#c98b3c30','#c98b3c50','#c98b3c70'])};
/** Циферблат: field — цвет от середины к краю, ink — цвет чисел и делений, pale — цвет рисунка посередине. */
const dialFace=({field,ink,pale,mark})=>picture(700,700,x=>{x.translate(350,350);const g=x.createRadialGradient(0,0,120,0,0,350);field.forEach((c,i)=>g.addColorStop(i,c));x.fillStyle=g;x.beginPath();x.arc(0,0,349,0,7);x.fill();x.fillStyle=x.strokeStyle=pale;mark(x);
 x.fillStyle=ink;for(let i=0;i<60;i++){x.save();x.rotate(i/60*TURN);x.fillRect(i%5?-3:-8,-334,i%5?6:16,i%5?16:34);x.restore()}x.font='700 92px '+FONT;x.textAlign='center';x.textBaseline='middle';for(let i=1;i<=12;i++)x.fillText(i,sin(i/12*TURN)*252,-cos(i/12*TURN)*252+4)},{glow:.22,roughness:.6});

/** Время UTC узнают по тёмному циферблату с глобусом, а местное по светлому с кубом мастерской. shift — насколько часы уходят от UTC. */
const KINDS={
 clockUtc:{label:'clock.utc',shift:()=>0,rim:'steel',hands:'#fff1cf',seconds:'#ff8a4a',face:{field:['#27507f','#132c50'],ink:'#fff1cf',pale:'#8fc0ea66',mark:globe}},
 clockHere:{label:'clock.here',shift:now=>-new Date(now).getTimezoneOffset()*MINUTE,rim:'brass',hands:'#33211a',seconds:'#d0321f',face:{field:['#fff6df','#efd9aa'],ink:'#33211a',pale:'#c98b3c38',mark:workshop}}};

// ─── Корпус ───
const body=rim=>()=>[...put(gear(rim,R+.24,{teeth:24,depth:.08,spokes:0}),0,Y,Z+.05),...put(up(turned('steel',[[R+.05,0],[R+.05,.05],[R,.06],[0,.06]],{n:44,edge:1.2})),0,Y,Z+.07),...put(up(canvas('face',2*R,2*R)),0,Y,Z+.135),
 ...put(up(turned('brass',[[R-.035,0],[R+.042,0],[R+.042,.04],[R+.014,.07],[R-.035,.07]],{n:44})),0,Y,Z+.1),...Array.from({length:12},(_,i)=>{const a=(i+.5)/12*TURN;return bolt(rim==='brass'?'steel':'brass',.03,[sin(a)*(R+.12),Y+cos(a)*(R+.12),Z+.09],'z')}).flat(),
 ...put(gear('copper',.3,{teeth:14,depth:.06}),1.13,Y-.62,Z+.05),...put(gear('steel',.21,{teeth:11,depth:.06}),1.35,Y-.18,Z+.05),...put(gear('copper',.23,{teeth:12,depth:.06}),-1.12,Y+.56,Z+.05),
 ...put(up(collar('brass',.05,.09,{n:18})),0,Y,Z+.18),...bolt('brass',.032,[0,Y,Z+.225],'z'),
 // Табличка с названием держится на двух скобах перед нижними зубьями.
 ...block('steel',[PLATE.w,PLATE.h,.04],[0,PLATE.y,PLATE.z-.03],{bevel:.01,tone:.6}),...BOTH.flatMap(s=>[...block('brass',[PLATE.w+.08,.045,.07],[0,PLATE.y+s*PLATE.h/2,PLATE.z-.02],{bevel:.012}),...block('brass',[.045,PLATE.h+.04,.07],[s*PLATE.w/2,PLATE.y,PLATE.z-.02],{bevel:.012}),...block('steel',[.09,.12,PLATE.z-Z],[s*.6,PLATE.y,(PLATE.z+Z)/2-.03],{bevel:.01}),...BOTH.flatMap(q=>bolt('steel',.024,[s*PLATE.w/2,PLATE.y+q*PLATE.h/2,PLATE.z+.012],'z'))])];

// ─── Стрелки ───
/** Стрелка с круглым окошком, как у старинных карманных часов. Она смотрит вверх, на двенадцать. */
const pointer=(l,w,eye)=>()=>{const c=l*.66,ring=Array.from({length:17},(_,i)=>{const a=PI*.12+i/16*PI*.76;return [sin(a)*eye,c-cos(a)*eye]}),right=[[0,-.17],[w*.42,-.13],[w*.5,-.09],[w*.4,0],[w*.45,c-eye*.93],...ring,[w*.3,c+eye*1.05],[0,l]];return up(sheet('hand',[...right,...right.slice(1,-1).reverse().map(([x,y])=>[-x,y])],.016,[[0,c,eye*.56]]))};
/** Секундная стрелка: тонкая, с шестерёнкой вместо противовеса. */
const secondHand=()=>[...up(sheet('hand',[[-.02,-.2],[.02,-.2],[.007,R-.09],[-.007,R-.09]],.012)),...put(gear('hand',.075,{teeth:9,depth:.018}),0,-.2,0)];

// ─── Ход ───
/** Секундная стрелка стоит, а потом перескакивает на деление и чуть качается, как у настоящих часов. */
const ticking=ms=>{const left=min(1,ms%SECOND/220)-1;return (floor(ms/SECOND)+2.7*left**3+1.7*left**2)*SECOND};
const named=label=>{const paint=picture(1012,200,()=>{},{glow:.3,roughness:.5})(),image=paint.map.image,x=image.getContext('2d');let shown;
 return {paint,write(){const text=ui(label);if(text===shown)return;shown=text;x.fillStyle='#143a4a';x.fillRect(0,0,image.width,image.height);x.fillStyle='#fff1cf';x.font='700 150px '+FONT;x.textAlign='center';x.textBaseline='middle';x.fillText(text,image.width/2,image.height/2+8,image.width-60);paint.map.needsUpdate=true}}};
/** Подвижные части часов: три стрелки и надпись, которая меняется вместе с языком. */
const running=({label,shift,hands,seconds})=>{
 const plate=named(label),sign=roomItem(()=>put(up(canvas('sign',PLATE.w-.05,PLATE.h-.05)),0,PLATE.y,PLATE.z),null,{sign:()=>plate.paint});
 const dark={hand:plain(hands)},made=[[pointer(.47,.075,.075),dark,12*HOUR],[pointer(.67,.055,.055),dark,HOUR],[secondHand,{hand:plain(seconds)},MINUTE]].map(([parts,paint,lap])=>[roomItem(parts,null,paint),lap]);
 return ()=>{const o=new THREE.Group(),arms=made.map(([make,lap],i)=>{const arm=make();arm.position.set(0,Y,Z+.158+i*.021);o.add(arm);return {arm,lap}}),last=arms.at(-1).arm;o.add(sign());
  o.userData.live=(k,dt,calm)=>{const now=Date.now(),ms=now+shift(now);last.visible=!calm;for(const {arm,lap} of arms)arm.rotation.z=-(arm===last?ticking(ms):ms)%lap/lap*TURN;plate.write()};return o}};

const each=of=>Object.fromEntries(Object.entries(KINDS).map(([role,kind])=>[role,of(kind)]));
/** Корпуса часов и их подвижные части. Часов без стрелок не бывает, поэтому каталог берёт и то и другое. */
export const CLOCKS=each(({rim,face})=>roomItem(body(rim),null,{face:dialFace(face)})),HANDS=each(running);
