// Окрас котёнка. Модель одна, шерсть у неё серая, а на картинке лежат приметы: где полоски, где белое, где тёмные кончики и пятна. Здесь приметы получают цвет, поэтому новый окрас — это одна строка в catalog.js.
/** Цвета глаз и их места на общей картинке. */
export const KITTEN_EYES={cols:3,rows:2,cells:['green','amber','blue','copper','lime','grey']};

const {min}=Math,clamp=v=>v<0?0:v>1?1:v,rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),edge=v=>clamp((v-.5)*7+.5);
/** Окрас: base — шерсть, stripe — полоски, patches — первые и вторые пятна, points — тёмная мордочка, уши, лапы и хвост, white — сколько белого от 0 до 1: сначала подбородок, грудка и носочки, потом щёки и живот. skin — нос и подушечки, eyes — глаза.
    Отдаёт функцию: m — шесть примет точки, light — светотень шерсти, где 1 означает обычную яркость, own — свой цвет точки, если там нет шерсти. */
const dye=({base,stripe,patches=[],points,white=0,skin='#e58f86',pale='#f7f1e6'})=>{const B=rgb(base),S=stripe&&rgb(stripe),Q=patches.map(rgb),D=points&&rgb(points),W=rgb(pale),K=rgb(skin).map((v,i)=>v/rgb('#e58f86')[i]),c=[0,0,0],to=(q,t)=>{for(let e=0;e<3;e++)c[e]+=(q[e]-c[e])*t};
 return (m,light,own)=>{c[0]=B[0];c[1]=B[1];c[2]=B[2];const tooth=(light-1)*.35;if(Q[0])to(Q[0],edge(m[3]+tooth));if(Q[1])to(Q[1],edge(m[4]+tooth));if(S)to(S,edge(m[0]+tooth)*.92);if(D)to(D,clamp(m[2]*1.15+tooth*.5));if(white)to(W,edge(m[1]+white-.5+tooth*.6));
  // Тень на шерсти гуще и теплее, а свет чуть белее самой шерсти.
  for(let e=0;e<3;e++){c[e]=light<1?c[e]*(light**(1+e*.12)):min(255,c[e]*(1+(light-1)*1.1)+(light-1)*16);if(own)c[e]+=(own[e]*K[e]-c[e])*m[5]}return c}};

const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})};
/** Приметы и светотень с картинок модели. Разбираем их один раз на все окрасы. */
const read=new WeakMap(),sheets=m=>{if(read.has(m))return read.get(m);const i=m.map.image,S=i.width,x=canvas(S,S);x.drawImage(i,0,0);const light=x.getImageData(0,0,S,S).data,t=m.emissiveMap.image,h=t.height/2,marks=[];for(let k=0;k<6;k++){x.drawImage(t,k%3*h,(k/3|0)*h,h,h,0,0,S,S);const d=x.getImageData(0,0,S,S).data,o=new Uint8Array(S*S);for(let n=0;n<o.length;n++)o[n]=d[n*4];marks.push(o)}const all={S,light,marks};read.set(m,all);return all};
const done=new Map(),once=(key,make)=>{if(!done.has(key))done.set(key,make());return done.get(key)};

/** Картинка шерсти в этом окрасе. Свет и тень уже запечены в серой картинке. */
const painted=(THREE,m,coat)=>once(m.uuid+JSON.stringify(coat),()=>{const {S,light,marks}=sheets(m),x=canvas(S,S),d=x.createImageData(S,S),q=d.data,color=dye(coat),v=[0,0,0,0,0,0],own=[0,0,0];
 for(let n=0;n<S*S;n++){for(let k=0;k<6;k++)v[k]=marks[k][n]/255;const o=n*4;own[0]=light[o];own[1]=light[o+1];own[2]=light[o+2];const c=color(v,own[1]/196,own);q[o]=c[0];q[o+1]=c[1];q[o+2]=c[2];q[o+3]=255}
 x.putImageData(d,0,0);const r=m.clone();r.map=new THREE.CanvasTexture(x.canvas);r.map.colorSpace=THREE.SRGBColorSpace;r.map.flipY=m.map.flipY;r.map.anisotropy=4;r.emissiveMap=null;return r});
/** Рисунок пряди затемняет цвет, поэтому возвращаем яркость: иначе пряди темнее мордочки. */
const GLOW=1.5;
/** Пряди в этом окрасе. Каждая прядь одноцветная, поэтому граница пятна получается рваной, как у настоящей шерсти. */
const dyed=(THREE,g,coat)=>once(g.uuid+JSON.stringify(coat),()=>{const a=g.attributes._marks_a,b=g.attributes._marks_b,n=a.count,o=new Float32Array(n*3),color=dye(coat),t=new THREE.Color();
 for(let i=0;i<n;i++){const c=color([a.getX(i),a.getY(i),a.getZ(i),b.getX(i),b.getY(i),b.getZ(i)],1);t.setRGB(c[0]/255,c[1]/255,c[2]/255,THREE.SRGBColorSpace);const l=g.attributes.color.getX(i)*GLOW;o[i*3]=t.r*l;o[i*3+1]=t.g*l;o[i*3+2]=t.b*l}
 const r=new THREE.BufferGeometry();r.setIndex(g.index);for(const k of ['position','normal','uv','skinIndex','skinWeight'])r.setAttribute(k,g.attributes[k]);r.setAttribute('color',new THREE.BufferAttribute(o,3));return r});
const iris=(THREE,m,name)=>once(m.uuid+name,()=>{const {cols,rows,cells}=KITTEN_EYES,k=cells.indexOf(name);if(k<0)throw Error('Нет такого цвета глаз: '+name);const r=m.clone();r.map=m.map.clone();r.map.repeat.set(1/cols,1/rows);r.map.offset.set(k%cols/cols,Math.floor(k/cols)/rows);r.emissiveMap=r.map;return r});
/** Красит котёнка в окрас coat. */
export const groom=(THREE,body,coat)=>body.traverse(m=>{if(!m.isMesh)return;const {name}=m.material;if(name==='Pelt')m.material=painted(THREE,m.material,coat);if(name==='Fur')m.geometry=dyed(THREE,m.geometry,coat);if(name==='Eye')m.material=iris(THREE,m.material,coat.eyes??'green')});
