// Оформление цеха: светлое и тёмное. Не зависит от набора моделей: тема задаёт свет и окраску комнаты. Здесь же хранится всё, что человек выбрал в настройках.
// room красит комнату мастерской, tint умножает цвет скачанных моделей: больше единицы светлее, меньше темнее.
// glaze приглушает цвет черепицы: первым стоит цвет, с которым её смешивают, вторым его доля.
// letters красит названия этапов на полу: сначала буквы, потом цифру в кружке.
// light говорит, во сколько раз усилить солнце, рассеянный свет, лампы, отражения и пятна света из окон. Сам свет задаёт время суток в daytime.js.
export const THEMES={
 light:{bench:'#94705a',glaze:['#52525f',.45],letters:['#33211a','#fff1cf'],room:{plaster:'#f8e3b8',panel:'#c98f55',beam:'#a26a3c',planks:'#cf9f68',inlay:'#a9bccb',inlayB:'#e0a358',stone:'#cbbcab',lidwood:'#e6c79c',cloth:'#f8ecd6'},
  tint:{floor:[2.5,2.15,1.75],wall:[1.75,1.62,1.42],window:[1.75,1.62,1.42],doorway:[1.75,1.62,1.42]},light:{sun:1,air:1.08,lamp:.6,shine:.36,ray:.5}},
 dark:{bench:'#5a4a48',glaze:['#2f2543',.65],letters:['#ffe3b0','#2b2742'],room:{plaster:'#31496e',panel:'#6b4632',beam:'#543726',planks:'#5a5468',inlay:'#5f74a8',inlayB:'#8f6a58',stone:'#5a5668',lidwood:'#4a3830',cloth:'#8c3a40'},
  tint:{floor:[.27,.31,.46],wall:[.27,.36,.6],window:[.27,.36,.6],doorway:[.27,.36,.6]},light:{sun:.8,air:.72,lamp:1,shine:.28,ray:.75}}};
export const ACCENTS={'#ff7a2f':'orange','#f2b01e':'gold','#2fb8a6':'teal','#a07bf0':'violet'};
// run говорит, что человек ходит быстро, rush говорит, что дрон летает быстро. Их переключает клавиша Z.
const KEY='gnomish-office-look',start={lang:null,theme:'light',accent:'#ff7a2f',roof:'',time:'',set:'brass',mountains:'valley',path:'belt',crew:'gnomes',picture:'auto',run:false,rush:false};
export const look={...start};try{Object.assign(look,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(look))}catch{}};
const system=matchMedia('(prefers-color-scheme:dark)');
const blend=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
/** Светлая тема сейчас или тёмная. */
export const shade=()=>look.theme==='auto'?(system.matches?'dark':'light'):look.theme in THEMES?look.theme:'light';
/** Пока человек не выбрал цвет черепицы, она повторяет акцент. */
export const theme=()=>{const base=THEMES[shade()];return {...base,room:{...base.room,tiles:blend(look.roof||look.accent,...base.glaze)},accent:look.accent}};
/** Переносит тему на окна и кнопки. */
export const dress=()=>{const d=document.documentElement;d.dataset.theme=shade();d.dataset.crew=look.crew;d.style.setProperty('--hot',look.accent)};
export const onSystem=f=>system.addEventListener('change',()=>look.theme==='auto'&&f());
