// Одевает гнома: берёт вещи из gnomes/wardrobe.glb и крепит их к его скелету.
// Вещи можно менять в любой момент, даже во время движения.

/** Из чего можно выбрать. off — снять. */
export const WARDROBE={goggles:['eyes','head','off'],boots:['brass','leather','fur','rubber'],apron:['medal','gear','pocket','denim','short','off']};

/** Какие сетки гардероба нужны гному kind в наряде outfit. */
const chosen=(kind,{goggles,boots,apron})=>new RegExp(`^(Goggles-${goggles}-${kind}(-eye|-glass)?|Boots-${boots}|Apron-${apron}-${kind})$`);
/** Видна ли при этой посадке очков сетка самого гнома. Имя волос перечисляет посадки, для которых они причёсаны; глаза закрыты стёклами очков. */
const shown=(name,goggles)=>{const [part,...when]=name.split('-');return part==='Gnome_Hair'?!when.length||when.includes(goggles):!/^Gnome_(Eyes|Lashes)$/.test(part)||goggles!=='eyes'};

/** Надевает наряд на гнома kind и снимает прежний. Скелет у всех гномов общий, поэтому вещь просто привязывают к костям этого гнома. */
export const dress=(body,wardrobe,kind,outfit)=>{for(const slot in WARDROBE)if(!WARDROBE[slot].includes(outfit[slot]))throw Error(`Нет такой вещи: ${slot} «${outfit[slot]}»`);let own;const old=[];body.traverse(m=>{if(!m.isSkinnedMesh)return;if(m.userData.worn)old.push(m);else{own??=m;m.visible=shown(m.name,outfit.goggles)}});for(const m of old)m.removeFromParent();
 const want=chosen(kind,outfit);wardrobe.traverse(m=>{if(!m.isSkinnedMesh||!want.test(m.name))return;const w=m.clone();w.userData={...m.userData,worn:true};w.bind(own.skeleton,m.bindMatrix);w.castShadow=m.material.name!=='Glass';w.receiveShadow=own.receiveShadow;w.frustumCulled=own.frustumCulled;own.parent.add(w)})};
