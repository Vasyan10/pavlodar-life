import {esPavlodar} from './pavlodarMundo.js'
import {paginaUrbana} from './urbana.js'
import {insistir} from './turnos.js'
// Mosaico MDT de IDECA 2025. La altura interna usa 2550 m como origen vertical.
// Las páginas de 3x3 celdas solapan 3 muestras a ambos lados para que el spline no cambie al cruzar.
const enCurso=new Map(), filas=new Map()
// source/versionar_celdas.mjs mantiene los datos del relieve y el perfil sincronizados.
const versionesTerreno={"mdt/-1_-4":"580ca86585","mdt/-2_1":"5c4f125953","mdt/-2_2":"6eae012de7","mdt/-2_3":"336e7f7123","mdt/-2_4":"310adda140","mdt/-3_1":"9b8fb32b38","mdt/-3_2":"3bf5a5c34f","mdt/-4_-4":"b952f07171","mdt/-4_4":"7a70caacbf","mdt/-5_-3":"05ecacea4a","mdt/-6_-3":"f27f669e2d","mdt/0_-4":"1dd2cbdabd","mdt/0_-5":"a5052e358b","mdt/0_4":"f50d47683b","mdt/1_-4":"70b168f021","mdt/1_-5":"75ad3b8304","mdt/1_1":"5bbea06e84","mdt/1_5":"7effb7f20d","mdt/1_6":"c46fb59d87","mdt/2_-1":"9c1943cfd8","mdt/2_-4":"821166925f","mdt/2_-5":"c42ec764a8","mdt/2_0":"9678fbdbd6","mdt/2_1":"3fd1afdcc9","mdt/2_10":"c91da7edb9","mdt/2_3":"9fdd158d8b","mdt/2_4":"9bde04eff1","mdt/2_5":"2b770e11e1","mdt/2_6":"95601796da","mdt/2_7":"25a1b19665","mdt/2_8":"0286ec1d3e","mdt/2_9":"c9996dcda0","mdt/3_-1":"8a1b184d61","mdt/3_10":"6d47a00659","mdt/3_12":"220eb26cc5","mdt/3_8":"e3571634e2","mdt/4_-1":"a69e9d961d","mdt/4_-2":"93c4a6acee","mdt/4_10":"becdd7f9f7","mdt/4_12":"e4826f083a","siluetasMedias":"e09398a726","urbana/horizonte":"c5ac4d78c0","urbana/mdt/-10_-13":"3020735157","urbana/mdt/-10_-14":"50da79552c","urbana/mdt/-10_-15":"536221ef8f","urbana/mdt/-10_-16":"2387591214","urbana/mdt/-10_-17":"c12a9eebb5","urbana/mdt/-10_10":"821168a088","urbana/mdt/-10_11":"75b86676b2","urbana/mdt/-10_12":"e3b4c2c03d","urbana/mdt/-10_13":"cc466de759","urbana/mdt/-10_18":"bdfd9bae81","urbana/mdt/-10_19":"f1d867f3bb","urbana/mdt/-10_7":"2a311fd038","urbana/mdt/-10_8":"ffb79e6273","urbana/mdt/-10_9":"2c8491fe17","urbana/mdt/-11_-1":"9cd774783a","urbana/mdt/-11_-13":"64d7bdec7b","urbana/mdt/-11_-14":"c94ba9995e","urbana/mdt/-11_-15":"f585b4ae14","urbana/mdt/-11_-16":"262e6b61eb","urbana/mdt/-11_-17":"007c698a6c","urbana/mdt/-11_-2":"4c4f5a1b63","urbana/mdt/-11_10":"9a7ab09fa4","urbana/mdt/-11_11":"9f4168c9e8","urbana/mdt/-11_12":"699d4dfb17","urbana/mdt/-11_18":"129c999fbc","urbana/mdt/-11_19":"8d54cec7c9","urbana/mdt/-11_9":"0b5aea1b03","urbana/mdt/-12_-1":"c2dc197adb","urbana/mdt/-12_-13":"56fa547086","urbana/mdt/-12_-14":"447dfddc37","urbana/mdt/-12_-15":"d05a359dbd","urbana/mdt/-12_-16":"fbeef5807a","urbana/mdt/-12_-17":"1f433ee55e","urbana/mdt/-12_-2":"9c84c0d8d5","urbana/mdt/-12_10":"a00043ecf8","urbana/mdt/-12_11":"41a0a471e5","urbana/mdt/-12_12":"768d2ff702","urbana/mdt/-12_3":"a8ca522d05","urbana/mdt/-12_4":"4419d45b9e","urbana/mdt/-12_9":"203fb068e6","urbana/mdt/-13_-1":"96c9db26ba","urbana/mdt/-13_-14":"e9fe0a27ea","urbana/mdt/-13_-15":"a86946dff8","urbana/mdt/-13_-2":"18783ee9d2","urbana/mdt/-13_-3":"496e59579a","urbana/mdt/-13_-7":"3681d71bdf","urbana/mdt/-13_-8":"fd5eed67ee","urbana/mdt/-13_3":"1484271edf","urbana/mdt/-13_4":"118a835c50","urbana/mdt/-13_8":"6c2baa26eb","urbana/mdt/-13_9":"aceab89577","urbana/mdt/-14_-1":"6f68bb3e1e","urbana/mdt/-14_-2":"53c9379e44","urbana/mdt/-14_-3":"02ddd7376d","urbana/mdt/-14_-4":"8d98f98b91","urbana/mdt/-14_-5":"619ba594af","urbana/mdt/-14_-6":"dfd7eff8f7","urbana/mdt/-14_-7":"fa55b8c01e","urbana/mdt/-14_-8":"0128a52cb3","urbana/mdt/-14_0":"0eb899f017","urbana/mdt/-14_13":"e3d2dbd1c6","urbana/mdt/-14_14":"054b56c73f","urbana/mdt/-14_8":"865b6d87a5","urbana/mdt/-14_9":"c18f83c385","urbana/mdt/-15_-1":"6072f32a98","urbana/mdt/-15_-3":"a9c0dbcb06","urbana/mdt/-15_-4":"63478d969f","urbana/mdt/-15_-5":"2515101903","urbana/mdt/-15_-6":"faf6d92c89","urbana/mdt/-15_-7":"e478d5b547","urbana/mdt/-15_0":"14280ece61","urbana/mdt/-15_1":"39b5c728ac","urbana/mdt/-15_13":"051bfeb8ee","urbana/mdt/-15_14":"9b89d9ef23","urbana/mdt/-15_6":"6ba779bc2d","urbana/mdt/-15_7":"f9d31717a2","urbana/mdt/-15_8":"ef2bbfeb1e","urbana/mdt/-15_9":"23109e9464","urbana/mdt/-16_0":"d9375e5099","urbana/mdt/-16_1":"84b07cb4f1","urbana/mdt/-16_2":"ed4eb21023","urbana/mdt/-16_4":"a740b1698d","urbana/mdt/-16_5":"ce108f3074","urbana/mdt/-16_6":"be45002806","urbana/mdt/-16_7":"313379bfd8","urbana/mdt/-16_8":"d4cc2cc291","urbana/mdt/-16_9":"388e19ec8a","urbana/mdt/-17_0":"e6143145d7","urbana/mdt/-17_1":"cb5a5bbd69","urbana/mdt/-17_15":"3929886f10","urbana/mdt/-17_16":"20f6194f2d","urbana/mdt/-17_2":"83f23b5f7e","urbana/mdt/-17_3":"cdff53c95a","urbana/mdt/-17_4":"a3aa26cea3","urbana/mdt/-17_5":"750ecab6c7","urbana/mdt/-17_6":"a9fe6fdd43","urbana/mdt/-18_2":"c25dda483c","urbana/mdt/-18_3":"b731fbc4bd","urbana/mdt/-18_4":"c9d07df2ae","urbana/mdt/-18_5":"ff94179709","urbana/mdt/-1_-5":"67b2d67d95","urbana/mdt/-1_-6":"0fb362f32d","urbana/mdt/-1_10":"9d4eeeffec","urbana/mdt/-1_11":"ba930ff8a8","urbana/mdt/-1_12":"58fdb94950","urbana/mdt/-1_13":"218f8f692b","urbana/mdt/-1_14":"48c5c71bf9","urbana/mdt/-1_5":"aaa7317e92","urbana/mdt/-1_6":"3b477783ef","urbana/mdt/-1_7":"21779f9ac5","urbana/mdt/-1_8":"3e5cd3c00c","urbana/mdt/-1_9":"5f852dc0b4","urbana/mdt/-2_-5":"7416e1089e","urbana/mdt/-2_-6":"6011bb6dbc","urbana/mdt/-2_10":"d0b0a10b50","urbana/mdt/-2_11":"5494d2b065","urbana/mdt/-2_12":"7449ff7a83","urbana/mdt/-2_13":"2ab9098e6a","urbana/mdt/-2_14":"ddc63ae27a","urbana/mdt/-2_15":"409c474604","urbana/mdt/-2_16":"e02064130d","urbana/mdt/-2_17":"5bc7155161","urbana/mdt/-2_5":"f63f2bdf18","urbana/mdt/-2_6":"be77f1a0a4","urbana/mdt/-2_7":"2b5e5c6ce3","urbana/mdt/-3_-5":"3a650f8958","urbana/mdt/-3_-6":"80af8ffae2","urbana/mdt/-3_-7":"b5e6c8d5d7","urbana/mdt/-3_-8":"ff56145dad","urbana/mdt/-3_10":"2ab937513b","urbana/mdt/-3_11":"0132e99006","urbana/mdt/-3_14":"90266c9bdc","urbana/mdt/-3_15":"e6be20d8f1","urbana/mdt/-3_16":"5d657254a1","urbana/mdt/-3_17":"b463d69857","urbana/mdt/-3_18":"98771b7288","urbana/mdt/-3_19":"17e7b5484b","urbana/mdt/-3_20":"772af5dedd","urbana/mdt/-3_7":"b80d910358","urbana/mdt/-3_8":"0f7e14090d","urbana/mdt/-3_9":"1a320ed34e","urbana/mdt/-4_-13":"66bb40b73c","urbana/mdt/-4_-14":"b8352ea520","urbana/mdt/-4_-5":"b5803654c7","urbana/mdt/-4_-7":"451a65a32b","urbana/mdt/-4_-8":"407ff24a4e","urbana/mdt/-4_10":"818fb25c47","urbana/mdt/-4_11":"5adcb7eaef","urbana/mdt/-4_15":"7a25bd6fae","urbana/mdt/-4_16":"2b0f73a99a","urbana/mdt/-4_17":"73fd2f8874","urbana/mdt/-4_18":"f73ac29377","urbana/mdt/-4_19":"e28bbe1ccf","urbana/mdt/-4_20":"d99df20120","urbana/mdt/-4_21":"f2032b8be6","urbana/mdt/-4_5":"9f314a9211","urbana/mdt/-4_6":"6c2f4756fd","urbana/mdt/-4_7":"3a77427fa0","urbana/mdt/-4_8":"d6f785fde1","urbana/mdt/-4_9":"2c6f888a6c","urbana/mdt/-5_-13":"950d63399e","urbana/mdt/-5_-14":"55cb0753d7","urbana/mdt/-5_-15":"77eac652cb","urbana/mdt/-5_-4":"abd1137a1b","urbana/mdt/-5_-5":"fcf7853a2e","urbana/mdt/-5_-6":"4babf6d3d3","urbana/mdt/-5_1":"e25415dd71","urbana/mdt/-5_10":"b48698734f","urbana/mdt/-5_11":"e56290dd15","urbana/mdt/-5_12":"7d7f02e1dc","urbana/mdt/-5_13":"4788cd5c49","urbana/mdt/-5_14":"8e1e4289b9","urbana/mdt/-5_15":"61016895b1","urbana/mdt/-5_16":"87774e74b5","urbana/mdt/-5_17":"50b9ba458d","urbana/mdt/-5_2":"c089fdd897","urbana/mdt/-5_3":"d1f8ac0737","urbana/mdt/-5_4":"cf169294ae","urbana/mdt/-5_5":"fb2b529046","urbana/mdt/-5_6":"660f114413","urbana/mdt/-5_7":"df99f3f832","urbana/mdt/-5_8":"92713c0866","urbana/mdt/-5_9":"0a41ca6d63","urbana/mdt/-6_-11":"8e5bede327","urbana/mdt/-6_-12":"dbbbf4de63","urbana/mdt/-6_-13":"739ea0c701","urbana/mdt/-6_-14":"d255366630","urbana/mdt/-6_-15":"37a1f0e444","urbana/mdt/-6_-16":"a716d1f17d","urbana/mdt/-6_-17":"a9eeac19e6","urbana/mdt/-6_-4":"79930a7970","urbana/mdt/-6_-5":"d9d6504817","urbana/mdt/-6_-6":"5570455daa","urbana/mdt/-6_-9":"c83e3528cb","urbana/mdt/-6_0":"3fa1cf3c82","urbana/mdt/-6_1":"e538ca4ae9","urbana/mdt/-6_10":"00d889b8f3","urbana/mdt/-6_11":"698e2016f9","urbana/mdt/-6_12":"740a668ba0","urbana/mdt/-6_13":"d72ada590a","urbana/mdt/-6_14":"b3e385393b","urbana/mdt/-6_16":"9a094e8c54","urbana/mdt/-6_17":"f8d897757a","urbana/mdt/-6_2":"fd311fc2d0","urbana/mdt/-6_3":"cbc01cb38e","urbana/mdt/-6_4":"59dbeeb723","urbana/mdt/-6_5":"3aacad912a","urbana/mdt/-6_6":"08ac43c43c","urbana/mdt/-6_7":"127e1f000c","urbana/mdt/-6_8":"89c6637b82","urbana/mdt/-6_9":"df86f8cddc","urbana/mdt/-7_-10":"169da9f414","urbana/mdt/-7_-11":"b9b9b2eb86","urbana/mdt/-7_-12":"3af1e9ccff","urbana/mdt/-7_-13":"5a02311769","urbana/mdt/-7_-14":"31cb172f5a","urbana/mdt/-7_-15":"83612b42fe","urbana/mdt/-7_-16":"2f4878991d","urbana/mdt/-7_-17":"be0f57102f","urbana/mdt/-7_-5":"8b8aa4c260","urbana/mdt/-7_-6":"dfdc923ce4","urbana/mdt/-7_-7":"5d318d1d4b","urbana/mdt/-7_-8":"4564b44de6","urbana/mdt/-7_-9":"bf3ed1abc0","urbana/mdt/-7_0":"fb159220d2","urbana/mdt/-7_1":"b576676877","urbana/mdt/-7_10":"7f357feb62","urbana/mdt/-7_11":"5b653a4573","urbana/mdt/-7_12":"0e5bb1b493","urbana/mdt/-7_13":"887fa0ec89","urbana/mdt/-7_14":"4b8c690196","urbana/mdt/-7_16":"a224075ab2","urbana/mdt/-7_17":"e7698a4102","urbana/mdt/-7_2":"9de182e717","urbana/mdt/-7_3":"e5a98d0137","urbana/mdt/-7_4":"c22ea5bed8","urbana/mdt/-7_5":"d5344bccfd","urbana/mdt/-7_6":"cf26ceb0c7","urbana/mdt/-7_7":"1d887cbece","urbana/mdt/-7_8":"9b193a4b72","urbana/mdt/-7_9":"d1d6dffd0a","urbana/mdt/-8_-1":"49659f3f0c","urbana/mdt/-8_-10":"eb2d4fe1b9","urbana/mdt/-8_-11":"cdf826443d","urbana/mdt/-8_-12":"17316d2df3","urbana/mdt/-8_-13":"9532406fc8","urbana/mdt/-8_-14":"1d55267dda","urbana/mdt/-8_-15":"f53d394ed9","urbana/mdt/-8_-16":"5f5dc30307","urbana/mdt/-8_-17":"2787a08ed2","urbana/mdt/-8_-5":"4dcfbd4faf","urbana/mdt/-8_-6":"e7817e6a20","urbana/mdt/-8_-7":"26125d76fc","urbana/mdt/-8_-8":"1a393d91eb","urbana/mdt/-8_-9":"10905e7a39","urbana/mdt/-8_0":"f528b690d0","urbana/mdt/-8_1":"93043e3266","urbana/mdt/-8_10":"168e9b6937","urbana/mdt/-8_11":"5cfa50f29f","urbana/mdt/-8_12":"19c2ca004d","urbana/mdt/-8_13":"a12177510f","urbana/mdt/-8_14":"b6059ca8a5","urbana/mdt/-8_17":"f63fb36fb5","urbana/mdt/-8_18":"eecb206012","urbana/mdt/-8_3":"6852795312","urbana/mdt/-8_4":"a089a6d874","urbana/mdt/-8_5":"e3ef7682dd","urbana/mdt/-8_6":"b2c8957481","urbana/mdt/-8_7":"c837954d4b","urbana/mdt/-8_8":"031c8cb0e4","urbana/mdt/-8_9":"81b426be3f","urbana/mdt/-9_-13":"661c7bc81e","urbana/mdt/-9_-14":"52520d79a8","urbana/mdt/-9_-15":"25802b5cc3","urbana/mdt/-9_-16":"9a53c5d40c","urbana/mdt/-9_-17":"38c1e762a2","urbana/mdt/-9_-7":"32d1431aed","urbana/mdt/-9_-8":"f8d82f1aa4","urbana/mdt/-9_10":"0f56313843","urbana/mdt/-9_12":"395df22537","urbana/mdt/-9_13":"b2fd6eab01","urbana/mdt/-9_17":"ea625d4de6","urbana/mdt/-9_18":"13b0394d4c","urbana/mdt/-9_19":"fbc61759b7","urbana/mdt/-9_3":"f5773da439","urbana/mdt/-9_4":"9cef3dc6d9","urbana/mdt/-9_5":"ffb00302b4","urbana/mdt/-9_7":"4da5ae443a","urbana/mdt/-9_8":"2199bc4563","urbana/mdt/-9_9":"59ccb3d898","urbana/mdt/0_-6":"94ed14b7ed","urbana/mdt/0_-7":"35e045b078","urbana/mdt/0_-8":"d09f9ce3a2","urbana/mdt/0_10":"51d8ee26e3","urbana/mdt/0_11":"c4de7a0e03","urbana/mdt/0_12":"3dba17dd4d","urbana/mdt/0_13":"4618450a00","urbana/mdt/0_6":"3ddaee7458","urbana/mdt/0_7":"7cabde40b5","urbana/mdt/0_8":"314f236587","urbana/mdt/0_9":"2e3c19f3bc","urbana/mdt/1_-6":"f252a420f8","urbana/mdt/1_-7":"2105f613c1","urbana/mdt/1_-8":"3e40890309","urbana/mdt/1_10":"7baa6d1155","urbana/mdt/1_11":"2c38a8b0d5","urbana/mdt/1_12":"4e54eb2d71","urbana/mdt/1_13":"a73fb636a2","urbana/mdt/1_17":"9511ab253c","urbana/mdt/1_18":"d7607f2d55","urbana/mdt/1_7":"bcda0321dd","urbana/mdt/1_8":"d721e75a9f","urbana/mdt/1_9":"5a3fa90ea4","urbana/mdt/2_-6":"54c728b63f","urbana/mdt/2_-7":"894c311641","urbana/mdt/2_11":"321ad32f5d","urbana/mdt/2_12":"5d7e4b70bd","urbana/mdt/2_13":"c31027ca2a","urbana/mdt/2_17":"0c4bea999d","urbana/mdt/2_18":"c43a8dc762","urbana/mdt/3_13":"bdd757a131","urbana/mdt/4_9":"10d9799203","urbana/mdt/5_-1":"7576c85c5b","urbana/mdt/5_-2":"9776477208","urbana/mdt/5_10":"a3c3caa328","urbana/mdt/5_11":"978317caae","urbana/mdt/5_12":"55342991df","urbana/mdt/5_9":"c30a63cbd3","urbana/mdt/6_-1":"9e08060beb","urbana/mdt/6_-2":"5c89420d94","urbana/mdt/6_11":"35b2c9b7b5","urbana/mdt/7_-1":"98bdfe03df","urbana/perfil":"e4b1df6169","urbana/mdt/-6_20":"0dc322a1e3","urbana/mdt/-6_21":"93743b51fe","urbana/mdt/-7_18":"3b10069b1f","urbana/mdt/-7_21":"fc69cc1110","urbana/mdt/-8_20":"ca4c8fbd42","urbana/mdt/-8_21":"eec0a30ff4","urbana/mdt/-8_15":"05503a463e","urbana/mdt/-8_16":"0612b76a58","urbana/mdt/-9_15":"ad9ee8306d","urbana/mdt/-9_16":"b55252c806","mdt/-10_-3":"11ef934ce6","mdt/-11_-3":"4c0670d692","mdt/-8_-2":"6ee4c0a2b4","mdt/-8_-3":"8e40dc9399","mdt/-9_-2":"619069c910","mdt/-9_-3":"b18321454e","urbana/mdt/-10_-2":"bfc23ff75e","urbana/mdt/-11_-4":"158334013c","urbana/mdt/-12_-3":"07ea849083","urbana/mdt/-12_-4":"f2af35a2d3","urbana/mdt/-13_-4":"87ba2690f4","urbana/mdt/-10_5":"9290a7a9e2","urbana/mdt/-10_6":"7f66e68d98","urbana/mdt/-13_7":"8942e8f376","urbana/mdt/-14_7":"5ff40aaaf1","urbana/mdt/-9_6":"7f33923a4d","urbana/mdt/-12_0":"f000ea7eba","urbana/mdt/-12_1":"bf0a4a579e","urbana/mdt/-12_2":"c52fb99f2c","urbana/mdt/-13_0":"195018a2b6","urbana/mdt/-13_1":"eb331cf13b","urbana/mdt/-13_2":"3c872de997","urbana/mdt/-14_1":"9389a0308c","urbana/mdt/-10_-18":"072d7cdf5c","urbana/mdt/-10_-19":"4488df3b8e","urbana/mdt/-5_-16":"3b06bbd5c4","urbana/mdt/-5_-17":"126bfa2808","urbana/mdt/-6_-18":"d2eefc1951","urbana/mdt/-6_-19":"7955a77957","urbana/mdt/-7_-18":"c924f4a785","urbana/mdt/-7_-19":"5fbf79b72b","urbana/mdt/-7_-20":"62ffcb867e","urbana/mdt/-8_-18":"437532f438","urbana/mdt/-8_-19":"6b69046e0c","urbana/mdt/-8_-20":"88af6a7335","urbana/mdt/-9_-18":"766acd8c27","urbana/mdt/-9_-19":"f8493a0d52","urbana/mdt/-9_-20":"14b1d866d4","urbana/mdt/-12_-12":"0822b655b0","urbana/mdt/-11_-12":"045a4a2076","urbana/mdt/-11_20":"18db3ff64b","urbana/mdt/-12_19":"6e1f4367db","urbana/mdt/-12_20":"1505d27e29","urbana/mdt/-12_21":"1319b05bac","urbana/mdt/-12_22":"088ec81df1","urbana/mdt/-13_20":"26da39d343","urbana/mdt/-13_21":"b24b183a1c","urbana/mdt/-13_22":"fcdbec5b50","urbana/mdt/-14_20":"c5fba386ea","urbana/mdt/-14_21":"59a5dfd753","urbana/mdt/-14_22":"e43eaf5a1c","urbana/mdt/-15_20":"8feb714b67","urbana/mdt/-15_21":"762e50c92d","urbana/mdt/-15_22":"a30fc52131","urbana/mdt/-16_20":"dc7fd4bd52"}
export async function binario(path,version){
 const sello=version||versionesTerreno[path]
 // Sólo se insiste si falló la red. Un 404 es la respuesta: hay páginas que no existen.
 const b=await insistir(async()=>{
  const r=await fetch('ciudad/'+path+'.bin'+(sello?'?v='+sello:''),path==='siluetas'||path==='hueco94'?{cache:'no-cache'}:undefined)
  return r.ok?r.arrayBuffer():null
 })
 if(!b)throw Error('Falta '+path)
 const a=new Uint8Array(b)
 if(a[0]!==31||a[1]!==139)return b
 // En iPhone descomprimir también falla a veces («The I/O read operation failed») y sin relieve no se abre el juego.
 return insistir(()=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),[200,1000])
}
async function matriz(path,w,h,escala){
 const d=new Int16Array(await binario(path))
 if(d.length!==w*h)throw Error('Dimensiones de '+path)
 const a=new Float32Array(d.length)
 for(let j=0;j<h;j++){
  let acum=0
  for(let i=0,k=j*w;i<w;i++,k++){acum+=d[k];a[k]=acum+(j?a[k-w]:0)}
 }
 for(let i=0;i<a.length;i++)a[i]/=escala
 return a
}
export function cargarPagina(x,z){
 if(esPavlodar)return Promise.resolve(null)
 const i=Math.round(x/768),j=Math.round((z+115)/768),id=i*256+j
 if(filas.has(id)){
  const activa=filas.get(id)
  filas.delete(id);filas.set(id,activa)
  return Promise.resolve(activa)
 }
 if(enCurso.has(id))return enCurso.get(id)
 const ruta=(paginaUrbana(i,j)?'urbana/mdt/':'mdt/')+i+'_'+j
 const req=matriz(ruta,103,103,40).then(d=>{
  filas.set(id,d)
  revisionRelieve++
  // El centro dibujado a mano usa estas cotas incluso al volver de un viaje.
  if(filas.size>96)for(const clave of filas.keys()){
   if(clave===0||clave===256)continue
   filas.delete(clave);break
  }
  return d
 }).finally(()=>enCurso.delete(id))
 enCurso.set(id,req);return req
}
export let fondo,revisionRelieve=0
export async function cargarRelieve(){
 if(esPavlodar)return
 const [m]=await Promise.all([matriz('urbana/horizonte',701,1056,2),cargarPagina(0,-115),cargarPagina(480,-115)])
 fondo=m;revisionRelieve++
}
function mezcla(a,b,c,d,t){return (a+4*b+c+t*(3*(c-a)+t*(3*(a-2*b+c)+t*(-a+3*b-3*c+d))))/6}
function fila(d,i,t){return mezcla(d[i-1],d[i],d[i+1],d[i+2],t)}
export function lejana(x,z){
 if(esPavlodar)return 0
 if(!fondo)return 0
 const X=Math.min(699.999,Math.max(0,x/48+400)),Z=Math.min(1054.999,Math.max(0,z/48+432))
 const i=X|0,j=Z|0,t=X-i,k=j*701+i
 return (fondo[k]*(1-t)+fondo[k+1]*t)*(1-Z+j)+(fondo[k+701]*(1-t)+fondo[k+702]*t)*(Z-j)
}
// Una cuadra se arma con sólo su página cargada. Sus vértices del borde (x = 384 + 768·n, z = 269 + 768·n) ya son de la
// vecina: si falta, el margen de 3 muestras da la misma cota hasta 16 m más allá. El horizonte quedaba hasta 1 m aparte
// y el suelo subía sobre las calzadas.
function margen(x,z){
 for(const a of [-15.9,15.9])for(const b of [-15.9,15.9]){
  const u=Math.round((x+a)/768),v=Math.round((z+115+b)/768),d=filas.get(u*256+v)
  if(d)return cotaPagina(d,u,v,x,z)
 }
}
// Рельеф центральной набережной Иртыша в Павлодаре (от Каирбаевского до Естаевского спуска,
// z = 39743..40422, с длинными пологими переходами к нулю на севере и юге по 303–362 м).
// Источники: геометрия берега, аллей и лестниц OSM (ODbL: way 390862903, 390862926, 390862924,
// 1175113464, 390862893, 436113615, 390862904, 436113629, 390862909, 390862905, 390862908),
// перепад по NASA SRTMGL1 30m (Public Domain). Полный перепад 9,0 м; уровни террас приблизительные.
function suave(t){return t<=0?0:t>=1?1:t*t*(3-2*t)}
function interpZ(pts,z){
 const n=pts.length
 if(z<=pts[0][0])return pts[0][1]
 if(z>=pts[n-1][0])return pts[n-1][1]
 for(let i=1;i<n;i++){
  if(z<=pts[i][0]){
   const a=pts[i-1],b=pts[i]
   return a[1]+(b[1]-a[1])*((z-a[0])/(b[0]-a[0]))
  }
 }
 return pts[n-1][1]
}
const X_TOP=[
 [39440,39600],[39600,39675],[39743,39745],[39794,39724],[39830,39720],
 [39875,39713.8],[39897,39713.8],[39920,39713.8],[39983,39718],[40053,39726],
 [40145,39722],[40200,39716],[40240,39712],[40306,39695],[40366,39682],
 [40422,39686],[40438,39650],[40468,39642],[40530,39590],[40634,39515],[40722,39470]
]
const X_MID=[
 [39750,39698.6],[39769,39690],[39780,39687],[39843,39689.7],
 [39875,39691.4],[39897,39692.5],[39919,39693.5],[39993,39697.5]
]
const X_LOW=[
 [39440,39560],[39600,39625],[39743,39671],[39767,39664],[39774,39663],
 [39845,39666.7],[39877,39668.7],[39898,39670],[39921,39671.3],[39950,39672.7],
 [40014,39675.3],[40140,39676.5],[40212,39675.1],[40335,39660.4],[40405,39650.4],
 [40422,39643.4],[40468,39622],[40530,39565],[40634,39498],[40722,39455]
]
const X_PLAYA=[
 [39440,39540],[39600,39595],[39743,39652],[39830,39652],[39875,39644],
 [39925,39644],[40016,39645],[40140,39643],[40259,39638],[40371,39602],
 [40422,39585],[40530,39535],[40634,39485],[40722,39450]
]
const X_PLAYA_W=[
 [39440,39522],[39600,39565],[39743,39618],[39847,39625],[39895,39610],
 [39930,39616],[40016,39625],[40204,39622],[40310,39608],[40422,39560],
 [40530,39510],[40634,39472],[40722,39448]
]
const X_AGUA=[
 [39440,39516],[39600,39552],[39800,39544],[40000,39549],
 [40200,39538],[40400,39528],[40550,39489],[40722,39448]
]
// Плоские площадки с запасом по сетке земли под объектами слоя dist/pavlodar-paisaje/:
// [x0, x1, z0, z1, h, mx, mz] — 4 фонтана (привязаны к 1-м сетке), 2 перголы и клумбы.
const MESETAS=[
 [39693.8,39713.2,39877.8,39889.2,-1.5,0.8,2.8], // фонтан 542083007 (1м сетка 39694..39713, 39878..39889)
 [39694.98,39713.2,39903.8,39915.2,-1.5,0.8,2.8,0.28], // фонтан 542083009 (1м сетка 39695..39713, 39904..39915)
 [39671.8,39690.2,39878.8,39891.2,-4.5,0.8,2.8], // фонтан 542083006 (1м сетка 39672..39690, 39879..39891)
 [39672.8,39691.2,39904.8,39916.2,-4.5,0.8,2.8], // фонтан 542083008 (1м сетка 39673..39691, 39905..39916)
 [39666.0,39676.0,39773.0,39827.0,-6.0,3.0,3.0], // северная пергола (2м сетка)
 [39672.0,39682.0,39927.0,39987.0,-6.0,3.0,3.0], // южная пергола (2м сетка)
 [39700.0,39714.0,39829.0,39835.0,-1.5,2.5,2.5], // клумба 39707,39832
 [39700.0,39714.0,39853.0,39859.0,-1.5,2.5,2.5], // клумба 39706,39856
 [39713.5,39718.0,39879.0,39889.0,0.0,0.25,1.2],  // клумба 39715.6,39884
 [39713.5,39718.0,39905.0,39915.0,0.0,0.25,1.2],  // клумба 39715.6,39910
 [39684.0,39692.0,40051.0,40069.0,-4.5,3.0,3.0], // клумба 39688,40060
 [39684.0,39692.0,40147.0,40163.0,-4.5,3.0,3.0], // клумба 39688,40155
 [39708.0,39716.0,40123.0,40137.0,-1.5,3.0,3.0], // клумба 39712,40130
 [39676.0,39684.0,40251.0,40269.0,-4.5,3.0,3.0], // клумба 39680,40260
 [39700.0,39708.0,40243.0,40257.0,-1.0,3.0,3.0], // клумба 39704,40250
 [39694.0,39702.0,40313.0,40327.0,0.0,3.0,3.0],  // клумба 39698,40320
]
export function celdaConRelievePavlodar(X,Z,lado=256){
 const z0=Math.max(Z,39440),z1=Math.min(Z+lado,40722)
 if(z0>=z1||X+lado<=37400||X>=39746)return false
 let tope=Math.max(interpZ(X_TOP,z0),interpZ(X_TOP,z1))
 for(const [z,x] of X_TOP)if(z>z0&&z<z1&&x>tope)tope=x
 return X<tope
}
export function alturaPavlodar(x,z){
 if(z<=39440||z>=40722||x>=39746||x<=37400)return 0
 const xTop=interpZ(X_TOP,z)
 if(x>=xTop)return 0
 const wz=z<39743?suave((z-39440)/303):z>40360?suave((40722-z)/362):1
 const wx=x<38000?suave((x-37400)/600):1
 const xLow=interpZ(X_LOW,z)
 const xPlaya=interpZ(X_PLAYA,z)
 const xPlayaW=interpZ(X_PLAYA_W,z)
 const xAgua=interpZ(X_AGUA,z)
 let h
 if(x>=xLow+3.5){
  // В центральной части (z = 39785..39993) есть средняя аллея на -3 м.
  const wm=z>39765&&z<40020?(z<39785?suave((z-39765)/20):z>39993?suave((40020-z)/27):1):0
  const hCont=-6*suave((xTop-x)/Math.max(1,xTop-(xLow+3.5)))
  if(wm>0){
   const xMid=interpZ(X_MID,z)
   let hMid
   if(x>=xMid+2.6)hMid=-3*suave((xTop-x)/Math.max(1,xTop-(xMid+2.6)))
   else if(x>=xMid-2.6)hMid=-3
   else hMid=-3-3*suave((xMid-2.6-x)/Math.max(1,(xMid-2.6)-(xLow+3.5)))
   h=hCont+(hMid-hCont)*wm
  }else h=hCont
 }else if(x>=xLow-4){
  h=-6
 }else if(x>=xPlaya){
  h=-6-1.5*suave((xLow-4-x)/Math.max(1,(xLow-4)-xPlaya))
 }else if(x>=xPlayaW){
  h=-7.5
 }else if(x>=xAgua){
  h=-7.5-1.5*suave((xPlayaW-x)/Math.max(1,xPlayaW-xAgua))
 }else{
  h=-9
 }
 h*=wz*wx
 if(x>=39663&&x<=39719&&z>=39770&&z<=40331){
  for(let i=0;i<MESETAS.length;i++){
   const m=MESETAS[i],mx=x<m[0]&&m[7]!==undefined?m[7]:m[5],mz=m[6]
   if(x<m[0]-mx||x>m[1]+mx||z<m[2]-mz||z>m[3]+mz)continue
   const dx=x<m[0]?m[0]-x:x>m[1]?x-m[1]:0
   const dz=z<m[2]?m[2]-z:z>m[3]?z-m[3]:0
   if(dx===0&&dz===0)return m[4]
   const d=Math.hypot(dx/mx,dz/mz)
   if(d<1)h+=(m[4]-h)*suave(1-d)
  }
 }
 return h
}
export function altura(x,z){
 if(esPavlodar)return alturaPavlodar(x,z)
 const u=Math.round(x/768),v=Math.round((z+115)/768)
 const d=filas.get(u*256+v)
 return d?cotaPagina(d,u,v,x,z):margen(x,z)??lejana(x,z)
}
function cotaPagina(d,u,v,x,z){
 const X=x/8+51-u*96,Z=(z+115)/8+51-v*96
 const i=X|0,j=Z|0,t=X-i,k=j*103+i
 return mezcla(fila(d,k-103,t),fila(d,k,t),fila(d,k+103,t),fila(d,k+206,t),Z-j)
}
export function pendiente(x,z,a,d=10){
 const u=d*Math.sin(a),v=-d*Math.cos(a)
 return (altura(x+u,z+v)-altura(x-u,z-v))/(2*d)
}
export function asentar(g){
 if(g.position.x||g.position.z){g.position.y+=altura(g.position.x,g.position.z);return}
 if(g.geometry){
   const pos=g.geometry.attributes.position
   for(let k=0;k<pos.count;k++)pos.array[3*k+1]+=altura(pos.array[3*k],pos.array[3*k+2])
   pos.needsUpdate=true
   if(g.geometry.boundingSphere)g.geometry.computeBoundingSphere()
 }else for(const o of g.children)asentar(o)
}
