// Голосование игроков на выборах акима. Показывается только когда выборы открыты.
export function akimVoto({red}){
 if(!red||document.getElementById('akimVoto'))return
 const caja=document.createElement('div')
 caja.id='akimVoto';caja.hidden=true
 caja.style.cssText='position:fixed;left:12px;bottom:72px;z-index:20;background:#060c12ee;color:#fff;border:1px solid #ffffff44;border-radius:10px;padding:8px;max-width:240px;font:13px sans-serif'
 document.body.appendChild(caja)
 let poslednee=null
 function pokazat(m){
  poslednee=m
  caja.replaceChildren()
  if(!m?.abierta){caja.hidden=true;return}
  caja.hidden=false
  const h=document.createElement('div');h.textContent='Выборы акима';caja.append(h)
  for(const c of m.candidatos||[]){
   const b=document.createElement('button');b.type='button';b.textContent=c.nombre
   b.onclick=()=>red.enviar?.({t:'akim',op:'golos',kandidat:c.nombre})
   caja.append(b)
  }
 }
 const prev=red.alMensaje
 // Если сеть не даёт подписку, состояние запрашивается при появлении.
 red.enviar?.({t:'akim',op:'sostoyanie'})
 return {pokazat}
}
