// Люк в крыше цеха: рама из бруса с медным отливом и две створки с окошками. Створки распахиваются, как ставни, и за ними крутятся шестерёнки петель. Через него дрон влетает в цех.
// Ноль в середине проёма на черепице. X идёт вдоль края крыши, Z вниз по скату, Y прочь от крыши.
import * as THREE from 'three';
import {block,bolt,collar,gear,link,put,turn} from './metal.js';
import {ALL,SHELL,ball,flat,outdoor,paints,roomItem,wood} from './room.js';
const {PI}=Math,BOTH=[-1,1];
/** half: половина стороны проёма, если смотреть сверху, high: насколько закрытые створки выше черепицы, open: до какого угла они распахиваются. */
export const HATCH={half:2.3,high:.3,open:1.95};
const H=HATCH.half,LONG=H*Math.hypot(1,.4),SILL=.26,DEEP=.62,WALL=.16;
/** Рама: короб сквозь доски, медный отлив вокруг и латунный поясок внутри. */
const frame=()=>[...outdoor([...BOTH.flatMap(s=>[...wood('beam',[WALL,SILL+.06,2*LONG+2*WALL],[s*(H+WALL/2),SILL/2-.03,0],{bevel:.02}),...wood('beam',[2*H,SILL+.06,WALL],[0,SILL/2-.03,s*(LONG+WALL/2)],{bevel:.02}),...block('copper',[.34,.03,2*LONG+1],[s*(H+.32),.03,0],{bevel:.01}),...block('copper',[2*H+1,.03,.34],[0,.032,s*(LONG+.32)],{bevel:.01}),...[-.8,-.4,0,.4,.8].flatMap(k=>[...bolt('brass',.03,[s*(H+.4),.046,k*LONG],'y'),...bolt('brass',.03,[k*H,.048,s*(LONG+.4)],'y')])])]),
 ...BOTH.flatMap(s=>[...wood('lidbeam',[WALL,DEEP,2*LONG+2*WALL],[s*(H+WALL/2),-DEEP/2,0],{bevel:.02}),...wood('lidbeam',[2*H,DEEP,WALL],[0,-DEEP/2,s*(LONG+WALL/2)],{bevel:.02}),...block('brass',[.05,.07,2*LONG],[s*(H-.01),-DEEP+.06,0],{bevel:.01}),...block('brass',[2*H,.07,.05],[0,-DEEP+.06,s*(LONG-.01)],{bevel:.01})]),
 // Два фонарика на верхней стороне рамы светят, чтобы люк было видно ночью.
 ...BOTH.flatMap(s=>put([...collar('brass',.07,.06),...put(collar('steel',.03,.2),0,.12,0),...put(collar('copper',.11,.05),0,.42,0),...ball('bulb',.085,[0,.3,0]),...ball('halo',.5,[0,.3,0])],s*(H-.1),SILL+.05,-LONG-WALL-.02))];
/** Створка. Петли в начале координат, сама она уходит вдоль X на половину проёма. */
const shutter=()=>{const w=H-.02,l=2*LONG+.1,t=.07,rim=.2,bar=(size,at)=>block('brass',size,at,{bevel:.008});return [...outdoor([...wood('beam',[w,t,rim],[w/2,0,l/2-rim/2],{bevel:.014}),...wood('beam',[w,t,rim],[w/2,0,rim/2-l/2],{bevel:.014}),...wood('beam',[w,t,rim*.8],[w/2,0,0],{bevel:.014}),...BOTH.flatMap(s=>wood('beam',[rim,t,l-2*rim],[s>0?w-rim/2:rim/2,0,0],{bevel:.014})),
  // Латунный переплёт и железные накладки петель.
  ...BOTH.flatMap(s=>[...bar([w-2*rim,.03,.035],[w/2,0,s*l*.235]),...bar([.035,.03,l/2-rim*1.4],[w/2,0,s*l*.235]),...BOTH.flatMap(q=>[...block('steel',[w*.62,.02,.1],[w*.31,q*(t/2+.008),s*l*.38],{bevel:.006}),...[.14,.5,.86].flatMap(k=>bolt('brass',.024,[w*.6*k+.03,q*(t/2+.016),s*l*.38],q>0?'y':'-y'))])]),...put(turn(link('brass',[-.16,0,0],[.16,0,0],.022),0,PI/2),w-.1,t/2+.06,0)]),
 ...turn(flat('pane',new THREE.Shape([[rim,-l/2+rim],[w-rim,-l/2+rim],[w-rim,l/2-rim],[rim,l/2-rim]].map(p=>new THREE.Vector2(...p))),0),-PI/2)]};
/** Ось петель с шестерёнками на концах. */
const axle=()=>outdoor([...link('steel',[0,0,-LONG-.3],[0,0,LONG+.3],.035),...BOTH.flatMap(s=>put(gear('brass',.2,{teeth:12,depth:.06}),0,0,s*(LONG+.26)))]);
const parts={frame:roomItem(frame,null,{...ALL,...paints('lidbeam')}),shutter:roomItem(shutter,null,ALL),axle:roomItem(axle,null,SHELL)};
/** Готовый люк. userData.live(k) распахивает створки: 0 закрыты, 1 открыты. */
export const roofHatch=()=>{const g=new THREE.Group(),leaves=BOTH.map(s=>{const o=new THREE.Group(),axis=parts.axle(),leaf=parts.shutter();o.add(axis,leaf);o.position.set(s*(H+.03),SILL+.05,0);if(s>0)leaf.rotation.y=PI;g.add(o);return {o,s}});g.add(parts.frame());
 g.userData.live=k=>{for(const {o,s} of leaves)o.rotation.z=-s*k*HATCH.open};g.userData.live(0);return g};
