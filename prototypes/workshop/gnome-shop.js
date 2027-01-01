// Цех гномов: его мерки, загрузка моделей и настройки, которые есть только у него.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {Scene} from './scene.js';import {GNOMES} from './gnome-crew.js';import {SETS,GNOME_FILES,gaps} from './catalog.js';import {MOUNTAINS} from './outside.js';import {ACCENTS,look} from './themes.js';import {ui} from './i18n.js';
export const crew=GNOMES;
/** Загружает модели и открывает цех. step говорит, какая модель загружается и сколько их всего. */
export const open=async(el,step)=>{
 const L=new GLTFLoader(),models={},names=[...Object.keys(window.ASSETS),...GNOME_FILES];
 for(const [i,n] of names.entries()){step(i+1,names.length);if(GNOME_FILES.includes(n)){models[n]=await L.loadAsync(`gnomes/${n}.glb`);continue}const b=Uint8Array.from(atob(window.ASSETS[n]),c=>c.charCodeAt(0));models[n]=await L.parseAsync(b.buffer,'')}
 for(const [k,s] of Object.entries(SETS)){const g=gaps(s,m=>models[m]?.animations.map(a=>a.name));if(g.length)console.warn('Набор '+k+':',g)}
 const sc=new Scene(el,n=>models[n]);sc.view(look.mountains);return sc};
const names=list=>list.map(k=>[k,ui('settings.'+k)]);
/** Ряды настроек: название, поле в look, варианты и что сделать после выбора. Если не сказано что, цех строится заново. */
export const settings=sc=>[['roof','roof',[['',ui('settings.asAccent'),look.accent],...Object.entries(ACCENTS).map(([c,k])=>[c,ui('settings.'+k),c])]],['mountains','mountains',names(Object.keys(MOUNTAINS)),()=>sc.view(look.mountains)],['models','set',names(Object.keys(SETS))]];
