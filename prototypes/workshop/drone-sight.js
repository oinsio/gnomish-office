// Метка полёта в виде из камеры, как в очках DJI: один маленький белый кружок. Он показывает, куда повернёт нос, а картинка его плавно догоняет. Пока дрон не поворачивают, кружок стоит в середине.
import * as THREE from 'three';
const {sin,cos,tan,abs,min,max,PI}=Math;
const STYLE='#fly-sight{display:none;position:fixed;width:clamp(22px,2.5vw,38px);aspect-ratio:1;transform:translate(-50%,-50%);box-sizing:border-box;border:2px solid #fff;border-radius:50%;pointer-events:none;filter:drop-shadow(0 0 1.5px #000c)}body[data-fly=nose] #fly-sight{display:block}';
/** На сколько секунд вперёд кружок показывает поворот с клавиш. */
const SOON=.45;
/** Какую долю половины кадра кружок проходит, прежде чем остановится у края. */
const EDGE={x:.82,y:.72};
/** Добавляет кружок на страницу. */
export const sight=canvas=>{const style=document.createElement('style'),o=document.createElement('div'),way=new THREE.Vector3(),back=new THREE.Quaternion();style.textContent=STYLE;document.head.append(style);o.id='fly-sight';o.setAttribute('aria-hidden','true');document.body.append(o);
 /** pitch: наклон взгляда, lead: на сколько человек уже повернул взгляд, а картинка ещё не догнала. */
 return {live:(cam,{yaw,rate},pitch,lead)=>{const a=yaw+lead.yaw+rate*SOON,b=pitch+lead.pitch,{clientWidth:w,clientHeight:h}=canvas;way.set(sin(a)*cos(b),sin(b),cos(a)*cos(b)).applyQuaternion(back.copy(cam.quaternion).conjugate());
  const zoom=h/2/tan(cam.fov*PI/360)/max(-way.z,.05),x=way.x*zoom,y=-way.y*zoom,k=min(1,EDGE.x*w/2/max(abs(x),1),EDGE.y*h/2/max(abs(y),1));o.style.left=w/2+x*k+'px';o.style.top=h/2+y*k+'px'}}};
