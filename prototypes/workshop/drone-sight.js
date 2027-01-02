// Метки полёта в виде из камеры, как в очках DJI. Белый кружок показывает, куда повернёт нос, а картинка его плавно догоняет. Голубая метка показывает, куда дрон летит прямо сейчас.
import * as THREE from 'three';
const {sin,cos,tan,abs,min,max,PI}=Math;
const STYLE=`#fly-sight{display:none;pointer-events:none}body[data-fly=nose] #fly-sight{display:block}#fly-sight svg{position:fixed;width:72px;height:72px;margin:-36px 0 0 -36px;fill:none;stroke-width:2;stroke-linecap:round;filter:drop-shadow(0 0 1.5px #000c)}#fly-turn{stroke:#fff}#fly-course{stroke:#5fe3ff}`;
const MARKS='<svg id="fly-turn" viewBox="-36 -36 72 72"><circle r="25"/></svg><svg id="fly-course" viewBox="-36 -36 72 72"><circle r="6"/><path d="M-19 0H-6M6 0H19M0-6V-14"/></svg>';
/** На сколько секунд вперёд кружок показывает поворот с клавиш. */
const SOON=.45;
/** Скорость, с которой видно, куда дрон летит. Медленнее still он считается висящим, и метка стоит бледной в середине. */
const PACE={still:.4,sure:2},PALE=.45;
/** Какую долю половины кадра метка занимает, прежде чем остановится у края. */
const EDGE={x:.82,y:.72};
/** Добавляет метки на страницу. */
export const sight=canvas=>{const style=document.createElement('style'),o=document.createElement('div');style.textContent=STYLE;document.head.append(style);o.id='fly-sight';o.setAttribute('aria-hidden','true');o.innerHTML=MARKS;document.body.append(o);const [turn,course]=o.children,way=new THREE.Vector3(),back=new THREE.Quaternion();
 /** Ставит метку туда, где человек видит направление way. part: насколько далеко от середины её пускать, от 0 до 1. */
 const place=(mark,cam,part)=>{way.applyQuaternion(back);const {clientWidth:w,clientHeight:h}=canvas,zoom=part*h/2/tan(cam.fov*PI/360)/max(-way.z,.05),x=way.x*zoom,y=-way.y*zoom,k=min(1,EDGE.x*w/2/max(abs(x),1),EDGE.y*h/2/max(abs(y),1));mark.style.left=w/2+x*k+'px';mark.style.top=h/2+y*k+'px'};
 /** pitch: наклон взгляда, lead: на сколько человек уже повернул взгляд, а картинка ещё не догнала. */
 return {live:(cam,{v,yaw,rate,speed},pitch,lead)=>{back.copy(cam.quaternion).conjugate();
  const a=yaw+lead.yaw+rate*SOON,b=pitch+lead.pitch;way.set(sin(a)*cos(b),sin(b),cos(a)*cos(b));place(turn,cam,1);
  const sure=max(0,min(1,(speed-PACE.still)/(PACE.sure-PACE.still)));way.set(v.x,v.y,v.z).divideScalar(speed||1);place(course,cam,sure);
  // Назад камера не смотрит, поэтому при полёте назад показывать нечего.
  course.style.opacity=sure>0&&way.z>.2?0:PALE+(1-PALE)*sure}}};
