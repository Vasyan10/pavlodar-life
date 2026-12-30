// Центр между Кривенко, Естая, Астана и Машхура Жусупа (бывшая 1 Мая).
// Парковки: © участники OpenStreetMap, ODbL-1.0.
const CENTR=[[39830.0,40002.0],[40733.0,39936.0],[40759.0,40373.0],[39855.0,40422.0]]
const PARKOVKI=[[[40058.42,39927.85],[40061.53,39973.91],[40097.76,39971.45],[40094.64,39925.39]],[[40655.97,40176.09],[40656.76,40209.59],[40673.3,40209.2],[40672.51,40175.7]],[[39964.57,40103.88],[39960.2,40034.94],[39944.47,40035.95],[39948.35,40097.55],[39955.09,40097.05],[39955.64,40104.45]],[[40739.47,40345.72],[40647.74,40350.11],[40647.19,40344.46],[40738.69,40338.5]],[[40606.0,40016.94],[40626.4,40015.23],[40626.87,40024.57],[40606.22,40025.6]],[[40624.18,40007.69],[40630.6,40007.45],[40630.17,39996.56],[40623.75,39996.81]],[[40668.19,39988.62],[40668.24,39993.78],[40682.84,39993.67],[40682.8,39988.5]],[[40446.59,39980.52],[40433.7,39981.22],[40435.04,40006.01],[40447.94,40005.31]],[[40474.02,39964.48],[40472.51,39972.13],[40448.72,39973.62],[40445.87,39966.76]],[[40471.35,40120.54],[40473.46,40156.77],[40447.76,40158.27],[40445.65,40122.04]]]

function vnutri(x,z,p){
 let si=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}
function ds2(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz
 const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0
 return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2
}
export function vCentre(x,z){
 return x>=39829&&x<=40760&&z>=39935&&z<=40423&&vnutri(x,z,CENTR)
}

const zagruzhennye=new Map()
const kesh=new WeakMap()

function indeks(d){
 const ids=d?.id?[d.id]:[]
 let list=[d]
 if(d?.id){
  const [i,j]=d.id.split('_').map(Number)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   if(!a&&!b)continue
   const q=zagruzhennye.get((i+a)+'_'+(j+b))
   if(q){list.push(q);ids.push(q.id)}
  }
 }
 const key=ids.join('|')
 const old=d&&kesh.get(d)
 if(old&&old.key===key&&old.list.every((q,i)=>q===list[i]))return old
 const setka=new Map(),S=16
 function add(pts,lim=0,line=false){
  if(!pts||pts.length<(line?2:3))return
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const p of pts){x0=Math.min(x0,p[0]);z0=Math.min(z0,p[1]);x1=Math.max(x1,p[0]);z1=Math.max(z1,p[1])}
  const o={pts,lim,line,x0:x0-lim,z0:z0-lim,x1:x1+lim,z1:z1+lim}
  // Длинные области сохраняем только в пределах центра.
  const a0=Math.floor(Math.max(o.x0-4,39800)/S),a1=Math.floor(Math.min(o.x1+4,40790)/S)
  const b0=Math.floor(Math.max(o.z0-4,39910)/S),b1=Math.floor(Math.min(o.z1+4,40450)/S)
  for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++){
   const k=a+','+b
   if(!setka.has(k))setka.set(k,[])
   setka.get(k).push(o)
  }
 }
 for(const p of PARKOVKI)add(p)
 for(const q of list){
  if(!q)continue
  for(const v of q[0]||[]){
   const r=v[3]
   if(r)for(let k=1;k<r.length;k++)add([r[k-1],r[k]],v[0]/100,true)
  }
  for(const zn of q[2]||[])if(zn[0]>=3)add(zn[1])
  for(const line of q[4]||[]){
   if(!Array.isArray(line))continue
   for(let k=1;k<line.length;k++){
    const a=line[k-1],b=line[k],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    if(l<.02)continue
    const nx=-dz/l,nz=dx/l
    add([[a[0]-nx*.1,a[1]-nz*.1],[b[0]-nx*.1,b[1]-nz*.1],
         [b[0]+nx*2.7,b[1]+nz*2.7],[a[0]+nx*2.7,a[1]+nz*2.7]])
   }
  }
 }
 const out={key,list,setka,S}
 if(d)kesh.set(d,out)
 return out
}

function ryadom(ix,x0,z0,x1,z1){
 const {setka,S}=ix,out=new Set()
 for(let a=Math.floor(x0/S);a<=Math.floor(x1/S);a++)
  for(let b=Math.floor(z0/S);b<=Math.floor(z1/S);b++)
   for(const o of setka.get(a+','+b)||[])
    if(o.x1>=x0&&o.x0<=x1&&o.z1>=z0&&o.z0<=z1)out.add(o)
 return [...out]
}
function popal(o,x,z,m=0){
 if(x<o.x0-m||x>o.x1+m||z<o.z0-m||z>o.z1+m)return false
 if(o.line)return ds2(x,z,o.pts[0],o.pts[1])<(o.lim+m)**2
 if(vnutri(x,z,o.pts))return true
 if(m>0)for(let i=0,j=o.pts.length-1;i<o.pts.length;j=i++)
  if(ds2(x,z,o.pts[j],o.pts[i])<m*m)return true
 return false
}
function zanyato(ix,x,z,m=.15){
 return ryadom(ix,x-m,z-m,x+m,z+m).some(o=>popal(o,x,z,m))
}

// Удаляются и модель, и коллизия: обе читают один список деревьев клетки.
export function ochistitDerevyaCentra(d){
 const id=d?.id
 if(!id)return d
 const [i,j]=id.split('_').map(Number)
 if(i<155||i>160||j<156||j>158)return d
 zagruzhennye.set(id,d)
 if(d[3]?.some(t=>vCentre(t[0],t[1]))){
  const ix=indeks(d)
  d[3]=d[3].filter(t=>!vCentre(t[0],t[1])||!zanyato(ix,t[0],t[1]))
 }
 return d
}

const ZELEN=/^(arbustos|arboles|canteros|derevyaPark|[a-z]+(Derevya|Klumby|Pokrov|Arbustos))$/
export function ochistitSloyCentra(datos,d){
 if(!datos)return datos
 let out=datos,ix=null
 for(const [k,list] of Object.entries(datos)){
  if(!ZELEN.test(k)||!Array.isArray(list)||!list.some(o=>Array.isArray(o)?vCentre(o[0],o[1]):o&&vCentre(o.x,o.z)))continue
  ix??=indeks(d)
  const filtered=list.filter(o=>{
   const array=Array.isArray(o),x=array?o[0]:o?.x,z=array?o[1]:o?.z
   if(!vCentre(x,z))return true
   if(k.endsWith('Pokrov')){
    const [, ,w,l]=o
    for(const [a,b] of [[0,0],[-.5,-.5],[-.5,.5],[.5,-.5],[.5,.5]])
     if(zanyato(ix,x+a*w,z+b*l,0))return false
    return true
   }
   return !zanyato(ix,x,z,.65)
  })
  if(filtered.length!==list.length){
   if(out===datos)out={...datos}
   out[k]=filtered
  }
 }
 return out
}

function peresekaet(a,b,x0,z0,x1,z1){
 let t0=0,t1=1
 const dx=b[0]-a[0],dz=b[1]-a[1]
 for(let i=0;i<4;i++){
  const p=i===0?-dx:i===1?dx:i===2?-dz:dz
  const q=i===0?a[0]-x0:i===1?x1-a[0]:i===2?a[1]-z0:z1-a[1]
  if(Math.abs(p)<1e-12){if(q<0)return false;continue}
  const t=q/p
  if(p<0){if(t>t1)return false;if(t>t0)t0=t}
  else{if(t<t0)return false;if(t<t1)t1=t}
 }
 return true
}

export function vershinyGazonovCentra(list,d,altura){
 if(!list?.length)return null
 const ix=indeks(d),ox=list[0][0],oz=list[0][1],pos=[]
 const zdaniya=[]
 for(const q of ix.list)for(const b of q?.[1]||[]){
  const p=b[3]
  if(!p||p.length<3)continue
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const v of p){x0=Math.min(x0,v[0]);z0=Math.min(z0,v[1]);x1=Math.max(x1,v[0]);z1=Math.max(z1,v[1])}
  zdaniya.push({pts:p,line:false,x0,z0,x1,z1})
 }
 const emit=(x0,z0,x1,z1)=>{
  const p=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]]
  for(const i of [0,1,2,0,2,3])pos.push(p[i][0]-ox,altura(p[i][0],p[i][1])+.168,p[i][1]-oz)
 }
 const cut=(x0,z0,x1,z1,obs)=>{
  const near=obs.filter(o=>o.x1>=x0&&o.x0<=x1&&o.z1>=z0&&o.z0<=z1&&
   (o.line||vnutri((x0+x1)/2,(z0+z1)/2,o.pts)||o.pts.some((p,i)=>peresekaet(p,o.pts[(i+1)%o.pts.length],x0,z0,x1,z1))))
  if(!near.length){emit(x0,z0,x1,z1);return}
  const mx=(x0+x1)/2,mz=(z0+z1)/2
  if(!near.some(o=>!o.line&&[[x0,z0],[x0,z1],[x1,z1],[x1,z0]].every(p=>vnutri(p[0],p[1],o.pts)))&&
     Math.max(x1-x0,z1-z0)>1){
   if(x1-x0>=z1-z0){cut(x0,z0,mx,z1,near);cut(mx,z0,x1,z1,near)}
   else{cut(x0,z0,x1,mz,near);cut(x0,mz,x1,z1,near)}
   return
  }
  // Если препятствие только немного заходит в оставшийся малый участок, убираем участок целиком.
 }
 for(const [x,z,w,l] of list){
  const x0=x-w/2,x1=x+w/2,z0=z-l/2,z1=z+l/2
  cut(x0,z0,x1,z1,[...ryadom(ix,x0,z0,x1,z1),...zdaniya.filter(o=>o.x1>=x0&&o.x0<=x1&&o.z1>=z0&&o.z0<=z1)])
 }
 return {pos,ox,oz}
}
