// Площадка дрона гномов: дощатый круг в медном обруче, в середине выложена шестерёнка. Рядом столб с прибором и шестерёнками, которые заводят пружину дрона, пока он стоит.
import * as THREE from 'three';
import {block,bolt,collar,gear,link,pipe,put,sheet,turn,turned} from './metal.js';
import {boxed} from './soft.js';
import {ALL,ball,outdoor,roomItem,wood} from './room.js';
import {meter} from './spring-gauge.js';
const {PI,sin,cos,max,sqrt}=Math,TURN=2*PI,BOTH=[-1,1];
/** Радиус площадки, её высота над землёй, где стоит столб и его высота. Столб стоит с северной стороны, лицом к дорожке. */
export const PAD={r:1.5,high:.2},POST={z:-1.9,r:.16,high:1.75};
/** Где площадка у этого цеха: слева от двери, в стороне от дорожки. Дрон садится носом к цеху. */
export const berth=({W,door})=>({x:-W/2-7.5,z:door.z-7.5,yaw:PI/2});
const PLANK=.25,INNER=PAD.r-.1;
/** Доски обрезаны по кругу, а их концы закрывает обруч. */
const plank=i=>{const half=(PLANK-.014)/2,arc=s=>[-1,-.5,0,.5,1].map(k=>{const z=(i-5)*PLANK+k*half*s;return [s*sqrt(max(0,INNER**2-z*z)),z]});return put(boxed(sheet(i%3?'panel':'beam',[...arc(1),...arc(-1)],.08),.55,1.1),0,PAD.high-.04,0)};
const deck=()=>Array.from({length:11},(_,i)=>plank(i)).flat();
const ring=()=>[...turned('stone',[[0,0],[PAD.r+.06,0],[PAD.r+.06,.05],[PAD.r-.02,.08],[0,.08]],{n:48}),...turned('copper',[[PAD.r,.06],[PAD.r,PAD.high-.02],[PAD.r-.03,PAD.high+.014],[INNER-.03,PAD.high+.014],[INNER-.03,PAD.high-.03]],{n:56}),...Array.from({length:20},(_,i)=>{const a=(i+.5)/20*TURN,r=PAD.r-.075;return bolt('brass',.02,[sin(a)*r,PAD.high+.014,cos(a)*r])}).flat()];
const inlay=()=>[...put(turn(gear('brass',.56,{teeth:16,depth:.014}),PI/2),0,PAD.high+.002,0),...turned('brass',[[1.06,PAD.high],[1.09,PAD.high],[1.09,PAD.high+.006],[1.06,PAD.high+.006]],{n:56})];
const post=()=>put([...block('stone',[.46,.16,.42],[0,.08,0],{bevel:.02}),...wood('beam',[.17,1.3,.17],[0,.78,0],{bevel:.014}),...[.24,1.38].flatMap(y=>[...block('steel',[.21,.1,.21],[0,y,0],{bevel:.01}),...BOTH.flatMap(s=>bolt('brass',.02,[s*.055,y,.105],'z'))]),
 // Медный вал уходит от шестерёнок под доски площадки.
 ...pipe('copper',[[0,.5,.13],[0,.13,.13],[0,.13,.42]],{r:.028}),...link('brass',[0,.5,.08],[0,.5,.19],.022),
 // Наверху фонарик, чтобы площадку было видно ночью.
 ...put(collar('brass',.1,.03),0,1.45,0),...BOTH.flatMap(a=>BOTH.flatMap(b=>link('steel',[a*.06,1.46,b*.06],[a*.05,1.66,b*.05],.007))),...turned('copper',[[.1,1.66],[.06,1.72],[.012,1.76],[0,1.76]],{n:20}),...ball('bulb',.052,[0,1.56,0]),...ball('halo',.42,[0,1.56,0])],0,0,POST.z);
const platform=roomItem(()=>{const lit=([name])=>name==='bulb'||name==='halo',parts=[...deck(),...ring(),...inlay(),...post()];return [...outdoor(parts.filter(p=>!lit(p))),...parts.filter(lit)]},null,ALL);
/** Две шестерёнки на столбе: большая вдвое больше малой. */
const WHEELS=[{r:.15,teeth:16,at:[0,.5],turn:1},{r:.075,teeth:8,at:[.155,.66],turn:-2}],cog=WHEELS.map(({r,teeth})=>roomItem(()=>outdoor(gear('brass',r,{teeth,depth:.035})),null,ALL));
export const gnomePad=()=>{const g=new THREE.Group(),dial=meter(.15),cogs=WHEELS.map(({at:[x,y]},i)=>{const o=cog[i]();o.position.set(x,y,POST.z+.17);g.add(o);return o});dial.position.set(0,1.1,POST.z+.09);g.add(platform(),dial);let angle=0;
 /** charge: насколько заведена пружина от 0 до 1, home: стоит ли дрон на площадке. Пока пружину заводят, шестерёнки крутятся. */
 g.userData.live=(t,charge,home)=>{dial.userData.show(charge);if(home&&charge<1)angle=t*.9;cogs.forEach((o,i)=>o.rotation.z=angle*WHEELS[i].turn)};return g};
