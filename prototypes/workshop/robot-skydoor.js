// Люк в стеклянной крыше: стальной короб вокруг проёма и две стеклянные створки, которые разъезжаются по рельсам. Через него дрон влетает в цех и вылетает из него.
// Начало отсчёта под серединой проёма, высоты те же, что у цеха.
import * as THREE from 'three';import {box} from './robot-props.js';import {assemble,light,TEAL} from './robot-steel.js';import {paint} from './robot-hours.js';import {BAY,HIGH} from './robot-walls.js';import {TOP} from './robot-facade.js';import {flatGlass} from './robot-glass.js';
const BOTH=[1,-1],WALL=.16;
/** Люк занимает два куска крыши в ширину и в длину: столько места между фермами. half: половина стороны проёма, high: насколько створки выше крыши. */
export const SKYDOOR={size:BAY,half:BAY-WALL,high:.3};
/** Насколько ярко светится край люка, когда он закрыт и когда открыт. */
const GLOW={shut:.9,open:1.8};
/** Четыре стороны короба между высотами a и b: наружу он отступает от проёма на out, толщина стенки t. */
const ring=(a,b,t,out=0)=>{const r=SKYDOOR.half+out,y=(a+b)/2;return BOTH.flatMap(s=>[box(2*(r+t),b-a,t,.01,[0,y,s*(r+t/2)]),box(t,b-a,2*r,.01,[s*(r+t/2),y,0])])};
const LOW=HIGH+.72,RIM=TOP+.14;
const curb=()=>({shell:ring(LOW,RIM,WALL),trim:ring(LOW-.03,LOW+.05,WALL+.05,-.02),
 rib:BOTH.flatMap(s=>[box(.1,.08,4*BAY,.012,[s*(BAY-.06),RIM+.03,0]),...[-1.9,-1.45,1.45,1.9].map(z=>box(.07,RIM-TOP+.16,.07,.01,[s*(BAY-.06),(RIM+TOP-.16)/2,z*BAY]))])});
/** Светящийся край: его видно и с улицы, и снизу из цеха. */
const edge=()=>({teal:[...ring(LOW+.07,LOW+.11,.012,-.012),...ring(RIM-.09,RIM-.03,.012,WALL)]});
/** Створка закрывает половину проёма. s: в какую сторону она уезжает. */
const leaf=s=>{const w=2*BAY-.06,d=BAY,y=RIM+.12,g=assemble('roof leaf'+s,()=>({rib:[...BOTH.map(k=>box(.14,.1,d,.015,[k*(w/2-.07),y,s*d/2])),...[.07,d-.07].map(z=>box(w,.1,.14,.015,[0,y,s*z])),box(.05,.07,d-.2,.01,[0,y,s*d/2])],yellow:[box(w-.3,.02,.05,.006,[0,y+.056,s*.07]),box(w-.3,.02,.05,.006,[0,y-.056,s*.07])]}),paint);for(const up of [true,false]){const o=flatGlass(w-.2,d-.2,y+(up?.02:-.02),up);o.position.z=s*d/2;g.add(o)}return g};
/** Люк. live(k) раздвигает створки, где k от 0 до 1. */
export const skydoor=()=>{const teal=light(TEAL,GLOW.shut),g=assemble('roof curb',curb,paint),leaves=BOTH.map(s=>{const o=leaf(s);g.add(o);return [o,s]});g.add(assemble('roof edge',edge,{teal}));g.userData.live=k=>{for(const [o,s] of leaves)o.position.z=s*k*(SKYDOOR.half-.05);teal.emissiveIntensity=GLOW.shut+(GLOW.open-GLOW.shut)*k};return g};
