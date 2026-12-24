// Photos and films of the people on a plain stage.
//   node ferramentas/palco.mjs [elenco] [rostos] [perto] [jogo]
import { build } from 'esbuild'
import { writeFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { raiz } from './navegador.mjs'

export async function abrirPalco() {
  mkdirSync(raiz + 'fotos', { recursive: true })
  const js = (await build({ entryPoints: [raiz + 'ferramentas/palco.js'], bundle: true, format: 'iife', write: false, charset: 'utf8' })).outputFiles[0].text
  writeFileSync(raiz + 'fotos/palco.html', `<!doctype html><meta charset="utf-8"><body><script>${js.replaceAll('</script', '<\\/script')}</script>`)
  const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const pagina = await navegador.newPage({ viewport: { width: 1600, height: 1000 } }), erros = []
  pagina.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text())); pagina.on('pageerror', (e) => erros.push(String(e)))
  await pagina.goto(`file://${raiz}fotos/palco.html`)
  await pagina.waitForSelector('html[data-pronto]', { timeout: 30000 }).catch((e) => { console.log(erros.join('\n')); throw e })
  return { navegador, pagina, erros }
}

export const OFICIOS = ['padeiro', 'ferreiro', 'carpinteiro', 'pescador', 'taberneiro', 'oleiro', 'tecela', 'lavrador', 'apicultora', 'pedreiro', 'lenhador', 'morador']
// Helpers that run inside the page.
export const PRONTOS = `window.fazer = (o) => ({ id: 1, tipo: 'vizinho', nasceu: -10, some: null, andou: 0, ang: Math.PI / 4, x: 0, z: 0, andando: false, gesto: null, carga: null, trabalhando: false, obra: null, ...o })
window.rodar = (de, ate, dt = 1 / 30, mexer) => { for (let t = de; t < ate; t += dt) { mexer?.(t); palco.quadro(t) } }`

if (import.meta.url === `file://${process.argv[1]}`) {
  const { navegador, pagina, erros } = await abrirPalco()
  await pagina.evaluate(PRONTOS)
  const quais = process.argv.slice(2).length ? process.argv.slice(2) : ['elenco', 'rostos', 'jogo']
  const foto = (nome) => pagina.screenshot({ path: `${raiz}fotos/gente-${nome}.png` })
  const fila = (lista, { passo = 1.3, por = 6, giro = Math.PI / 4, alt, vira = 0 }) => pagina.evaluate(([lista, passo, por, giro, alt, vira]) => {
    const dx = Math.cos(giro), dz = -Math.sin(giro), fx = Math.sin(giro), fz = Math.cos(giro), filas = Math.ceil(lista.length / por)
    const gente = lista.map((o, i) => { const u = ((i % por) - (por - 1) / 2) * passo, w = (Math.floor(i / por) - (filas - 1) / 2) * 2.6; return fazer({ ...o, x: dx * u + fx * w, z: dz * u + fz * w, ang: giro + vira }) })
    palco.vestirGrupo(gente); palco.por(gente); palco.olhar({ giro, alt }); palco.ladeira(0); rodar(0, 1.5)
  }, [lista, passo, por, giro, alt, vira])
  const elenco = OFICIOS.map((oficio, i) => ({ id: 100 + i * 7, oficio }))
  if (quais.includes('elenco')) {
    await fila(elenco, { alt: 2.6 }); await foto('elenco')
    await fila(elenco.map((o, i) => ({ ...o, id: 900 + i * 13 })), { alt: 2.6 }); await foto('elenco-2')
    await fila(elenco, { alt: 2.6, vira: Math.PI }); await foto('costas')
    await fila(elenco, { alt: 2.6, vira: Math.PI / 2 }); await foto('lado')
    await fila(Array.from({ length: 12 }, (_, i) => ({ id: 40 + i, oficio: 'morador', idade: i % 2 ? 'crianca' : 'idoso' })), { alt: 2.6 }); await foto('idades')
  }
  if (quais.includes('rostos')) {
    for (const k of [0, 1]) { await fila(Array.from({ length: 6 }, (_, i) => ({ id: 3 + i * 11 + k * 100, oficio: OFICIOS[(i + k * 6) % 12] })), { passo: 0.62, por: 3, alt: 1.15, vira: 0 }); await pagina.evaluate(() => { const g = palco.gente(); palco.olhar({ y: 1.25, alt: 1.3 }); rodar(1.5, 1.7) }); await foto('rostos-' + (k + 1)) }
  }
  if (quais.includes('perto')) { await fila(elenco.slice(0, 3), { passo: 1.1, por: 3, alt: 1.05 }); await foto('perto'); await fila(elenco.slice(0, 3), { passo: 1.1, por: 3, alt: 1.05, vira: Math.PI * 0.8 }); await foto('perto-costas') }
  if (quais.includes('jogo')) { await fila([...elenco, ...elenco.map((o) => ({ ...o, id: o.id + 500 }))], { por: 8, passo: 1.6, alt: 12 }); await foto('de-jogo'); await fila([...elenco, ...elenco.map((o) => ({ ...o, id: o.id + 500 }))], { por: 8, passo: 2, alt: 30 }); await foto('de-longe') }
  console.log(erros.join('\n') || 'sem erros')
  await navegador.close()
}
