// Study: builds the world once for each hour of the day into `saida`: node ferramentas/estudo-horas.mjs <dir>
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { raiz } from './navegador.mjs'
const dir = process.argv[2] ?? '/tmp/horas', arquivo = raiz + 'cena/sol.js', antes = readFileSync(arquivo, 'utf8')
mkdirSync(dir, { recursive: true })
try {
  for (const h of ['amanhecer', 'dourada', 'noite', 'dia']) {
    writeFileSync(arquivo, antes.replace(/HORA = '\w+'/, `HORA = '${h}'`))
    const r = spawnSync('node', [raiz + 'ferramentas/build.mjs', 'mundo.html'], { encoding: 'utf8' })
    if (r.status) throw new Error(r.stderr)
    copyFileSync(raiz + 'mundo.html', `${dir}/${h}.html`)
  }
} finally { writeFileSync(arquivo, antes) }
