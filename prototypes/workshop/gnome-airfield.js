// Дрон гномов: собирает вместе площадку, заводной дрон и долину, в которой он летает.
import * as THREE from 'three';
import {gnomeDrone,FEET} from './gnome-drone.js';
import {PAD,berth,gnomePad} from './gnome-pad.js';
import {GnomeHall} from './gnome-hull.js';
import {Vale} from './drone-vale.js';
import {yard} from './drone-yard.js';
import {GROUND} from './outside.js';
/** Тень на земле: мягкое пятно под дроном. По ней видно, над чем он висит. Чем он выше, тем она бледнее и шире. */
const FADE=16,spread=new THREE.CircleGeometry(.95,32).rotateX(-Math.PI/2),shadow=()=>{const o=new THREE.Mesh(spread,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{power:{value:0}},vertexShader:'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float power;varying vec2 at;void main(){gl_FragColor=vec4(.05,.08,.03,power*(1.-smoothstep(.25,1.,length(at))));}'}));
 /** high: высота дрона над местом p. */
 o.userData.fall=({x,y,z},high)=>{o.position.set(x,y-high+.05,z);o.scale.setScalar(1+high*.05);o.material.uniforms.power.value=.5*Math.max(0,1-high/FADE)};return o};
/** L: план цеха, roof: план крыши, ways: насколько открыты дверь и люки, land: отдаёт улицу и землю под ногами, inside: мебель и жители цеха. */
export const airfield=(L,roof,ways,land,inside)=>{const {x,z,yaw}=berth(L),spot=gnomePad();spot.position.set(x,GROUND,z);
 const g=yard({spot,craft:gnomeDrone(),berth:{x,y:GROUND+PAD.high+FEET,z,yaw},space:()=>{const {out,country}=land();return new Vale(out,country,new GnomeHall(roof,L,ways,inside))}}),{live}=g.userData,dark=shadow();g.add(dark);
 // В цехе тень рисует настоящий свет, поэтому пятно видно только на улице.
 g.userData.live=(dt,want)=>{live(dt,want);const p=g.userData.flyer;dark.visible=!!p&&!g.userData.flight().space.hall.within(p);if(dark.visible)dark.userData.fall(p,p.y-g.userData.flight().space.ground(p.x,p.z))};return g};
