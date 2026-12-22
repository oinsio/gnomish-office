// Оформление цеха: светлое и тёмное. Не зависит от набора моделей: тема задаёт свет и окраску комнаты.
// tint умножает цвет модели: больше единицы — светлее, меньше — темнее.
export const THEMES={
 light:{background:'#dfe9f2',base:'#b98f6a',ceiling:['#f0e2c8','#8a7c66'],beam:['#b98a5c','#4a3624'],bench:'#94705a',zone:['#5f86d8','#e89a2c',.34],arrow:'#c2571a',
  tint:{floor:[2.5,2.15,1.75],wall:[1.75,1.62,1.42],window:[1.75,1.62,1.42],doorway:[1.75,1.62,1.42]},light:{sun:[1.9,2.6],air:[1.45,1.9],lamp:.6}},
 dark:{background:'#0a1424',base:'#4a3040',ceiling:['#7a5a44','#5e4334'],beam:['#6a4830','#33221a'],bench:'#5a4a48',zone:['#9f86d6','#e8b566',.2],arrow:'#ffd08a',
  tint:{floor:[.27,.31,.46],wall:[.27,.36,.6],window:[.27,.36,.6],doorway:[.27,.36,.6]},light:{sun:[1.3,2.7],air:[.75,1.35],lamp:1}}};
export const ACCENTS={'#ff7a2f':'orange','#f2b01e':'gold','#2fb8a6':'teal','#a07bf0':'violet'};
const KEY='gnomish-office-look',start={lang:null,theme:'light',accent:'#ff7a2f',time:'',set:'brass'};
export const look={...start};try{Object.assign(look,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(look))}catch{}};
const system=matchMedia('(prefers-color-scheme:dark)');
export const theme=()=>({...THEMES[look.theme==='auto'?(system.matches?'dark':'light'):look.theme]||THEMES.light,accent:look.accent});
/** Переносит тему на окна и кнопки. */
export const dress=()=>{const d=document.documentElement;d.dataset.theme=theme().background===THEMES.dark.background?'dark':'light';d.style.setProperty('--hot',look.accent)};
export const onSystem=f=>system.addEventListener('change',()=>look.theme==='auto'&&f());
