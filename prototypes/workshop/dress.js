// Одевает гнома: берёт вещи из gnomes/wardrobe.glb и крепит их к его скелету.
// Вещи, цвет стёкол и цвет глаз можно менять в любой момент, даже во время движения.

/** Цвета стёкол и то, как они окрашивают глаз за собой. */
const GLASS={clear:'#a9d3e2',blue:'#2fa9cc',green:'#58c050',violet:'#8f68e6',yellow:'#f4b636',red:'#ea5c44'};
/** Из чего можно выбрать. goggles — где сидят очки, glass — цвет стёкол, iris — цвет глаз, back — что висит за спиной, off — снять. */
export const WARDROBE={goggles:['eyes','head','off'],glass:Object.keys(GLASS),iris:['teal','blue','violet','green','hazel','amber','brown','grey','mist'],shirt:['linen','wrap','plaid','work','knit','vest','navy'],apron:['medal','gear','pocket','denim','short','measure','valve','trim','off'],back:['tube','off'],gloves:['strap','bands'],boots:['brass','leather','fur','rubber','plated']};
/** На чью фигуру сшита одежда гнома. Туловище у седого гнома такое же, как у деда, у гнома с синей бородой такое же, как у зелёного, а у золотистой гномки такое же, как у розовой, поэтому своя у них только посадка очков. */
export const FIGURE={sage:'elder',jolly:'boy',blonde:'girl'};
/** Где какой глаз и какое стекло на общих картинках. shut — закрытый глаз. Стёкла в верхнем ряду надеты на глаза, в нижнем подняты на лоб. */
export const EYE_SHEET={cols:5,rows:2,cells:[...WARDROBE.iris,'shut']},GLASS_SHEET={cols:WARDROBE.glass.length,rows:2,cells:['eyes','head'].flatMap(p=>WARDROBE.glass.map(g=>`${p} ${g}`))};

/** Какие сетки гардероба нужны гному kind в наряде outfit. */
const chosen=(kind,{goggles,boots,apron,shirt,gloves,back})=>new RegExp(`^(Goggles-${goggles}-${kind}(-eye|-glass)?|Boots-${boots}|(Apron-${apron}|Back-${back}|Gloves-${gloves}|Shirt-${shirt})-${FIGURE[kind]??kind})$`);
/** Видна ли при этой посадке очков сетка самого гнома. Имя волос перечисляет посадки, для которых они причёсаны; глаза, рот и ладони включает движение. */
const shown=(name,goggles)=>{const [part,...when]=name.split('-');return part==='Gnome_Hair'?!when.length||when.includes(goggles):!/^Gnome_(Hand|Eyes|Lashes|Lids|Mouth)$/.test(part)};

/** Складывает ладони гнома: левую и правую. */
export const fold=(body,[l,r])=>body.traverse(m=>{const [part,pose,side]=m.name.split('-');if(part==='Gnome_Hand')m.visible=pose===(side==='l'?l:r)});

/** Рисунки глаза за стеклом: открытый и закрытый. */
const behindGlass=new WeakMap();
/** Выражение лица. shut — глаза закрыты: если очки надеты, меняется рисунок за стеклом, а веки самого гнома не видны. calm — рот закрыт у гнома, который умеет смеяться. */
export const setFace=(body,{shut=false,calm=false})=>{const covered=body.userData.goggles==='eyes';body.traverse(m=>{if(m.name==='Gnome_Mouth')m.visible=calm;if(/^Gnome_(Eyes|Lashes|Lids)$/.test(m.name))m.visible=!covered&&(m.name==='Gnome_Lids')===shut;const eye=behindGlass.get(m);if(eye)m.material=shut?eye.shut:eye.open})};

/** Снимает со спины то, что на ней висит, или вешает обратно. С тубусом за спиной в кресло не сесть. */
export const setBack=(body,bare=false)=>body.traverse(m=>{if(/^Back-/.test(m.name))m.visible=!bare});

/** Показывает на материале один рисунок с общей картинки. color — чем окрашен глаз за стеклом: он лежит в тени оправы, а блестит вместо него стекло. */
const cells=new Map(),pick=(m,{cols,rows,cells:names},cell,color)=>{const key=m.uuid+cell+color;if(cells.has(key))return cells.get(key);const r=m.clone(),n=names.indexOf(cell);r.map=m.map.clone();r.map.repeat.set(1/cols,1/rows);r.map.offset.set(n%cols/cols,Math.floor(n/cols)/rows);r.emissiveMap=r.map;if(color){r.color.set(color);r.emissive.set(0);r.roughness=.7}cells.set(key,r);return r};

/** Надевает наряд на гнома kind и снимает прежний. Скелет у всех гномов общий, поэтому вещь просто привязывают к костям этого гнома. */
export const dress=(body,wardrobe,kind,outfit)=>{for(const slot in WARDROBE)if(!WARDROBE[slot].includes(outfit[slot]))throw Error(`Нет такого выбора: ${slot} «${outfit[slot]}»`);
 body.userData.goggles=outfit.goggles;const own=[],old=[],want=chosen(kind,outfit);body.traverse(m=>{if(m.isSkinnedMesh)(m.userData.worn?old:own).push(m)});for(const m of old)m.removeFromParent();for(const m of own)m.visible=shown(m.name,outfit.goggles);const [like]=own;
 wardrobe.traverse(m=>{if(!m.isSkinnedMesh)return;
  // Открытые глаза гнома и глаза за стеклом берут цвет с одной картинки.
  if(m.name===`Goggles-eyes-${kind}-eye`)own.find(e=>e.name==='Gnome_Eyes').material=pick(m.material,EYE_SHEET,outfit.iris);
  if(!want.test(m.name))return;const w=m.clone();w.userData={...m.userData,worn:true};if(m.material.name==='Glass')w.material=pick(m.material,GLASS_SHEET,`${outfit.goggles} ${outfit.glass}`);if(m.material.name==='Eye')behindGlass.set(w,{open:pick(m.material,EYE_SHEET,outfit.iris,GLASS[outfit.glass]),shut:pick(m.material,EYE_SHEET,'shut',GLASS[outfit.glass])});
  w.bind(like.skeleton,m.bindMatrix);w.castShadow=m.material.name!=='Glass';w.receiveShadow=like.receiveShadow;w.frustumCulled=like.frustumCulled;like.parent.add(w)})};
