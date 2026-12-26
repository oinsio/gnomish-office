// Наряды верстаков. Как у гнома есть очки и фартук, так у верстака есть четыре сменные вещи: свет, прибор, стакан и мелочь.
// Место для каждой вещи задано у верстака, поэтому любая вещь подходит к любому верстаку. Ни моделей, ни Three.js здесь нет.
import {PLACE} from './moves.js';

/** Какие вещи бывают. */
export const TABLEWARE={light:['desklamp','lantern'],device:['solder','screen','flask'],cup:['tools','pens'],trinket:['spares','mug']};
/** Лежанки котят: колыбелька, тапок, бочонок и гнездо. В цехе их ставят в этом порядке: сначала самые мягкие, а красное гнездо с ремнём последним. */
export const CATBEDS=['catbedCradle','catbedSlipper','catbedBarrel','catbedNest'];
/** Курпешки, на которых спят гномы: с шестерёнками, с кубами и с инструментами. В цехе их стелют по очереди. */
export const MATS=['matGears','matCubes','matTools'];
/** Места вещей. Лампа при yaw, равном нулю, тянется влево. */
// Справа сзади вещей нет: там на стол запрыгивает котёнок, а над дальним углом наклоняется судья. На верстаке для отгрузки прибор ставить некуда.
const SPOTS={benchCode:{light:{x:-.715,z:-.3,yaw:2},device:{x:.62,z:.56,yaw:-.1},cup:{x:-.56,z:.45},trinket:{x:.2,z:.5}},
 benchSpec:{light:{x:-.715,z:-.3,yaw:2},device:{x:.62,z:.5,yaw:-.2},cup:{x:-.68,z:.3,yaw:-1.57},trinket:{x:-.54,z:.1}},
 benchCheck:{light:{x:.69,z:.57,yaw:-.1},device:{x:-.56,z:.5,yaw:.2},cup:{x:.48,z:.39,yaw:3.14},trinket:{x:-.18,z:.47}},
 benchShip:{light:{x:.7,z:.6,yaw:-.2},cup:{x:.07,z:.1,yaw:-1.57},trinket:{x:-.5,z:.04}}};
/** Наряды каждого верстака. Верстаки в цехе берут их по очереди. */
export const OUTFITS={benchCode:[{light:'desklamp',device:'solder',cup:'tools',trinket:'spares'},{light:'lantern',device:'screen',cup:'tools',trinket:'mug'},{light:'desklamp',device:'screen',cup:'pens',trinket:'spares'},{light:'lantern',device:'solder',cup:'tools',trinket:'mug'}],
 benchSpec:[{light:'desklamp',cup:'pens',trinket:'mug'},{light:'lantern',device:'screen',cup:'pens'},{light:'desklamp',device:'flask',cup:'pens',trinket:'spares'}],
 benchCheck:[{light:'desklamp',device:'screen',cup:'tools'},{light:'lantern',device:'flask',cup:'pens',trinket:'mug'},{device:'screen',cup:'tools',trinket:'spares'}],
 benchShip:[{light:'lantern',cup:'pens',trinket:'mug'},{light:'desklamp',cup:'tools'}]};
/** Вещи наряда и их места на верстаке, если считать от его середины. Вещь, для которой места нет, пропускается. */
export const laid=(bench,outfit)=>Object.entries(outfit).filter(([slot,role])=>role&&SPOTS[bench][slot]).map(([slot,role])=>({role,yaw:0,y:PLACE.top,...SPOTS[bench][slot]}));
