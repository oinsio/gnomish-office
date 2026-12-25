// Кирпичики лепки. Каждая функция говорит, как далеко точка от поверхности: минус внутри, плюс снаружи.
const {sqrt,abs,min,max,floor,sin,cos,PI,atan2,exp}=Math;
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
/** Плавное соединение, вычитание и пересечение: k задаёт ширину перехода. */
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k),cut=(a,b,k=.01)=>smax(a,-b,k);
export const sphere=(x,y,z,cx,cy,cz,r)=>{x-=cx;y-=cy;z-=cz;return sqrt(x*x+y*y+z*z)-r};
export const ellipsoid=(x,y,z,cx,cy,cz,a,b,c)=>{x=(x-cx)/a;y=(y-cy)/b;z=(z-cz)/c;const k0=sqrt(x*x+y*y+z*z);x/=a;y/=b;z/=c;const k1=sqrt(x*x+y*y+z*z);return k1<1e-6?-min(a,b,c):k0*(k0-1)/k1};
export const capsule=(x,y,z,ax,ay,az,bx,by,bz,ra,rb=ra)=>{const ux=bx-ax,uy=by-ay,uz=bz-az,px=x-ax,py=y-ay,pz=z-az,t=clamp((px*ux+py*uy+pz*uz)/(ux*ux+uy*uy+uz*uz)),dx=px-ux*t,dy=py-uy*t,dz=pz-uz*t;return sqrt(dx*dx+dy*dy+dz*dz)-(ra+(rb-ra)*t)};
export const box=(x,y,z,cx,cy,cz,hx,hy,hz,r=.005)=>{x=abs(x-cx)-hx+r;y=abs(y-cy)-hy+r;z=abs(z-cz)-hz+r;const a=max(x,0),b=max(y,0),c=max(z,0);return sqrt(a*a+b*b+c*c)+min(max(x,max(y,z)),0)-r};
/** Диск или цилиндр с осью Z: радиус r, половина высоты h, скругление e. */
export const disc=(x,y,z,cx,cy,cz,r,h,e=.004)=>{x-=cx;y-=cy;const a=sqrt(x*x+y*y)-r+e,b=abs(z-cz)-h+e,p=max(a,0),q=max(b,0);return sqrt(p*p+q*q)+min(max(a,b),0)-e};
export const discY=(x,y,z,cx,cy,cz,r,h,e)=>disc(x,z,y,cx,cz,cy,r,h,e),discX=(x,y,z,cx,cy,cz,r,h,e)=>disc(z,y,x,cz,cy,cx,r,h,e);
/** Кольцо с осью Z. */
export const ring=(x,y,z,cx,cy,cz,R,r)=>{x-=cx;y-=cy;z-=cz;const q=sqrt(x*x+y*y)-R;return sqrt(q*q+z*z)-r};
/** Труба с осью Z: средний радиус R, половина толщины w, половина высоты h. */
export const tube=(x,y,z,cx,cy,cz,R,w,h,e=.004)=>{x-=cx;y-=cy;const a=abs(sqrt(x*x+y*y)-R)-w+e,b=abs(z-cz)-h+e,p=max(a,0),q=max(b,0);return sqrt(p*p+q*q)+min(max(a,b),0)-e};
/** Полоса на поверхности: d — расстояние до тела, off — высота над ним, t — половина толщины, edge — расстояние до края полосы. */
export const shell=(d,off,t,edge,e=.005)=>{const a=abs(d-off)-t+e,b=edge+e,p=max(a,0),q=max(b,0);return sqrt(p*p+q*q)+min(max(a,b),0)-e};
/** Шестерёнка с осью Z. */
export const gear=(x,y,z,R,h,n=10)=>{const a=atan2(y,x),r=sqrt(x*x+y*y),s=PI*2/n,k=(a/s-floor(a/s+.5))*s,tx=r*cos(k),ty=r*sin(k);let d=tube(x,y,z,0,0,0,R*.72,R*.13,h,.003);d=min(d,box(tx,ty,z,R*.9,0,0,R*.14,R*.13,h,.003));d=min(d,disc(x,y,z,0,0,0,R*.22,h*1.3,.003));const s5=PI*2/5,k5=(a/s5-floor(a/s5+.5))*s5;return min(d,box(r*cos(k5),r*sin(k5),z,R*.4,0,0,R*.3,R*.07,h*.7,.003))};
// Шум: одинаковый при каждой сборке, поэтому модели не меняются от запуска к запуску.
const hash=(i,j,k)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
export const noise=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);x-=i;y-=j;z-=k;const u=x*x*(3-2*x),v=y*y*(3-2*y),w=z*z*(3-2*z);
 return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v),mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),u),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w)*2-1};
export const fbm=(x,y,z,o=3)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y,z);x=x*2.03+17.1;y=y*2.03+5.3;z=z*2.03+9.7;a*=.5}return s};
export const random=s=>()=>{s=Math.imul(s^(s>>>15),1|s);s=s+0x6D2B79F5|0;let t=Math.imul(s^(s>>>15),1|s);t=t+Math.imul(t^(t>>>7),61|t)^t;return ((t^(t>>>14))>>>0)/4294967296};
// Вектора и местные оси.
export const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),unit:a=>{const l=V.len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]};
/** Местная система координат предмета: o — начало, n — куда смотрит (ось Z), up — где верх. Ответ лежит в полях X, Y, Z. */
export class Frame{constructor(o,n,up=[0,1,0]){const z=V.unit(n),x=V.unit(V.cross(up,z)),y=V.cross(z,x);[this.ox,this.oy,this.oz]=o;[this.a,this.b,this.c]=x;[this.d,this.e,this.f]=y;[this.g,this.h,this.i]=z;this.X=this.Y=this.Z=0}
 at(x,y,z){x-=this.ox;y-=this.oy;z-=this.oz;this.X=x*this.a+y*this.b+z*this.c;this.Y=x*this.d+y*this.e+z*this.f;this.Z=x*this.g+y*this.h+z*this.i;return this}
 out(x,y,z){return [this.ox+x*this.a+y*this.d+z*this.g,this.oy+x*this.b+y*this.e+z*this.h,this.oz+x*this.c+y*this.f+z*this.i]}
 dir(x,y,z){return [x*this.a+y*this.d+z*this.g,x*this.b+y*this.e+z*this.h,x*this.c+y*this.f+z*this.i]}}
export const grad=(f,x,y,z,e=.0015)=>V.unit([f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)]);
/** Находит точку поверхности, если лететь из o вдоль d. Так заклёпки и пряжки садятся ровно на тело. */
export const hit=(f,o,d,up)=>{d=V.unit(d);let t=0;for(let i=0;i<200;i++){const s=f(o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t);if(s<.0002)break;t+=max(s*.7,.0003);if(t>3)throw Error('луч мимо тела '+o+' '+d)}const p=V.add(o,V.mul(d,t)),n=grad(f,...p,.006);return new Frame(p,n,up)};
/** Гладкая линия через заданные точки. */
export const curve=pts=>t=>{const n=pts.length-1,i=min(n-1,floor(t*n)),u=t*n-i,p=k=>pts[clamp(k,0,n)],a=p(i-1),b=p(i),c=p(i+1),d=p(i+2);return [0,1,2].map(e=>.5*(2*b[e]+(c[e]-a[e])*u+(2*a[e]-5*b[e]+4*c[e]-d[e])*u*u+(3*b[e]-a[e]-3*c[e]+d[e])*u*u*u))};
