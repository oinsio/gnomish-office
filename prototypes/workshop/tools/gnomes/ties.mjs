// Чем держатся причёски: кожаные резинки с латунными кольцами, кольца на косах и карандаш, которым заколот пучок.
import {Frame,V,clamp,step,gear,tube} from './sdf.mjs';import {rgb,put,over,leather,brass,DARK} from './paint.mjs';import {KNOTS} from './figure.mjs';
const {min,max,sqrt,atan2,cos,PI,floor}=Math;
/** Кожаная полоска между двумя латунными кольцами. size — во сколько раз она меньше обычной, cog — есть ли на ней шестерёнка. */
const band=(name,id,at,axis,size,{cog,...o}={})=>{const tie=new Frame(at,axis,[0,0,1]),wheel=cog&&new Frame(tie.out(.052,.052,.004),V.unit([.5,.5,.7]),axis),scaled=f=>(x,y,z)=>{const L=tie.at(x,y,z);return size*f(L.X/size,L.Y/size,L.Z/size)};
 const rings=scaled((x,y,z)=>min(tube(x,y,z,0,0,-.026,.079,.011,.008,.004),tube(x,y,z,0,0,.026,.077,.011,.008,.004))),strip=scaled((x,y,z)=>tube(x,y,z,0,0,0,.073,.011,.026,.006)),r=.14*(cog?1:size);
 return {name,node:'Tie-'+id,set:'tie-'+id,f:(x,y,z)=>{const d=min(strip(x,y,z),rings(x,y,z));if(!wheel)return d;const L=wheel.at(x,y,z);return min(d,gear(L.X,L.Y,L.Z-.03,.042,.008))},min:at.map(v=>v-r),max:at.map(v=>v+r),h:.0048*size,tris:1275,k:1.3,limit:.6,mat:(x,y,z,c,p)=>strip(x,y,z)<rings(x,y,z)-.001&&strip(x,y,z)<.004?leather(p,x,y,z,c,DARK):brass(p,x,y,z,c),...o}};
/** Карандаш: гранёный, жёлтый, с латунным наконечником и ластиком. Он проткнул пучок наискосок. */
const pencil=()=>{const {at,axis}=KNOTS.bun,F=new Frame(V.add(at,V.mul(axis,.05)),V.unit([.86,.36,.1]),[0,0,1]),R=.0135,six=(x,y)=>{const a=atan2(y,x),s=PI/3,k=a-s*floor(a/s+.5);return sqrt(x*x+y*y)*cos(k)},L=.21,CONE=.05;
 const f=(x,y,z)=>{const {X,Y,Z}=F.at(x,y,z),r=six(X,Y),wide=Z<-L+CONE?R*clamp((Z+L)/CONE,0,1):R;return max((r-wide)*.8,-Z-L,Z-L-.03)};
 return {name:'карандаш',node:'Tie-bun',set:'tie-bun',keep:true,f,min:[-.26,1.92,-.42],max:[.26,2.3,-.16],h:.0045,tris:620,k:1.5,limit:.6,e:.0008,mat:(x,y,z,c,o)=>{const {Z}=F.at(x,y,z);if(Z>L-.03&&Z<L+.004)return brass(o,x,y,z,c);o.metal=0;o.rough=.5;put(o,rgb(Z>L?'#c96a5c':Z<-L+.014?'#2b2930':Z<-L+CONE?'#e2b98a':'#e0a22a'));over(o,rgb('#8a5a12'),step(-.1,-.5,c.cv)*.4)}}};
/** Все резинки. Кольцо на косе одно, а второе получается отражением. */
export const ties=()=>{const {high,low,braids:{line,tie},topknot}=KNOTS,at=line(tie-.01),down=V.unit(V.sub(line(tie+.03),line(tie-.05)));
 return [band('резинка хвоста','high',high.at,high.axis,high.size,{cog:true}),band('резинка низкого хвоста','low',low.at,low.axis,low.size),band('кольцо косы','braids',at,down,.46,{mirror:true}),band('резинка хвостика','topknot',topknot.at,topknot.axis,topknot.size),pencil()]};
