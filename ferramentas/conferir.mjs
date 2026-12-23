// Checks the finished geometry of many towers, without reusing the generator's own support rules.
//   node ferramentas/conferir.mjs [how many seeds]   (split across worker threads)
import { createHash } from 'node:crypto'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { gerarTorre, receitaAleatoria, TORRES } from '../gerador/torre.js'

const caixaDe = (p) => {
  const c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  const ver = (v, i) => { if (v < c[i]) c[i] = v; if (v > c[i + 3]) c[i + 3] = v }
  if (p.planta) p.planta.pos.forEach((v, i) => ver(v, i % 3))
  else for (const f of p.solidos.flat()) for (const q of f) q.forEach(ver)
  return c
}
const FOLGA = 0.045
const toca = (a, b) => [0, 1, 2].every((i) => a[i] - FOLGA <= b[i + 3] && b[i] - FOLGA <= a[i + 3])
const digital = (t) => {
  const h = createHash('sha1')
  for (const p of t.pecas) h.update(p.tipo).update(Float64Array.from(p.planta ? p.planta.pos : p.solidos.flat(3)))
  return h.digest('hex')
}


function conferir(receitas) {
  const falhas = [], digitais = []
  let pecas = 0
  const anotar = (tipo, detalhe) => falhas.push([tipo, detalhe])
  for (const { r, repetir } of receitas) {
    const t = gerarTorre(r)
    pecas += t.pecas.length
    digitais.push(digital(t))
    if (repetir && digital(gerarTorre(r)) !== digitais.at(-1)) anotar('mesma semente, torre diferente', r.nome)
    const caixas = t.pecas.map(caixaDe)
    if (caixas.some((c) => c.some((v) => !Number.isFinite(v)))) anotar('peça sem forma', r.nome)
    caixas.forEach((c, i) => {
      if (c[1] <= 0.05) return
      // A beam may also be socketed into a stone that starts at its own height; stones must rest on something lower.
      const encaixe = t.pecas[i].tipo === 'viga' ? FOLGA : 0
      const apoia = (o) => o[1] < c[1] + encaixe && toca(c, o)
      for (let j = 0; j < i; j++) if (apoia(caixas[j])) return
      const depois = caixas.some((o, j) => j > i && apoia(o))
      anotar(depois ? 'aparece antes do apoio' : 'flutua', `${r.nome} ${t.pecas[i].tipo} y=${c[1].toFixed(2)} ordem=${t.pecas[i].ordem.toFixed(1)}`)
    })
  }
  return { falhas, digitais, pecas }
}

if (!isMainThread) parentPort.postMessage(conferir(workerData))
else {
  const quantas = Number(process.argv[2] ?? 300)
  const receitas = [...TORRES.map((r) => ({ r, repetir: true })), ...Array.from({ length: quantas }, (_, i) => ({ r: receitaAleatoria(i + 1), repetir: i < 20 }))]
  const n = Math.max(1, Math.min(8, availableParallelism() - 4))
  const partes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, erro) => {
    new Worker(new URL(import.meta.url), { workerData: receitas.filter((_, i) => i % n === k) }).once('message', ok).once('error', erro)
  })))
  const falhas = Object.groupBy(partes.flatMap((p) => p.falhas), ([tipo]) => tipo)
  const digitais = new Set(partes.flatMap((p) => p.digitais))
  console.log(`${receitas.length} torres, ${partes.reduce((t, p) => t + p.pecas, 0)} peças`)
  if (digitais.size !== receitas.length) falhas['sementes diferentes, torre igual'] = [['', receitas.length - digitais.size]]
  for (const [k, v] of Object.entries(falhas)) console.log(`FALHA ${k}: ${v.length}`, v.slice(0, 8).map((f) => f[1]))
  if (!Object.keys(falhas).length) console.log('ok: nada flutua, nada aparece antes do apoio, mesma semente dá a mesma torre')
  process.exitCode = Object.keys(falhas).length ? 1 : 0
}
