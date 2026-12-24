// Plant species as reusable models: each one is built once and planted many times.
// No Three.js here. A model is { pos, nor, cor, vento, fol, idx, tronco, raio, alto }:
//   cor   r, g, b (sRGB 0-255) and what the vertex is: 255 leaf (250 at its edge), 10 bark, 20 birch bark, 0 anything else
//   vento how far the wind carries it, and its phase
//   fol   offset from the point where the leaf is attached, so leaves can grow bigger when fewer are drawn
import { criarSorteio, soma, menos, vezes, cruz, ponto, unitario } from './base.js'

const TAU = Math.PI * 2
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
const mistura = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const suave = (a, b, v) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const base = (d) => { const x = unitario(cruz(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); return [x, cruz(d, x)] }

// `simples` builds the same plant with fewer triangles, for its shadow and its reflection, where the difference cannot be seen.
// Nothing random depends on it, so both come out in the same place, leaf by leaf.
let simples = false
function novoMolde() {
  const m = { pos: [], nor: [], cor: [], vento: [], fol: [], madeira: [], folhas: [], passo: simples ? 6 : 12 }
  m.v = (p, n, c, folha = 0, peso = 0, fase = 0, f = [0, 0, 0]) => {
    m.pos.push(...p); m.nor.push(...n); m.cor.push(...c.map((v) => limitar(Math.round(v), 0, 255)), folha === 1 ? 255 : folha); m.vento.push(peso, fase); m.fol.push(...f)
    return m.pos.length / 3 - 1
  }
  return m
}
function fechar(s, m, extra) {
  // Leaves in random order: drawing only the first part thins the crown evenly.
  for (let i = m.folhas.length - 1; i > 0; i--) { const k = Math.floor(s.r() * (i + 1)); [m.folhas[i], m.folhas[k]] = [m.folhas[k], m.folhas[i]] }
  let raio = 0, alto = 0
  for (let i = 0; i < m.pos.length; i += 3) { raio = Math.max(raio, Math.hypot(m.pos[i], m.pos[i + 2])); alto = Math.max(alto, m.pos[i + 1]) }
  return { pos: Float32Array.from(m.pos), nor: Float32Array.from(m.nor), cor: Uint8Array.from(m.cor), vento: Float32Array.from(m.vento), fol: Float32Array.from(m.fol), idx: Uint32Array.from([...m.madeira, ...m.folhas.flat()]), tronco: m.madeira.length, passo: m.passo, raio, alto, ...extra }
}

// A leaf folded along its midrib: `n` is the light it receives, taken from the shape of the crown.
function folha(s, m, { de, dir, cima, comp, larg, n, cor, ao = 1, peso = 0.3, dobra = 0.22, cai = 0.12 }) {
  const lado = unitario(cruz(dir, cima)), alto = cruz(lado, dir), fase = s.entre(0, TAU), tom = s.entre(0.86, 1.14) * ao
  const p = (a, b, c) => soma(vezes(dir, comp * a), soma(vezes(lado, larg * b), vezes(alto, comp * c)))
  const pontos = [p(0, 0, 0), p(0.42, -1, dobra * 0.5), p(0.42, 1, dobra * 0.5), p(0.5, 0, -0.02), p(1, 0, -cai)]
  const v = pontos.map((f, i) => {
    const torce = i === 1 ? -0.28 : i === 2 ? 0.28 : 0
    return m.v(soma(de, f), unitario(soma(n, vezes(lado, torce))), vezes(cor, tom * (i === 0 ? 0.86 : i === 4 ? 1.08 : 1)), torce ? 250 : 1, peso * (0.7 + i * 0.09), fase, f)
  })
  // The same outline either way; the simple one gives up the fold along the midrib.
  m.folhas.push(m.passo === 6 ? [v[0], v[1], v[4], v[0], v[4], v[2]] : [v[0], v[1], v[3], v[0], v[3], v[2], v[1], v[4], v[3], v[3], v[4], v[2]])
}

// A tube along a list of points, with one ring per point.
function tubo(m, pontos, raios, cor, { lados = 7, pesos, fase = 0, raiz = 0, gomos = 5, casca = 10 } = {}) {
  let anterior = null, x = null
  if (simples) lados = Math.max(3, Math.ceil(lados / 2))
  pontos.forEach((p, i) => {
    const d = unitario(menos(pontos[Math.min(i + 1, pontos.length - 1)], pontos[Math.max(i - 1, 0)]))
    // Carry the frame along so the tube does not twist.
    x = x ? unitario(menos(x, vezes(d, ponto(x, d)))) : base(d)[0]
    const z = cruz(d, x), anel = []
    for (let k = 0; k < lados; k++) {
      const a = (k / lados) * TAU, abre = raiz ? 1 + raiz * Math.exp(-p[1] / (raios[0] * 1.5)) * (0.7 + 0.42 * Math.cos(a * gomos + fase)) + 0.05 * Math.cos(a * gomos + fase + p[1] * 2) : 1
      const n = soma(vezes(x, Math.cos(a)), vezes(z, Math.sin(a)))
      anel.push(m.v(soma(p, vezes(n, raios[i] * abre)), n, vezes(cor, 0.9 + 0.16 * ((k * 7 + i * 3) % 5) / 4), casca, pesos?.[i] ?? 0, fase))
    }
    if (anterior) for (let k = 0; k < lados; k++) { const j = (k + 1) % lados; m.madeira.push(anterior[k], anel[k], anel[j], anterior[k], anel[j], anterior[j]) }
    anterior = anel
  })
}

// Space colonisation: branches grow towards points scattered inside the crown, so every tree fills its own shape.
function ramificar(s, { tronco, sorteia, n, passo, alcance, corte }) {
  const nos = tronco.map((p, i) => ({ p, pai: i - 1, filhos: 0 })), alvos = Array.from({ length: n }, sorteia)
  for (let volta = 0; volta < 70 && alvos.length; volta++) {
    const puxa = new Map()
    for (const a of alvos) {
      let melhor = -1, d = alcance
      for (let i = Math.max(0, tronco.length - 3); i < nos.length; i++) { const q = nos[i].p, e = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); if (e < d) { d = e; melhor = i } }
      if (melhor >= 0) puxa.set(melhor, soma(puxa.get(melhor) ?? [0, 0, 0], unitario(menos(a, nos[melhor].p))))
    }
    if (!puxa.size) break
    const novos = []
    for (const [i, d] of puxa) {
      if (nos[i].filhos > 3) continue
      const dir = unitario(soma(unitario(d), [s.mais(0.28), s.mais(0.2) + 0.06, s.mais(0.28)])), p = soma(nos[i].p, vezes(dir, passo))
      nos[i].filhos++
      novos.push({ p, pai: i, filhos: 0 })
    }
    nos.push(...novos)
    for (let k = alvos.length - 1; k >= 0; k--) if (novos.some(({ p }) => Math.hypot(p[0] - alvos[k][0], p[1] - alvos[k][1], p[2] - alvos[k][2]) < corte)) alvos.splice(k, 1)
  }
  return nos
}
function galhos(s, m, nos, { raio, ponta, cor, alto, raiz = 1, afina = 1.15, casca }) {
  const area = nos.map(() => 0), filhos = nos.map(() => [])
  for (let i = nos.length - 1; i > 0; i--) { if (!area[i]) area[i] = 1; area[nos[i].pai] += area[i]; filhos[nos[i].pai].push(i) }
  const r = area.map((a) => Math.max(ponta, raio * Math.sqrt(a / area[0]) ** afina)), fase = s.entre(0, TAU), peso = (p) => (Math.max(0, p[1]) / alto) ** 2 * 0.5
  const fila = [[0, null]]
  while (fila.length) {
    // Follow the thickest child as one continuous tube; the others start tubes of their own.
    let [i, pai] = fila.pop()
    const linha = pai === null ? [] : [pai], raios = pai === null ? [] : [Math.min(r[pai] * 0.8, r[i] * 1.25)]
    for (;;) {
      linha.push(i); raios.push(r[i])
      const f = filhos[i].sort((a, b) => area[b] - area[a])
      if (!f.length) break
      for (const k of f.slice(1)) fila.push([k, i])
      i = f[0]
    }
    if (linha.length < 2) continue
    tubo(m, linha.map((k) => nos[k].p), raios, cor, { lados: pai === null ? 15 : raios[0] > 0.05 ? 8 : raios[0] > 0.018 ? 5 : 3, pesos: linha.map((k) => peso(nos[k].p)), fase, casca, raiz: pai === null ? raiz : 0 })
  }
  return { r, filhos, peso }
}
const troncoAte = (s, alto, torto, n = 9) => {
  const f = s.entre(0, TAU), g = s.entre(0, TAU)
  return Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) ** 1.5; return [Math.cos(f) * torto * t * t + Math.cos(g) * torto * 0.35 * Math.sin(t * 5), t * alto, Math.sin(f) * torto * t * t + Math.sin(g) * torto * 0.35 * Math.sin(t * 5)] })
}

// Broad-leaved trees: a crown made of a few overlapping lobes.
function frondosa(s, o) {
  const m = novoMolde()
  const lobos = [[0, o.meio, 0, o.rx, o.ry], ...Array.from({ length: o.lobos }, (_, i) => { const a = (i / o.lobos) * TAU + s.mais(0.6), k = s.entre(0.45, 0.62); return [Math.cos(a) * o.rx * 0.62, o.meio + s.entre(-0.35, 0.45) * o.ry, Math.sin(a) * o.rx * 0.62, o.rx * k, o.ry * k * 1.05] })]
  const dentro = (p) => lobos.reduce((d, [x, y, z, rx, ry]) => Math.min(d, Math.hypot((p[0] - x) / rx, (p[1] - y) / ry, (p[2] - z) / rx)), 9)
  const sorteia = () => { for (;;) { const l = s.um(lobos), d = unitario([s.mais(1), s.mais(1), s.mais(1)]), k = Math.cbrt(s.r()); const p = [l[0] + d[0] * k * l[3], l[1] + d[1] * k * l[4], l[2] + d[2] * k * l[3]]; if (p[1] > o.tronco * 0.8) return p } }
  const nos = ramificar(s, { tronco: troncoAte(s, o.tronco, o.torto), sorteia, n: o.pontos, passo: o.passo, alcance: o.passo * 9, corte: o.passo * 1.7 })
  const { r, filhos, peso } = galhos(s, m, nos, { raio: o.raio, ponta: 0.007, cor: hex(o.casca), alto: o.meio + o.ry, raiz: o.raiz ?? 1.1, casca: o.pele })
  const [clara, escura] = o.cores.map(hex), topo = o.meio + o.ry
  const ramos = nos.map((_, i) => i).filter((i) => i > 8 && (!filhos[i].length || r[i] < o.raio * 0.2))
  const porRamo = o.folhas / ramos.length
  for (const i of ramos) {
    const q = nos[i].p, d = unitario(menos(q, nos[nos[i].pai].p)), tomRamo = s.entre(0, 1), rc = o.cacho
    const k = Math.floor(porRamo * s.entre(0.6, 1.4) + s.r())
    for (let j = 0; j < k; j++) {
      const e = unitario([s.mais(1), s.mais(0.8) + 0.15, s.mais(1)]), de = soma(q, soma(vezes(d, s.entre(-0.6, 0.9) * rc), vezes(e, rc * Math.sqrt(s.r()))))
      const f = dentro(de), fora = unitario([de[0], (de[1] - o.meio * 0.92) * (o.rx / o.ry), de[2]])
      const n = unitario(soma(soma(vezes(fora, 1), vezes(unitario(menos(de, q)), 0.4)), [0, 0.28, 0]))
      const ao = (0.4 + 0.6 * suave(0.35, 1.02, f)) * (0.76 + 0.24 * suave(o.tronco * 0.7, topo, de[1]))
      folha(s, m, { de, dir: unitario(soma(soma(vezes(e, 0.9), vezes(d, 0.5)), [0, -0.1, 0])), cima: unitario(soma(fora, [s.mais(0.7), 0.6 + s.mais(0.5), s.mais(0.7)])), comp: o.folha * s.entre(0.75, 1.25), larg: o.folha * o.estreita * s.entre(0.85, 1.15), n, cor: mistura(clara, escura, limitar(tomRamo * 0.75 + s.mais(0.3))), ao, peso: peso(de) + 0.22 })
    }
  }
  // Fruit hangs just under the outer leaves.
  for (let i = 0; i < (o.frutas ?? 0); i++) {
    const l = s.um(lobos), a = s.entre(0, TAU), b = s.entre(-0.5, 0.75), c = [l[0] + Math.cos(a) * Math.cos(b) * l[3], l[1] + Math.sin(b) * l[4], l[2] + Math.sin(a) * Math.cos(b) * l[3]]
    bolinha(m, c, 0.055, hex(s.chance(0.75) ? o.fruta : 0xd9a441), peso(c) + 0.2)
  }
  return fechar(s, m)
}
function bolinha(m, c, r, cor, peso = 0, achata = 1) {
  // Seed heads are a couple of pixels across, where five sides and a single belt read the same as seven and three.
  const miuda = r < 0.025 || simples
  // The plainer outline covers less, so the tiny ones are drawn a touch larger to keep the colour they give.
  if (r < 0.025 && !simples) r *= 1.14
  const n = miuda ? 5 : 7, aneis = miuda ? [[0, 1], [1, 0], [0, -1]] : [[0, 1], [0.78, 0.62], [1, 0], [0.78, -0.62], [0, -1]]
  const ids = aneis.map(([a, y]) => Array.from({ length: n }, (_, k) => { const t = (k / n) * TAU, d = [Math.cos(t) * a, y, Math.sin(t) * a]; return m.v([c[0] + d[0] * r, c[1] + d[1] * r * achata, c[2] + d[2] * r], unitario(d), vezes(cor, 0.82 + 0.2 * y), 0, peso, 0) }))
  for (let i = 0; i < ids.length - 1; i++) for (let k = 0; k < n; k++) {
    // At the poles one of the two triangles of a face has no area.
    const j = (k + 1) % n, A = ids[i], B = ids[i + 1]
    if (i) m.madeira.push(A[k], A[j], B[k])
    if (i < ids.length - 2) m.madeira.push(A[j], B[j], B[k])
  }
}

function salgueiro(s) {
  const m = novoMolde(), alto = 3.7, meio = 2.75, rx = 1.25, ry = 0.8
  const sorteia = () => { const d = unitario([s.mais(1), s.entre(-0.25, 1), s.mais(1)]), k = Math.cbrt(s.r()); return [d[0] * k * rx, meio + d[1] * k * ry, d[2] * k * rx] }
  const nos = ramificar(s, { tronco: troncoAte(s, 1.45, 0.28), sorteia, n: 190, passo: 0.17, alcance: 1.6, corte: 0.3 })
  const { r, filhos } = galhos(s, m, nos, { raio: 0.17, ponta: 0.006, cor: hex(0x85786a), alto, raiz: 1, afina: 1.5 })
  const pontas = nos.map((_, i) => i).filter((i) => i > 8 && (!filhos[i].length || r[i] < 0.03)), clara = hex(0xb9c57e), escura = hex(0x87a05c)
  for (const i of pontas) for (let j = 0; j < 9; j++) {
    const q = nos[i].p, e = unitario([s.mais(1), s.mais(0.7) + 0.45, s.mais(1)]), de = soma(q, vezes(e, s.entre(0.03, 0.24))), fora = unitario([de[0], (de[1] - meio * 0.9) * 1.5, de[2]])
    folha(s, m, { de, dir: unitario([e[0], -0.5, e[2]]), cima: fora, comp: s.entre(0.13, 0.2), larg: 0.022, n: fora, cor: mistura(clara, escura, s.r()), ao: 0.55 + 0.45 * suave(meio - 0.3, meio + ry, de[1]), peso: 0.3, cai: 0.05 })
  }
  for (let k = 0; k < 190; k++) {
    // Each hanging twig leaves the crown outwards and then falls almost straight.
    const q = nos[s.um(pontas)].p, a = Math.atan2(q[2], q[0]) + s.mais(0.7), fora = s.entre(0.12, 0.42), comp = Math.min(q[1] - 0.18, s.entre(0.9, 2.5)), n = Math.round(comp / 0.085), tom = s.r(), fase = s.entre(0, TAU)
    const em = (t) => [q[0] + Math.cos(a) * fora * Math.min(1, t * 3) ** 0.6, q[1] + 0.1 * Math.sin(Math.min(1, t * 4) * Math.PI) - comp * t ** 1.15, q[2] + Math.sin(a) * fora * Math.min(1, t * 3) ** 0.6]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, p = em(t), b = a + (i % 2 ? 1 : -1) * s.entre(0.7, 1.7), dentro = Math.hypot(p[0], p[2]) / (rx + 0.35)
      folha(s, m, { de: p, dir: unitario([Math.cos(b) * 0.6, -0.95, Math.sin(b) * 0.6]), cima: [Math.cos(a), 0.4, Math.sin(a)], comp: s.entre(0.13, 0.2), larg: 0.021, n: unitario([Math.cos(a), 0.45 - t * 0.35, Math.sin(a)]), cor: mistura(clara, escura, tom * 0.7 + s.r() * 0.3), ao: 0.5 + 0.5 * suave(0.35, 0.95, dentro), peso: 0.25 + t * 1.5, cai: 0.05 })
      m.vento[m.vento.length - 1] = fase
    }
  }
  return fechar(s, m)
}

function pinheiro(s) {
  const m = novoMolde(), alto = 4.9, linha = troncoAte(s, alto, 0.22, 12), casca = hex(0x86634c), em = (t) => { const k = t ** (1 / 1.5) * 11, i = Math.min(10, Math.floor(k)); return soma(linha[i], vezes(menos(linha[i + 1], linha[i]), k - i)) }
  tubo(m, linha, linha.map((p) => 0.105 * (1 - p[1] / alto) ** 0.8 + 0.012), casca, { lados: 9, raiz: 0.9, pesos: linha.map((p) => (p[1] / alto) ** 2 * 0.35) })
  const andares = 13, clara = hex(0x8aa673), escura = hex(0x5a7a58)
  for (let i = 0; i < andares; i++) {
    const t = 0.24 + (i / (andares - 1)) * 0.72, alcance = 1.15 * (1 - (t - 0.24) / 0.76) ** 0.85 + 0.12, quantos = i > 9 ? 4 : 6
    for (let k = 0; k < quantos; k++) {
      if (s.chance(0.1)) continue
      const a = (k / quantos) * TAU + i * 0.9 + s.mais(0.3), c = alcance * s.entre(0.75, 1.1), p0 = em(t + s.mais(0.02)), sobe = 0.1 + t * 0.45
      const ramo = [0, 0.35, 0.7, 1].map((u) => soma(p0, [Math.cos(a) * c * u, c * (sobe * u - 0.42 * u * u), Math.sin(a) * c * u]))
      const peso = t * t * 0.4
      tubo(m, ramo, [0.022, 0.015, 0.01, 0.005], casca, { lados: 3, pesos: ramo.map((_, q) => peso + q * 0.06) })
      const n = Math.round(74 * c + 14)
      for (let q = 0; q < n; q++) {
        const u = s.entre(0.18, 1.02), w = soma(ramo[Math.min(2, Math.floor(u * 3))], vezes(menos(ramo[Math.min(3, Math.floor(u * 3) + 1)], ramo[Math.min(2, Math.floor(u * 3))]), (u * 3) % 1)), lat = s.mais(1), b = a + lat * 1.15
        folha(s, m, { de: w, dir: unitario([Math.cos(b), 0.2 + s.mais(0.3) - Math.abs(lat) * 0.15, Math.sin(b)]), cima: [0, 1, 0], comp: s.entre(0.11, 0.18), larg: 0.02, n: unitario([Math.cos(a) * 0.65, 0.85, Math.sin(a) * 0.65]), cor: mistura(clara, escura, limitar(1 - u * 0.75 + s.mais(0.25))), ao: 0.45 + 0.55 * suave(0.05, 0.85, u), peso: peso + u * 0.25, dobra: 0.3 })
      }
    }
  }
  return fechar(s, m)
}

function cipreste(s) {
  const m = novoMolde(), alto = 4.6, f = Array.from({ length: 5 }, () => s.entre(0, TAU))
  const raio = (t, a) => 0.47 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07) ** 0.62) ** 0.85 * (1 + 0.1 * Math.sin(a * 3 + f[0] + t * 7) + 0.08 * Math.sin(a * 5 - f[1] - t * 13)) + 0.02
  tubo(m, [[0, 0, 0], [0, 0.18, 0], [0, 0.5, 0]], [0.09, 0.075, 0.07], hex(0x75604d), { raiz: 0.8 })
  // A dark core, so no sky shows through the column.
  const nucleo = Array.from({ length: 9 }, (_, i) => [0, 0.3 + (i / 8) * (alto - 0.5), 0])
  tubo(m, nucleo, nucleo.map((p) => raio((p[1] - 0.3) / (alto - 0.3), 0) * 0.72), hex(0x40573a), { lados: 9, pesos: nucleo.map((p) => (p[1] / alto) ** 2 * 0.5) })
  const clara = hex(0x8aa467), escura = hex(0x56754a)
  for (let i = 0; i < 2500; i++) {
    const t = s.r() ** 0.9, a = s.entre(0, TAU), k = s.entre(0.72, 1.02), R = raio(t, a) * k, p = [Math.cos(a) * R, 0.3 + t * (alto - 0.3), Math.sin(a) * R]
    folha(s, m, { de: p, dir: unitario([Math.cos(a + s.mais(0.6)) * 0.42, 1, Math.sin(a + s.mais(0.6)) * 0.42]), cima: [Math.cos(a), 0.2, Math.sin(a)], comp: s.entre(0.12, 0.2), larg: 0.032, n: unitario([Math.cos(a), 0.3, Math.sin(a)]), cor: mistura(clara, escura, s.r() ** 0.8), ao: 0.5 + 0.5 * suave(0.72, 1, k), peso: t * t * 0.5 + 0.05 })
  }
  return fechar(s, m)
}

function moita(s, { flor = null } = {}) {
  const m = novoMolde(), lobos = [[0, 0.3, 0, 0.42], ...Array.from({ length: 3 }, (_, i) => { const a = i * 2.1 + s.mais(0.5); return [Math.cos(a) * 0.32, s.entre(0.18, 0.3), Math.sin(a) * 0.32, s.entre(0.24, 0.34)] })]
  for (const [x, y, z, r] of lobos) bolinha(m, [x, y * 0.85, z], r * 0.66, hex(0x2f4426), 0.02, 0.9)
  const clara = hex(0x93ac62), escura = hex(0x5f8048)
  for (let i = 0; i < 1000; i++) {
    const l = lobos[Math.floor(s.r() ** 1.3 * lobos.length)], d = unitario([s.mais(1), s.entre(-0.35, 1), s.mais(1)]), k = s.entre(0.7, 1.04), p = [l[0] + d[0] * l[3] * k, Math.max(0.02, l[1] + d[1] * l[3] * k), l[2] + d[2] * l[3] * k]
    folha(s, m, { de: p, dir: unitario([d[0] + s.mais(0.6), d[1] * 0.5 + 0.35 + s.mais(0.4), d[2] + s.mais(0.6)]), cima: unitario(soma(d, [s.mais(0.5), 0.5, s.mais(0.5)])), comp: s.entre(0.075, 0.115), larg: 0.027, n: unitario(soma(d, [0, 0.3, 0])), cor: mistura(clara, escura, s.r()), ao: (0.45 + 0.55 * suave(0.75, 1, k)) * (0.6 + 0.4 * suave(0, 0.35, p[1])), peso: 0.1 + p[1] * 0.3 })
  }
  if (flor) for (let i = 0; i < 26; i++) { const l = s.um(lobos), d = unitario([s.mais(1), s.entre(0.1, 1), s.mais(1)]); petalas(s, m, [l[0] + d[0] * l[3] * 1.07, l[1] + d[1] * l[3] * 1.07, l[2] + d[2] * l[3] * 1.07], d, 0.05, hex(flor), 0.2) }
  return fechar(s, m)
}
function petalas(s, m, c, n, r, cor, peso, miolo = 0xe0b23e) {
  const [x, z] = base(n), q = 5, g = s.entre(0, TAU), cen = m.v(soma(c, vezes(n, r * 0.05)), n, vezes(cor, 0.82), 0, peso, g)
  for (let i = 0; i < q; i++) {
    const a = g + (i / q) * TAU, em = (b, k) => m.v(soma(c, soma(soma(vezes(x, Math.cos(b) * r * k), vezes(z, Math.sin(b) * r * k)), vezes(n, r * 0.16 * k))), n, vezes(cor, k > 0.9 ? 1 : 0.88), 0, peso, g)
    const [e, f, h] = [em(a - 0.5, 0.75), em(a, 1.1), em(a + 0.5, 0.75)]
    m.madeira.push(cen, e, f, cen, f, h)
  }
  const meio = m.v(soma(c, vezes(n, r * 0.34)), n, hex(miolo), 0, peso, g), roda = Array.from({ length: 5 }, (_, i) => { const b = (i / 5) * TAU; return m.v(soma(c, soma(soma(vezes(x, Math.cos(b) * r * 0.3), vezes(z, Math.sin(b) * r * 0.3)), vezes(n, r * 0.14))), n, vezes(hex(miolo), 0.85), 0, peso, g) })
  for (let i = 0; i < 5; i++) m.madeira.push(meio, roda[i], roda[(i + 1) % 5])
}

function samambaia(s) {
  const m = novoMolde(), clara = hex(0x9db566), escura = hex(0x64864a), n = s.inteiro(11, 14)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + s.mais(0.25), c = s.entre(0.36, 0.56), sobe = s.entre(1.1, 1.9), tom = s.r(), d = [Math.cos(a), 0, Math.sin(a)], lado = [-d[2], 0, d[0]], fase = s.entre(0, TAU)
    const em = (t) => [d[0] * c * t, c * (sobe * t - sobe * 0.86 * t * t) + 0.01, d[2] * c * t]
    for (let k = 1; k < 11; k++) for (const g of [-1, 1]) {
      const t = k / 11, p = em(t), comp = 0.15 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.13)) * (c / 0.46), dir = unitario(soma(vezes(lado, g), soma(vezes(d, 0.55), [0, -0.18, 0])))
      folha(s, m, { de: p, dir, cima: [0, 1, 0], comp, larg: comp * 0.17, n: unitario([d[0] * 0.35, 1, d[2] * 0.35]), cor: mistura(clara, escura, limitar(tom * 0.7 + (1 - t) * 0.4)), ao: 0.45 + 0.55 * suave(0, 0.5, t), peso: t * 0.3 })
      m.vento[m.vento.length - 1] = fase
    }
  }
  return fechar(s, m)
}

// Blades that bend over: used for grass, reeds and crops.
function lamina(s, m, p, a, h, larg, curva, cor, peso, segmentos = 3) {
  if (simples) segmentos = 1
  const d = [Math.cos(a), 0, Math.sin(a)], lado = [-d[2], 0, d[0]], fase = s.entre(0, TAU), ids = []
  for (let i = 0; i <= segmentos; i++) {
    const t = i / segmentos, c = soma(p, [d[0] * curva * t * t, h * (t - 0.16 * curva / h * t * t), d[2] * curva * t * t]), w = larg * (1 - t ** 1.6), n = unitario([d[0] * 0.25, 1, d[2] * 0.25]), k = vezes(cor, 0.55 + 0.5 * t)
    ids.push(t === 1 ? [m.v(c, n, k, 1, peso * t * t, fase)] : [m.v(soma(c, vezes(lado, -w)), n, k, 1, peso * t * t, fase), m.v(soma(c, vezes(lado, w)), n, k, 1, peso * t * t, fase)])
  }
  const f = []
  for (let i = 0; i < segmentos; i++) { const [a0, a1] = ids[i], [b0, b1] = ids[i + 1]; f.push(a0, a1, b0); if (b1 !== undefined) f.push(a1, b1, b0) }
  m.folhas.push(f)
}
function capim(s, { alto = 0.2, n = 170, raio = 0.5, seco = 0.06 } = {}) {
  const m = novoMolde(), clara = hex(0xb9c47a), escura = hex(0x7f9c55), palha = hex(0xd2bf80), tufos = Array.from({ length: 13 }, () => { const a = s.entre(0, TAU), r = raio * Math.sqrt(s.r()); return [Math.cos(a) * r, Math.sin(a) * r, s.entre(0.6, 1.25)] })
  for (let i = 0; i < n; i++) { const [x, z, k] = tufos[i % tufos.length], h = alto * k * s.entre(0.6, 1.3); lamina(s, m, [x + s.mais(0.09), 0, z + s.mais(0.09)], s.entre(0, TAU), h, 0.0085, h * s.entre(0.15, 0.8), mistura(mistura(clara, escura, s.r()), palha, s.chance(seco) ? 0.9 : 0), 0.35, 2) }
  return fechar(s, m)
}
function junco(s) {
  const m = novoMolde()
  for (let i = 0; i < 26; i++) { const h = s.entre(0.55, 1.1); lamina(s, m, [s.mais(0.3), -0.04, s.mais(0.3)], s.entre(0, TAU), h, 0.017, h * s.entre(0.1, 0.4), mistura(hex(0xa9b86f), hex(0x6f8c50), s.r()), 0.5, 3) }
  for (let i = 0; i < 5; i++) {
    const p = [s.mais(0.22), 0, s.mais(0.22)], h = s.entre(0.85, 1.2), x = s.mais(0.07), z = s.mais(0.07), em = (t) => [p[0] + x * t, h * t, p[2] + z * t]
    tubo(m, [em(0), em(1.08)], [0.008, 0.005], hex(0x93a262), { lados: 3, pesos: [0, 0.4] })
    tubo(m, [em(0.8), em(0.83), em(0.97), em(1)], [0.01, 0.028, 0.028, 0.008], hex(0x7a5638), { lados: 6, pesos: [0.28, 0.3, 0.36, 0.38] })
  }
  return fechar(s, m)
}
function flores(s, cor, { espiga = false } = {}) {
  const m = novoMolde()
  for (let i = 0; i < 26; i++) lamina(s, m, [s.mais(0.32), 0, s.mais(0.32)], s.entre(0, TAU), s.entre(0.1, 0.2), 0.012, 0.09, mistura(hex(0xa6bb6c), hex(0x71914f), s.r()), 0.25, 2)
  for (let i = 0; i < 15; i++) {
    const p = [s.mais(0.32), 0, s.mais(0.32)], h = s.entre(0.17, 0.34), t = [p[0] + s.mais(0.05), h, p[2] + s.mais(0.05)]
    tubo(m, [p, t], [0.006, 0.005], hex(0x7f9a55), { lados: 3, pesos: [0, 0.3] })
    if (espiga) for (let k = 0; k < 7; k++) bolinha(m, soma(t, [s.mais(0.012), k * 0.022, s.mais(0.012)]), 0.017 - k * 0.0014, vezes(hex(cor), s.entre(0.85, 1.12)), 0.32)
    else petalas(s, m, t, unitario([s.mais(0.5), 1, s.mais(0.5)]), s.entre(0.042, 0.06), vezes(hex(cor), s.entre(0.9, 1.05)), 0.3)
  }
  return fechar(s, m)
}
// Ivy: stems climb a wall that faces +z, wandering sideways; leaves hug the stone.
function hera(s) {
  const m = novoMolde(), clara = hex(0x7f9e55), escura = hex(0x4a6b3e)
  for (let k = 0; k < 13; k++) {
    let x = s.mais(0.5), y = 0, d = s.mais(0.3)
    const fim = s.entre(0.7, 2.2) * (1 - Math.abs(x) * 0.6), linha = [[x, 0, 0.02]]
    while (y < fim) { d = limitar(d + s.mais(0.35), -0.9, 0.9); x += d * 0.09; y += 0.1; linha.push([x, y, 0.02]) }
    tubo(m, linha, linha.map((_, i) => 0.014 * (1 - i / linha.length) + 0.004), hex(0x6b5a45), { lados: 3 })
    linha.forEach((p, i) => { const t = i / linha.length; for (let j = 0; j < 7 * (1.15 - t * 0.7); j++) { const a = s.entre(0, TAU), r = s.entre(0.03, 0.17) * (1.1 - t * 0.5); folha(s, m, { de: [p[0] + Math.cos(a) * r, Math.max(0.03, p[1] + Math.sin(a) * r), s.entre(0.03, 0.09)], dir: unitario([Math.cos(a) * 0.6, -0.7 + s.mais(0.4), 0.35]), cima: [0, 0.25, 1], comp: s.entre(0.09, 0.14), larg: 0.034, n: unitario([Math.cos(a) * 0.35, 0.35 + Math.sin(a) * 0.3, 1]), cor: mistura(clara, escura, s.r()), ao: s.entre(0.62, 1), peso: 0.06 }) } })
  }
  return fechar(s, m)
}
function repolho(s) {
  const m = novoMolde()
  bolinha(m, [0, 0.09, 0], 0.085, hex(0xb7cf9a), 0, 0.9)
  for (let i = 0; i < 15; i++) { const a = i * 2.4, k = i / 15; folha(s, m, { de: [Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03], dir: unitario([Math.cos(a), 1.1 - k * 0.95, Math.sin(a)]), cima: unitario([-Math.cos(a), 1, -Math.sin(a)]), comp: 0.13 + k * 0.08, larg: 0.07, n: unitario([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]), cor: mistura(hex(0xb2cc93), hex(0x7da373), k), ao: 0.7 + k * 0.3, peso: 0.03, dobra: 0.35 }) }
  return fechar(s, m)
}
function trigo(s) {
  const m = novoMolde()
  for (let i = 0; i < 34; i++) {
    const p = [s.mais(0.2), 0, s.mais(0.2)], h = s.entre(0.42, 0.58), t = [p[0] + s.mais(0.08), h, p[2] + s.mais(0.08)]
    lamina(s, m, p, Math.atan2(t[2] - p[2], t[0] - p[0]), h, 0.009, 0.05, hex(0xcdb469), 0.5, 2)
    const d = unitario([t[0] - p[0], 0.5, t[2] - p[2]])
    tubo(m, [t, soma(t, vezes(d, 0.05)), soma(t, vezes(d, 0.12))], [0.008, 0.017, 0.003], vezes(hex(0xdcbd68), s.entre(0.88, 1.08)), { lados: 4, pesos: [0.45, 0.5, 0.55] })
  }
  return fechar(s, m)
}
function tomateiro(s) {
  const m = novoMolde()
  tubo(m, [[0, 0, 0], [0.01, 0.62, 0]], [0.013, 0.01], hex(0x9a7a56), { lados: 4 })
  for (let i = 0; i < 90; i++) { const a = s.entre(0, TAU), y = s.entre(0.05, 0.6), r = s.entre(0.02, 0.15) * (1 - y * 0.6), d = [Math.cos(a), 0, Math.sin(a)]; folha(s, m, { de: [d[0] * r, y, d[2] * r], dir: unitario([d[0], s.mais(0.5), d[2]]), cima: [0, 1, 0], comp: s.entre(0.07, 0.12), larg: 0.028, n: unitario([d[0] * 0.8, 0.7, d[2] * 0.8]), cor: mistura(hex(0x8fae5e), hex(0x5d8147), s.r()), ao: 0.6 + r * 2.6, peso: 0.15 }) }
  for (let i = 0; i < 6; i++) { const a = s.entre(0, TAU), y = s.entre(0.12, 0.5); bolinha(m, [Math.cos(a) * 0.12, y, Math.sin(a) * 0.12], 0.032, hex(s.chance(0.75) ? 0xc8493a : 0xd99b45), 0.1) }
  return fechar(s, m)
}
// Small things on the ground.
function seixos(s) {
  const m = novoMolde()
  for (let i = 0; i < 9; i++) {
    const r = 0.022 + 0.085 * s.r() ** 2.2, a = s.entre(0, TAU), d = 0.34 * Math.sqrt(s.r()), antes = m.pos.length, cor = s.um([0xaaa9a2, 0xc6bca6, 0x8f9091, 0xb59f86, 0xd2ccbd])
    bolinha(m, [0, 0, 0], r, hex(cor), 0, s.entre(0.45, 0.7))
    // Each pebble is stretched and turned its own way.
    const g = s.entre(0, TAU), k = s.entre(1, 1.6), c = Math.cos(g), q = Math.sin(g)
    // As many draws as the full pebble has corners, so the light one comes out in the same places.
    const torto = Array.from({ length: 35 }, () => [s.entre(0.9, 1.1), s.entre(0.9, 1.1)])
    for (let j = antes; j < m.pos.length; j += 3) { const [tx, tz] = torto[(j - antes) / 3], x = m.pos[j] * k * tx, z = m.pos[j + 2] * tz; m.pos[j] = x * c + z * q + Math.cos(a) * d; m.pos[j + 1] += r * 0.22; m.pos[j + 2] = -x * q + z * c + Math.sin(a) * d }
  }
  return fechar(s, m)
}
function cogumelo(s) {
  const m = novoMolde(), cor = hex(s.um([0xb8573f, 0xc79a63, 0xa8764f]))
  for (let i = 0; i < 6; i++) {
    const k = s.entre(0.55, 1.25), p = [s.mais(0.13), 0, s.mais(0.13)], t = soma(p, [s.mais(0.015), 0.085 * k, s.mais(0.015)]), r = 0.045 * k
    tubo(m, [p, t], [0.013 * k, 0.01 * k], hex(0xe9dfca), { lados: 6, casca: 0 })
    const aneis = [[0.18, 0.62], [0.72, 0.42], [1, 0.02], [0.86, -0.08], [0.3, 0]].map(([a, y], q) => Array.from({ length: 9 }, (_, j) => { const g = (j / 9) * TAU, d = [Math.cos(g) * a, y, Math.sin(g) * a]; return m.v(soma(t, vezes(d, r)), q > 2 ? [d[0] * 0.5, -0.8, d[2] * 0.5] : unitario([d[0], 0.7 - q * 0.2, d[2]]), q > 2 ? hex(0xd9c9ab) : vezes(cor, 1.06 - q * 0.08), 0, 0, 0) }))
    for (let q = 0; q < 4; q++) for (let j = 0; j < 9; j++) { const n = (j + 1) % 9; m.madeira.push(aneis[q][j], aneis[q][n], aneis[q + 1][j], aneis[q][n], aneis[q + 1][n], aneis[q + 1][j]) }
    for (let j = 1; j < 8; j++) m.madeira.push(aneis[0][0], aneis[0][j + 1], aneis[0][j])
  }
  return fechar(s, m)
}
function trevo(s) {
  const m = novoMolde(), clara = hex(0x86ad62), escura = hex(0x4f7f45)
  for (let i = 0; i < 70; i++) {
    const r = 0.34 * Math.sqrt(s.r()), a = s.entre(0, TAU), h = s.entre(0.03, 0.075), c = [Math.cos(a) * r, h, Math.sin(a) * r], g = s.entre(0, TAU), cor = mistura(clara, escura, s.r())
    for (let k = 0; k < 3; k++) { const b = g + k * 2.094; folha(s, m, { de: c, dir: unitario([Math.cos(b), 0.12, Math.sin(b)]), cima: [0, 1, 0], comp: 0.034, larg: 0.015, n: unitario([Math.cos(b) * 0.2, 1, Math.sin(b) * 0.2]), cor, ao: 0.55 + h * 6, peso: 0.06, dobra: 0.18 }) }
  }
  for (let i = 0; i < 5; i++) { const a = s.entre(0, TAU), r = 0.28 * Math.sqrt(s.r()); bolinha(m, [Math.cos(a) * r, 0.1, Math.sin(a) * r], 0.016, hex(0xf1e6e4), 0.1) }
  return fechar(s, m)
}
function toco(s) {
  const m = novoMolde(), h = s.entre(0.2, 0.32), r = s.entre(0.15, 0.2), n = 15
  tubo(m, [[0, -0.03, 0], [0, h * 0.4, 0], [0.01, h, 0]], [r, r * 0.93, r * 0.9], hex(0x7d6a56), { lados: n, raiz: 1.1, fase: s.entre(0, TAU) })
  // The cut: growth rings from the heart to the bark.
  const aneis = [0, 0.3, 0.34, 0.6, 0.65, 0.9, 1].map((k, i) => Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU; return m.v([0.01 + Math.cos(a) * r * 0.9 * k, h + 0.004 * (1 - k), Math.sin(a) * r * 0.9 * k], [0, 1, 0], vezes(hex(0xcaa677), i % 2 ? 1.08 : 0.86), 0, 0, 0) }))
  for (let q = 0; q < 6; q++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; m.madeira.push(aneis[q][j], aneis[q + 1][k], aneis[q + 1][j], aneis[q][j], aneis[q][k], aneis[q + 1][k]) }
  return fechar(s, m)
}
function galhoCaido(s) {
  const m = novoMolde(), cor = hex(0x8a7560), L = s.entre(0.7, 1.1), torce = s.mais(0.25), em = (t) => [(t - 0.5) * L, 0.03 + 0.03 * Math.sin(t * 5), torce * Math.sin(t * 3)]
  tubo(m, [0, 0.25, 0.5, 0.75, 1].map(em), [0.03, 0.026, 0.02, 0.013, 0.005], cor, { lados: 6 })
  for (let i = 0; i < 5; i++) { const t = s.entre(0.3, 0.9), p = em(t), a = s.um([-1, 1]) * s.entre(0.5, 1.1), c = s.entre(0.12, 0.32); tubo(m, [p, soma(p, [Math.cos(a) * c * 0.5, s.entre(0.01, 0.07), Math.sin(a) * c * 0.5]), soma(p, [Math.cos(a) * c, s.entre(0, 0.1), Math.sin(a) * c])], [0.011, 0.008, 0.003], cor, { lados: 4 }) }
  return fechar(s, m)
}
function girassol(s) {
  const m = novoMolde()
  for (let i = 0; i < 2; i++) {
    const p = [i ? 0.13 : -0.08, 0, i ? 0.05 : -0.03], h = s.entre(0.75, 1.1) * (i ? 0.86 : 1), t = [p[0] + s.mais(0.04), h, p[2] + 0.05], g = s.mais(0.5)
    tubo(m, [p, [p[0], h * 0.6, p[2]], t], [0.016, 0.014, 0.011], hex(0x86a059), { lados: 5, casca: 0, pesos: [0, 0.2, 0.45] })
    for (let k = 0; k < 7; k++) { const a = k * 2.4 + g, y = h * (0.18 + k * 0.095); folha(s, m, { de: [p[0], y, p[2]], dir: unitario([Math.cos(a), 0.25, Math.sin(a)]), cima: [0, 1, 0], comp: 0.21 - k * 0.012, larg: 0.07, n: unitario([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]), cor: mistura(hex(0x94b060), hex(0x648848), s.r()), ao: 0.55 + k * 0.06, peso: 0.2 + y * 0.2 }) }
    const n = unitario([Math.sin(g) * 0.7, 0.35, Math.cos(g)]), [x, z] = base(n), c = soma(t, vezes(n, 0.02))
    for (let k = 0; k < 17; k++) { const a = (k / 17) * TAU, d = soma(vezes(x, Math.cos(a)), vezes(z, Math.sin(a))); folha(s, m, { de: soma(c, vezes(d, 0.05)), dir: unitario(soma(d, vezes(n, 0.22))), cima: n, comp: 0.085, larg: 0.02, n: unitario(soma(n, vezes(d, 0.3))), cor: hex(0xf0bd3c), peso: 0.45, dobra: 0.1 }) }
    const aneis = [0, 0.35, 0.7, 1].map((k, q) => Array.from({ length: 11 }, (_, j) => { const a = (j / 11) * TAU; return m.v(soma(c, soma(vezes(soma(vezes(x, Math.cos(a)), vezes(z, Math.sin(a))), 0.062 * k), vezes(n, 0.022 * (1 - k * k)))), n, vezes(hex(q > 1 ? 0x5b3d25 : 0x83603a), 1), 0, 0.45, 0) }))
    for (let q = 0; q < 3; q++) for (let j = 0; j < 11; j++) { const k = (j + 1) % 11; m.madeira.push(aneis[q][j], aneis[q + 1][j], aneis[q + 1][k], aneis[q][j], aneis[q + 1][k], aneis[q][k]) }
  }
  return fechar(s, m)
}
function ninfeia(s) {
  const m = novoMolde()
  for (let i = 0; i < 6; i++) {
    const c = [s.mais(0.42), 0.012 + i * 0.002, s.mais(0.42)], r = s.entre(0.09, 0.16), g = s.entre(0, TAU), n = 10, cor = mistura(hex(0x8fae68), hex(0x5f8752), s.r()), cen = m.v(c, [0, 1, 0], vezes(cor, 0.8), 0, 0, 0)
    const borda = Array.from({ length: n + 1 }, (_, k) => { const a = g + 0.3 + (k / n) * (TAU - 0.6); return m.v([c[0] + Math.cos(a) * r, c[1] + 0.004, c[2] + Math.sin(a) * r], [0, 1, 0], cor, 0, 0, 0) })
    for (let k = 0; k < n; k++) m.madeira.push(cen, borda[k + 1], borda[k])
  }
  for (let i = 0; i < 2; i++) { const c = [s.mais(0.3), 0.035, s.mais(0.3)]; petalas(s, m, c, [0, 1, 0], 0.075, hex(0xf0d9dc), 0); petalas(s, m, soma(c, [0, 0.015, 0]), [0, 1, 0], 0.05, hex(0xf8eceb), 0) }
  return fechar(s, m)
}

// name: [how many different models, how to build one, natural height]
export const ESPECIES = {
  carvalho: [3, (s) => frondosa(s, { tronco: 1.15, torto: 0.2, meio: 2.7, rx: 1.5, ry: 1.12, lobos: 6, pontos: 520, passo: 0.16, raio: 0.185, casca: 0x86745f, cores: [0xa3b570, 0x6b8a50], folhas: 5600, folha: 0.125, estreita: 0.3, cacho: 0.2, raiz: 0.9 }), 4.3],
  macieira: [3, (s) => frondosa(s, { tronco: 0.55, torto: 0.1, meio: 1.28, rx: 0.72, ry: 0.55, lobos: 5, pontos: 230, passo: 0.095, raio: 0.075, casca: 0x8c7863, cores: [0xafc07a, 0x7a9858], folhas: 2500, folha: 0.09, estreita: 0.27, cacho: 0.12, frutas: 17, fruta: 0xc2473a }), 1.95],
  betula: [3, (s) => frondosa(s, { tronco: 1.2, torto: 0.14, meio: 2.6, rx: 0.8, ry: 1.3, lobos: 5, pontos: 380, passo: 0.14, raio: 0.08, casca: 0xe2dccf, cores: [0xbfca80, 0x8ba75d], folhas: 3600, folha: 0.1, estreita: 0.31, cacho: 0.17, raiz: 0.6, pele: 20 }), 4.1],
  bordo: [2, (s) => frondosa(s, { tronco: 1.05, torto: 0.16, meio: 2.45, rx: 1.3, ry: 1.1, lobos: 6, pontos: 460, passo: 0.15, raio: 0.14, casca: 0x7f7266, cores: [0xe0a04a, 0xb4532f], folhas: 5000, folha: 0.12, estreita: 0.36, cacho: 0.19, raiz: 0.8 }), 3.9],
  salgueiro: [2, salgueiro, 3.7], pinheiro: [2, pinheiro, 4.9], cipreste: [2, cipreste, 4.6],
  moita: [3, (s) => moita(s), 0.75], roseira: [2, (s) => moita(s, { flor: 0xe3a3ab }), 0.75], samambaia: [3, samambaia, 0.4],
  capim: [4, (s) => capim(s), 0.25], capimAlto: [3, (s) => capim(s, { alto: 0.36, n: 130, seco: 0.3 }), 0.45], junco: [3, junco, 1.15], ninfeia: [2, ninfeia, 0.05],
  margarida: [2, (s) => flores(s, 0xf6f1e4), 0.35], papoula: [2, (s) => flores(s, 0xcf5a48), 0.35], lavanda: [2, (s) => flores(s, 0x9a86c2, { espiga: true }), 0.45], dente: [2, (s) => flores(s, 0xecc741), 0.35], centaurea: [2, (s) => flores(s, 0x6f8fd6), 0.35],
  seixos: [4, seixos, 0.1], cogumelo: [3, cogumelo, 0.15], trevo: [3, trevo, 0.12], toco: [3, toco, 0.32], galho: [3, galhoCaido, 0.12], girassol: [3, girassol, 1.15],
  hera: [4, hera, 2.2], repolho: [2, repolho, 0.25], trigo: [3, trigo, 0.6], tomateiro: [2, tomateiro, 0.65],
}
const feitos = new Map()
export function modelo(especie, v, leve = false) {
  const [n, fazer] = ESPECIES[especie], k = `${especie}/${v % n}`, chave = leve ? `${k}/leve` : k
  if (!feitos.has(chave)) { simples = leve; feitos.set(chave, fazer(criarSorteio([...k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)))); simples = false }
  return feitos.get(chave)
}
