// Голосование игроков на выборах акима. Показывается только пока выборы открыты.
export function akimVoto(red){
 if(!red||document.getElementById('akimVoto'))return
 const caja=document.createElement('div')
 caja.id='akimVoto';caja.hidden=true
 caja.style.cssText='position:fixed;right:12px;left:auto;bottom:96px;z-index:18;background:#060c12f2;color:#fff;border:1px solid #ffffff44;border-radius:10px;padding:8px;max-width:220px;font:13px sans-serif;display:flex;flex-direction:column;gap:4px'
 document.body.appendChild(caja)
 let polucheno=false
 let golosoval=false
 function pokazat(m){
  if(!m||m.t!=='akim')return
  polucheno=true
  if(m.golos&&m.ok)golosoval=true
  if(m.codigo==='uzhe_golosoval')golosoval=true
  caja.replaceChildren()
  if(!m.abierta){caja.hidden=true;golosoval=false;return}
  caja.hidden=false
  const h=document.createElement('div');h.textContent='Выборы акима';caja.append(h)
  if(golosoval){
   const c=document.createElement('div')
   c.textContent=m.ok===false&&m.codigo==='uzhe_golosoval'?'Вы уже голосовали':'Голос принят'
   caja.append(c)
   return
  }
  for(const c of m.candidatos||[]){
   const b=document.createElement('button');b.type='button'
   b.textContent=c.nombre
   b.onclick=()=>red.enviarExtra({t:'akim',op:'golos',kandidat:c.nombre})
   caja.append(b)
  }
 }
 red.alMensaje?.(m=>{if(m?.t==='akim')pokazat(m)})
 const sprosit=()=>{
  if(polucheno)return
  red.enviarExtra?.({t:'akim',op:'sostoyanie'})
 }
 let popytki=0
 const timer=setInterval(()=>{
  popytki++
  sprosit()
  if(polucheno||popytki>20)clearInterval(timer)
 },1500)
 sprosit()
}
