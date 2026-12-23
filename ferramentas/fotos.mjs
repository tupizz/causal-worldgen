// Finished view of each tower, for a quick look: node ferramentas/fotos.mjs 1 2 3
import { mkdirSync } from 'node:fs'
import { abrir, raiz } from './navegador.mjs'
const quais = process.argv.slice(2)
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador, novaPagina } = await abrir()
await Promise.all((quais.length ? quais : ['1', '2', '3', '4', '5', '6']).map(async (n) => {
  const p = await novaPagina(`captura&torre=${n}`)
  await p.evaluate(() => ruina.quadro(320))
  await p.screenshot({ path: `${raiz}fotos/torre-${n}.png` })
  console.log(n, await p.evaluate(() => JSON.stringify({ ms: Math.round(ruina.estado.geracao), tri: ruina.estado.malhas.triangulos, pecas: ruina.estado.torre.pecas.length, total: ruina.estado.torre.total, gpu: ruina.renderer.getContext().getParameter(37446) })), p.erros)
}))
await navegador.close()
