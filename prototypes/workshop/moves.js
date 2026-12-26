// Движения гномов: что они умеют, какой у движения предмет в руках и как сложены ладони. Сами движения описаны в tools/gnomes/acts.mjs.

/** Во сколько раз гном в цехе меньше, чем при лепке. Размер у всех один, поэтому инструмент попадает точно в куб. */
export const SCALE=.8;
/** Рабочее место в мерках цеха: высота столешницы и пола под кубом, размер куба и сколько от гнома до его середины. */
export const PLACE={top:.86,floor:.06,cube:.5,reach:.84};
/** Цвета, которыми светятся кубы задач: голубой, розовый, зелёный, синий, золотой и фиолетовый. Они достаются задачам по кругу, поэтому похожие цвета не стоят рядом, и последний не похож на первый.
    Оранжевого и красного здесь нет: оранжевым отмечены задачи, которые ждут ответа, а красный читается как ошибка. */
export const CUBE_COLORS=['#1fc4ff','#ff4fa3','#3fdc55','#4d7dff','#ffc933','#a45cff'];
/** Сколько секунд гном приседает перед прыжком, сколько летит и сколько распрямляется после приземления. */
/** Витрина готовых задач: ширина и глубина, во сколько раз куб в ней меньше обычного и шесть мест, [x, y, z] от середины. */
export const SHOWCASE={w:1.8,d:1.08,size:.76,slots:[[-.54,.5,.25],[0,.5,.25],[.54,.5,.25],[-.54,.86,-.24],[0,.86,-.24],[.54,.86,-.24]]};
export const JUMP={ready:.22,fly:.45,land:.36};
/** С какой скоростью гном идёт по цеху, в мерках цеха за секунду. */
export const SPEED={walk:2.8,carry:2.4,run:4.8};

// clip — имя движения в файле. tools — предметы в руках. hands — ладони, левая и правая: fist (кулак), open (раскрыта), thumb (большой палец вверх), write (держит тремя пальцами, как ручку), turn (держит отвёртку).
// seated — это же движение для гнома, который сидит на полу у куба. holds — в руках куб. shut — глаза закрыты. after — предмет появляется, когда прошла эта доля движения. rate — во сколько раз быстрее показывать движение.
const own=(clip,o)=>({clip,hands:['fist','fist'],...o}),work=(clip,o)=>own(clip,{seated:clip+'_Floor',...o});
/** Отдых гнома в секундах: сколько он сидит без работы, прежде чем пойдёт спать, на сколько это время может вырасти и сколько он сидит на курпешке, прежде чем ляжет и прежде чем встанет. */
export const NAP={after:45,spread:40,lie:1.1,wake:1};
export const GNOME={
 idle:work('Idle'),walk:own('Walking_A',{rate:1.4}),run:own('Running_A',{rate:1.15}),carry:own('Carry',{rate:1.2,hands:['open','open'],holds:true}),jump:own('Jump',{once:true}),
 take:own('Take',{tools:['card'],after:.46}),hammer:work('Hammer',{tools:['mallet'],hands:['open','fist']}),screw:work('Screw',{tools:['screwdriver'],hands:['open','turn']}),solder:work('Solder',{tools:['welder'],hands:['open','write']}),
 read:work('Read',{tools:['sheet']}),inspect:work('Inspect',{tools:['loupe']}),judge:own('Judge',{tools:['clipboard','pencil'],hands:['fist','write']}),
 think:own('Think'),call:own('Call',{hands:['fist','open']}),approve:own('Approve',{hands:['fist','thumb']}),refuse:own('Refuse',{hands:['open','open']}),cheer:own('Cheer',{hands:['open','open']}),rest:own('Rest',{hands:['open','open']}),sleep:own('Sleep',{hands:['open','open'],shut:true,lies:{low:0,mid:0}}),
 // Кузнечная работа одна, а инструменты меняются: немного молотком, потом отвёрткой, потом паяльником.
 forge:['hammer','screw','solder']};
