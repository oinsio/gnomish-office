// Винты дрона: лопасти, прозрачный круг на месте быстрого винта и их вращение. Они общие у дрона роботов и у дрона гномов, а форму лопастей и краски задаёт сам дрон.
import * as THREE from 'three';
const {sin,cos,min,max}=Math;
/** Лопатка или лопасть: полоса от r0 до r1 вдоль X. wide(t): ширина, twist(t): наклон, sweep(t): поворот вокруг оси. */
export const blade=(r0,r1,thick,wide,twist,sweep)=>{const g=new THREE.BoxGeometry(1,thick,1,14,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=p.getX(i)+.5,r=r0+(r1-r0)*t,w=p.getZ(i)*wide(t),a=twist(t),y=p.getY(i)*cos(a)+w*sin(a),z=w*cos(a)-p.getY(i)*sin(a),q=sweep(t);p.setXYZ(i,r*cos(q)+z*sin(q),y,z*cos(q)-r*sin(q))}g.computeVertexNormals();return g};
/** Быстрый винт глаз не различает, поэтому вместо мелькающих лопастей виден прозрачный круг. По кругу медленно бегут размытые следы от лопастей: по ним видно, что винт вращается. tone: цвет круга, trail: цвет следов, rim: цвет края, count: сколько лопастей. */
const blur=({tone,trail,rim,count})=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,defines:{COUNT:count.toFixed(1)},uniforms:{on:{value:0},tone:{value:new THREE.Color(tone)},trail:{value:new THREE.Color(trail)},rim:{value:new THREE.Color(rim)}},vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float on;uniform vec3 tone,trail,rim;varying vec2 p;void main(){float r=length(p),a=fract(atan(p.y,p.x)*.159155*COUNT-.5*r*r),tail=smoothstep(0.,.75,a)*(1.-smoothstep(.9,1.,a));gl_FragColor=vec4(mix(mix(tone,trail,tail),rim,.5*smoothstep(.8,.97,r)),on*(.12+.14*smoothstep(.55,.95,r)+.5*tail)*smoothstep(1.,.985,r)*smoothstep(.1,.16,r));}'});
/** С какой скоростью бегут следы по кругу, радиан в секунду. Настоящая скорость винта на экране только мелькала бы. */
const TRAIL=5;
/** Ставит на дрон g четыре винта. rotor: где середина винта и радиус кольца, fan(way): винт, который крутится в сторону way, paint: краски круга. */
export const spinners=(g,rotor,fan,paint)=>{const fans=new Map([1,-1].map(way=>[way,fan(way)])),disc=new THREE.CircleGeometry(rotor.r-.018,48).rotateX(-Math.PI/2),haze=blur(paint),list=[];let angle=0,drift=0;
 for(const a of [1,-1])for(const b of [1,-1]){const way=a*b,o=fans.get(way).clone(),q=new THREE.Mesh(disc,haze);o.position.set(a*rotor.x,rotor.y+.006,b*rotor.z);q.position.copy(o.position);q.renderOrder=4;q.scale.z=way;list.push({o,way,q});g.add(o,q)}
 return {fans:list.map(({o})=>o),
  /** spin: скорость винтов от 0 до 1. */
  live:(dt,spin)=>{angle+=dt*(2+26*spin)*min(1,spin*6);drift+=dt*TRAIL*spin;for(const {o,way,q} of list){o.rotation.y=angle*way;q.rotation.y=drift*way;o.visible=spin<.72}haze.uniforms.on.value=min(1,max(0,(spin-.35)/.4))}}};
