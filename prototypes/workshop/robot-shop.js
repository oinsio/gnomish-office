// Цех роботов: его мерки, открытие и настройки, которые есть только у него.
import {ROBOTS} from './robot-crew.js';import {look} from './themes.js';import {ui} from './i18n.js';
export const crew=ROBOTS;
/** Открывает цех. Модели роботов строятся из кода, поэтому загружать нечего. */
export const open=async(el,step)=>{step(1,2);const {RobotScene}=await import('./robot-scene.js');step(2,2);return new RobotScene(el)};
/** Ряды настроек: название, поле в look, варианты, что сделать после выбора и пояснение. */
export const settings=sc=>[['picture','picture',[['auto','bySelf'],['full','full'],['simple','simple']].map(([v,k])=>[v,ui('settings.'+k)]),()=>sc.pace.choose(),ui('settings.pictureNote')]];
