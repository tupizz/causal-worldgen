// The same views of the endless world on two builds of the page, for comparing matter and air before and after a change.
//   node ferramentas/fotos-materia.mjs page.html folder [--mundos 2,7] [--horas 7,12,18.5,22] [--vistas perto,vila,longe] [--celular] [--rio]
// `--rio` looks at the water beside the village instead of its middle.
// One page serves every hour and distance of a world: the clock is moved, not the page opened again.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { abrirNavegador } from './medidor.mjs'
import { DIA, segundoDe } from '../engine/hora.js'
import { criarEngine } from '../engine/engine.js'

const args = process.argv.slice(2), opcao = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1] }, chave = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0 }
const mundos = opcao('--mundos', '2').split(','), horas = opcao('--horas', '7,12,18.5,22').split(',').map(Number), vistas = opcao('--vistas', 'perto,vila,longe').split(','), celular = chave('--celular'), rio = chave('--rio')
const [pagina, pasta] = args, ALTURA = { perto: 7, vila: 24, longe: 100 }
mkdirSync(pasta, { recursive: true })
const navegador = await abrirNavegador(), t0 = Date.now()
const ctx = await navegador.newContext(celular ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
for (const m of mundos) {
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('ERRO', String(e))); p.on('console', (e) => e.type() === 'error' && console.log('ERRO', e.text().slice(0, 1500)))
  await p.goto(`file://${resolve(pagina)}?captura#m=${m}`); await p.waitForSelector('html[data-pronto]', { state: 'attached', timeout: 180000 })
  let casa = await p.evaluate(() => [mundo.alvo.x, mundo.alvo.z])
  if (rio) { const a = criarEngine({ semente: Number(m) }).vilas(...casa, 400).find((v) => v.agua)?.agua; if (a) casa = [a.x, a.z]; else console.log(`mundo ${m}: sem água perto da vila`) }
  for (const v of vistas) {
    await p.evaluate(([x, z, a]) => mundo.ver(x, z, a, Math.PI / 4), [...casa, ALTURA[v]])
    await p.waitForTimeout(300); await p.waitForFunction(() => mundo.cheio(), null, { timeout: 120000 })
    for (const h of horas) {
      await p.evaluate((t) => mundo.relogio.por(t), 2 * DIA + segundoDe(h))
      // The pictures of plants follow the light a few per frame, first their outlines for the shadows and then their colours: a jump of
      // hours needs both rounds, and until the last one the far woods still show the light of the hour before.
      await p.evaluate(() => { const f = mundo.figuras; f.vezes = 0; f.contada ??= (f.acompanhar = ((era) => (...x) => { f.vezes++; return era(...x) })(f.acompanhar), true) })
      await p.waitForFunction(() => mundo.figuras.vezes > 2 * Math.ceil(mundo.figuras.malhas.length / 7) + 6, null, { timeout: 120000 })
      // The water takes its reflection again every 0.7 s: before that it still shows the colours of the hour before.
      await p.waitForTimeout(1000)
      await p.screenshot({ path: `${pasta}/m${m}-${v}-${h}${celular ? '-celular' : ''}.jpg`, type: 'jpeg', quality: 92 })
    }
  }
  await p.close()
}
await navegador.close()
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`)
