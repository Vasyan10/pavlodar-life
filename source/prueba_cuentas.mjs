// node source/prueba_cuentas.mjs
// Pruebas de cuentas locales: validación, Unicode (ruso/kazajo), PBKDF2-SHA-256,
// separación de progreso, migración segura con respaldo byte a byte, cierre de sesión,
// almacenamiento bloqueado y error de cuota.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {
 crearServicioCuentas,normalizarApodo,validarApodo,validarNombre,validarClave,
 perfilPublico,ITERACIONES_PBKDF2,CLAVE_REGISTRO,CLAVE_SESION
} from '../dist/cuentas.js'
import {
 CLAVES_CUENTA,CLAVES_COMPARTIDAS,CLAVE_RESPALDO_LEGADO,CLAVE_MIGRACION_LEGADO,
 estadoAlmacen,activarCuenta,congelarCuenta,leerPartida,guardarPartida,detectarLegado
} from '../dist/almacenCuenta.js'

function crearAlmacenMemoria({bloqueado=false,limiteBytes=Infinity}={}){
 const mapa=new Map()
 let bytes=0
 const medir=()=>[...mapa.entries()].reduce((s,[k,v])=>s+k.length+v.length,0)
 const api={
  _mapa:mapa,
  _bloqueado:bloqueado,
  _limite:limiteBytes,
  get length(){if(api._bloqueado)throw Object.assign(new Error('Access denied'),{name:'SecurityError'});return mapa.size},
  key(i){if(api._bloqueado)throw Object.assign(new Error('Access denied'),{name:'SecurityError'});return [...mapa.keys()][i]??null},
  getItem(k){
   if(api._bloqueado)throw Object.assign(new Error('Access denied'),{name:'SecurityError'})
   return mapa.has(k)?mapa.get(k):null
  },
  setItem(k,v){
   if(api._bloqueado)throw Object.assign(new Error('Access denied'),{name:'SecurityError'})
   const s=String(v)
   const previo=mapa.has(k)?k.length+mapa.get(k).length:0
   const nuevo=medir()-previo+k.length+s.length
   if(nuevo>api._limite)throw Object.assign(new Error('Quota exceeded'),{name:'QuotaExceededError',code:22})
   mapa.set(k,s)
   bytes=nuevo
  },
  removeItem(k){
   if(api._bloqueado)throw Object.assign(new Error('Access denied'),{name:'SecurityError'})
   mapa.delete(k)
   bytes=medir()
  },
  clear(){mapa.clear();bytes=0}
 }
 return api
}

// 1. Normalización Unicode y validación (ruso, kazajo y latín)
assert.equal(ITERACIONES_PBKDF2,600000)
for(const [a,b] of [
 ['Қайрат','қайрат'],['Әсем','әсем'],['Өмір_01','өмір_01'],['Ұлан-9','ұлан-9'],
 ['Ёжик','ёжик'],['Васян','ВАСЯН'],['й'.normalize('NFD'),'й'.normalize('NFC')]
])assert.equal(normalizarApodo(a),normalizarApodo(b),a+' vs '+b)

assert.equal(validarApodo('Қайрат_01').ok,true)
assert.equal(validarApodo('ab').ok,false)
assert.equal(validarApodo('a'.repeat(21)).ok,false)
assert.equal(validarApodo('con espacio').ok,false)
assert.equal(validarApodo('___').ok,false)
assert.equal(validarNombre('  Әйгерім  ').valor,'Әйгерім')
assert.equal(validarNombre('').ok,false)
assert.equal(validarNombre('Иван123').ok,false)
assert.equal(validarClave('abc1234').ok,false) // < 8
assert.equal(validarClave('abcdefgh').ok,false) // sin número
assert.equal(validarClave('12345678').ok,false) // sin letra
assert.equal(validarClave('Павлодар2026').ok,true)

// 2. Antes de iniciar sesión, ningún módulo puede leer ni escribir el guardado anterior
const ls=crearAlmacenMemoria()
const ss=crearAlmacenMemoria()
const legadoOriginal={
 arsenal:JSON.stringify({plata:150000,armas:['punos','compacta'],balas:{'9mm':24},chaleco:80}),
 casas:JSON.stringify({propias:['casa_centro'],ultima:'casa_centro',garajes:{}}),
 misiones:JSON.stringify({hechas:['m1']}),
 embudo:JSON.stringify({m1:{inicios:1,logros:1,fallos:0}}),
 ropero:JSON.stringify({pintas:['base','traje01'],puesta:'traje01'}),
 trabajos:JSON.stringify({viajes:7,ganado:42000,racha:3}),
 nombre:'СтарыйИгрок',
 sala:'pavlodar'
}
for(const [k,v] of Object.entries(legadoOriginal))ls.setItem('bogotown.'+k,v)
// Claves compartidas
ls.setItem('bogotown.idioma','ru')
ls.setItem('bogotown.sonido','off')
ls.setItem('bogota.calidad','alta')

congelarCuenta()
assert.equal(leerPartida('arsenal',ls),null,'antes de entrar no se puede leer el guardado legado')
assert.equal(guardarPartida('arsenal','{"plata":999999}',ls).ok,false,'antes de entrar no se puede escribir')
assert.equal(ls.getItem('bogotown.arsenal'),legadoOriginal.arsenal,'el guardado legado sigue intacto')
assert.equal(detectarLegado(ls).hay,true)

// 3. Registro real con 600.000 iteraciones PBKDF2-SHA-256 + migración del guardado legado + respaldo byte a byte
const logs=[]
const origLog=console.log,origWarn=console.warn,origErr=console.error
console.log=(...a)=>logs.push(a.join(' '))
console.warn=(...a)=>logs.push(a.join(' '))
console.error=(...a)=>logs.push(a.join(' '))

const claveSecreta1='PavlodarSecreto2026!'
const servicioReal=crearServicioCuentas({local:ls,sesion:ss,esperar:async()=>{}})
const reg1=await servicioReal.registrar({
 apodo:'Қайрат',nombre:'Кайрат',apellido:'Нуртасов',clave:claveSecreta1,recordar:true
})
assert.equal(reg1.ok,true,'registro 1 debe funcionar con 600k iteraciones')
assert.equal(reg1.migrado,true,'la primera cuenta hereda el guardado legado')
assert.equal(detectarLegado(ls).hay,false,'la migración sólo ocurre una vez')

// Verificar respaldo byte a byte y que bogotown.* originales nunca se borraron
const respaldo=JSON.parse(ls.getItem(CLAVE_RESPALDO_LEGADO))
assert.ok(respaldo&&respaldo.claves,'existe respaldo legado')
for(const [k,v] of Object.entries(legadoOriginal)){
 assert.equal(ls.getItem('bogotown.'+k),v,'bogotown.'+k+' original intacta')
 assert.equal(respaldo.claves[k],v,'respaldo byte a byte de '+k)
 assert.equal(leerPartida(k,ls),v,'cuenta 1 recibió '+k)
}

// Nunca aparece la contraseña en almacenamiento ni en consola
const volcadoTodo=[...ls._mapa.entries(),...ss._mapa.entries()].map(([k,v])=>k+'='+v).join('\n')
assert.equal(volcadoTodo.includes(claveSecreta1),false,'la contraseña jamás se guarda en almacenamiento')
assert.equal(logs.join('\n').includes(claveSecreta1),false,'la contraseña jamás se escribe en consola')

// Verificar metadatos del hash (sal aleatoria, iteraciones guardadas)
const regDatos=JSON.parse(ls.getItem(CLAVE_REGISTRO+'.datos.'+ls.getItem(CLAVE_REGISTRO+'.ptr')))
assert.equal(regDatos.cuentas[0].iteraciones,600000)
assert.equal(regDatos.cuentas[0].algoritmo,'PBKDF2-SHA-256')
assert.equal(regDatos.cuentas[0].sal.length,32)
assert.equal(regDatos.cuentas[0].hash.length,64)

// Perfil público nunca expone nombre ni apellido
const pub=perfilPublico(reg1.perfil)
assert.deepEqual(pub,{id:reg1.perfil.id,apodo:'Қайрат'})
assert.equal('nombre' in pub,false)
assert.equal('apellido' in pub,false)

// 4. Pruebas rápidas con servicio de 2000 iteraciones (mismo algoritmo) para casos múltiples
const servicio=crearServicioCuentas({local:ls,sesion:ss,iteraciones:2000,esperar:async()=>{}})

// Apodo repetido en otra caja de letras (kazajo)
const dup=await servicio.registrar({apodo:'қайрат',nombre:'Другой',apellido:'Игрок',clave:'ClaveDistinta99'})
assert.equal(dup.ok,false)
assert.equal(dup.codigo,'apodo_ocupado')

// Segunda cuenta empieza desde cero y sal distinta aunque use misma contraseña
const reg2=await servicio.registrar({
 apodo:'Айгүл',nombre:'Айгуль',apellido:'Сапарова',clave:claveSecreta1,recordar:false
})
assert.equal(reg2.ok,true)
assert.equal(reg2.migrado,false,'la segunda cuenta NO hereda el legado')
assert.equal(leerPartida('arsenal',ls),null,'cuenta 2 empieza sin plata')
assert.equal(leerPartida('casas',ls),null,'cuenta 2 empieza sin casas')
assert.equal(leerPartida('ropero',ls),null,'cuenta 2 empieza sin ropa comprada')

// Sales y hashes distintos para la misma contraseña
const regDatos2=JSON.parse(ls.getItem(CLAVE_REGISTRO+'.datos.'+ls.getItem(CLAVE_REGISTRO+'.ptr')))
assert.notEqual(regDatos2.cuentas[0].sal,regDatos2.cuentas[1].sal,'sal única por cuenta')
assert.notEqual(regDatos2.cuentas[0].hash,regDatos2.cuentas[1].hash,'hash único por cuenta')

// Guardar progreso distinto en cuenta 2
guardarPartida('arsenal',JSON.stringify({plata:5000,armas:['punos'],balas:{},chaleco:0}),ls)
guardarPartida('casas',JSON.stringify({propias:[],ultima:null,garajes:{}}),ls)
guardarPartida('ropero',JSON.stringify({pintas:['base','pinta2'],puesta:'pinta2'}),ls)

// Recordarme=false no guarda sesión en localStorage
assert.equal(ls.getItem(CLAVE_SESION),null,'sin recordarme no persiste en localStorage')
assert.ok(ss.getItem(CLAVE_SESION),'sin recordarme sí vive en sessionStorage')

// Simular cierre de navegador (sessionStorage vacío) → sin recordarme pide iniciar sesión
const ssNuevo=crearAlmacenMemoria()
const servicioReinicio=crearServicioCuentas({local:ls,sesion:ssNuevo,iteraciones:2000,esperar:async()=>{}})
assert.equal(await servicioReinicio.sesionActual(),null,'sin recordarme no mantiene sesión tras reiniciar')

// Error de forma constante: apodo inexistente vs contraseña incorrecta devuelven exactamente el mismo código
const errApodo=await servicioReinicio.iniciarSesion({apodo:'NoExiste123',clave:'Cualquier99'})
const errClave=await servicioReinicio.iniciarSesion({apodo:'Айгүл',clave:'ClaveEquivocada99'})
assert.equal(errApodo.ok,false)
assert.equal(errClave.ok,false)
assert.equal(errApodo.codigo,'credenciales')
assert.equal(errClave.codigo,'credenciales')

// Espera progresiva tras 3 fallos seguidos
const err3=await servicioReinicio.iniciarSesion({apodo:'Айгүл',clave:'MalClave123'})
assert.equal(err3.ok,false)
assert.ok(err3.esperaMs>=400,'el tercer fallo añade una espera progresiva')

// Iniciar sesión en cuenta 1 con recordarme=true y comprobar que su progreso sigue intacto
const in1=await servicioReinicio.iniciarSesion({apodo:'ҚАЙРАТ',clave:claveSecreta1,recordar:true})
assert.equal(in1.ok,true)
assert.equal(JSON.parse(leerPartida('arsenal',ls)).plata,150000,'cuenta 1 conserva sus 150.000')
assert.deepEqual(JSON.parse(leerPartida('casas',ls)).propias,['casa_centro'],'cuenta 1 conserva su casa')
assert.equal(JSON.parse(leerPartida('ropero',ls)).puesta,'traje01','cuenta 1 conserva su ropa')

// Reinicio de navegador con recordarme=true mantiene la sesión
const ssReinicio2=crearAlmacenMemoria()
const servicioRec=crearServicioCuentas({local:ls,sesion:ssReinicio2,iteraciones:2000,esperar:async()=>{}})
const sesRec=await servicioRec.sesionActual()
assert.equal(sesRec?.id,reg1.perfil.id,'recordarme=true restaura la sesión')

// Claves compartidas intactas en todo momento
assert.equal(ls.getItem('bogotown.idioma'),'ru')
assert.equal(ls.getItem('bogotown.sonido'),'off')
assert.equal(ls.getItem('bogota.calidad'),'alta')

// 5. Cierre de sesión congela escrituras tardías (beforeunload / timers)
await servicioRec.cerrarSesion()
assert.equal(estadoAlmacen().congelado,true)
const escrituraTardia=guardarPartida('arsenal',JSON.stringify({plata:0}),ls)
assert.equal(escrituraTardia.ok,false,'una escritura tardía tras cerrar sesión se rechaza')

// Volver a entrar en cuenta 1 confirma que la escritura tardía no dañó los datos
const in1b=await servicioRec.iniciarSesion({apodo:'Қайрат',clave:claveSecreta1,recordar:false})
assert.equal(in1b.ok,true)
assert.equal(JSON.parse(leerPartida('arsenal',ls)).plata,150000,'cuenta 1 intacta tras escritura tardía rechazada')

// Volver a entrar en cuenta 2 confirma separación total
await servicioRec.cerrarSesion()
const in2=await servicioRec.iniciarSesion({apodo:'айгүл',clave:claveSecreta1,recordar:false})
assert.equal(in2.ok,true)
assert.equal(JSON.parse(leerPartida('arsenal',ls)).plata,5000,'cuenta 2 conserva sus 5.000')
assert.equal(JSON.parse(leerPartida('ropero',ls)).puesta,'pinta2','cuenta 2 conserva su ropa')

// 6. Almacenamiento bloqueado (SecurityError)
const lsBloq=crearAlmacenMemoria({bloqueado:true})
const servBloq=crearServicioCuentas({local:lsBloq,sesion:crearAlmacenMemoria({bloqueado:true}),iteraciones:2000})
const rBloq=await servBloq.registrar({apodo:'TestUser',nombre:'Иван',apellido:'Петров',clave:'ClaveSegura1'})
assert.equal(rBloq.ok,false)
assert.equal(rBloq.codigo,'bloqueado')

// 7. Error de cuota (QuotaExceededError): un fallo al guardar NO daña el guardado anterior
ls._limite=10 // forzar cuota insuficiente
const rCuota=guardarPartida('arsenal',JSON.stringify({plata:9999999}),ls)
assert.equal(rCuota.ok,false)
assert.equal(rCuota.codigo,'cuota')
ls._limite=Infinity
assert.equal(JSON.parse(leerPartida('arsenal',ls)).plata,5000,'el guardado previo queda intacto tras QuotaExceededError')

// 8. Verificar que multijugador.js nunca usa nombre/apellido de cuenta ni hay claves secretas en dist/
const distDir=new URL('../dist/',import.meta.url)
const multiSrc=readFileSync(new URL('multijugador.js',distDir),'utf8')
assert.match(multiSrc,/apodoCuentaActiva/)
assert.doesNotMatch(multiSrc,/perfil.nombre|perfil.apellido/)
for(const f of readdirSync(distDir).filter(x=>x.endsWith('.js')&&!x.endsWith('.min.js'))){
 const src=readFileSync(new URL(f,distDir),'utf8')
 assert.doesNotMatch(src,/sb_secret_|service_role|SUPABASE_SERVICE/i,'sin claves secretas en dist/'+f)
}

console.log=origLog;console.warn=origWarn;console.error=origErr
console.log('prueba_cuentas OK: validación, Unicode, PBKDF2-600k, migración segura, separación, bloqueo y cuota')
