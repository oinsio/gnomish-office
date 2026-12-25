// Поправки движений. Человечки KayKit стройнее гномов, поэтому ноги в сапогах, подол и хвост волос считаем сами: так, чтобы они касались друг друга, а не проходили насквозь.
const {abs,min,max,sin,cos,hypot,atan2,sqrt,PI,ceil}=Math;
export const D=PI/180,clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],size=a=>sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),unit=a=>mul(a,1/(size(a)||1)),away=(a,b)=>sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2);
// ─── Повороты и положение костей ───
export const qmul=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
export const conj=([x,y,z,w])=>[-x,-y,-z,w],turn=(q,v)=>{const t=mul(cross(q,v),2);return add(add(v,mul(t,q[3])),cross(q,t))},around=(axis,a)=>[...mul(unit(axis),sin(a/2)),cos(a/2)];
/** Самый короткий поворот от направления a к направлению b. */
export const between=(a,b)=>{const c=cross(a,b),w=1+dot(a,b);if(w<1e-6)return around(abs(a[0])<.9?cross(a,[1,0,0]):cross(a,[0,1,0]),PI);const l=hypot(...c,w);return [...mul(c,1/l),w/l]};
/** Значение дорожки в момент time. */
const read=(t,time)=>{const w=t.path==='rotation'?4:3,T=t.time,n=T.length;let i=0;while(i<n-1&&T[i+1]<=time)i++;const j=min(n-1,i+1),u=j===i?0:clamp((time-T[i])/(T[j]-T[i]),0,1),a=[...t.v.slice(i*w,i*w+w)];let b=[...t.v.slice(j*w,j*w+w)];if(w===4&&a.reduce((s,v,k)=>s+v*b[k],0)<0)b=mul(b,-1);const q=a.map((v,k)=>v+(b[k]-v)*u);return w===4?mul(q,1/hypot(...q)):q};
/** Где стоят и как повёрнуты все кости в этот момент. */
export const pose=(bones,clip,time)=>{const own=bones.map(b=>({t:b.t,r:b.r}));if(clip)for(const t of clip.tracks)own[t.bone??=bones.findIndex(b=>b.name===t.name)][t.path==='rotation'?'r':'t']=read(t,time);const W=[];bones.forEach((b,i)=>{const p=W[b.parent],o=own[i];W[i]=p?{r:qmul(p.r,o.r),t:add(p.t,turn(p.r,o.t))}:{r:o.r,t:o.t}});return W};
export const length=c=>max(...c.tracks.map(t=>t.time.at(-1))),moments=(c,rate)=>{const T=length(c),n=max(2,ceil(T*rate));return Float32Array.from({length:n+1},(_,i)=>T*i/n)};
/** Точка, нарисованная у стоящего гнома, переезжает вместе с костью. */
export const carry=(bind,now,p)=>add(now.t,turn(now.r,turn(conj(bind.r),sub(p,bind.t))));
// ─── Ноги ───
/** Объём ног шарами: кость, середина у стоящего гнома и радиус вместе со штанами и сапогом. */
const LEG=[];{const row=(bone,p,q,r0,r1,n)=>{for(let i=0;i<n;i++){const u=i/(n-1);LEG.push([bone,add(p,mul(sub(q,p),u)),r0+(r1-r0)*u])}};row('upperleg',[.12,.8,0],[.155,.5,.008],.12,.114,6);row('lowerleg',[.157,.45,0],[.157,.38,0],.126,.134,3);row('lowerleg',[.155,.35,-.01],[.155,.25,-.01],.134,.108,3);row('foot',[.158,.12,-.05],[.16,.11,.05],.108,.115,3);row('toes',[.166,.105,.12],[.169,.105,.19],.12,.126,3)}
const legs=(bones,bind,now,side)=>LEG.map(([b,p,r])=>{const i=bones.findIndex(q=>q.name===b+side);return [carry(bind[i],now[i],side==='.l'?p:[-p[0],p[1],p[2]]),r]});
/** Разводит бёдра, если ноги заходят друг в друга. Угол один на всё движение, поэтому ноги не дрожат. */
const part=(bones,clip,bind)=>{const id=n=>bones.findIndex(b=>b.name===n),T=moments(clip,8),track=s=>clip.tracks.find(t=>t.name==='upperleg'+s&&t.path==='rotation');
 // В исходных движениях бёдра ещё и съезжаются. Толстым ногам гнома там не поместиться, поэтому сустав остаётся на своём месте.
 for(const s of ['.l','.r']){const t=clip.tracks.find(t=>t.name==='upperleg'+s&&t.path==='translation');if(t)for(let i=0;i<t.v.length;i+=3)t.v[i]=bones[id('upperleg'+s)].t[0]}
 if(!track('.l')||!track('.r'))return;
 // Первые шары у паха соседствуют всегда, их не сравниваем.
 const gap=()=>{let g=9;for(const time of T){const now=pose(bones,clip,time),L=legs(bones,bind,now,'.l').slice(2),R=legs(bones,bind,now,'.r').slice(2);for(const a of L)for(const b of R)g=min(g,away(a[0],b[0])-a[1]-b[1])}return g};
 const now=pose(bones,clip,length(clip)/2),hip=now[id('hips')],up=now[id('lowerleg.l')].t[1]>now[id('lowerleg.r')].t[1]?'.l':'.r',s=up==='.l'?1:-1,dir=turn(conj(hip.r),unit(sub(now[id('lowerleg'+up)].t,now[id('upperleg'+up)].t))),axis=cross(dir,[s,0,0]),t=track(up);
 for(let a=0;gap()<-.01&&a<40;a++)for(let i=0;i<t.v.length;i+=4)t.v.set(qmul(around(axis,D),[...t.v.slice(i,i+4)]),i)};
// ─── Подол фартука ───
/** Где подол крепится к ремню. */
export const HEM=[.12,.88,.115];
const HINGE=[HEM,[-HEM[0],HEM[1],HEM[2]]];
/** Поворот половины подола: a поднимает её, b кренит. Поднятый подол распрямляется, иначе он стоит над коленями аркой. */
const hang=(side,a,b)=>qmul(around([0,0,1],b),qmul(around([1,0,0],-a),around([0,1,0],(side?1:-1)*24*D*step(.35,1.3,a))));
/** Доли костей в точке подола: левая, правая и таз. */
export const hem=(x,y)=>{const w=step(.935,.83,y),m=step(-.2,.2,x);return [w*m,w*(1-m),1-w]};
/** Подол лежит на бёдрах: его тянет вниз, а ноги поднимают ровно настолько, насколько мешают. */
const apron=(bones,clip,bind,G)=>{const H=bones.findIndex(b=>b.name==='hips'),T=moments(clip,20),points=[];
 for(let j=0;j<6;j++)for(let i=-5;i<=5;i++){const y=.86-j*.055,a=i*.17,t=clamp((.94-y)/.38,0,1);points.push([sin(a)*(G.waist+.026+.075*t),y,cos(a)*(G.waist*.84+.05+(G.belly?.03:.018)+.06*t)])}
 const W=points.map(p=>hem(p[0],p[1])),lift=[[],[]],rise=[[],[]],sway=[];
 for(const time of T){const now=pose(bones,clip,time),hip=now[H],home=v=>add(bind[H].t,turn(conj(hip.r),sub(v,hip.t))),S=[...legs(bones,bind,now,'.l'),...legs(bones,bind,now,'.r')].map(([p,r])=>[home(p),r+.02]),g=turn(conj(hip.r),[0,-1,0]),fall=1-clamp(-g[1],0,1);
  // Стоящему гному подол оставляем как вылеплен, а у наклонившегося и лежащего он падает по весу.
  const want=max(0,atan2(g[2],-g[1])*(1-fall))*.8-24*D*step(.05,.7,fall),b=clamp(g[0],-1,1)*.12,a=[want,want],u=[0,0];sway.push(b);
  // Бедро сидящего поднимается выше ремня, поэтому подол не только поворачивается, но и отходит от тела: так он ложится сверху на ноги.
  for(let it=0;it<90;it++){const worst=[[0],[0]],R=a.map((v,e)=>hang(e,v,b)),off=a.map((v,e)=>[0,sin(v)*u[e],cos(v)*u[e]]);points.forEach((p,k)=>{let q=mul(p,W[k][2]);for(const e of [0,1])q=add(q,mul(add(add(HINGE[e],off[e]),turn(R[e],sub(p,HINGE[e]))),W[k][e]));
    for(const [c,r] of S){const d=r-away(q,c);if(d>.003)for(const e of [0,1])if(W[k][e]>.15&&d>worst[e][0])worst[e]=[d,HEM[1]-p[1]]}});
   if(!worst[0][0]&&!worst[1][0])break;for(const e of [0,1]){const [d,arm]=worst[e];if(!d)continue;const s=arm*arm+.006;a[e]=min(100*D,a[e]+d*arm/s*.6);u[e]=min(.15,u[e]+d*.006/s*.6)}}
  a.forEach((v,e)=>{lift[e].push(v);rise[e].push(u[e])})}
 const n=T.length,smooth=l=>{const top=l.map((v,i)=>max(l[max(0,i-1)],v,l[min(n-1,i+1)]));return top.map((v,i)=>(top[max(0,i-1)]+v*2+top[min(n-1,i+1)])/4)};
 ['apron.l','apron.r'].forEach((name,e)=>{const a=smooth(lift[e]),u=smooth(rise[e]),t=bones.find(b=>b.name===name).t;clip.tracks.push({name,path:'rotation',time:T,v:Float32Array.from(a.flatMap((a,i)=>hang(e,a,sway[i]))),mode:'LINEAR'},{name,path:'translation',time:T,v:Float32Array.from(a.flatMap((a,i)=>add(t,[0,sin(a)*u[i],cos(a)*u[i]]))),mode:'LINEAR'})})};
// ─── Хвост волос ───
/** Ограничивает поворот углом l: малый проходит почти целиком, большой плавно упирается в предел. */
const soften=(q,l)=>{const s=size(q),a=2*atan2(s,abs(q[3])),b=l*Math.tanh(a/l),k=s?sin(b/2)/s*(q[3]<0?-1:1):0;return [q[0]*k,q[1]*k,q[2]*k,cos(b/2)]};
/** Качает хвост как цепочку на пружинах. Движение повторяется, поэтому прогоняем его трижды и записываем последний круг. */
const swing=(bones,clip,rest,loop)=>{const chain=bones.filter(b=>/^tail/.test(b.name)),head=bones.findIndex(b=>b.name==='head'),chest=bones.findIndex(b=>b.name==='chest'),first=bones.findIndex(b=>b.name==='tail.1'),T=length(clip),n=ceil(T*30),dt=T/n,sub_=4,h=dt/sub_,off=[...chain.slice(1).map(b=>b.t),rest.end],len=off.map(o=>hypot(...o)),keys=chain.map(()=>[]);
 let P=null,V=null;const rounds=loop?3:1;
 for(let k=0;k<=n*rounds;k++){const time=loop?(k%n)*dt:k*dt,now=pose(bones,clip,time),H=now[head],B=now[chest],base=add(H.t,turn(H.r,bones[first].t)),skull=add(H.t,turn(H.r,[0,.36,-.03])),back=add(B.t,turn(B.r,[0,.02,0]));
  const aim=()=>{const p=[base];for(let i=0;i<off.length;i++)p.push(add(p[i],turn(H.r,off[i])));return p};if(!P){P=aim();V=P.map(()=>[0,0,0])}
  // Вес учитываем только сверх того, что уже вылеплено у стоящей гномки.
  const heavy=sub([0,-1,0],turn(H.r,[0,-1,0]));
  for(let s=0;s<(k?sub_:sub_*30);s++){P[0]=base;for(let i=1;i<P.length;i++){const goal=add(P[i-1],turn(H.r,off[i-1])),stiff=[190,120,80,60][i-1]??60,f=add(mul(sub(goal,P[i]),stiff),mul(heavy,6.5));V[i]=mul(add(V[i],mul(f,h)),Math.exp(-7*h));const old=P[i];let q=add(P[i],mul(V[i],h));
     for(const [c,r] of [[skull,.5],[back,.36]]){const d=sub(q,c),l=size(d);if(l<r)q=add(c,mul(d,r/l))}q[1]=max(q[1],rest.floor??.14);
     q=add(P[i-1],mul(unit(sub(q,P[i-1])),len[i-1]));V[i]=mul(sub(q,old),1/h);const v=size(V[i]);if(v>6)V[i]=mul(V[i],6/v);P[i]=q}}
  if(k<n*(rounds-1))continue;
  // Без предела хвост при взмахе скручивается в клубок. Лежащей гномке предел нужен больше, иначе хвост торчит, а не ложится.
  const bend=mix(9,26,step(.95,1.3,size(heavy)))*D;let R=H.r;off.forEach((o,i)=>{const q=between(unit(turn(R,o)),unit(sub(P[i+1],P[i]))),local=soften(qmul(conj(R),qmul(q,R)),bend);keys[i].push(...local);R=qmul(R,local)})}
 // Последний ключ равен первому, иначе хвост вздрагивает на стыке.
 const time=Float32Array.from({length:n+1},(_,i)=>i*dt);chain.forEach((b,i)=>{const v=keys[i];if(loop)for(let e=0;e<4;e++)v[n*4+e]=v[e];clip.tracks.push({name:b.name,path:'rotation',time,v:Float32Array.from(v),mode:'LINEAR'})})};
/** Добавляет скелету кости подола и хвоста и правит все движения под гнома G. */
export const adapt=({bones,clips},G)=>{const hips=bones.findIndex(b=>b.name==='hips'),head=bones.findIndex(b=>b.name==='head'),none=[0,0,0,1];let bind=pose(bones);
 for(const [side,s] of [['l',1],['r',-1]])bones.push({name:'apron.'+side,parent:hips,t:sub([s*HEM[0],HEM[1],HEM[2]],bind[hips].t),r:none});
 if(G?.tail)G.tail.slice(0,-1).forEach((p,i)=>bones.push({name:'tail.'+(i+1),parent:i?bones.length-1:head,t:sub(p,i?G.tail[i-1]:bind[head].t),r:none}));
 bind=pose(bones);for(const c of clips){part(bones,c,bind);apron(bones,c,bind,G);if(G.tail)swing(bones,c,{end:sub(G.tail.at(-1),G.tail.at(-2))},!c.once)}return {bones,clips}};
