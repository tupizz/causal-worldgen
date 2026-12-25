// Compares what pages cost, each scene measured on every page in turns so a busy machine weighs on all alike.
//   node ferramentas/medir-mundo.mjs [--rodadas 3] [--cenas vila,longe] [--freio 4] [--hora 11] [--partes] antes.html mundo.html
import { resolve } from 'node:path'
import { raiz } from './navegador.mjs'
import { CENAS, PARTES, abrirNavegador, abrirMedida, resumir, quantil } from './medidor.mjs'

const args = process.argv.slice(2), opcao = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1] }, chave = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0 }
const rodadas = +opcao('--rodadas', 3), quais = opcao('--cenas', Object.keys(CENAS).join()).split(','), freio = +opcao('--freio', 4), comPartes = chave('--partes'), mundo = `?hora=${opcao('--hora', 11)}#m=2`
const paginas = (args.length ? args : [raiz + 'mundo.html']).map((p) => resolve(p)), nomes = paginas.map((p) => p.split('/').pop())
const navegador = await abrirNavegador(), media = (l) => quantil(l, 0.5), f = (v, c = 2) => v.toFixed(c).padStart(7)

for (const celular of [false, true]) {
  const cenas = quais.filter((c) => !!CENAS[c].celular === celular)
  if (!cenas.length) continue
  // Full speed for the GPU, a slowed processor for the CPU: two pages of each, so neither measure disturbs the other.
  const soltas = [], freadas = []
  for (const a of paginas) { const m = await abrirMedida(navegador, a, { celular, mundo }); await m.parar(); soltas.push(m) }
  for (const a of paginas) { const m = await abrirMedida(navegador, a, { celular, freio, mundo }); await m.parar(); freadas.push(m) }
  console.log(`\n${celular ? 'celular 390x844' : 'tela 1440x900 (2x)'}`)
  paginas.forEach((_, i) => console.log(`  ${nomes[i].padEnd(22)} pronta em ${f(soltas[i].pronta, 1)} s | com CPU ${freio}x mais lenta ${f(freadas[i].pronta, 1)} s`))
  for (const c of cenas) {
    const q = CENAS[c], r = paginas.map(() => [])
    for (let volta = 0; volta < rodadas; volta++) for (const i of volta % 2 ? [...paginas.keys()].reverse() : paginas.keys()) {
      await soltas[i].ir(q); const g = resumir(await soltas[i].medir({ quadros: comPartes ? 30 : 90, partes: comPartes ? PARTES : [], anda: q.anda, gira: q.gira })); await soltas[i].parar()
      await freadas[i].ir(q); const h = resumir(await freadas[i].medir({ quadros: 90, partes: [], anda: q.anda, gira: q.gira, repete: 1 })); await freadas[i].parar()
      r[i].push({ ...g, cpu: h.cpu, cpuRuim: h.cpuRuim })
    }
    console.log(`\n${q.nome}`)
    for (const i of paginas.keys()) {
      const v = (k) => media(r[i].map((x) => x[k]))
      // Ratios are taken round by round, so what the machine was doing cancels out.
      const contra = (k) => (i ? ` (${Math.round(media(r[i].map((x, n) => x[k] / r[0][n][k])) * 100)}%)` : '')
      console.log(`  ${nomes[i].padEnd(22)} GPU ${f(v('gpu'))} ms${contra('gpu')} | CPU ${freio}x ${f(v('cpu'), 1)} ms${contra('cpu')}, 5% piores ${f(v('cpuRuim'), 1)} | ${Math.round(v('tri') / 1000)} mil triângulos | ${Math.round(v('chamadas'))} chamadas`)
      if (comPartes) console.log('      ' + PARTES.map((p) => `${p} ${media(r[i].map((x) => x.partes[p].gpu)).toFixed(2)} ms ${Math.round(media(r[i].map((x) => x.partes[p].tri)) / 1000)}k ${Math.round(media(r[i].map((x) => x.partes[p].chamadas)))}ch`).join(' | '))
    }
  }
  for (const i of paginas.keys()) { const m = await soltas[i].memoria(); console.log(`  ${nomes[i].padEnd(22)} memória: JS ${m.js.toFixed(0)} MB, na placa ${m.gpu.toFixed(0)} MB${soltas[i].erros.length ? ` | ERROS ${soltas[i].erros[0]}` : ''}`) }
  for (const m of [...soltas, ...freadas]) await m.fechar()
}
await navegador.close()
