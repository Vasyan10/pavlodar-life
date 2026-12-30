// Общие настройки админ-панели на клиенте.
export const ajustesAdmin={confirmarDinero:true,confirmarBloqueo:true,aprobarLideres:false,uvedomleniya:true}

export function prinyatAjustes(a){
 if(!a||typeof a!=='object')return
 ajustesAdmin.confirmarDinero=a.confirmarDinero!==false
 ajustesAdmin.confirmarBloqueo=a.confirmarBloqueo!==false
 ajustesAdmin.aprobarLideres=a.aprobarLideres===true
 ajustesAdmin.uvedomleniya=a.uvedomleniya!==false
}

export function primenitUvedomleniya(){
 const caja=document.getElementById('menuAdmin')
 if(caja)caja.classList.toggle('bezUved',!ajustesAdmin.uvedomleniya)
}
