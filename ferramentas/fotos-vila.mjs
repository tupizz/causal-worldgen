// Finished view of each village: node ferramentas/fotos-vila.mjs 1 2 3
import { mkdirSync } from 'node:fs'
import { abrir, raiz } from './navegador.mjs'
const quais = process.argv.slice(2)
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador, novaPagina } = await abrir({ arquivo: 'vila.html', escala: 2 })
await Promise.all((quais.length ? quais : ['1', '2', '3']).map(async (n) => {
  const p = await novaPagina(`captura&torre=${n}`)
  await p.evaluate(() => ruina.quadro(899, 4))
  await p.screenshot({ path: `${raiz}fotos/vila-${n}.png` })
  console.log(n, await p.evaluate(() => JSON.stringify({ ms: Math.round(ruina.estado.geracao), tri: ruina.estado.malhas.triangulos, pecas: ruina.estado.torre.pecas.length, total: ruina.estado.torre.total, obras: ruina.estado.torre.terrenos.map((t) => t.tipo).join(', ') })), p.erros.filter((e) => !e.includes('debug_renderer')))
}))
await navegador.close()
