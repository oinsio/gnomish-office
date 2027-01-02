// Люк в полу, из которого выезжает запасная тумба. Сначала на ровном полу загорается кольцо, потом лепестки расходятся, открывается светящаяся шахта, и из неё поднимается тумба. Обратно всё идёт в том же порядке наоборот.
// Пол у цеха сплошной, поэтому дыры в нём нет. Лепестки и глубину шахты рисует шейдер на тонком круге, который лежит на полу.
import * as THREE from 'three';import {clamp,ease,DESK} from './robot-pose.js';
/** Радиус отверстия, в которое проходит тумба, и радиус всего люка вместе с ободом. */
const HOLE=.325,RIM=.43;
/** Насколько глубоко тумба ждёт под полом, и сколько секунд она поднимается и опускается. */
export const DEEP=1.5,HATCH_TIME={up:2.4,down:1.9};
const LIGHT='#7fe3ff',LEAVES=8;
const DRAW=`
uniform float drawn,open,below;uniform vec3 light;varying vec2 at;varying vec3 way;
const float HOLE=${HOLE},RIM=${RIM},TURN=6.2831853,STEP=TURN/${LEAVES}.;
float line(float d,float w){float a=fwidth(d)+.0005;return 1.-smoothstep(w,w+a,abs(d));}
/** Что видно сквозь отверстие: стенка с кольцами света или верх тумбы, которая ещё внизу. */
vec3 shaft(vec2 p,vec3 v){float a=dot(v.xz,v.xz)+1e-5,b=dot(p,v.xz),t=(-b+sqrt(max(0.,b*b-a*(dot(p,p)-HOLE*HOLE))))/a,y=-v.y*t;
 float lid=below/max(1e-4,-v.y);vec2 q=p+v.xz*lid;if(below>0.&&lid<t&&length(q)<.3)return vec3(.05,.055,.065)+light*(1.-smoothstep(.006,.011,abs(length(q)-.28)))*.5;
 float ring=exp(-pow((fract(y/.24)-.5)*9.,2.));return light*(.05+.75*ring)*exp(-y*1.5);}`;
/** Один люк. live(k): 0 — ровный пол, 1 — тумба наверху. Отдаёт, насколько тумба ещё ниже своего места. */
export const hatch=()=>{const u={drawn:{value:0},open:{value:0},below:{value:0},light:{value:new THREE.Color(LIGHT)}},m=new THREE.MeshStandardMaterial({color:'#4d5561',metalness:.55,roughness:.42,transparent:true,depthWrite:false});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 at;varying vec3 way;').replace('#include <begin_vertex>','#include <begin_vertex>\nat=position.xz;way=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+DRAW).replace('#include <color_fragment>',`
 float r=length(at),round=atan(at.y,at.x)/TURN+.5,side=open*HOLE*1.03,hole=step(r,HOLE),shade=1.,seam=0.;
 for(int i=0;i<${LEAVES};i++){float a=float(i)*STEP+open*1.2;vec2 n=vec2(cos(a),sin(a));float s=dot(at,n)-side;if(s>0.)hole=0.;
  if(dot(at,vec2(-n.y,n.x))+side*tan(STEP*.5)>0.){seam=max(seam,line(s,.0012));if(s<0.)shade=min(shade,.5+.5*smoothstep(0.,.09,-s));}}
 float leaf=step(r,HOLE),led=line(r-HOLE-.012,.0045)+.6*line(r-RIM+.008,.002),seen=smoothstep(0.,.05,drawn-round*.94);
 diffuseColor.rgb*=mix(1.15,shade*(1.-.75*seam),leaf)*(1.-.6*line(r-HOLE-.03,.002));diffuseColor.rgb*=1.-hole;
 diffuseColor.a=max(smoothstep(.45,1.,drawn),min(1.,led)*seen)*(1.-smoothstep(RIM-.004,RIM,r));`)
   .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=light*min(1.,led)*seen*(.35+.9*smoothstep(0.,.3,drawn)*(1.-.55*step(below,-.01)));
 totalEmissiveRadiance+=hole*shaft(at,normalize(way));`).replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*(1.-hole);')};
 const o=new THREE.Mesh(new THREE.CircleGeometry(RIM,64).rotateX(-Math.PI/2),m);o.position.y=.016;o.receiveShadow=true;o.renderOrder=1;o.visible=false;o.userData.own=true;
 o.userData.live=k=>{o.visible=k>0;const down=DEEP*(1-ease((k-.38)/.62));u.drawn.value=clamp(k/.2);u.open.value=ease((k-.17)/.25);u.below.value=down-DESK.top;return down};return o};
