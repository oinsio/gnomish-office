// Собирает assets.js: оставляет нужные анимации и сводит мебель KayKit в один файл.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {quantize,prune,dedup,resample,textureCompress,mergeDocuments,getBounds} from '@gltf-transform/functions';import sharp from 'sharp';import fs from 'fs';
const S=process.argv[2],out=process.argv[3],io=new NodeIO().registerExtensions(ALL_EXTENSIONS),A={};
const C=S+'/kaykit/repo/addons/kaykit_character_pack_adventures/Characters/gltf/',D=S+'/kaykit/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf/',F=S+'/kaykit/KayKit-Furniture-Bits-1.0/addons/kaykit_furniture_bits/Assets/gltf/';
const keep=['Idle','Walking_A','Interact','Use_Item','Cheer','Sit_Floor_Idle','Sit_Chair_Idle','1H_Melee_Attack_Chop','Spellcasting','Lie_Idle','Hit_A'];
const drop=/^(1H_|2H_|Knife|Throwable|Mug|.*Shield.*|Spellbook$)/;
const pack=async(d,n,size)=>{await d.transform(resample(),dedup(),prune(),quantize(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[size,size],quality:88}));const b=await io.writeBinary(d);A[n]=Buffer.from(b).toString('base64');console.log(n,(b.length/1024|0)+' KB')};
for(const n of ['Barbarian','Rogue','Mage','Knight']){const d=await io.read(C+n+'.glb');for(const a of d.getRoot().listAnimations())if(n!=='Barbarian'||!keep.includes(a.getName()))a.dispose();for(const x of d.getRoot().listNodes())if(x.getMesh()&&drop.test(x.getName()))x.dispose();await pack(d,n.toLowerCase(),512)}
await pack(await io.read(S+'/vuena/repo/GLB/animal_cat.glb'),'cat',512);
const props=['floor_wood_large_dark','wall','wall_window_open','wall_doorway','table_medium','barrel_large','crates_stacked','keg_decorated','chest_gold','candle_triple','torch_mounted','banner_red','keyring','bottle_A_green'];
const furn=['armchair_pillows','couch_pillows','table_low','rug_rectangle_A','rug_oval_A','book_set','book_single','lamp_standing','cactus_medium_A'];
let M=null;for(const [dir,ns] of [[D,props],[F,furn]])for(const n of ns){const f=[n+'.gltf.glb',n+'.glb',n+'.gltf'].map(x=>dir+x).find(x=>fs.existsSync(x));if(!f){console.log('нет',n);continue}
 const d=await io.read(f),s=d.getRoot().listScenes()[0],g=d.createNode('prop_'+n);for(const c of s.listChildren()){s.removeChild(c);g.addChild(c)}s.addChild(g);const b=getBounds(g);console.log(n,b.min.map(v=>+v.toFixed(2)).join(),b.max.map(v=>+v.toFixed(2)).join());
 if(!M)M=d;else{mergeDocuments(M,d);const [a,b2]=M.getRoot().listScenes();for(const c of b2.listChildren())a.addChild(c);b2.dispose()}}
const buf=M.getRoot().listBuffers();for(const a of M.getRoot().listAccessors())a.setBuffer(buf[0]);buf.slice(1).forEach(b=>b.dispose());
await pack(M,'props',1024);
fs.writeFileSync(out,'// Модели: KayKit (Kay Lousberg) и Vuena, лицензия CC0. Собрано tools/prep.mjs\nwindow.ASSETS='+JSON.stringify(A)+';\n');console.log(fs.statSync(out).size/1e6,'MB');
