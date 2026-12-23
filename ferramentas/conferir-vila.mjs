// Checks the finished geometry of many villages from the pieces alone, without the planner's own rules.
//   node ferramentas/conferir-vila.mjs [how many seeds]   (split across worker threads)
import { createHash } from 'node:crypto'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { gerarVila, vilaAleatoria, VILAS } from '../gerador/vila.js'
import { modelo } from '../gerador/flora.js'

const FOLGA = 0.045
const guardados = new WeakMap(), caixas_ = new WeakMap()
const caixaDe = (p) => caixas_.get(p) ?? caixas_.set(p, caixa(pontosDe(p))).get(p)
const pontosDe = (p) => guardados.get(p) ?? guardados.set(p, lerPontos(p)).get(p)
const lerPontos = (p) => {
  if (!p.flora) return p.solidos.flat(2)
  // A plant is a shared model placed in the village: a sample of its corners is enough here.
  const { sp, v, x, y = 0, z, giro = 0, k = 1 } = p.flora, m = modelo(sp, v).pos, c = Math.cos(giro), q = Math.sin(giro), r = []
  for (let i = 0; i < m.length; i += 3 * Math.max(1, Math.floor(m.length / 900))) r.push([x + (m[i] * c + m[i + 2] * q) * k, y + m[i + 1] * k, z + (-m[i] * q + m[i + 2] * c) * k])
  return r
}
const caixa = (pts) => {
  const c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (const q of pts) for (let i = 0; i < 3; i++) { if (q[i] < c[i]) c[i] = q[i]; if (q[i] > c[i + 3]) c[i + 3] = q[i] }
  return c
}
const toca = (a, b) => [0, 1, 2].every((i) => a[i] - FOLGA <= b[i + 3] && b[i] - FOLGA <= a[i + 3])
const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
function contorno(pts) {
  const p = pts.map((q) => [q[0], q[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const meia = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cruz(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q) } h.pop(); return h }
  return [...meia(p), ...meia([...p].reverse())]
}
// How deep two convex outlines enter each other (0 when apart).
function invasao(A, B) {
  let menor = Infinity
  for (const C of [A, B]) for (let i = 0; i < C.length; i++) {
    const [p, q] = [C[i], C[(i + 1) % C.length]], comp = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (comp < 1e-6) continue
    const n = [(q[1] - p[1]) / comp, (p[0] - q[0]) / comp], faixa = (D) => { const v = D.map((c) => c[0] * n[0] + c[1] * n[1]); return [Math.min(...v), Math.max(...v)] }
    const [a, b] = [faixa(A), faixa(B)]
    menor = Math.min(menor, a[1] - b[0], b[1] - a[0])
    if (menor <= 0) return 0
  }
  return menor
}
const dentro = (C, x, z) => C.every((p, i) => cruz(p, C[(i + 1) % C.length], [x, z]) > 0)
const digital = (v) => { const h = createHash('sha1'); for (const p of v.pecas) h.update(p.tipo).update(Float64Array.from(p.flora ? [p.flora.x, p.flora.y, p.flora.z, p.flora.giro, p.flora.k, p.flora.v] : p.solidos.flat(3))); return h.digest('hex') }

function conferir(receitas) {
  const falhas = [], digitais = [], casas = []
  let pecas = 0
  for (const { r, repetir } of receitas) {
    const v = gerarVila(r), anotar = (tipo, d) => falhas.push([tipo, `semente ${r.semente}: ${d}`])
    pecas += v.pecas.length
    digitais.push(digital(v))
    if (repetir && digital(gerarVila(r)) !== digitais.at(-1)) anotar('mesma semente, vila diferente', '')
    const lugar = new Map([...v.terrenos, ...v.avulsas].map((t) => [t.id, t]))
    const conta = (f) => [...lugar.values()].filter((t) => f(t.tipo)).length
    for (const t of ['ponte', 'igreja', 'moinho d’água', 'moinho de vento', 'torre em ruínas', 'poço']) if (conta((x) => x === t) !== 1) anotar('falta na vila', t)
    casas.push(conta((x) => x.startsWith('casa')))
    if (casas.at(-1) < 7) anotar('poucas casas', casas.at(-1))
    const margem = v.agua.margem
    const naAgua = (x, z, folga = 0) => { const m = margem.reduce((a, b) => (Math.abs(b[1] - z) < Math.abs(a[1] - z) ? b : a)); return Math.abs(m[1] - z) < 0.5 && Math.abs(x - m[0]) < m[2] + folga }

    // Each building stands on its own: boxes are measured square to that building, not to the village.
    const porObra = new Map()
    for (const p of v.pecas) if (p.obra) (porObra.get(p.obra) ?? porObra.set(p.obra, []).get(p.obra)).push({ p, pts: pontosDe(p) })
    const plantaBaixa = new Map(), noChao = new Map(), soltas = []
    for (const [id, lista] of porObra) {
      const t = lugar.get(id)
      if (!t) { anotar('obra sem nome', id); continue }
      const c = Math.cos(t.giro ?? 0), k = Math.sin(t.giro ?? 0)
      const caixas = lista.map(({ pts }) => caixa(pts.map(([x, y, z]) => [x * c - z * k, y, x * k + z * c])))
      if (caixas.some((b) => b.some((n) => !Number.isFinite(n)))) anotar('peça sem forma', t.tipo)
      caixas.forEach((b, i) => {
        const { p } = lista[i]
        if (p.flora) return
        if (b[1] <= 0.05) return
        // Rafters and tiles slope: they rest on something that starts below their middle.
        // Turning parts and the bell hang from their axle or beam; everything else rests on something lower.
        const preso = p.gira || p.pende, encaixe = ['viga', 'telha'].includes(p.tipo) ? Math.max(FOLGA, (b[4] - b[1]) / 2) : 0
        const apoia = (o) => (preso || o[1] < b[1] + encaixe) && toca(b, o)
        for (let j = 0; j < i; j++) if (apoia(caixas[j])) return
        anotar(caixas.some((o, j) => j > i && apoia(o)) ? 'aparece antes do apoio' : 'flutua', `${t.tipo} ${p.tipo} y=${b[1].toFixed(2)} ordem=${p.ordem.toFixed(1)}`)
      })
      // Stones fallen around the ruin are judged one by one, not as part of its outline.
      const caida = (i) => t.tipo.startsWith('torre') && lista[i].p.tipo === 'bloco' && caixas[i][1] < -0.02
      soltas.push(...lista.filter((_, i) => caida(i)).map(({ pts }) => { const b = caixa(pts); return [id, (b[0] + b[3]) / 2, (b[2] + b[5]) / 2] }))
      plantaBaixa.set(id, contorno(lista.filter(({ p }, i) => !p.gira && !p.flora && !caida(i)).flatMap(({ pts }) => pts)))
      const baixas = lista.filter(({ p }, i) => caixas[i][1] < 0.5 && !p.flora && !caida(i))
      if (baixas.length) noChao.set(id, contorno(baixas.flatMap(({ pts }) => pts)))
      const molha = baixas.filter(({ pts }) => { const b = caixa(pts); return naAgua((b[0] + b[3]) / 2, (b[2] + b[5]) / 2, -0.1) }).length
      if (t.tipo === 'barco' ? !molha : molha && !['ponte', 'moinho d’água'].includes(t.tipo)) anotar(t.tipo === 'barco' ? 'barco no seco' : 'construção dentro do rio', t.tipo)
    }
    const ids = [...plantaBaixa.keys()]
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
      const f = invasao(plantaBaixa.get(a), plantaBaixa.get(b))
      if (f > 0.05) anotar('construções se atravessam', `${lugar.get(a).tipo} x ${lugar.get(b).tipo} (${f.toFixed(2)})`)
    }))

    for (const [dona, x, z] of soltas) { const id = ids.find((i) => i !== dona && dentro(plantaBaixa.get(i), x, z)); if (id) anotar('pedra caída dentro de construção', lugar.get(id).tipo) }

    // People walk on level ground: roads, square and lots keep zero height.
    for (const e of v.estradas) for (const [x, z] of e.pontos) if (!naAgua(x, z, 0.6) && Math.abs(v.relevo(x, z)) > 0.03) anotar('estrada torta', `${x.toFixed(1)},${z.toFixed(1)} ${v.relevo(x, z).toFixed(2)}`)
    for (const t of v.terrenos) if (t.tipo !== 'ponte' && Math.abs(v.relevo(t.x, t.z)) > 0.01) anotar('terreno torto', t.tipo)
    // Paving stays out of the river and out of the buildings; trees stay off all of them.
    const lajes = v.pecas.filter((p) => p.tipo === 'laje' && !p.obra).map((p) => { const b = caixa(pontosDe(p)); return [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2] })
    const lotes = v.terrenos.filter((t) => noChao.has(t.id))
    for (const [x, z] of lajes) {
      if (naAgua(x, z)) anotar('calçada dentro do rio', `${x.toFixed(1)},${z.toFixed(1)}`)
      const t = lotes.find((l) => l.tipo !== 'horta' && dentro(noChao.get(l.id), x, z))
      if (t && t.tipo !== 'ponte') anotar('calçada dentro de construção', `${t.tipo} ${x.toFixed(1)},${z.toFixed(1)}`)
    }
    const rasas = new Map()
    for (const p of v.pecas) if (p.obra && !p.flora && !p.gira) (rasas.get(p.obra) ?? rasas.set(p.obra, []).get(p.obra)).push(caixaDe(p))
    for (const p of v.pecas) if (p.flora) {
      const pts = pontosDe(p), b = caixa(pts), { x, z, sp } = p.flora
      if (pts.some((q) => q.some((n) => !Number.isFinite(n)))) anotar('planta sem forma', sp)
      // Plants above the ground must stand in something of their own building: a window box or a garden bed.
      // Wild plants stand on the relief, water plants on the water or in it.
      if (!p.obra) { const solo = v.relevo(x, z), base = sp === 'ninfeia' ? v.agua.nivel : solo; if (Math.abs(p.flora.y - base) > 0.04) anotar('planta fora do chão', `${sp} y=${p.flora.y.toFixed(2)} chão=${solo.toFixed(2)}`) }
      if (p.obra && p.flora.y > 0.03 && !(p.obra && rasas.get(p.obra)?.some((c) => x > c[0] - 0.02 && x < c[3] + 0.02 && z > c[2] - 0.02 && z < c[5] + 0.02 && c[4] > p.flora.y - 0.06 && c[1] < p.flora.y))) anotar('planta no ar', `${sp} y=${p.flora.y.toFixed(2)}`)
      if (['junco', 'ninfeia'].includes(sp)) { if (!naAgua(x, z, 0.35)) anotar('planta de água no seco', sp); continue }
      if (b[4] < 1 || sp === 'girassol' || p.obra) continue
      if (naAgua(x, z)) anotar('árvore dentro do rio', `${x.toFixed(1)},${z.toFixed(1)}`)
      if (lajes.some(([a, c]) => Math.hypot(a - x, c - z) < 0.25)) anotar('árvore na calçada', `${x.toFixed(1)},${z.toFixed(1)}`)
      const t = ids.find((id) => dentro(noChao.get(id) ?? [[0, 0], [0, 0], [0, 0]], x, z))
      if (t) anotar('árvore dentro de construção', lugar.get(t).tipo)
    }

    // Nothing may enter the space swept by the wheel and by the sails.
    const eixos = new Map()
    for (const p of v.pecas) if (p.gira) (eixos.get(p.gira) ?? eixos.set(p.gira, []).get(p.gira)).push(...pontosDe(p))
    if (eixos.size !== 2) anotar('partes que giram', eixos.size)
    for (const [g, pts] of eixos) {
      const cil = (q) => { const d = [0, 1, 2].map((i) => q[i] - g.centro[i]), a = d[0] * g.direcao[0] + d[1] * g.direcao[1] + d[2] * g.direcao[2]; return [a, Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - a * a))] }
      let a0 = Infinity, a1 = -Infinity, raio = 0
      for (const q of pts) { const [a, r] = cil(q); a0 = Math.min(a0, a); a1 = Math.max(a1, a); raio = Math.max(raio, r) }
      for (const p of v.pecas) if (!p.gira) for (const q of pontosDe(p)) {
        const [a, r] = cil(q)
        if (a > a0 && a < a1 && r < raio && r > 0.35) { anotar('no caminho da roda ou das pás', `${raio > 3 ? 'pás' : 'roda'} x ${p.obra ? lugar.get(p.obra).tipo : ''} ${p.tipo}`); break }
      }
    }
  }
  return { falhas, digitais, pecas, casas }
}

if (!isMainThread) parentPort.postMessage(conferir(workerData))
else {
  const quantas = Number(process.argv[2] ?? 48)
  const receitas = [...VILAS.map((r) => ({ r, repetir: true })), ...Array.from({ length: quantas }, (_, i) => ({ r: vilaAleatoria(1000 + i), repetir: i < 5 }))]
  const n = Math.max(1, Math.min(8, availableParallelism() - 4))
  const partes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, erro) => new Worker(new URL(import.meta.url), { workerData: receitas.filter((_, i) => i % n === k) }).once('message', ok).once('error', erro))))
  const falhas = Object.groupBy(partes.flatMap((p) => p.falhas), ([tipo]) => tipo), casas = partes.flatMap((p) => p.casas)
  console.log(`${receitas.length} vilas, ${partes.reduce((t, p) => t + p.pecas, 0)} peças, de ${Math.min(...casas)} a ${Math.max(...casas)} casas`)
  if (new Set(partes.flatMap((p) => p.digitais)).size !== receitas.length) falhas['sementes diferentes, vila igual'] = [['', '']]
  for (const [k, l] of Object.entries(falhas)) console.log(`FALHA ${k}: ${l.length}`, l.slice(0, 7).map((f) => f[1]))
  if (!Object.keys(falhas).length) console.log('ok: nada flutua, se atravessa ou aparece antes do apoio; rio, calçadas, árvores, roda e pás livres; mesma semente dá a mesma vila')
  process.exitCode = Object.keys(falhas).length ? 1 : 0
}
