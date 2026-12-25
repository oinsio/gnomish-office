// Гардероб: всё, что гномы надевают, снимают и меняют друг с другом.
import {sculpt} from './sculpt.mjs';import {KINDS} from './figure.mjs';import {goggles,seats} from './goggles.mjs';import {boots} from './boots.mjs';import {aprons} from './aprons.mjs';import {shirts,sew} from './shirts.mjs';
export const fittings=()=>Object.fromEntries(Object.keys(KINDS).map(k=>[k,seats(k,sculpt(k).head)]));
const linen=kind=>sew('linen',KINDS[kind]);
/** Куски одной сборки. around — то, что стоит рядом и даёт тень, но в этот файл не попадает. Рубашек много, поэтому у них своя картинка. */
export const pieces=kind=>kind==='wardrobe'?{list:[...goggles(fittings()),...boots(),...aprons()],around:[...sculpt('boy'),...linen('boy')]}:kind==='shirts'?{list:shirts(),around:sculpt('boy')}:{list:sculpt(kind),around:linen(kind)};
