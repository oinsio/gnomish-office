// Запускает страницу только со свежими файлами.
// Простой сервер не говорит браузеру, сколько хранить файлы. Поэтому после правки Chrome брал часть файлов из своего кэша и смешивал старые с новыми, и цех не открывался.
// Здесь каждый файл сначала сверяется с сервером. Если он не менялся, браузер берёт его из кэша, поэтому запуск почти не замедляется.
// Сам этот файл сверяет страница, которая его подключает. Иначе старый fresh.js из кэша не узнал бы о новых способах подключать файлы.
{
 const {open}=document.currentScript.dataset,plain=window.fetch;
 // Модели и переводы страница загружает сама, и они тоже сверяются.
 window.fetch=(what,how)=>plain(what,{cache:'no-cache',...how});
 const inside=(code,from)=>[...code.matchAll(/(?:from *|import\()'(\.\/[^']+)'/g)].map(m=>new URL(m[1],from).href);
 /** Сверяет файлы и всё, что они подключают. */
 const refresh=async files=>{const seen=new Set();for(let wave=files.map(f=>new URL(f,document.baseURI).href);wave.length;){wave.forEach(f=>seen.add(f));const found=await Promise.all(wave.map(async f=>inside(await (await fetch(f)).text(),f)));wave=[...new Set(found.flat())].filter(f=>!seen.has(f))}};
 const script=src=>new Promise((done,fail)=>document.head.append(Object.assign(document.createElement('script'),{src,onload:done,onerror:()=>fail(new Error('нет файла '+src))})));
 // Переводы к этому времени могли не загрузиться, поэтому сообщение написано прямо здесь.
 Promise.all([refresh(['assets.js']).then(()=>script('assets.js')),refresh([open])]).then(()=>import(new URL(open,document.baseURI))).catch(e=>{console.error(e);document.querySelector('[data-loading]').textContent='Страница не открылась: '+e.message});
}
