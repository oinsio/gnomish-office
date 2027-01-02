// Прибор со стрелкой: давление, тепло, вес. Он стоит на верстаке для проверки и на грелке у лежанки.
import {bolt,canvas,face,picture,put,sheet,turn,turned} from './metal.js';

const FROM=-2.2,TO=2.2;
/** Угол стрелки от верхнего деления. t: место на шкале от 0 до 1. */
export const reading=t=>FROM+(TO-FROM)*t;
/** Шкала прибора: деления и красный край. Предмет с прибором передаёт её в сборку под именем dial. */
export const dial=picture(256,256,x=>{x.translate(128,128);x.fillStyle='#efe2c0';x.beginPath();x.arc(0,0,127,0,7);x.fill();const g=x.createRadialGradient(0,0,70,0,0,127);g.addColorStop(0,'#7a4a1c00');g.addColorStop(1,'#7a4a1c88');x.fillStyle=g;x.fill();
 x.lineWidth=13;x.strokeStyle='#b8301c';x.beginPath();x.arc(0,0,88,reading(.78)-Math.PI/2,reading(1)-Math.PI/2);x.stroke();x.strokeStyle=x.fillStyle='#33211a';for(let i=0;i<=20;i++){x.save();x.rotate(reading(i/20));x.lineWidth=i%5?4:9;x.beginPath();x.moveTo(0,-104);x.lineTo(0,i%5?-90:-76);x.stroke();x.restore()}x.fillRect(-26,52,52,8);x.fillRect(-16,68,32,8)});
/** Прибор со стрелкой лицом к Z. t — место стрелки на шкале от 0 до 1. */
export const gauge=(r,t,where)=>face([...turned('brass',[[r*1.2,0],[r*1.24,.012],[r*1.24,.032],[r*1.16,.046],[r*1.02,.046],[r,.04],[r,.014],[0,.014]],{n:28}),...put(canvas('dial',r*2,r*2),0,.016,0),...put(turn(sheet('red',[[-r*.05,-r*.25],[r*.05,-r*.25],[r*.02,r*.74],[-r*.02,r*.74]],.005),0,-reading(t)),0,.02,0),...bolt('brass',r*.1,[0,.024,0]),...turned('glass',[[r,.042],[r*.6,.05],[0,.054]],{n:20})],'z',where);
