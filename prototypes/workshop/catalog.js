// КАТАЛОГ МОДЕЛЕЙ. Сцена просит роль («верстак», «стена», «судья»), каталог решает, чем её показать.
// Чтобы заменить модель, меняют только паспорт здесь. Логика и сцена не меняются.
//
// Паспорт предмета:   { model, tint, scale, yaw, at:[x,y,z] } | { parts:[…] } | { make }  (make — предмет рисуется кодом)
// У предмета, в котором что-то движется, поле live собирает подвижные части: они лежат в landmarks.js, а стрелки часов в clocks.js.
// У кресла и дивана ещё есть top и back. До высоты top опускается самая низкая точка сидящего гнома, до глубины back достаёт его спина.
// Обивка лежит на высоте .5, а top меньше, потому что гном проминает подушку. Иначе он касается её одной точкой и как будто висит в воздухе.
// Паспорт персонажа:  { model, clips, height или scale, yaw, hide, hat, head, recolor, dye, wear, pelt, moves:{ команда: движение } }
// Движение: имя в файле, { clip, seated, tools, hands, once, after, rate } или список команд, которые сменяют друг друга. Что значат поля, сказано в moves.js.
import {make} from './shapes.js';import './brass.js';import {BEDS,TOP} from './bed.js';import {SOFAS} from './sofa.js';import {BEDDING,TOP as MAT_TOP} from './mat.js';import {LOUNGE} from './lounge.js';import {ROOM} from './room.js';import {WALLWARE} from './wallware.js';import {CLOCKS,HANDS} from './clocks.js';import {LANDMARKS,LIVE} from './landmarks.js';import {shelving} from './shelving.js';import {LIBRARY} from './library.js';import {SAFES,SAFE_LIVE} from './safe.js';import {GATE,GATE_LIVE} from './belt.js';import {ARBITER,GNOME,JUDGE,SCALE,SHELVING} from './moves.js';import {CATBEDS,MATS,TABLEWARE} from './outfits.js';

/** Команды, которые сцена отдаёт гномам: работникам, судье и арбитру. */
export const COMMANDS=['idle','walk','run','carry','hoist','set','grab','back','jump','take','forge','read','inspect','consult','judge','think','call','approve','refuse','cheer','rest','sleep'];
/** Команды, которые сцена отдаёт котятам. */
export const CAT_COMMANDS=['idle','walk','run','jump','leap','inspect','approve','refuse','sleep'];
/** Эти команды гном выполняет и сидя на полу, если ему не хватило верстака. */
export const SEATED=['idle','forge','read','inspect'];
/** Верстаки: для кода, спецификаций, проверки и отгрузки. */
export const BENCHES=['benchCode','benchSpec','benchCheck','benchShip'];
const everyBench=of=>Object.fromEntries(BENCHES.map(role=>[role,of(role)])),everyBed=of=>Object.fromEntries(CATBEDS.map(role=>[role,of(role)])),everyMat=of=>Object.fromEntries(MATS.map(role=>[role,of(role)]));
/** Двое часов висят на дальней стене по обе стороны доски: слева время UTC, справа местное. */
export const CLOCK_PAIR=['clockUtc','clockHere'];
/** Вещи на стенах: лампа на столбе, часы, знамя, чертежи, приборы, инструменты, полка и цветы на подоконнике. */
export const WALLS=['sconce',...CLOCK_PAIR,'banner','posterCube','posterShip','gauges','rack','shelf','pots'];
/** Что висит на глухих кусках каждой стены, считая от середины. На дальней стене счёт идёт после часов. */
export const DECOR={back:['gauges','posterShip','banner','rack'],left:['banner','shelf','posterCube','gauges','banner'],right:['posterShip','shelf','banner','rack','posterCube'],front:['banner','rack','posterShip','gauges','shelf']};
/** Роли предметов, из которых собран цех. */
// top: высота поверхности, на которой сидят или лежат; back: где начинается спинка, если смотреть от середины.
export const PROPS=['floor','wall','window','doorway',...BENCHES,...Object.values(TABLEWARE).flat(),'scrolls','bookcase','chest','shelving','safe','vault','gate','machine',...WALLS,'seat','judgeseat','arbiterseat','couch','lowtable','lamp','rug','waitrug',...MATS,'matstack',...CATBEDS,'bell','plant'];
/** Персонажи цеха по видам. Их несколько в каждом виде, чтобы их можно было отличить друг от друга. Судей в цехе бывает до пяти, а арбитров до трёх. */
const many=(kind,letters)=>[...letters].map(l=>kind+l),WORKERS=many('worker','ABCDEFGHIJ'),JUDGES=many('judge','ABCDE'),ARBITERS=many('arbiter','ABC');
export const CATS=['catM','catN','catO','cat','catB','catE','catC','catF','catD','catG','catH','catI','catJ','catK','catL'];
export const CAST={worker:WORKERS,judge:JUDGES,arbiter:ARBITERS,cat:CATS};
/** Одинаковые паспорта всем персонажам одного вида. of(i) отдаёт паспорт персонажа с номером i. */
const each=(names,of)=>Object.fromEntries(names.map((name,i)=>[name,of(i)]));
// Окрасы скачанного котёнка: шерсть, полоски и пятна. Они нужны наборам kaykit и blocks. Первый котёнок рыжий, как в исходной модели.
const coats={catB:{base:'#b0aba4',stripe:'#5f5a56'},catC:{base:'#2a2829',stripe:'#1b1a1b'},catD:{base:'#f7f1e6',stripe:'#e9dfcd'},catE:{base:'#f7f1e6',stripe:'#f7f1e6',spots:['#2a2829']},
 catF:{base:'#8a6242',stripe:'#44291a'},catG:{base:'#f7f1e6',stripe:'#f7f1e6',spots:['#2a2829','#ee9a48']},catH:{base:'#878a90',stripe:'#7e8187'},
 catI:{base:'#f0d9b0',stripe:'#cfa468'},catJ:{base:'#ee9a48',stripe:'#d9742c',spots:['#f7f1e6']},catK:{base:'#f7f1e6',stripe:'#f7f1e6',spots:['#8b8d93']},catL:{base:'#2a2829',stripe:'#1b1a1b',spots:['#f7f1e6']},catM:{base:'#f7f1e6',stripe:'#f7f1e6',spots:['#332c2a']},catN:{base:'#f7f1e6',stripe:'#f7f1e6',spots:['#85807e','#d9a374']},catO:{base:'#a0968a',stripe:'#3b3432'}};

// У человечков KayKit своих движений мало, поэтому часть команд показана ближайшим похожим.
const low=(clip,o)=>({clip,seated:'Sit_Floor_Idle',...o}),human={idle:low('Idle'),walk:'Walking_A',run:{clip:'Walking_A',rate:1.8},carry:'Walking_A',hoist:'Walking_A',set:'Interact',grab:'Interact',back:{clip:'Walking_A',rate:-1},jump:'Idle',take:'Interact',forge:low('1H_Melee_Attack_Chop',{tools:['hammer']}),read:low('Use_Item'),inspect:low('Interact'),consult:'Use_Item',judge:'Spellcasting',think:'Idle',call:'Cheer',approve:'Cheer',refuse:{clip:'Hit_A',once:true},cheer:'Cheer',rest:'Sit_Floor_Idle',sleep:'Lie_Idle'};
// Котёнок в прыжке сам отрывается от земли. from: с какой секунды начинать движение, а rate подгоняет его полёт под LEAP: jump короткий, а leap несёт котёнка через ленту.
const cat={idle:'idle',walk:'walk',run:'run',jump:{clip:'jump',once:true,from:.2,rate:1.09},leap:{clip:'jump',once:true,from:.27,rate:.79},inspect:'idle_alt',approve:'jump',refuse:{clip:'hit',once:true},sleep:'sleep'};
/** Свой котёнок спит клубком. Верх лежанки проходит через начало его модели, поэтому мерить позу не нужно: усы и кончики шерсти уходят ниже и сбили бы мерку. */
const kitten={...cat,sleep:{clip:'sleep',lies:{low:0,mid:0}}};
const barbarian=hat=>({model:'barbarian',height:1.7,hide:/Hat|Cape/,hat,moves:human});
// У персонажей KayKit один скелет, поэтому движения лежат в одном файле, а остальные берут их оттуда.
const rogue=hat=>({model:'rogue',clips:'barbarian',height:1.62,hide:/Cape/,hat,moves:human});

/** Особые места мастерской вместе с их подвижными частями. */
const PLACES={...LANDMARKS,...LIBRARY,shelving,...SAFES,gate:GATE},MOVING={...LIVE,...SAFE_LIVE,gate:GATE_LIVE},landmark=role=>({make:PLACES[role],...MOVING[role]&&{live:MOVING[role]}}),same=(...roles)=>Object.fromEntries(roles.map(role=>[role,landmark(role)]));
/** Цвета колпаков у работников наборов kaykit и blocks. */
const HATS=['#d8452e','#2f8f6b','#2f6fb0','#e0a52b','#7a4fa8','#d95d8b','#5f9a3a','#3fa7b5','#b5652f','#4a4fb0'];
const kaykit={lift:.055,actors:{...each(WORKERS,i=>(i%2?rogue:barbarian)(HATS[i])),
  ...each(JUDGES,()=>({model:'mage',clips:'barbarian',height:1.75,moves:human})),...each(ARBITERS,()=>({model:'knight',clips:'barbarian',height:1.75,moves:human})),cat:{model:'cat',height:.8,moves:cat},...Object.fromEntries(Object.entries(coats).map(([k,coat])=>[k,{model:'cat',height:.8,moves:cat,coat}]))},
 props:{floor:{model:'floor_wood_large_dark'},wall:{model:'wall'},window:{model:'wall_window_open'},doorway:{model:'wall_doorway'},...everyBench(()=>({model:'table_medium',scale:.85})),
  desklamp:{model:'candle_triple',scale:.6},lantern:{model:'candle_triple',scale:.45},solder:{make:make.anvil},screen:{model:'book_set',scale:.9},flask:{model:'bottle_A_green',scale:.45},tools:{model:'keyring',scale:.7,at:[0,.02,0]},pens:{model:'book_single',scale:.9},spares:{model:'crates_stacked',scale:.12},mug:{model:'barrel_large',scale:.09},
  scrolls:{model:'barrel_large',scale:.6},chest:{model:'chest_gold',scale:.9},...same('bookcase','shelving','safe','vault','gate'),machine:{model:'keg_decorated',scale:.8},sconce:{model:'torch_mounted',at:[0,2.5,.5]},...Object.fromEntries([...CLOCK_PAIR,'banner','posterCube','posterShip','gauges','rack','shelf'].map(role=>[role,{model:'banner_red'}])),pots:{parts:[]},
  seat:{top:.42,back:-.3,model:'armchair_pillows'},judgeseat:{top:.42,back:-.3,model:'armchair_pillows',tint:'#8a5560'},arbiterseat:{top:.42,back:-.3,model:'armchair_pillows',tint:'#5a78b0'},...everyMat(()=>({top:.07,model:'rug_rectangle_A',scale:.52,yaw:Math.PI/2,at:[0,0,-.3],tint:'#8a5a78'})),matstack:{model:'crates_stacked',scale:.5},couch:{top:.42,back:-.3,model:'couch_pillows'},lowtable:{model:'table_low',scale:.55},lamp:{model:'lamp_standing'},rug:{model:'rug_rectangle_A',scale:1.5,tint:'#8a5a78'},waitrug:{model:'rug_oval_A',scale:1.8,tint:'#b0787c'},
  ...everyBed(()=>({top:.22,make:make.catbed})),bell:{make:make.bell},plant:{model:'cactus_medium_A'}}};

// Набор по рисункам Gnomish Factory: гномы, котята, верстаки, мебель для отдыха, лежанки и кубы свои, а остальное от KayKit.
/** Гномы, их причёски, гардероб и котёнок лежат отдельными файлами в папке gnomes, их собирает tools/gnomes/build.mjs. */
export const GNOME_FILES=['boy','girl','blonde','brunette','elder','sage','jolly','hairdos','wardrobe','kitten'];
/** Окрасы котят мастерской. Что значат поля, сказано в coat.js. Котята любят свободу, поэтому вещей у них нет. */
export const PELTS={cat:{base:'#ee9a48',stripe:'#c2591a',white:.38,eyes:'green'},catB:{base:'#a9a6a4',stripe:'#4b484b',white:.28,eyes:'lime'},catC:{base:'#322f37',skin:'#8a5a5c',eyes:'amber'},catD:{base:'#f7f1e6',eyes:'blue'},catE:{base:'#f7f1e6',patches:['#322f34'],eyes:'amber'},catF:{base:'#9c6f48',stripe:'#3f2718',skin:'#c0705c',eyes:'lime'},
 catG:{base:'#f7f1e6',patches:['#ec8f3a','#332f30'],eyes:'copper'},catH:{base:'#7f8590',skin:'#a86f74',eyes:'copper'},catI:{base:'#f1dfc4',points:'#4a3028',skin:'#a8605c',eyes:'blue'},catJ:{base:'#3a2c2a',patches:['#c96a2c','#eba65c'],white:.26,eyes:'green'},catK:{base:'#f7f1e6',patches:['#8d9099','#8d9099'],eyes:'grey'},catL:{base:'#34313b',white:.52,eyes:'lime'},
 catM:{base:'#f7f1e6',pied:'#2a2425',eyes:'yellow'},catN:{base:'#f7f1e6',calico:['#736e70','#dba271'],skin:'#d08a7e',eyes:'green'},catO:{base:'#6c6966',curl:['#231d1c','#e6e0d7','#ab8d69'],skin:'#e6c6c4',nose:'#a8655a',eyes:'olive'}};
/** Роли. Любая модель может быть в любой роли: роль даёт гному вещи и движения, а лицо, волосы, причёска, очки и ботинки остаются свои. Работник всегда в фартуке с нагрудником, чтобы не испачкаться, а жилета у него не бывает. Судью выдают бордовый жилет, мерные инструменты и планшет, арбитра синий жилет и тубус со свитками. */
export const ROLES={worker:{moves:GNOME,wear:{back:'off'}},judge:{moves:JUDGE,wear:{shirt:'vest',apron:'measure',back:'off'}},arbiter:{moves:ARBITER,wear:{shirt:'navy',apron:'off',back:'tube'}}};
/** Наряд гнома с рисунка, когда он работник. */
const OWN={boy:{hair:'flame',goggles:'eyes',glass:'clear',iris:'teal',shirt:'linen',apron:'medal',gloves:'strap',boots:'brass'},girl:{hair:'high',goggles:'head',glass:'blue',iris:'hazel',shirt:'linen',apron:'gear',gloves:'bands',boots:'brass'},blonde:{hair:'loose',goggles:'off',glass:'blue',iris:'green',shirt:'work',apron:'trim',gloves:'strap',boots:'leather'},brunette:{hair:'low',goggles:'off',glass:'yellow',iris:'brown',shirt:'rib',apron:'pocket',gloves:'strap',boots:'fur'},elder:{hair:'tousled',goggles:'eyes',glass:'violet',iris:'blue',shirt:'wrap',apron:'pocket',gloves:'strap',boots:'leather'},
 sage:{hair:'swept',goggles:'eyes',glass:'blue',iris:'blue',shirt:'linen',apron:'valve',gloves:'bands',boots:'plated'},jolly:{hair:'wave',goggles:'head',glass:'blue',iris:'blue',shirt:'linen',apron:'trim',gloves:'strap',boots:'brass'}};
/** Во что одет гном модели model в роли role. Вещи роли важнее своих. */
export const outfit=(role,model,wear)=>({...OWN[model],...wear,...ROLES[role].wear});
// dye перекрашивает волосы, wear меняет причёску, вещи, цвет стёкол и цвет глаз (выбор перечислен в dress.js). Без них гном остаётся таким, как на рисунке.
const gnome=role=>(model,dye,wear)=>({model,scale:SCALE,dye,moves:ROLES[role].moves,wear:outfit(role,model,wear)}),worker=gnome('worker'),judge=gnome('judge'),arbiter=gnome('arbiter');
const brass={own:true,parcel:make.cube,
 actors:{workerA:worker('boy'),workerB:worker('girl'),workerC:worker('jolly'),workerD:worker('blonde'),workerE:worker('brunette'),
  workerF:worker('elder','#2c9c74',{hair:'topknot',goggles:'head',glass:'green',iris:'green',boots:'rubber'}),workerG:worker('boy','#d0321f',{hair:'crop',goggles:'off',iris:'blue',shirt:'work',apron:'valve',boots:'leather'}),workerH:worker('girl','#e06a1c',{hair:'braids',goggles:'head',glass:'yellow',iris:'green',shirt:'plaid',apron:'denim',gloves:'bands',boots:'rubber'}),workerI:worker('sage','#a8602c',{hair:'tousled',goggles:'head',glass:'clear',iris:'hazel',shirt:'knit',apron:'medal',boots:'fur'}),workerJ:worker('jolly','#c9601c',{hair:'flame',goggles:'eyes',glass:'yellow',iris:'amber',shirt:'plaid',apron:'gear',gloves:'bands',boots:'leather'}),
  judgeA:judge('sage'),judgeB:judge('girl','#33303a',{hair:'bun',glass:'yellow',iris:'brown',gloves:'strap',boots:'leather'}),judgeC:judge('elder','#c9ced8',{hair:'swept',goggles:'head',glass:'yellow',iris:'brown',gloves:'bands',boots:'fur'}),judgeD:judge('boy','#0fa38a',{hair:'topknot',glass:'green',iris:'amber',gloves:'bands',boots:'fur'}),judgeE:judge('jolly','#6b3d22',{hair:'tousled',goggles:'off',iris:'green',gloves:'bands',boots:'leather'}),
  arbiterA:arbiter('elder'),arbiterB:arbiter('girl','#12a0c4',{hair:'bob',goggles:'eyes',iris:'grey',gloves:'strap',boots:'plated'}),arbiterC:arbiter('jolly','#c4c7d0',{hair:'swept',glass:'violet',iris:'grey',boots:'plated'}),
  ...Object.fromEntries(CATS.map(k=>[k,{model:'kitten',scale:SCALE,moves:kitten,pelt:PELTS[k]}]))},
 props:{...kaykit.props,...Object.fromEntries(Object.entries({...ROOM,...WALLWARE}).map(([role,make])=>[role,{make}])),...everyBench(role=>({make:make[role]})),...everyBed(role=>({top:TOP,make:BEDS[role]})),...Object.fromEntries(Object.values(TABLEWARE).flat().map(role=>[role,{make:make[role]}])),...same(...Object.keys(PLACES)),...Object.fromEntries(CLOCK_PAIR.map(role=>[role,{make:CLOCKS[role],live:HANDS[role]}])),...Object.fromEntries(Object.entries(SOFAS).map(([role,make])=>[role,{top:.42,back:-.3,make}])),...everyMat(role=>({top:MAT_TOP,make:BEDDING[role]})),matstack:{make:BEDDING.matstack},...Object.fromEntries(Object.entries(LOUNGE).map(([role,make])=>[role,{make}]))}};

// Третий набор нарочно не похож на первый: он показывает, что цех работает с любыми моделями.
const box=(w,h,d,c)=>({make:()=>make.box(w,h,d,c)}),pawn=(c,height)=>({make:()=>make.pawn(c),height});
const blocks={actors:{...each(WORKERS,i=>pawn(HATS[i],1.6)),...each(JUDGES,()=>pawn('#7a4fc0',1.9)),...each(ARBITERS,()=>pawn('#3fa7b5',1.9)),cat:pawn('#ff9b45',.7),...Object.fromEntries(Object.entries(coats).map(([k,c])=>[k,pawn(c.base,.7)]))},
 props:{floor:{parts:[{...box(3.96,.1,3.96,'#8d7b6a'),at:[0,-.1,0]}]},wall:box(4,4,.6,'#5d5470'),window:box(4,3,.6,'#7f76a0'),...everyBench(()=>box(1.7,.85,1.5,'#b98d5f')),desklamp:box(.15,.6,.15,'#ffd88a'),lantern:box(.15,.3,.15,'#ffb84d'),solder:box(.3,.6,.25,'#555b66'),screen:box(.4,.45,.3,'#4f8fb0'),flask:box(.14,.28,.14,'#8f68e6'),tools:box(.15,.3,.15,'#e8c14a'),pens:box(.15,.25,.15,'#eee3c8'),spares:box(.2,.1,.2,'#aab3c4'),mug:box(.12,.12,.12,'#b8683a'),doorway:box(4,1,.6,'#c98b5a'),
  couch:{top:.5,...box(2.8,.5,1.2,'#8b3f5c')},lowtable:box(1.3,.4,.8,'#b98d5f'),lamp:box(.3,1.6,.3,'#ffd88a'),waitrug:box(4,.16,3,'#a05a3a'),scrolls:box(.7,1,.7,'#80552f'),chest:box(1.6,.7,1,'#a87a48'),shelving:{parts:SHELVING.shelves.map(y=>({...box(SHELVING.w,.1,SHELVING.d,'#e8b93a'),at:[0,y-.1,0]}))},bookcase:box(1.4,1.35,.44,'#74452a'),...same('safe','vault','gate'),machine:box(2.2,1.6,1.2,'#80552f'),sconce:{parts:[{...box(.2,.6,.2,'#ff9a3c'),at:[0,2.2,.4]}]},...Object.fromEntries([...CLOCK_PAIR,'banner','posterCube','posterShip','gauges','rack','shelf'].map((role,i)=>[role,{parts:[{...box(1.2,[1.2,1.2,2,1.2,1.2,1.2,1.4,.4][i],.1,['#27507f','#f0dfb8','#c23b3b','#3f7fae','#3f7fae','#7a8a5a','#a8703a','#b98d5f'][i]),at:[0,1.4,.36]}]}])),pots:{parts:[]},seat:{top:.5,...box(1.4,.5,1.2,'#8b3f5c')},judgeseat:{top:.5,...box(1.4,.5,1.2,'#5c2f7a')},arbiterseat:{top:.5,...box(1.4,.5,1.2,'#27507f')},...everyMat(()=>({top:.2,...box(1,.2,2.1,'#3f7f8b')})),matstack:box(1.1,.9,.8,'#3f7f8b'),rug:box(3.6,.16,2.4,'#8b3f5c'),...everyBed(()=>({top:.2,...box(1.3,.2,1.3,'#6c8fb8')})),bell:box(.4,1.7,.4,'#e8b93a'),plant:box(.5,1.1,.5,'#5f9a55')}};

export const SETS={brass,kaykit,blocks};
/** Проверка полноты набора: такая же станет тестом в настоящем проекте. */
export const gaps=(set,clips)=>[...PROPS.filter(r=>!set.props[r]).map(r=>'нет предмета '+r),...Object.entries(set.actors).flatMap(([r,a])=>{if(a.make)return [];const have=clips(a.clips||a.model)||[],isCat=CATS.includes(r);
 return (isCat?CAT_COMMANDS:COMMANDS).flatMap(c=>[a.moves[c]].flat().flatMap(m=>{const d=typeof m==='string'&&a.moves[m]?.clip?a.moves[m]:m,{clip,seated}=typeof d==='string'?{clip:d}:d||{};return [clip,!isCat&&SEATED.includes(c)?seated:clip].filter(n=>!have.includes(n))})).map(n=>`${r}: нет движения ${n}`)})];
