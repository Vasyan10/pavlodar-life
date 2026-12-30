// Idioma de la interfaz y los diálogos. Los textos originales se escriben en español.
// Cada diccionario conserva los parámetros; los nombres de marcas y los datos del mapa no se alteran.
//   tr('Ganaste {plata}',{plata:pesos(n)})
const CLAVE='bogotown.idioma'
// Las partidas guardadas con un prefijo anterior pasan a éste la primera vez. Este módulo es el primero que carga. Nada se borra.
if(typeof HTMLElement==='function')try{
 const PARTIDA=['arsenal','misiones','embudo','casas','idioma','sonido','nombre','sala','ropero','trabajos']
 for(const vieja of Object.keys(localStorage)){
  const punto=vieja.indexOf('.'),corta=vieja.slice(punto+1)
  if(punto>0&&PARTIDA.includes(corta)&&localStorage.getItem('bogotown.'+corta)===null)localStorage.setItem('bogotown.'+corta,localStorage.getItem(vieja))
 }
}catch{}
// Manda el enlace (?idioma=en, o la portada en inglés /en), luego lo que eligió el jugador y luego el primero que se pueda de
// los que pide el navegador, que los toma del sistema. Si no pide ninguno de los dos, español.
export function elegirIdioma({guardado,enlace,navegador=[]}={}){
 const corto=v=>String(v||'').toLowerCase().split(/[-_]/)[0],hay=v=>v==='es'||v==='en'||v==='ru'||v==='kk'
 return [enlace,guardado,...navegador].map(corto).find(hay)||'es'
}
// La portada en inglés, en.html, la escribe source/versionar_modulos.py a partir de index.html.
const EN=/\/en(\.html)?$/
// El mismo sitio sin idioma fijo, para que cada quien lo abra en el suyo.
export const sinIdioma=ruta=>ruta.replace(EN,'/')
// Las pruebas de Node traen un `navigator` en inglés y documentos de mentira: ahí siempre español.
const nav=typeof HTMLElement==='function'?navigator:null
let guardado=''
try{guardado=nav?localStorage.getItem(CLAVE):''}catch{}
export const idioma=elegirIdioma({guardado,enlace:nav&&(new URLSearchParams(location.search).get('idioma')||(EN.test(location.pathname)?'en':'')),
 navegador:nav?nav.languages?.length?nav.languages:[nav.language]:[]})
// PAVLODAR_LIFE_LANG_V1: Additional RU/KK translations from Pavlodar Life.
let textos=null
if(idioma==='en')try{textos=(await import('./ingles.js')).default}catch(e){console.warn(e)}
if(idioma==='ru'||idioma==='kk')try{
  const nuevo=(await import(idioma==='ru'?'./ruso.js':'./kazajo.js')).default
  textos=idioma==='ru'?nuevo:{...(await import('./ingles.js')).default,...nuevo}
}catch(e){console.warn('Pavlodar Life language:',e)}
export const region=idioma==='ru'?'ru-RU':idioma==='kk'?'kk-KZ':textos?'en-US':'es-CO'
// Las vías numeradas vienen de los datos del mapa: se localizan al mostrarlas, sin cambiar sus claves.
const TIPOS_VIA={'avenida carrera':'Проспект Каррера-','avenida calle':'Проспект, улица ','carrera':'Каррера-','calle':'Улица ','transversal':'Трансверсаль-','diagonal':'Диагональ-','cra.':'Каррера-','cl.':'Ул. ','tv.':'Тв. ','dg.':'Дг. '}
const VIA_NUMERADA=/^(Avenida Carrera|Avenida Calle|Carrera|Calle|Transversal|Diagonal|Cra\.|Cl\.|Tv\.|Dg\.)\s+(\d+[\w -]*)$/i
function viaRusa(texto){
 if(typeof texto!=='string')return texto
 const m=VIA_NUMERADA.exec(texto)
 if(!m)return texto
 return TIPOS_VIA[m[1].toLowerCase()]+m[2].replace(/\bSur\b/i,'Юг').replace(/\bNorte\b/i,'Север').replace(/\bBis\b/i,'бис')
}
// Kazajo: el nombre del vendedor lleva el sufijo posesivo (Арманның қару дүкені).
const GENITIVO_KK=new Map(Object.entries({Арман:'Арманның',Олег:'Олегтің',Данияр:'Даниярдың',Сергей:'Сергейдің',Тимур:'Тимурдың',Ержан:'Ержанның',Виктор:'Виктордың',Марат:'Мараттың',Руслан:'Русланның'}))
export function tr(texto,datos){
 if(idioma==='kk'&&texto==='Armería de {nombre}'&&datos&&GENITIVO_KK.has(datos.nombre))datos={...datos,nombre:GENITIVO_KK.get(datos.nombre)}
 const s=textos?.[texto]??(idioma==='ru'?viaRusa(texto):texto)
 return datos?s.replace(/\{(\w+)\}/g,(m,k)=>k in datos?datos[k]:m):s
}
// El diálogo se lee enteramente en el idioma elegido, sin duplicar el original.
export const habla=texto=>tr(texto)

// Los textos fijos de index.html, y el selector de la pausa y de la pantalla de carga.
export function traducirPagina(raiz=document.body){
 document.documentElement.lang=idioma
 // Con ?mapa=bogota se abre la ciudad original, con su título de siempre.
 const juego=document.querySelector('#game'),bogota=new URLSearchParams(location.search).get('mapa')==='bogota'
 document.title=juego?bogota?tr('Bogotown: el juego de Bogotá en 3D'):'Pavlodar Life':tr(document.title)
 // El enlace conserva el idioma también si el navegador bloquea el almacenamiento.
 for(const e of raiz.querySelectorAll('a[href],button[data-src]')){
  const a=e.hasAttribute('data-src')?'data-src':'href',ruta=e.getAttribute(a)
  if(!ruta||/^[a-z]+:/i.test(ruta)||ruta.startsWith('//')||ruta.startsWith('#'))continue
  const u=new URL(ruta,location.href)
  if(u.origin===location.origin&&(/\.html$/.test(u.pathname)||u.pathname.endsWith('/'))){
   u.searchParams.set('idioma',idioma);e.setAttribute(a,u.pathname+u.search+u.hash)
  }
 }
 for(const e of document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"]')){
  // Los enlaces de Pavlodar llevan su propia descripción; las demás páginas traducen la que traen.
  e.content=juego&&!bogota?e.getAttribute('property')==='og:title'?'Pavlodar Life':tr('Explora Pavlodar en 3D a pie, en carro o en moto y trabaja en taxi o domicilios. Gratis, desde el navegador y sin instalar nada.'):tr(e.content)
 }
 if(textos){
  const nodos=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT)
  while(nodos.nextNode()){
   const n=nodos.currentNode,s=n.data.trim()
   if(n.parentElement?.closest('script,style,[translate="no"],[data-idioma]'))continue
   if(textos[s])n.data=n.data.replace(s,()=>textos[s])
  }
  for(const a of ['aria-label','title','placeholder','alt'])for(const e of raiz.querySelectorAll('['+a+']')){
   const s=e.getAttribute(a);if(textos[s])e.setAttribute(a,textos[s])
  }
 }
 for(const b of raiz.querySelectorAll('[data-idioma]')){
  b.setAttribute('aria-pressed',b.dataset.idioma===idioma)
  b.onclick=()=>cambiarIdioma(b.dataset.idioma)
 }
}
// Los textos se arman al cargar cada módulo: cambiar de idioma vuelve a cargar la página.
// juego.js oye el evento para guardar dónde iba el jugador.
export function cambiarIdioma(nuevo){
 if(!['es','en','ru','kk'].includes(nuevo)||nuevo===idioma)return
 try{localStorage.setItem(CLAVE,nuevo)}catch{}
 dispatchEvent(new Event('cambio-idioma'))
 const url=new URL(location.href)
 url.pathname=sinIdioma(url.pathname)
 // Sin almacenamiento (ventana privada estricta), el enlace lleva el idioma.
 url.searchParams.set('idioma',nuevo)
 if(url.href===location.href)location.reload();else location.replace(url)
}
