// The village, the builder's game and the plant bench on two builds, for comparing before and after:
//   node ferramentas/fotos-paginas.mjs folder-with-the-pages folder-for-the-pictures
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { abrirNavegador } from './medidor.mjs'
const [paginas, pasta] = process.argv.slice(2)
mkdirSync(pasta, { recursive: true })
const navegador = await abrirNavegador(), t0 = Date.now()
const abrir = async (nome, busca, tela = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }) => {
  const p = await (await navegador.newContext(tela)).newPage()
  p.on('pageerror', (e) => console.log('ERRO', nome, String(e))); p.on('console', (e) => e.type() === 'error' && console.log('ERRO', nome, e.text().slice(0, 1500)))
  await p.goto(`file://${resolve(paginas)}/${nome}.html${busca}`)
  return p
}
const guardar = (p, nome) => p.screenshot({ path: `${pasta}/${nome}.jpg`, type: 'jpeg', quality: 92 })
await Promise.all([
  (async () => { const p = await abrir('vila', '?captura&torre=1'); await p.waitForSelector('html[data-pronto]', { state: 'attached' }); await p.evaluate(() => ruina.quadro(899, 1)); await guardar(p, 'vila'); await p.evaluate(() => ruina.quadro(899, 4)); await guardar(p, 'vila-perto') })(),
  (async () => { const p = await abrir('construtor', '?vila=1&captura'); await p.waitForFunction(() => window.jogo); await p.evaluate(() => { jogo.estado.zoom = 1.8; for (let q = 0; q < 30; q++) { jogo.andar(1 / 30); jogo.desenhar(1 / 30) } }); await guardar(p, 'construtor') })(),
  (async () => { const p = await abrir('bancada', ''); for (const sp of ['carvalho', 'papoula']) { await p.click(`[data-sp=${sp}]`); await p.waitForTimeout(3500); await guardar(p, `bancada-${sp}`) } })(),
])
await navegador.close(); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`)
