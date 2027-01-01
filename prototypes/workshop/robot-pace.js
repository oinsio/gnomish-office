// Качество картинки у роботов: полная или простая. Если человек не выбрал сам, цех следит за кадрами и упрощает картинку, когда компьютер не успевает.
import {look} from './themes.js';
/** На такой кадр тратит время компьютер, которому картинка тяжела. Дольше перерыва значит, что вкладку прятали, и это не считается. */
const slowMs=1000/38,breakMs=400;
/** Сколько ждать после открытия, пока видеокарта готовит краски, и сколько кадров смотреть. */
const settleMs=4000,frames=90;
/** У телефона и планшета видеокарта слабее, поэтому там сразу простая картинка. */
const handheld=matchMedia('(pointer:coarse)').matches;
export class Pace{
 /** apply: включает простую картинку или полную. */
 constructor(apply){this.apply=apply;this.choose()}
 /** Человек выбрал качество в настройках. */
 choose(){this.simple=look.picture==='simple'||look.picture==='auto'&&handheld;this.restart();this.apply(this.simple)}
 restart(){this.from=performance.now()+settleMs;this.last=null;this.spent=this.seen=0}
 /** Один показанный кадр. */
 frame(){if(this.simple||look.picture!=='auto')return;const now=performance.now(),took=now-(this.last??now);this.last=now;if(now<this.from||took>breakMs||!took)return;this.spent+=took;if(++this.seen<frames)return;
  if(this.spent/this.seen>slowMs){this.simple=true;this.apply(true)}this.spent=this.seen=0}
}
