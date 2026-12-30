// Контурные иконки админ-панели. Только статичная графика.
const ICONOS={
 edificio:[['path','M3 21h18M5 21V5h10v16M15 10h4v11M8 8h1m2 0h1M8 12h1m2 0h1M8 16h1m2 0h1M9 21v-2h2v2M18 13v.01M18 17v.01']],
 jugadores:[['path','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'],['circle','9','7','4']],
 lideres:[['path','M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 13h20M12 12v2']],
 bloqueos:[['circle','12','12','10'],['path','m4.9 4.9 14.2 14.2']],
 anuncios:[['path','m3 11 15-6v14L3 13v-2ZM3 11H2v2h1M7 15l2 6h3l-2-8M21 10v4']],
 ajustes:[['circle','12','12','3'],['path','M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z']]
}
export function iconoAdmin(nombre){
 const ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true','class':'adminIcono'}))svg.setAttribute(k,v)
 for(const p of ICONOS[nombre]||[]){
  const e=document.createElementNS(ns,p[0])
  if(p[0]==='path')e.setAttribute('d',p[1])
  else{e.setAttribute('cx',p[1]);e.setAttribute('cy',p[2]);e.setAttribute('r',p[3])}
  svg.appendChild(e)
 }
 return svg
}
