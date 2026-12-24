// Draws the step-by-step pictures of docs/assets from the real generators and materials: node ferramentas/fotos-assets.mjs [name ...]
// The page side is `fotos-assets-palco.js`. It is bundled here on the fly, so the pictures always follow the code as it is now.
// Needs Google Chrome and ffmpeg.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { raiz } from './navegador.mjs'

const saida = raiz + 'docs/media/assets/', LIMITE = { webp: 600e3, gif: 1.5e6 }, TOTAL = 12e6
mkdirSync(saida, { recursive: true })
const rascunho = mkdtempSync(join(tmpdir(), 'fotos-assets-'))
// Some steps only exist inside a generator. The pictures listen in on the real run, so no recipe is written twice:
// the file is bundled with a few extra lines at its end, and nothing on disk changes.
const ESPIA = {
  name: 'espia',
  setup(b) {
    b.onLoad({ filter: /gerador[\\/]flora\.js$/ }, ({ path }) => {
      const texto = readFileSync(path, 'utf8'), alvo = 'function ramificar('
      if (!texto.includes(alvo)) throw new Error('gerador/flora.js no longer has ramificar(): update the pictures')
      return {
        loader: 'js',
        contents: texto.replace(alvo, 'function ramificarSemEspia(') + `
export const espiado = {}
function ramificar(s, o) {
  const alvos = []
  const nos = ramificarSemEspia(s, { ...o, sorteia: () => { const p = o.sorteia(); alvos.push(p); return p } })
  espiado.ultima = { nos, alvos, o }
  return nos
}
export { folha, novoMolde }
`,
      }
    })
  },
}
const js = (await build({ plugins: [ESPIA], entryPoints: [raiz + 'ferramentas/fotos-assets-palco.js'], bundle: true, format: 'iife', write: false, charset: 'utf8' })).outputFiles[0].text
writeFileSync(join(rascunho, 'palco.html'), `<!doctype html><meta charset="utf-8"><body><script>${js.replaceAll('</script', '<\\/script')}</script>`)

const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const pagina = await navegador.newPage(), erros = []
pagina.on('pageerror', (e) => erros.push(String(e)))
pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
await pagina.goto(pathToFileURL(join(rascunho, 'palco.html')).href)
await pagina.waitForSelector('html[data-pronto]', { timeout: 30000 }).catch((e) => { console.log(erros.join('\n')); throw e })

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed')
}
const png = (nome, url) => writeFileSync(nome, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))
function conferir(nome) {
  const t = statSync(saida + nome).size, teto = LIMITE[nome.split('.').pop()]
  console.log(nome, `${Math.round(t / 1024)} KB`, t > teto ? 'TOO BIG' : '')
  if (t > teto) process.exitCode = 1
}

// Every scene gets the page anew: the daylight rewrites Three.js's shaders for good, and the grey towers keep a sun of their own.
const abrir = async () => {
  await pagina.goto(pathToFileURL(join(rascunho, 'palco.html')).href)
  await pagina.waitForSelector('html[data-pronto]', { timeout: 30000 }).catch((e) => { console.log(erros.join('\n')); throw e })
}
const todas = await pagina.evaluate(() => Object.keys(window.cenas))
const pedidas = process.argv.slice(2)
for (const nome of pedidas.length ? pedidas : todas) {
  if (!todas.includes(nome)) throw new Error(`no scene called ${nome}; the scenes are ${todas.join(', ')}`)
  await abrir()
  const r = await pagina.evaluate((n) => window.cenas[n](), nome)
  if (r.foto) {
    png(join(rascunho, nome + '.png'), r.foto)
    ffmpeg(['-i', join(rascunho, nome + '.png'), '-c:v', 'libwebp', '-quality', String(r.q ?? 86), saida + nome + '.webp'])
    conferir(nome + '.webp')
  } else {
    // A film: the page keeps the frames coming one at a time, so none of them is held twice in memory.
    const pasta = mkdtempSync(join(rascunho, 'q-'))
    for (let k = 0; k < r.quadros; k++) png(join(pasta, String(k).padStart(4, '0') + '.png'), await pagina.evaluate((k) => window.quadro(k), k))
    ffmpeg(['-framerate', String(r.fps), '-i', join(pasta, '%04d.png'), '-vf', `tpad=stop_mode=clone:stop_duration=${r.pausa ?? 2},split[a][b];[a]palettegen=max_colors=${r.cores ?? 128}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, saida + nome + '.gif'])
    conferir(nome + '.gif')
  }
}
await navegador.close()
rmSync(rascunho, { recursive: true })
if (erros.length) { console.log(erros.join('\n')); process.exitCode = 1 }
const soma = readdirSync(saida).reduce((s, f) => s + statSync(saida + f).size, 0)
console.log(`docs/media/assets: ${(soma / 1e6).toFixed(1)} MB`)
if (soma > TOTAL) process.exitCode = 1
