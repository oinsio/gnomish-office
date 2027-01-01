// Движения гномов: что они умеют, какой у движения предмет в руках и как сложены ладони. Сами движения описаны в tools/gnomes/acts.mjs.

/** Во сколько раз гном в цехе меньше, чем при лепке. Размер у всех один, поэтому инструмент попадает точно в куб. */
export const SCALE=.8;
/** Рабочее место в мерках цеха: высота столешницы и пола под кубом, размер куба и сколько от гнома до его середины. back: насколько гном отступает от куба, чтобы его рассмотреть. guest: сколько до куба от судьи или арбитра. */
export const PLACE={top:.86,floor:.06,cube:.5,reach:.84,back:{read:.26,inspect:.24},guest:1.2};
/** Как гном ставит куб на стол: сколько секунд длится движение и на какой куб уже стоит. Берёт куб он тем же движением наоборот. */
export const SET={long:1,free:.55};
/** Цвета, которыми светятся кубы задач: голубой, розовый, зелёный, синий, золотой и фиолетовый. Они достаются задачам по кругу, поэтому похожие цвета не стоят рядом, и последний не похож на первый.
    Оранжевого и красного здесь нет: оранжевым отмечены задачи, которые ждут ответа, а красный читается как ошибка. */
export const CUBE_COLORS=['#1fc4ff','#ff4fa3','#3fdc55','#4d7dff','#ffc933','#a45cff'];
/** Витрина готовых задач: ширина и глубина, во сколько раз куб в ней меньше обычного и шесть мест, [x, y, z] от середины. */
export const SHOWCASE={w:1.8,d:1.08,size:.76,slots:[[-.54,.5,.25],[0,.5,.25],[.54,.5,.25],[-.54,.86,-.24],[0,.86,-.24],[.54,.86,-.24]]};
/** Стеллаж готовых задач: ширина, глубина, высота трёх полок и девять мест, [x, y, z] от середины. Первые кубы встают на среднюю полку, потому что её видно лучше всего. */
const SHELVES=[.46,1.18,1.9];
export const SHELVING={w:2.44,d:.74,shelves:SHELVES,slots:[1,2,0].flatMap(i=>[-.7,0,.7].map(x=>[x,SHELVES[i],0]))};
/** Лента, по которой кубы едут от этапа к этапу. Она идёт на высоте верстака за спинами гномов. half: половина ширины, back: сколько от середины верстака до середины ленты, чтобы гном между ними свободно развернулся с кубом, stand: как далеко от середины ленты стоит гном, который снимает куб.
    bend: радиус поворота, over: высота горки, под которой ходят между рядами, speed: скорость в мерках цеха за секунду, gap: самое малое расстояние между серединами соседних кубов. Остальные размеры объяснены в track.js. */
export const BELT={half:.42,back:3.75,stand:.92,bend:.8,low:PLACE.top,over:2.46,flat:.7,free:1,foot:.1,soft:.07,speed:1.8,gap:.76};
/** Когда арка включает луч: за сколько до неё и сколько после неё он ещё светит на куб. */
export const SCAN={before:1.2,after:.3};
/** Как прыгает котёнок. ready: сколько секунд приседает, fly: сколько летит, rise: на сколько поднимается сверх того, что уже есть в самом движении. up это прыжок на верстак или на лежанку, over это прыжок через ленту.
    lazy: на сколько длиннее обход, который он предпочтёт прыжку, а cube, gate и stop говорят, как близко к середине куба, арки и места, где снимают кубы, прыгать нельзя. */
export const LEAP={up:{ready:.16,fly:.45,rise:.12},over:{ready:.16,fly:.62,rise:1.05},lazy:1.2,cube:.62,gate:1.05,stop:.75};
/** Сколько секунд гном своего этапа ждёт у верстака следующий куб, прежде чем уйдёт. */
export const STAY=14;
/** Через сколько секунд после того, как у фабрики изменилось число свободных мест, входит или уходит лишний гном и сколько ждёт следующий. Короткий перерыв между двумя задачами никого не гоняет. */
export const SHIFT={after:6,next:1.5};
/** Сколько секунд гном приседает перед прыжком, сколько летит и сколько распрямляется после приземления. rise: высота дуги. */
export const JUMP={ready:.22,fly:.45,land:.36,rise:.55};
/** С какой скоростью гном и котёнок идут по цеху, в мерках цеха за секунду. */
export const SPEED={walk:2.8,carry:2.4,hoist:2.4,run:4.8,back:1,cat:5};

/** Свиток: половина ширины развёрнутого листа, длина валика, толщина свёрнутого и место на коленях. */
const ease=(a,b,u)=>{const t=Math.max(0,Math.min(1,(u-a)/(b-a)));return t*t*(3-2*t)};
export const SCROLL={half:.27,tall:.5,thick:.05,lap:[0,.205,.47],
 /** Насколько свиток развёрнут в доле u движения: 0 — свёрнут, 1 — раскрыт. */
 parted:u=>ease(.07,.2,u)*(1-ease(.82,.94,u))};

// clip — имя движения в файле. tools — предметы в руках. hands — ладони, левая и правая: fist (кулак), open (раскрыта), thumb (большой палец вверх), write (держит тремя пальцами, как ручку), turn (держит отвёртку).
// seated — это же движение для гнома, который сидит на полу у куба. seatedTools — предметы сидящего на полу, если они другие. holds — в руках куб. shut — глаза закрыты. grin — гном радуется: у того, что с синей бородой, рот приоткрыт в улыбке. after — предмет появляется, когда прошла эта доля движения. bare — гном снял то, что висит за спиной. rate — во сколько раз быстрее показывать движение.
const own=(clip,o)=>({clip,hands:['fist','fist'],...o}),work=(clip,o)=>own(clip,{seated:clip+'_Floor',...o});
/** Отдых гнома в секундах: сколько он сидит без работы, прежде чем пойдёт спать, на сколько это время может вырасти и сколько он сидит на курпешке, прежде чем ляжет и прежде чем встанет. */
export const NAP={after:45,spread:40,lie:1.1,wake:1};
export const GNOME={
 idle:work('Idle'),walk:own('Walking_A',{rate:1.4}),run:own('Running_A',{rate:1.15}),carry:own('Carry',{rate:1.2,hands:['open','open'],holds:true}),hoist:own('Hoist',{rate:1.2,hands:['open','open'],holds:true}),back:own('Walking_A',{rate:-1}),
 set:own('Set',{once:true,hands:['open','open']}),grab:own('Grab',{once:true,hands:['open','open']}),jump:own('Jump',{once:true}),
 take:own('Take',{tools:['card'],after:.46}),hammer:work('Hammer',{tools:['mallet'],hands:['open','fist']}),screw:work('Screw',{tools:['screwdriver'],hands:['open','turn']}),solder:work('Solder',{tools:['welder'],hands:['open','write']}),
 read:work('Read',{tools:['sheet']}),inspect:work('Inspect',{tools:['loupe']}),consult:own('Consult',{tools:['scrollOpen']}),judge:own('Judge',{tools:['clipboard','pencil'],hands:['fist','write']}),
 think:own('Think'),call:own('Call',{hands:['fist','open'],grin:true}),approve:own('Approve',{hands:['fist','thumb'],grin:true}),refuse:own('Refuse',{hands:['open','open']}),cheer:own('Cheer',{hands:['open','open'],grin:true}),rest:own('Rest',{hands:['open','open']}),sleep:own('Sleep',{hands:['open','open'],shut:true,lies:{low:0,mid:0}}),
 // Кузнечная работа одна, а инструменты меняются: немного молотком, потом отвёрткой, потом паяльником.
 forge:['hammer','screw','solder']};
/** Дополняет движения гнома: change(команда, движение) говорит, что меняется. Списки команд остаются как есть, потому что меняются сами команды. */
const also=(move,tool)=>({...move,tools:[...move.tools??[],tool]}),altered=change=>Object.fromEntries(Object.entries(GNOME).map(([cmd,move])=>[cmd,Array.isArray(move)?move:change(cmd,move)]));
/** Движения судьи. Он носит с собой планшет со списком: проверяет по нему работу, сидя держит его на коленях, а в остальное время затыкает сзади за ремень. Спит судья без планшета. */
export const JUDGE=altered((cmd,move)=>['judge','sleep'].includes(cmd)?move:also(move,cmd==='rest'?'boardLap':'boardTucked'));
/** Движения арбитра. Он держит свиток в руке, перед решением разворачивает, а когда руки заняты, убирает в тубус. Сидя он снимает тубус и держит свиток на коленях. */
const HOLDS_SCROLL={idle:'Keep',walk:'Walking_A',run:'Running_A'};
export const ARBITER=altered((cmd,move)=>HOLDS_SCROLL[cmd]?{...also(move,'scroll'),clip:HOLDS_SCROLL[cmd],seatedTools:['scrollLap']}:cmd==='rest'?{...also(move,'scrollLap'),bare:true}:cmd==='sleep'?{...move,bare:true}:move);
