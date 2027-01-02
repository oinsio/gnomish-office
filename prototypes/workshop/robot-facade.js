// Цех роботов снаружи: стеклянные стены в стальных стойках, портал ворот и стеклянная крыша. Куски идут по тому же плану, что и стены внутри, и прячутся вместе с ними.
import * as THREE from 'three';import {put} from './robot-parts.js';import {bolt} from './robot-body.js';import {box,mesh} from './robot-props.js';import {repeat,assemble} from './robot-steel.js';import {front} from './robot-form.js';import {paint} from './robot-hours.js';import {BAY,HIGH,CORNICE,THICK,GLASS,GATE,ABOVE,arch,frame,pane,ribs,rise,run} from './robot-walls.js';import {heap,rect as plot} from './city-heap.js';import {SKIN,GROUND,air,outdoor} from './city-light.js';import {WALL,flatGlass} from './robot-glass.js';
const {PI}=Math,W=BAY/2,BOTH=[1,-1],LOW=-.3,rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
/** Верх крыши. Она выше стен, чтобы закрыть фермы. */
export const TOP=HIGH+1.06;
// ─── Куски обшивки. Ноль стоит на наружной стороне стены, вперёд значит на улицу ───
/** Цоколь с линией света и тонкий карниз под крышей есть у каждого куска. */
const LEDGE=[[0,.32],[.12,.38],[.12,.58],[0,.64]].map(([z,y])=>[z,CORNICE+y]),edge=w=>({trim:[run([[.1,LOW],[.1,.0],[.02,.08]],-w,w)],cold:[box(2*w,.04,.02,.006,[0,-.07,.105])],rib:[run(LEDGE,-w,w)]});
const join2=(...all)=>{const o={};for(const a of all)for(const [k,l] of Object.entries(a))(o[k]??=[]).push(...l);return o};
/** Плиты глухого куска: [низ, верх] каждой. */
const PLATES=(()=>{const from=.34,n=5,step=(CORNICE+.26-from)/n;return Array.from({length:n},(_,i)=>[from+i*step,from+(i+1)*step-.06])})();
/** Глухой кусок: стальные плиты с ровными швами на ребристой подложке. */
const solid=()=>join2(edge(W),{wall:[rise(ribs(-W,W),LOW,HIGH)],shell:PLATES.map(([a,b])=>front(rect(-W+.24,a,W-.24,b),.07,.05,{bevel:.018,r:.05})),steel:PLATES.flatMap(([a,b])=>[a+.16,b-.16]).flatMap(y=>BOTH.map(k=>put(bolt(.018),[k*(W-.36),y,.12],[0,0,1]))),dark:[box(1.1,.05,.012,.004,[0,CORNICE-.04,.122])]});
/** Стеклянный кусок: над стеклом стальной пояс и козырёк, который прикрывает цех от высокого солнца. */
const windowBay=()=>join2(edge(W),{shell:[front(rect(-W,GLASS.high,W,HIGH),.02,-.02,{bevel:.002}),front(rect(-W,LOW,W,GLASS.low),.02,-.02,{bevel:.002})],rib:[box(BAY,.05,.5,.012,[0,GLASS.high+.1,.22])]});
/** Портал ворот: толстая рама, в ней янтарный свет, сверху козырёк со светом снизу. */
const portal=()=>{const {half:h,high:H,cut:c}=GATE,hole=arch(h+.02,H+.02,c,LOW);return join2(edge(0),{trim:BOTH.map(k=>run([[.1,LOW],[.1,.0],[.02,.08]],...[k*(h+.6),k*BAY].sort((a,b)=>a-b))),rib:[run(LEDGE,-BAY,BAY),box(.07,CORNICE-ABOVE,.16,.012,[0,(CORNICE+ABOVE)/2,.07])],shell:[front(frame(rect(-BAY,LOW,BAY,ABOVE),hole),.02,-.02,{bevel:.002}),front(rect(-BAY,CORNICE,BAY,HIGH),.02,-.02,{bevel:.002})],panel:[front(frame(arch(h+.62,H+.6,c+.3,LOW),hole),.44,0,{bevel:.045,soft:2})],hull:[box(5.1,.12,1.7,.03,[0,H+.86,.84]),...BOTH.map(k=>box(.1,.5,1.1,.02,[k*2.2,H+.58,.55]))],cold:[box(4.7,.014,.16,.004,[0,H+.795,1.1]),box(5.12,.03,.02,.006,[0,H+.86,1.695])],amber:[...BOTH.map(k=>box(.06,1.9,.02,.008,[k*(h+.33),1.75,.45])),box(2,.06,.02,.008,[0,H+.31,.45])],yellow:BOTH.flatMap(k=>[0,1].map(i=>front([[-.18,.1+i*.28],[.18,.3+i*.28],[.18,.45+i*.28],[-.18,.25+i*.28]],.012,.442,{bevel:.003}).translate(k*(h+.33),0,0)))})};
/** Стойка между двумя стёклами. */
const slim=()=>({rib:[box(.07,GLASS.high-LOW,.16,.012,[0,(GLASS.high+LOW)/2,.07])],trim:[box(.14,.3,.3,.02,[0,LOW+.14,.12])]});
/** Ребро на стыке с глухим куском. На каждом втором сверху вниз идёт линия света. */
const fin=lit=>()=>({rib:[box(.26,HIGH-LOW-.1,.34,.03,[0,(HIGH+LOW)/2-.05,.15])],trim:[box(.34,.44,.42,.03,[0,LOW+.2,.16])],...lit?{cold:[box(.03,HIGH-1.3,.016,.006,[0,HIGH/2+.02,.322])]}:{dark:[box(.05,HIGH-1.3,.012,.005,[0,HIGH/2+.02,.32])]}});
const MAKE={s:solid,w:windowBay,G:portal};
/** Обшивка одной стены по буквам плана. Она смотрит на улицу, поэтому повёрнута спиной к стене внутри. */
export const facade=plan=>{const g=new THREE.Group(),spots=new Map(),at=x=>new THREE.Matrix4().makeTranslation(-x,0,0),add=(name,make,x)=>{if(!spots.has(name))spots.set(name,[make,[]]);spots.get(name)[1].push(at(x))},total=[...plan].reduce((a,k)=>a+(k==='G'?2:1),0)*BAY,panes=[],above=[];let x=-total/2;[...plan].forEach((k,i)=>{const w=k==='G'?2*BAY:BAY;add(k,MAKE[k],x+w/2);if(k==='w')panes.push(at(x+w/2));if(k==='G')above.push(at(x+BAY/2),at(x+BAY*1.5));if(i){if(k==='w'&&plan[i-1]==='w')add('slim',slim,x);else add('fin'+i%2,fin(i%2===1),x)}x+=w});
 for(const [name,[make,list]] of spots)g.add(repeat('facade '+name,make,list,paint));for(const [low,list] of [[GLASS.low,panes],[ABOVE,above]])if(list.length){const o=new THREE.InstancedMesh(pane(low,-.13),WALL,list.length);list.forEach((m,i)=>o.setMatrixAt(i,m));o.renderOrder=3;g.add(o)}g.traverse(o=>o.castShadow=false);g.rotation.y=PI;g.position.z=-THICK;return g};
/** Цех как коробки [x0, x1, y0, y1, z0, z1]: первой идёт крыша без люков, потом стены с проёмом ворот и козырёк над ними. По ним дрон знает, куда нельзя. */
export const shell=({W:w,D:d},door)=>{const x=w/2+THICK+.45,z=d/2+THICK+.45,wall=.1,left=[-x,-w/2+wall];return [[-x,x,HIGH-.08,TOP,-z,z],[-x,x,LOW,HIGH,-z,-d/2+wall],[-x,x,LOW,HIGH,d/2-wall,z],[w/2-wall,x,LOW,HIGH,-z,z],[...left,LOW,HIGH,-z,door.z-GATE.half],[...left,LOW,HIGH,door.z+GATE.half,z],[...left,GATE.high,HIGH,-z,z],[-w/2-THICK-1.75,-w/2-THICK,GATE.high+.6,GATE.high+.95,door.z-2.6,door.z+2.6]]};
/** Угол снаружи: скошенная стойка с линией света. */
export const cornerFin=()=>{const o=assemble('facade corner',()=>{const a=-THICK,f=[[a-.3,a+.34],[a-.3,a-.06],[a-.06,a-.3],[a+.34,a-.3]];return {rib:[rise([...f].reverse().map(([x,z])=>[x,z]),LOW,HIGH-.06)],cold:[put(box(.035,HIGH-1,.016,.006,[0,0,0]),[a-.187,HIGH/2,a-.187],[0,1,0]).rotateY(0)]}},paint);o.traverse(q=>q.castShadow=false);return o};
/** Свет, который падает из окна на землю: яркий у стены и тает к улице. */
const glow=new THREE.ShaderMaterial({uniforms:air,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:'varying vec2 p;void main(){p=vec2(uv.x-.5,uv.y);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'uniform float lights;varying vec2 p;void main(){float y=p.y,x=abs(p.x)/(.3+.2*y);gl_FragColor=vec4(vec3(.62,.82,1.)*lights*.34*smoothstep(1.,.55,x)*pow(1.-y,1.4),1.);}'});
// ─── Крыша ───
/** Крыша: пояс с линией света, стекло с проёмами люков и мачта. Переплёт и фермы под стеклом лежат в robot-ceiling.js. Крышу видно только тогда, когда цех закрыт. */
export const roof=({W:w,D:d,walls,skydoors})=>{const g=new THREE.Group(),a=w+2*THICK+.9,b=d+2*THICK+.9,y=(HIGH+TOP)/2,h=TOP-HIGH;g.add(assemble(null,()=>({shell:[...BOTH.map(k=>box(a,h,.5,.07,[0,y,k*(b/2-.25)])),...BOTH.map(k=>box(.5,h,b-.9,.07,[k*(a/2-.25),y,0]))],trim:[...BOTH.map(k=>box(a+.06,.06,.56,.015,[0,TOP+.02,k*(b/2-.25)])),...BOTH.map(k=>box(.56,.06,b-.9,.015,[k*(a/2-.25),TOP+.02,0]))],cold:[...BOTH.map(k=>box(a-.5,.03,.02,.006,[0,HIGH+.2,k*(b/2+.002)])),...BOTH.map(k=>box(.02,.03,b-.5,.006,[k*(a/2+.002),HIGH+.2,0]))]}),paint));
 g.add(flatGlass(a-.9,b-.9,TOP-.16,true,skydoors.map(({x,z})=>[x,z,BAY])));
 // Мачта связи стоит в углу на поясе.
 const k=heap(),base=TOP,mast=[.3-a/2,.3-b/2];k.prism(plot(...mast,.12,.12),base,base+4.2,{color:'#aab4be'});k.prism(plot(...mast,.7,.05),base+2.9,base+2.96,{color:'#aab4be'});k.prism(plot(...mast,.13,.13),base+4.2,base+4.36,{color:'#ffb765',style:SKIN.light,glow:1});
 const things=new THREE.Mesh(k.done(),outdoor);g.add(things);
 // Вечером из окон и ворот на плиты падает свет.
 const sides={back:[0,-d/2-THICK,0],front:[0,d/2+THICK,PI],left:[-w/2-THICK,0,PI/2],right:[w/2+THICK,0,-PI/2]},spots=[];for(const [name,plan] of Object.entries(walls)){const [x,z,t]=sides[name],n=plan.length+(plan.includes('G')?1:0);let u=-n*BAY/2;for(const k of plan){const l=k==='G'?2*BAY:BAY;if(k==='w'||k==='G')spots.push(new THREE.Matrix4().makeRotationY(t).setPosition(x,GROUND+.018,z).multiply(new THREE.Matrix4().makeTranslation(u+l/2,0,0)).multiply(new THREE.Matrix4().makeScale(k==='G'?1.5:1,1,k==='G'?1.6:1)));u+=l}}
 const spill=new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4,3.2).rotateX(-PI/2).translate(0,0,-1.6),glow,spots.length);spots.forEach((m,i)=>spill.setMatrixAt(i,m));spill.userData.afar=true;spill.frustumCulled=false;g.add(spill);
 g.traverse(o=>{if(o===things)o.userData.afar=true});return g};
/** Пандус от площадки перед воротами к плитам площади. */
export const ramp=(width,from,to)=>mesh(front([[0,LOW-.03],[to,LOW-.03],[to,LOW-.02],[0,from]],width,-width/2,{bevel:.004}),paint.shell);
