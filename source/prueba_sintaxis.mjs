// Проверяет синтаксис всех JS-модулей в dist, не выполняя их.
import {readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import vm from 'node:vm'

if (!vm.SourceTextModule) {
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', fileURLToPath(import.meta.url)], {stdio: 'inherit'})
  process.exit(r.status ?? 1)
}
const raiz = fileURLToPath(new URL('../dist/', import.meta.url))
const archivos = readdirSync(raiz, {recursive: true}).filter(f => /\.m?js$/.test(f)).sort()
let errores = 0
for (const f of archivos) {
  const codigo = readFileSync(join(raiz, f), 'utf8')
  try {
    new vm.SourceTextModule(codigo, {identifier: f})
  } catch (e) {
    // Классический скрипт без import/export может допускать то, что запрещено в модуле.
    if (!/^\s*(import|export)\b/m.test(codigo)) {
      try { new vm.Script(codigo, {filename: f}); continue } catch {}
    }
    errores++
    console.error(`dist/${f}: ${e.name}: ${e.message}`)
  }
}
if (archivos.length < 100) { console.error('Слишком мало модулей в dist'); process.exit(1) }
if (errores) process.exit(1)
console.log(`Синтаксис в порядке: ${archivos.length} модулей`)
