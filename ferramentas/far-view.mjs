// How long the first far view takes on a phone on its side, published version and this one in turns. node ferramentas/far-view.mjs
import { raiz } from './navegador.mjs'
import { abrirNavegador } from './medidor.mjs'
const n = await abrirNavegador(), r = { main: [], new: [] }
for (let i = 0; i < 16; i++) {
  const v = (i + (i >> 1)) % 2 ? 'new' : 'main', c = await n.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), p = await c.newPage(), t0 = Date.now()
  await p.goto(`file://${raiz}${v === 'main' ? 'main/' : ''}mundo.html#m=1`); await p.waitForFunction(() => window.mundo?.cheio(), null, { timeout: 60000 }); const t1 = Date.now()
  await p.evaluate(() => mundo.ver(mundo.alvo.x + 90, mundo.alvo.z, 150)); await p.waitForTimeout(300)
  const pre = []; let ok = false
  while (Date.now() - t1 < 60000 && !(ok = await p.evaluate(() => mundo.cheio()))) { pre.push(await p.evaluate(() => `${mundo.nivel}/${mundo.oficiais.ocupados}/${mundo.apurando}/${mundo.obras.size}/${mundo.retratadas}`)); await p.waitForTimeout(1000) }
  const t2 = Date.now(); r[v].push([(t1 - t0) / 1000, (t2 - t1) / 1000, (t2 - t0) / 1000]); console.log(v, r[v].at(-1).map((x) => x.toFixed(1)).join(' '), ok, await p.evaluate(() => mundo.oficiais.total), pre.filter((_, k) => k % 2 === 0).join(' ')); await c.close()
}
for (const v of ['main', 'new']) console.log('MEDIAN', v, 'open, far, total', [0, 1, 2].map((k) => r[v].map((x) => x[k]).sort((a, b) => a - b)[r[v].length >> 1].toFixed(1)).join(' '))
await n.close()
