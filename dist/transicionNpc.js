// Плавное появление и исчезновение транспорта. Прозрачность передаётся
// в нижней строке матрицы и восстанавливается шейдером перед вычислением позиции.
export const DURACION_TRANSICION=.9

export function enCampoNpc(x,z,p){
 const a=(p.a||0)+(p.aim||0),dx=x-p.x,dz=z-p.z
 return dx*Math.sin(a)-dz*Math.cos(a)+8>=Math.hypot(dx,dz)*.25
}

export function marcarMatrizNpc(m,q){
 const f=q.alfaNpc??1
 if(f<1)m.elements[3]=2+Math.max(0,f)
 return m
}

export function prepararObjetoNpc(q){
 const root=q.obj
 if(!root||root.userData.transicionNpc)return
 root.userData.transicionNpc=true
 const original=root.updateMatrixWorld
 const marcados=[]
 root.updateMatrixWorld=function(force){
  for(const m of marcados)m.elements[3]=0
  marcados.length=0
  original.call(this,force)
  if((q.alfaNpc??1)<1)root.traverse(o=>{
   if(o.isMesh||o.isLine||o.isPoints){
    marcarMatrizNpc(o.matrixWorld,q)
    marcados.push(o.matrixWorld)
   }
  })
 }
}

export function fijarAlfaNpc(q,f){
 q.alfaNpc=Math.max(0,Math.min(1,f))
 if(q.obj){
  if(q.alfaNpc<1)prepararObjetoNpc(q)
  q.obj.matrixWorldNeedsUpdate=true
 }
}

export function limpiarTransicionNpc(q){
 q.salidaNpc=false
 if((q.alfaNpc??1)!==1)fijarAlfaNpc(q,1)
 q.alfaNpc=1
}

// true: удалить можно сразу; false: объект ещё плавно исчезает.
export function esperarSalidaNpc(q,p,inicial=false){
 if(inicial||p.seat===q||!q.obj?.visible||!enCampoNpc(q.x,q.z,p))return true
 if(q.salidaNpc&&(q.alfaNpc??1)<=0)return true
 q.salidaNpc=true
 if(q.obj)prepararObjetoNpc(q)
 return false
}

export function avanzarTransicionNpc(q,dt){
 if(q.salidaNpc){
  fijarAlfaNpc(q,(q.alfaNpc??1)-Math.max(0,dt||0)/DURACION_TRANSICION)
 }else if((q.alfaNpc??1)<1){
  fijarAlfaNpc(q,(q.alfaNpc??1)+Math.max(0,dt||0)/DURACION_TRANSICION)
 }
}

export function instalarTransicionesNpc(T,renderer){
 const C=T.ShaderChunk
 C.project_vertex=`vec4 mvPosition = vec4( transformed, 1.0 );
float alfaNpcActual=1.0;
#ifdef USE_BATCHING
 if(batchingMatrix[0][3]>1.5){alfaNpcActual=clamp(batchingMatrix[0][3]-2.0,0.0,1.0);batchingMatrix[0][3]=0.0;}
 mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
 mat4 instanciaNpc=instanceMatrix;
 if(instanciaNpc[0][3]>1.5){alfaNpcActual=clamp(instanciaNpc[0][3]-2.0,0.0,1.0);instanciaNpc[0][3]=0.0;}
 mvPosition = instanciaNpc * mvPosition;
#endif
 if(modelMatrix[0][3]>1.5){
  mat4 modeloNpc=modelMatrix;
  alfaNpcActual=clamp(modeloNpc[0][3]-2.0,0.0,1.0);
  modeloNpc[0][3]=0.0;
  mvPosition=viewMatrix*modeloNpc*mvPosition;
 }else mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
// ALFA_NPC_VERTEX
`;


 const gl=renderer.getContext()
 const fuentes=new WeakMap()
 const sourceOriginal=gl.shaderSource.bind(gl)
 const compileOriginal=gl.compileShader.bind(gl)
 const linkOriginal=gl.linkProgram.bind(gl)
 const main=/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/
 // Компилируем пару один раз, когда известно, поддерживают ли переход оба шейдера.
 gl.shaderSource=function(shader,source){
  fuentes.set(shader,{source,pendiente:false})
  return sourceOriginal(shader,source)
 }
 gl.compileShader=function(shader){
  const d=fuentes.get(shader)
  if(d){d.pendiente=true;return}
  return compileOriginal(shader)
 }
 gl.linkProgram=function(program){
  const a=gl.getAttachedShaders(program)||[]
  const tipos=a.map(sh=>({sh,d:fuentes.get(sh)}))
  const v=tipos.find(o=>o.d?.source.includes('// ALFA_NPC_VERTEX'))
  if(v){
   const fr=tipos.find(o=>o!==v&&o.d)
   if(fr&&main.test(v.d.source)&&main.test(fr.d.source)){
    const nv=v.d.source.replace(main,'varying float vAlfaNpc;\nvoid main(){')
      .replace('// ALFA_NPC_VERTEX','vAlfaNpc=alfaNpcActual;')
    const nf=fr.d.source.replace(main,'varying float vAlfaNpc;\nvoid main(){\n if(vAlfaNpc<0.999&&fract(52.9823*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))>=vAlfaNpc)discard;')
    v.d.source=nv;fr.d.source=nf
    sourceOriginal(v.sh,nv);sourceOriginal(fr.sh,nf)
    v.d.pendiente=fr.d.pendiente=true
   }
  }
  for(const o of tipos)if(o.d?.pendiente){o.d.pendiente=false;compileOriginal(o.sh)}
  return linkOriginal(program)
 }
}
