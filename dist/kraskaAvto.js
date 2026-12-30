// Покрытие кузова: «Глянцевая» (по умолчанию) или «Матовая».
// Глянец: как у машин оригинального Bogotown (cars.js → metal.js, reflejar с BARNIZ_AUTO):
// кузов отражает куб неба игры (mats.sonda.cielo) по вектору отражения, доля отражения растёт
// к скользящим углам (Френель), яркое небо сжимается, поэтому цвет краски остаётся насыщенным.
// Материалы GLB — MeshStandardMaterial, который умеет читать только PMREM, поэтому отражение
// добавляется своим кодом через onBeforeCompile. Ночью отражение гаснет вместе с небом.
// Матовая: высокая roughness, без отражений.
// Материал клонируется на каждой машине, чтобы не менять другие машины той же модели.
import {T,mats,hour} from './render.js'

export const POKRYTIE_GLYNEC='glynec'
export const POKRYTIE_MAT='mat'
export const pokrytieIz=v=>v===POKRYTIE_MAT?POKRYTIE_MAT:POKRYTIE_GLYNEC

// Общий множитель дневного света для всех глянцевых кузовов: hour 0 — день, 1 — ночь.
const denGlyanca={value:1}
const obnovitDen=()=>{denGlyanca.value=1-.88*Math.min(1,Math.max(0,hour))}

const GLSL_GLYNEC=`
 {
  vec3 nGlyanec=normalize(inverseTransformDirection(normal,viewMatrix));
  vec3 vGlyanec=normalize(vViewPosition);
  vec3 iGlyanec=inverseTransformDirection(-vGlyanec,viewMatrix);
  vec3 rGlyanec=reflect(iGlyanec,nGlyanec);
  vec3 neboGlyanec=textureLod(neboGlyanca,rGlyanec,0.).rgb;
  // Небо игры даёт настоящий цвет и яркость (ночью оно тёмное), а резкая
  // процедурная полоса горизонта делает отражение читаемым, как на лаке.
  float svetNeba=clamp(dot(neboGlyanec,vec3(.25,.55,.2)),0.,1.6);
  float vysGlyanec=rGlyanec.y;
  vec3 procGlyanec=mix(vec3(.40,.52,.74),vec3(.10,.24,.58),smoothstep(.0,.75,vysGlyanec));
  procGlyanec=mix(procGlyanec,vec3(1.25,1.22,1.15),smoothstep(.16,.015,abs(vysGlyanec-.02)));
  procGlyanec=mix(procGlyanec,vec3(.07,.07,.075),smoothstep(-.03,-.16,vysGlyanec));
  vec3 otrGlyanec=mix(procGlyanec,neboGlyanec,.35)*(.25+.75*min(1.,svetNeba*1.4));
  float bortGlyanec=1.-clamp(dot(vGlyanec,normal),0.,1.);
  float rasanteGlyanec=bortGlyanec*bortGlyanec;
  float sloyGlyanec=(.025+.06*rasanteGlyanec+.7*rasanteGlyanec*rasanteGlyanec*bortGlyanec)*denGlyanca;
  vec3 bleskGlyanec=otrGlyanec/(1.+.35*otrGlyanec);
  vec3 serebroGlyanec=mix(bleskGlyanec,vec3(dot(bleskGlyanec,vec3(.33,.5,.17))),.7);
  outgoingLight=mix(outgoingLight,serebroGlyanec,sloyGlyanec*(.12+.88*bortGlyanec));
  float polosaGlyanec=smoothstep(.20,.03,abs(vysGlyanec-.03));
  outgoingLight+=vec3(1.,.97,.92)*polosaGlyanec*(.07+.2*bortGlyanec)*denGlyanca;
 }
`

function sdelatGlyancevym(c){
 c.onBeforeCompile=shader=>{
  obnovitDen()
  shader.uniforms.neboGlyanca=mats.sonda?.cielo||{value:mats.env}
  shader.uniforms.denGlyanca=denGlyanca
  shader.fragmentShader='uniform samplerCube neboGlyanca;\nuniform float denGlyanca;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',GLSL_GLYNEC+'\n#include <opaque_fragment>')
 }
 c.customProgramCacheKey=()=>'kraska-glyanec'
 c.onBeforeRender=obnovitDen
}

const esKuzov=m=>!!m&&/^car_paint/i.test(m.name||'')

function variant(m,pokrytie){
 const src=m.userData?.kraskaIshodnik||m
 const c=src.clone()
 c.userData={...src.userData,kraskaIshodnik:src,kraskaVariant:pokrytie}
 // Своя карта окружения не нужна: PMREM-небо добавляло ровную белёсую засветку.
 c.envMap=null
 if(pokrytie===POKRYTIE_MAT){
  if('roughness' in c)c.roughness=0.82
  if('metalness' in c)c.metalness=Math.min(c.metalness??0,0.1)
 }else{
  if('roughness' in c)c.roughness=0.22
  if('metalness' in c)c.metalness=Math.min(src.metalness??0,0.1)
  sdelatGlyancevym(c)
 }
 c.needsUpdate=true
 return c
}

// Применить покрытие к загруженной GLB-модели машины q.ertis.obj.
export function primenitPokrytie(q,pokrytie){
 const p=pokrytieIz(pokrytie??q?.pokrytie)
 if(q)q.pokrytie=p
 const root=q?.ertis?.obj
 if(!root)return false
 root.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const zamena=m=>{
   if(!esKuzov(m)&&!esKuzov(m?.userData?.kraskaIshodnik))return m
   if(m.userData?.kraskaVariant===p)return m
   return variant(m,p)
  }
  o.material=Array.isArray(o.material)?o.material.map(zamena):zamena(o.material)
 })
 return true
}

// Покрытие из ve: последний сегмент 'm' — матовая, иначе глянцевая.
export function pokrytieIzVe(ve){
 const partes=String(ve||'').split('/')
 return partes.length>=6&&partes[5]==='m'?POKRYTIE_MAT:POKRYTIE_GLYNEC
}
export function dobavitPokrytieVe(ve,pokrytie){
 return pokrytie===POKRYTIE_MAT&&typeof ve==='string'&&ve.startsWith('c/')?ve+'/m':ve
}
