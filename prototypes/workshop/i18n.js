// Языки интерфейса. Файл языка описывает себя сам в _meta, строки берутся по ключам «раздел.ключ».
// Новый язык, диалект или пасхалка — это новый файл JSON в папке locales. Больше ничего менять не нужно.
// Диалект — файл, у которого baseLanguage не равен code; пасхалка устроена так же.
// Тексты фабрики и задач сюда не попадают: их показываем на том языке, на котором они написаны.
import {look} from './themes.js';
// Сборки у макета нет, поэтому список файлов берём со страницы папки, которую показывает http.server.
const folder=new URL('./locales/',import.meta.url),listing=new DOMParser().parseFromString(await (await fetch(folder)).text(),'text/html');
const files=await Promise.all([...listing.links].map(a=>a.getAttribute('href')).filter(h=>h.endsWith('.json')).map(async h=>(await fetch(new URL(h,folder))).json()));
const BASE='en',tag=x=>{try{return Intl.getCanonicalLocales(x)[0]}catch{return}};
export const LANGS=files.filter(f=>{const m=f._meta;return m&&['code','name','nativeName','baseLanguage','emoji'].every(k=>m[k])&&tag(m.code)===m.code}).sort((a,b)=>a._meta.name.localeCompare(b._meta.name,BASE));
const find=c=>LANGS.find(l=>l._meta.code===c);
/** Выбранный язык, иначе первый подходящий язык браузера, иначе английский. Диалект по браузеру берём только при точном совпадении. */
export const lang=()=>{if(find(look.lang))return look.lang;for(const b of navigator.languages??[navigator.language]){const c=tag(b);if(!c)continue;if(find(c))return c;const p=c.split('-')[0];if(find(p)?._meta.baseLanguage===p)return p}return BASE};
const get=(l,key)=>key.split('.').reduce((o,k)=>o?.[k],l);
// Слова, которые у роботов другие, лежат в разделе robots под теми же ключами.
/** Ищет строку в языке, а если её там нет, в его основном языке. */
const own=(c,key)=>get(find(c),key)??get(find(find(c)?._meta.baseLanguage),key);
/** Строка интерфейса. params.count выбирает форму числа: _one, _few, _many, _other. Чего нет в языке, берём из основного, затем из английского. */
export const ui=(name,params={})=>{const c=lang(),key=look.crew==='robots'&&own(c,'robots.'+name)?'robots.'+name:name;for(const code of new Set([c,find(c)?._meta.baseLanguage,BASE])){const l=find(code);if(!l)continue;
  const s=(params.count!=null?get(l,key+'_'+new Intl.PluralRules(code).select(params.count))??get(l,key+'_other'):undefined)??get(l,key);if(typeof s==='string')return s.replace(/\{\{(\w+)\}\}/g,(_,k)=>tr(params[k]??''))}
 return name};
/** Сообщение логики. Строка — чужой текст, его не трогаем. [ключ, параметры] — наш текст, его переводим при показе. */
export const tr=m=>Array.isArray(m)?ui(...m):String(m??'');
/** Расставляет переводы по разметке страницы. */
export const translatePage=()=>{const d=document;d.documentElement.lang=lang();d.title=ui('app.title');d.querySelectorAll('[data-t]').forEach(e=>e.textContent=ui(e.dataset.t));d.querySelectorAll('[data-label]').forEach(e=>e.setAttribute('aria-label',ui(e.dataset.label)));d.querySelectorAll('[data-count]').forEach(e=>e.textContent=ui('app.slots',{count:+e.dataset.count}))};
