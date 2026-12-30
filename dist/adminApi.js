// Общий реестр вкладок админ-панели. Вкладка регистрируется из своего файла.
const secciones=new Map()
const oyentes=new Set()

export function registrarSeccionAdmin(id,seccion){
 if(!id||!seccion||typeof seccion.montar!=='function')return
 secciones.set(id,seccion)
 for(const fn of oyentes)fn(id,seccion)
}

export function seccionAdmin(id){return secciones.get(id)||null}

export function alRegistrarSeccion(fn){oyentes.add(fn);return ()=>oyentes.delete(fn)}
