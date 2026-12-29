// Гардероб: всё, что гномы надевают, снимают и меняют друг с другом.
import {sculpt} from './sculpt.mjs';import {KINDS} from './figure.mjs';import {goggles,seats} from './goggles.mjs';import {boots} from './boots.mjs';import {aprons} from './aprons.mjs';import {glove,gloves} from './gloves.mjs';import {shirts,sew} from './shirts.mjs';import {tubes} from './tubes.mjs';import {kitten} from './kitten.mjs';
export const fittings=()=>Object.fromEntries(Object.keys(KINDS).map(k=>[k,seats(k,sculpt(k).head)]));
/** Рубашка и перчатки, которые затеняют гнома, пока он лепится. */
const worn=kind=>[...sew('linen',KINDS[kind]),...glove('strap',KINDS[kind].wrist)];
/** Куски одной сборки. around — то, что стоит рядом и даёт тень, но в этот файл не попадает. Рубашек много, поэтому у них своя картинка. */
export const pieces=kind=>kind==='kitten'?{list:kitten(),around:[]}:kind==='wardrobe'?{list:[...goggles(fittings()),...boots(),...aprons(),...gloves(),...tubes()],around:[...sculpt('boy'),...sew('linen',KINDS.boy)]}:kind==='shirts'?{list:shirts(),around:[...sculpt('boy'),...glove('strap',KINDS.boy.wrist)]}:{list:sculpt(kind),around:worn(kind)};
