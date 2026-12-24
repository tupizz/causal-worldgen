// The engine in two languages: the same seed must give the same world, and the English must have no Portuguese in it.
// In both, an empty reserved plot speaks only of the house to come.
// node ferramentas/conferir-lingua.mjs [first seed ...]
import { criarEngine } from '../engine/engine.js'
import { vidaDaVila } from '../engine/crescer.js'
import { portugues } from './portugues.mjs'

const sementes = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1, 7, 23]
let falhas = 0, frases = 0, vilasVistas = 0
const falhar = (o, detalhe) => { if (++falhas <= 20) console.log('FALHA', o, detalhe) }
// Keys that hold words. Everything else must be equal in both languages.
const PALAVRAS = new Set(['nome', 'razoes', 'porque', 'cobre', 'motivo', 'plano', 'promessa', 'cobrira', 'f', 'cargo', 'onde'])
const semPalavras = (o) => JSON.stringify(o, (k, v) => (PALAVRAS.has(k) ? undefined : ArrayBuffer.isView(v) ? Array.from(v) : k === 'vila' || k === 'estrada' || k === 'destino' || k === 'trecho' || k === 'agua' ? undefined : v))

// What a sentence about a house not yet built must have. \b does not know accented letters, so the edges are spelt out.
const POR_VIR = { pt: /(?<!\p{L})(vai|vão|será|serão|ficará|virá|chegará)(?!\p{L})/iu, en: /\bwill\b|\byet to\b/i }
let reservados = 0
for (const semente of sementes) {
  const pt = criarEngine({ semente }), en = criarEngine({ semente, lingua: 'en' }), nomes = new Set()
  const vilas = pt.vilas(0, 0, 500), outras = en.vilas(0, 0, 500)
  if (semPalavras(vilas) !== semPalavras(outras)) falhar('mesmas vilas', semente)
  for (const v of pt.vilas(0, 0, 1500)) nomes.add(v.nome)
  const ler = (texto, onde) => {
    for (const t of texto) {
      if (typeof t !== 'string') { falhar(`texto faltando em ${onde}`, String(t)); continue }
      // River and lake names are recognised by their first word.
      const achou = portugues(t.replace(/\b(Rio|Ribeiro|Lagoa) (d[aeo]s? )?\p{Lu}\p{Ll}+( d[ao]s? \p{Lu}\p{Ll}+)?/gu, 'X'), nomes)
      frases++
      if (achou) falhar(`português em ${onde}`, `"${achou}" em: ${t}`)
    }
  }
  const comparar = (a, b, onde) => { if (semPalavras(a) !== semPalavras(b)) falhar('mesmo mundo', `${semente} ${onde}`) }
  for (let k = 0; k < vilas.length; k++) {
    const v = vilas[k], w = outras[k], p = pt.planta(v), q = en.planta(w)
    vilasVistas++
    comparar(p.lotes, q.lotes, `lotes de ${v.nome}`); comparar(p.futuros, q.futuros, `futuros de ${v.nome}`)
    for (const [i, t] of [...p.lotes, ...p.futuros].entries()) {
      const a = pt.porque(t.x, t.z), b = en.porque(t.x, t.z)
      comparar(a.forma, b.forma, `toque em ${t.id}`)
      if (a.razoes.length !== b.razoes.length) falhar('mesmas razões', `${semente} ${t.id}`)
      ler([b.nome, ...b.razoes], 'toque')
      ler([[...q.lotes, ...q.futuros][i].nome ?? ''], 'lote') // the church and the well have no name
    }
    for (const t of p.futuros) for (const [lingua, m] of [['pt', pt], ['en', en]]) {
      const { razoes } = m.porque(t.x, t.z)
      reservados++
      for (const r of razoes) if (!POR_VIR[lingua].test(r)) falhar('lote vazio fala de casa pronta', `${semente} ${t.id}: ${r}`)
    }
    const x = vidaDaVila(pt, v), y = vidaDaVila(en, w)
    comparar(x.gente, y.gente, `gente de ${v.nome}`); comparar(x.obras, y.obras, `obras de ${v.nome}`)
    for (const g of y.gente) ler([g.nome, g.cargo ?? '', ...g.dia.map((s) => s.f), ...(g.obra ?? []).map((s) => s.f)], 'gente')
    for (const o of y.obras) ler([...o.etapas.map((e) => e.nome), ...o.montes.map((m) => m.nome), o.lote.nome, ...o.lote.porque], 'obra')
  }
  for (let x = -400; x <= 400; x += 23) for (let z = -400; z <= 400; z += 23) {
    const a = pt.porque(x, z), b = en.porque(x, z)
    if (a.razoes.length !== b.razoes.length) falhar('mesmas razões', `${semente} ${x},${z}`)
    ler([b.nome, ...b.razoes], 'chão')
    // Before dawn and early in the morning the same places also speak of the mist.
    if ((x + z) % 3 === 0) for (const hora of [3, 7]) { const c = pt.porque(x, z, hora).razoes, d = en.porque(x, z, hora).razoes; if (c.length !== d.length) falhar('mesma neblina', `${semente} ${x},${z}`); ler(d.slice(b.razoes.length), 'neblina') }
  }
}
console.log(`${vilasVistas} vilas e ${frases} frases em inglês lidas, ${reservados} cartões de lote vazio, ${falhas} falhas`)
process.exit(falhas ? 1 : 0)
