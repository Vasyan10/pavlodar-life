// Nombres comerciales y fachadas de Pavlodar sobre el atlas y los frentes existentes.
import {esPavlodar,HITOS} from './pavlodarMundo.js'
import {centroPropio,dibujarCentro} from './centrosPavlodar.js'

// Construcciones del inicio reservadas para otro trabajo.
const inicioProtegido=new Set([
 2070066418, // Burger King; aquí también está el punto «Павлодар»
 2005206128, // City Centre
 2085684389, // Сатпаева, 55
 2016297139, // Кривенко, 27
 2055260983  // Акимат
])
const centros=new Map(HITOS.filter(h=>(h.categoria==='mall'||h.categoria==='supermarket')&&
 !inicioProtegido.has(h.id)&&h.plantas<=6&&!/банк|\bbank\b|бизнес|business/i.test(h.nombre)).map(h=>[h.id,h]))

export function centroComercialPavlodar(id){return esPavlodar?centros.get(id)??null:null}

function arista(ring,i,sentido){
 let A=ring[i],B=ring[(i+1)%ring.length]
 if(sentido<0)[A,B]=[B,A]
 const L=Math.hypot(B[0]-A[0],B[1]-A[1])
 return {x:A[0],z:A[1],u:L?(B[0]-A[0])/L:1,v:L?(B[1]-A[1])/L:0,L,i}
}
function sentido(ring){
 let s=0
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];s+=a[0]*b[1]-b[0]*a[1]}
 return s<0?-1:1
}
function posicion(e,x,z){
 return {s:(x-e.x)*e.u+(z-e.z)*e.v,d:Math.abs((x-e.x)*e.v-(z-e.z)*e.u)}
}
function contiene(ring,x,z){
 let si=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)si=!si
 }
 return si
}
export function edificioDelLocal(d,x,z,a){
 for(const predio of d[1]||[]){
  const [id,,,ring]=predio
  if(!ring||ring.length<3)continue
  const protegido=inicioProtegido.has(id)
  if(!protegido&&!centros.has(id))continue
  const sg=sentido(ring)
  for(let i=0;i<ring.length;i++){
   const e=arista(ring,i,sg),q=posicion(e,x,z)
   if(q.d<.15&&q.s>=-.15&&q.s<=e.L+.15){
    if(protegido)return {protegido:true,predio}
    if(esPavlodar)return {protegido:false,predio,e,q}
   }
  }
 }
 return null
}
export function nombreProtegido(txt){
 return /^(burger\s*king|бургер\s*кинг|оптима(?:\s+дом)?|optima(?:\s+dom)?)$/i.test(String(txt??'').trim())
}

const paletas=[
 {pared:0xe8dfcc,panel:0xf4eddf,acento:0x8f292c,fondo:0x8f292c,tinta:0xfff8e8},
 {pared:0xdce3e2,panel:0xf1f1e9,acento:0x176579,fondo:0x12566a,tinta:0xffffff},
 {pared:0xe3d8c5,panel:0xf0e7d6,acento:0xb65d26,fondo:0x34434a,tinta:0xfff5dc},
 {pared:0xd5dce4,panel:0xe9edf0,acento:0x315b91,fondo:0x244b7c,tinta:0xffffff},
 {pared:0xe5e2d4,panel:0xf4f1e5,acento:0x39745b,fondo:0x28664d,tinta:0xffffff}
]
export function estiloCentro(id,nombre){
 const exactos={
  'ЦУМ':0,'Новый ЦУМ':1,'Артур':3,'Квазар':1,'Батыр молл':2,'Атриум':4
 }
 return paletas[exactos[nombre]??(Math.abs(id)%paletas.length)]
}
const paletasLocales=[
 ['#1d4654','#fff8e9','#d7a94c'],
 ['#713c32','#fff8e9','#d9ad70'],
 ['#294f3c','#fff8e9','#c7d4a0'],
 ['#304466','#ffffff','#9ec3d8'],
 ['#493d55','#ffffff','#d8b7d0']
]
const css=n=>'#'+n.toString(16).padStart(6,'0')

export function pintarNombre(local,texto,W,H,estilo=null){
 const txt=String(texto??'').normalize('NFC').replace(/\s+/g,' ').trim()
 if(!txt||!(W>0)||!(H>0))return false
 const {g,j,r,w,h}=local
 let hash=0
 for(let i=0;i<txt.length;i++)hash=(Math.imul(hash,31)+txt.charCodeAt(i))>>>0
 const [fondo,tinta,acento]=estilo?[css(estilo.fondo),css(estilo.tinta),css(estilo.pared)]:paletasLocales[hash%paletasLocales.length]
 // Coordenadas virtuales con la misma escala horizontal y vertical en la fachada.
 const VW=h*W/H,margen=8,maxW=VW-margen*2
 const fuente=n=>'700 '+n+'px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
 g.save()
 try{
  g.beginPath();g.rect(j*w,r*h,w,h);g.clip()
  g.translate(j*w,r*h);g.scale(w/VW,1)
  g.fillStyle=fondo;g.fillRect(0,0,VW,h)
  g.fillStyle=acento;g.fillRect(0,h-3,VW,3)
  const cabe=(lineas,maximo)=>{
   g.font=fuente(maximo)
   const ancho=Math.max(...lineas.map(l=>g.measureText(l).width))
   return ancho>maxW?maximo*maxW/ancho:maximo
  }
  let lineas=[txt],tam=cabe(lineas,estilo?42:38)
  const palabras=txt.split(' ')
  if(tam<29&&palabras.length>1){
   g.font=fuente(24)
   let mejor=null,menor=Infinity
   for(let i=1;i<palabras.length;i++){
    const par=[palabras.slice(0,i).join(' '),palabras.slice(i).join(' ')]
    const ancho=Math.max(g.measureText(par[0]).width,g.measureText(par[1]).width)
    if(ancho<menor){menor=ancho;mejor=par}
   }
   const doble=cabe(mejor,23)
   if(doble>tam){lineas=mejor;tam=doble}
  }
  tam=Math.max(.5,Math.floor(tam*10)/10)
  g.font=fuente(tam)
  g.fillStyle=tinta;g.textAlign='center';g.textBaseline='middle';g.direction='ltr'
  if(lineas.length===1)g.fillText(lineas[0],VW/2,h/2-.5,maxW)
  else for(let i=0;i<2;i++)g.fillText(lineas[i],VW/2,h*(i===0?.29:.72),maxW)
 }finally{g.restore()}
 return true
}

export function centrosDelSector(d){
 const out=[]
 for(const predio of d[1]||[]){
  const h=centroComercialPavlodar(predio[0])
  if(h&&predio[3]?.length>=3)out.push({predio,h})
 }
 return out
}

export function construirCentro(local,predio,h,d,paso,frente,escaparate){
 // ЦУМ и Новый ЦУМ: своя модель поверх коробки вместо общей облицовки и вывески.
 if(centroPropio(predio[0])){dibujarCentro(local.b,predio[0],predio[3],2);return}
 const ring=predio[3],frentes=new Set(predio[4]||[]),sg=sentido(ring)
 const plantas=Math.max(1,Math.min(127,Math.round(predio[1])))
 const alto=.16+paso*plantas+.27,estilo=estiloCentro(predio[0],h.nombre)
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
 for(const [x,z] of ring){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
 const vecinos=[]
 for(const otro of d[1]||[]){
  if(otro===predio||!otro[3]?.length)continue
  let a=Infinity,b=Infinity,c=-Infinity,e=-Infinity
  for(const [x,z] of otro[3]){a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,z);e=Math.max(e,z)}
  if(c>=x0-1&&a<=x1+1&&e>=z0-1&&b<=z1+1)vecinos.push({ring:otro[3],a,b,c,e})
 }
 const tapado=(x,z)=>{
  if(contiene(ring,x,z))return true
  for(const o of vecinos)if(x>=o.a&&x<=o.c&&z>=o.b&&z<=o.e&&contiene(o.ring,x,z))return true
  return false
 }
 // Dividir las aristas largas y omitir únicamente las partes adosadas a otros edificios.
 const tramos=[]
 for(let i=0;i<ring.length;i++){
  const e=arista(ring,i,sg)
  if(e.L<.25)continue
  const muestras=Math.max(1,Math.ceil(e.L/4))
  let inicio=-1
  const cerrar=fin=>{
   if(inicio<0)return
   const a=inicio*e.L/muestras,b=Math.min(e.L,fin*e.L/muestras)
   if(b-a>=.25)tramos.push({e,a,b,L:b-a,calle:frentes.has(i)})
   inicio=-1
  }
  for(let k=0;k<muestras;k++){
   const s=(k+.5)*e.L/muestras
   const x=e.x+e.u*s+e.v*.65,z=e.z+e.v*s-e.u*.65
   if(tapado(x,z))cerrar(k)
   else if(inicio<0)inicio=k
  }
  cerrar(muestras)
 }
 let principal=null
 for(const t of tramos){
  const p=t.L+(t.calle?10000:0)
  if(!principal||p>principal.p){t.p=p;principal=t}
 }
 const titulo=h.nombre.length<=24?h.nombre.toLocaleUpperCase('ru-RU'):h.nombre
 let pintado=false
 for(const t of tramos){
  const {e,L}=t,m=(t.a+t.b)/2
  const x=e.x+e.u*m,z=e.z+e.v*m,a=Math.atan2(e.v,e.u)
  const {lamina,pieza,aviso}=frente(local,x,z,a)
  const marco=0x344247
  // El revestimiento tapa ventanas residenciales; se remata el borde superior.
  lamina(0,(alto-.15)/2,.30,L,alto+.15,estilo.pared)
  pieza(0,alto-.16,.46,L,.40,.46,estilo.panel,1|2)
  lamina(0,.24,.325,L,.48,0x596064)
  if(L<2.2)continue
  const esPrincipal=t===principal
  const comercial=t.calle||esPrincipal
  const letrero=comercial&&L>=9
  const altoLetrero=plantas===1?Math.min(1.15,alto-2.85):plantas===2?2.05:Math.min(3.15,alto*.22)
  let anchoLetrero=Math.min(L-1.6,h.nombre.length<=5?11:h.nombre.length<=12?15:20)
  let yLetrero=alto-.48-altoLetrero/2
  if(plantas===1)yLetrero=Math.min(yLetrero,3.34)

  // Grandes bandas acristaladas en los pisos superiores.
  for(let f=1;f<plantas;f++){
   const base=.16+f*paso,inf=base+.43,sup=Math.min(base+paso-.48,alto-.65)
   if(sup-inf<.5)continue
   if(comercial){
    lamina(0,(inf+sup)/2,.325,L-.8,sup-inf,[0x345968,0x6b929e,0x8baab0,0x456f7c])
    const n=Math.max(1,Math.round((L-.8)/3.4))
    for(let k=0;k<=n;k++){
     const s=-(L-.8)/2+k*(L-.8)/n
     lamina(s,(inf+sup)/2,.355,.10,sup-inf,marco)
    }
    lamina(0,inf-.08,.35,L-.5,.16,estilo.panel)
    lamina(0,sup+.08,.35,L-.5,.16,estilo.panel)
   }else{
    lamina(0,(inf+sup)/2,.325,L-.8,.65,0x526e76)
   }
  }
  // Vitrinas continuas de la planta baja.
  const puerta=Math.min(3.6,L*.45)
  const vitrina=(a0,b0)=>{
   if(b0-a0<.2)return
   const n=Math.max(1,Math.round((b0-a0)/4.2)),ww=(b0-a0)/n
   for(let k=0;k<n;k++){
    const centro=a0+(k+.5)*ww
    if(comercial){
     const desplazar=(pos,...args)=>lamina(pos+centro,...args)
     const cristal=escaparate({...local,x:x+e.u*centro,z:z+e.v*centro,l:ww+.072},(k+t.e.i)%20,desplazar)
     lamina(centro,1.62,.335,ww,2.30,marco)
     cristal(-ww/2+.09,ww/2-.09,.51,2.72,.35)
     lamina(centro,2.77,.36,ww,.09,marco)
    }else{
     lamina(centro,1.65,.325,Math.max(.2,ww-.5),.75,0x526e76)
    }
   }
  }
  if(comercial&&L>=5){
   vitrina(-L/2+.45,-puerta/2-.18)
   vitrina(puerta/2+.18,L/2-.45)
   // Entrada acristalada con marquesina.
   lamina(0,1.60,.35,puerta+.36,3.02,marco)
   for(const lado of [-1,1]){
    lamina(lado*puerta/4,1.48,.37,puerta/2-.12,2.60,[0x284653,0x527d89,0x7fa4aa,0x395e6b])
    lamina(lado*.16,1.25,.40,.055,.65,0xd5d8d4)
    if(esPrincipal){
     const columna=lado*(puerta/2+.48)
     pieza(columna,(alto-.4)/2,.49,.62,alto-.4,.19,estilo.acento,1)
    }
   }
   lamina(0,2.91,.37,puerta-.12,.20,0x6b929e)
   pieza(0,3.13,1.18,Math.min(L-.4,puerta+2.0),.18,.90,estilo.acento,1|2)
   // Luces bajo la marquesina: solo una franja clara.
   lamina(0,3.13,1.19,Math.min(L-.4,puerta+2.0),.05,0xeee6d2)
  }else{
   vitrina(-L/2+.45,L/2-.45)
  }
  // Friso del color distintivo sobre la planta baja.
  if(plantas>1)lamina(0,3.48,.37,L,.43,estilo.acento)
  // Pilares verticales en los extremos de cada tramo.
  for(const lado of [-1,1])lamina(lado*(L/2-.19),(alto-.35)/2,.39,.38,alto-.35,estilo.panel)

  if(letrero){
   pieza(0,yLetrero,.49,anchoLetrero+.28,altoLetrero+.28,.19,estilo.panel,1|2)
   if(!pintado){
    pintado=pintarNombre(local,titulo,anchoLetrero,altoLetrero,estilo)
   }
   if(pintado)aviso(0,yLetrero,.505,anchoLetrero,altoLetrero)
  }
 }
}

export function entradaComercial(predio){
 const ring=predio[3],frentes=predio[4]||[],sg=sentido(ring)
 let mejor=null
 for(let i=0;i<ring.length;i++){
  const e=arista(ring,i,sg),p=e.L+(frentes.includes(i)?10000:0)
  if(!mejor||p>mejor.p)mejor={...e,p}
 }
 return mejor
}

// Conservar el nombre de otro comercio situado en el mismo edificio.
export function rotuloInquilino(local){
 const {lamina,aviso}=local.frente(local)
 const W=Math.min(local.l-.075,9.925),H=.55
 lamina(0,2.795,.375,W,H+.06,0x344247)
 if(pintarNombre(local,local.txt,W,H))aviso(0,2.795,.39,W,H)
}
