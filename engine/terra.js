// Land and water: hills first, then the rain runs down them. Rivers always go to a lower place and end in a lake or in the sea.
import { criarRuido, sorteioEm, degrau, limitar, mistura, peso } from './nucleo.js'

export const NO = 44, MAR = 0
const VIZINHOS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const RIOS = ['Claro', 'da Prata', 'das Lontras', 'do Salgueiro', 'Manso', 'das Pedras', 'da Moura', 'Verde', 'do Cervo', 'das Garças', 'Frio', 'da Serra'], LAGOS = ['do Espelho', 'das Ninfeias', 'da Lua', 'dos Juncos', 'Funda', 'da Garça', 'do Monge', 'Serena']

export function criarTerra({ semente, ajustes, camada }) {
  const r = Array.from({ length: 12 }, (_, i) => criarRuido(semente * 97 + i * 1013))
  const { agua, serra } = ajustes
  let S = 0 // how mountainous the last point was, from 0 to 1

  // The big shapes: sea and land, hills, ridges. Water is planned on these.
  const ruidoDe = (k, x, z) => r[k](x, z)
  const macro = (x, z) => {
    const c = r[0](x / 1150, z / 1150) * 0.62 + r[1](x / 520, z / 520) * 0.4 + 0.27 - (agua - 0.5) * 0.75, firme = degrau(-0.1, 0.16, c)
    S = firme * degrau(0.1, 0.72, r[2](x / 640, z / 640) + c * 0.2 + (serra - 0.5) * 1.5)
    const crista = 1 - Math.abs(r[3](x / 310 + r[4](x / 190, z / 190) * 0.22, z / 310)), morro = r[5](x / 210, z / 210)
    return (c > 0 ? 17 * c : 24 * c) + 1.2 + morro * 5.6 * firme * (1 - 0.35 * S) + S * (crista * crista * 38 + 2)
  }
  // Crags: each size of ridge grows only on the ridges of the size above, so valleys stay smooth and crests stay sharp.
  const ARESTAS = [[52, 9], [25, 6.5], [12, 3.6], [5.8, 1.7]]
  const pontas = (x, z) => {
    const dx = r[6](x / 33 + 4, z / 33) * 9, dz = r[6](x / 33, z / 33 + 8) * 9
    let forca = 1, soma = -5
    for (let k = 0; k < 4; k++) { const [t, h] = ARESTAS[k], q = 1 - Math.min(1, Math.abs(r[7 + (k & 1)]((x + dx) / t + k * 9, (z + dz) / t)) * 1.5), c = q * q * forca; soma += c * h; forca = limitar(c * 1.7) }
    return soma
  }
  // The same land with the small bumps that only the eye needs.
  const natural = (x, z) => {
    const h = macro(x, z), s = S, a = 1 - Math.abs(r[8](x / 58, z / 58))
    const v = h + (r[6](x / 47, z / 47) * 1.25 + r[7](x / 15, z / 15) * 0.32) * (0.42 + 1.5 * s) * degrau(-3, 1.5, h) + s * s * (a * a * 7 + (s > 0.15 ? pontas(x, z) : 0))
    S = s
    return v
  }
  const serraEm = (x, z) => { macro(x, z); return S }

  // --- drainage: one meeting point of water per cell, sitting as low as its cell allows ---
  const nos = camada('nós de água', NO, (i, j) => {
    const s = sorteioEm(semente, 11, i, j), cx = (i + 0.5) * NO, cz = (j + 0.5) * NO, L = NO * 0.36
    let x = cx + s.mais(L * 0.8), z = cz + s.mais(L * 0.8), h = macro(x, z)
    for (let k = 0; k < 6; k++) {
      const gx = macro(x + 3, z) - macro(x - 3, z), gz = macro(x, z + 3) - macro(x, z - 3), n = Math.hypot(gx, gz) || 1, a = limitar(x - (gx / n) * 4, cx - L, cx + L), b = limitar(z - (gz / n) * 4, cz - L, cz + L), q = macro(a, b)
      if (q >= h) break
      x = a; z = b; h = q
    }
    return { i, j, x, z, h }
  })
  const mesmo = (a, b) => !!a && !!b && a.i === b.i && a.j === b.j
  // Water leaves each point towards its lowest neighbour. Two such steps can never cross each other.
  const queda = camada('queda', NO, (i, j) => {
    const a = nos.em(i, j)
    if (a.h <= MAR) return null
    let melhor = null
    for (const [u, v] of VIZINHOS) { const b = nos.em(i + u, j + v); if (b.h < (melhor ?? a).h) melhor = b }
    return melhor
  })
  const fundo = camada('fundo da bacia', NO, (i, j) => { const b = queda.em(i, j); return b ? fundo.em(b.i, b.j) : nos.em(i, j) })
  // A hollow fills up and spills over its lowest pass, but only into a basin that lies lower: that is why water never runs in circles.
  const PASSE = 9, rente = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = limitar(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < 13 }
  const saida = camada('saída do lago', NO, (i, j) => {
    const s = nos.em(i, j)
    if (s.h <= MAR || queda.em(i, j)) return null
    // Basins lower than this one have already chosen their way out, so their final course is known.
    const vai = (n) => (fundo.em(n.i, n.j).h < s.h ? desce : queda).em(n.i, n.j)
    const veio = new Map([[`${i},${j}`, null]]), fila = [[s.h, s]]
    let alto = s.h
    for (let n = 0; n < 110 && fila.length; n++) {
      let k = 0
      for (let q = 1; q < fila.length; q++) if (fila[q][0] < fila[k][0]) k = q
      const [h, a] = fila.splice(k, 1)[0]
      alto = Math.max(alto, h)
      if (alto - s.h > PASSE) return null
      const f = fundo.em(a.i, a.j)
      if (!mesmo(f, s)) {
        if (f.h >= s.h) continue
        const caminho = [a]
        for (let c = veio.get(`${a.i},${a.j}`); c; c = veio.get(`${c.i},${c.j}`)) caminho.unshift(c)
        return { caminho, passe: alto - s.h }
      }
      for (const [u, v] of VIZINHOS) {
        const b = nos.em(a.i + u, a.j + v), c = `${b.i},${b.j}`
        if (veio.has(c)) continue
        // Never step across water that already runs the other way.
        if (u && v) { const p = nos.em(a.i + u, a.j), q = nos.em(a.i, a.j + v); if (mesmo(vai(p), q) || mesmo(vai(q), p) || rente(p, a, b) || rente(q, a, b)) continue }
        veio.set(c, a)
        fila.push([b.h, b])
      }
    }
    return null
  })
  const desce = camada('descida', NO, (i, j) => {
    const a = nos.em(i, j)
    if (a.h <= MAR) return null
    const f = fundo.em(i, j), c = saida.em(f.i, f.j)?.caminho, k = c ? c.findIndex((n) => mesmo(n, a)) : -1
    return k >= 0 && k < c.length - 1 ? c[k + 1] : queda.em(i, j)
  })
  const chuva = (x, z) => limitar(0.95 + r[9](x / 380, z / 380) * 0.45 + (agua - 0.5) * 1.3, 0.25, 2)
  const fluxo = camada('fluxo', NO, (i, j) => {
    const a = nos.em(i, j)
    let f = chuva(a.x, a.z), maior = 0, principal = null, nivel = a.h
    for (const [u, v] of VIZINHOS) {
      if (!mesmo(desce.em(i + u, j + v), a)) continue
      const q = fluxo.em(i + u, j + v)
      f += q.f
      // The level only ever goes down on the way: a spilling lake cuts its own gorge through the pass.
      nivel = Math.min(nivel, q.nivel - 0.06)
      if (q.f > maior) { maior = q.f; principal = nos.em(i + u, j + v) }
    }
    return { f, principal, nivel: Math.max(nivel, a.h <= MAR ? a.h : 0.02) }
  })
  const foz = camada('foz', NO, (i, j) => { const b = desce.em(i, j); return b ? foz.em(b.i, b.j) : nos.em(i, j) })
  const CORRE = 4.2, temRio = (i, j) => desce.em(i, j) && fluxo.em(i, j).f >= CORRE
  const nomeDoRio = (n) => { const f = foz.em(n.i, n.j), s = sorteioEm(semente, 12, f.i, f.j); return `${fluxo.em(n.i, n.j).f < 9 ? 'Ribeiro' : 'Rio'} ${s.um(RIOS)}` }

  const lagos = camada('lagos', NO, (i, j) => {
    const n = nos.em(i, j)
    if (n.h <= MAR || queda.em(i, j)) return null
    const f = fluxo.em(i, j).f, sai = saida.em(i, j)
    // A shallow hollow is just a bend of the river.
    if (f < CORRE || (sai && sai.passe < 1.6)) return null
    let { x, z, h } = n
    for (let k = 0; k < 14; k++) {
      const gx = macro(x + 2, z) - macro(x - 2, z), gz = macro(x, z + 2) - macro(x, z - 2), q = Math.hypot(gx, gz) || 1, a = x - (gx / q) * 2, b = z - (gz / q) * 2, w = macro(a, b)
      if (w >= h || Math.hypot(a - n.x, b - n.z) > 20) break
      x = a; z = b; h = w
    }
    const s = sorteioEm(semente, 13, i, j)
    return { x, z, nivel: Math.max(Math.min(h, fluxo.em(i, j).nivel), MAR + 0.1), R: limitar(6 + 2.7 * Math.sqrt(f), 11, 23), fases: [s.entre(0, 6.28), s.entre(0, 6.28)], fluxo: f, transborda: !!sai, nome: `Lagoa ${s.um(LAGOS)}`, i, j }
  })
  const margemDoLago = (l, x, z) => { const a = Math.atan2(z - l.z, x - l.x); return l.R * (1 + 0.16 * Math.sin(a * 2 + l.fases[0]) + 0.09 * Math.sin(a * 3 + l.fases[1])) }

  // --- the bed of each stretch, as a smooth line that carries level and width ---
  const meia = (f) => limitar(0.5 + 0.33 * Math.sqrt(f), 1, 3.5)
  const rumo = (n) => {
    const b = desce.em(n.i, n.j), a = fluxo.em(n.i, n.j).principal
    let x = 0, z = 0
    if (b) { const d = Math.hypot(b.x - n.x, b.z - n.z); x += (b.x - n.x) / d; z += (b.z - n.z) / d }
    if (a) { const d = Math.hypot(n.x - a.x, n.z - a.z); x += (n.x - a.x) / d; z += (n.z - a.z) / d }
    const q = Math.hypot(x, z) || 1
    return [x / q, z / q]
  }
  const lado3 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const cruzam = (A, B) => { for (let k = 1; k < A.length; k++) for (let q = 1; q < B.length; q++) { const p = A[k - 1], r = A[k], s = B[q - 1], u = B[q]; if (lado3(p, r, s) * lado3(p, r, u) < 0 && lado3(s, u, p) * lado3(s, u, r) < 0) return [k, q] } return null }
  const trechos = camada('trechos de rio', NO, (i, j) => {
    if (!temRio(i, j)) return null
    const a = nos.em(i, j), b = desce.em(i, j), f = fluxo.em(i, j).f, lago = lagos.em(b.i, b.j), origem = lagos.em(i, j), ini = origem ? [origem.x, origem.z] : [a.x, a.z], fim = lago ? [lago.x, lago.z] : [b.x, b.z], s = sorteioEm(semente, 14, i, j)
    const n0 = origem ? origem.nivel : fluxo.em(i, j).nivel, n1 = Math.min(n0, lago ? lago.nivel : Math.max(fluxo.em(b.i, b.j).nivel, MAR)), d = Math.hypot(fim[0] - ini[0], fim[1] - ini[1]), t0 = origem ? [(fim[0] - ini[0]) / d, (fim[1] - ini[1]) / d] : rumo(a), t1 = lago || b.h <= MAR ? [(fim[0] - ini[0]) / d, (fim[1] - ini[1]) / d] : rumo(b)
    const m0 = meia(f), m1 = mesmo(fluxo.em(b.i, b.j).principal, a) && !lago && b.h > MAR ? meia(fluxo.em(b.i, b.j).f) : m0
    // A spring is a trickle at first.
    const cima = fluxo.em(i, j).principal, nasce = !origem && (!cima || fluxo.em(cima.i, cima.j).f < CORRE)
    // Slow water on flat land wanders; steep water runs straight.
    const curva = s.mais(1) * Math.min(5, d * 0.11) * (1 - degrau(0.05, 0.22, (n0 - n1) / d)), lado = [-(fim[1] - ini[1]) / d, (fim[0] - ini[0]) / d], N = 14
    const tracar = (solta) => Array.from({ length: N + 1 }, (_, k) => {
      const t = k / N, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h2 = 3 * t2 - 2 * t3, F = 0.62 * solta, h1 = (t3 - 2 * t2 + t) * d * F, h3 = (t3 - t2) * d * F, w = solta * curva * Math.sin(Math.PI * t) ** 2 * Math.sin(6.283 * t + 0.6)
      return [h0 * ini[0] + h1 * t0[0] + h2 * fim[0] + h3 * t1[0] + lado[0] * w, h0 * ini[1] + h1 * t0[1] + h2 * fim[1] + h3 * t1[1] + lado[1] * w, n0 + (n1 - n0) * t, (m0 + (m1 - m0) * t) * (nasce ? 0.3 + 0.7 * degrau(0, 0.75, t) : 1)]
    })
    // The smaller water gives way: it straightens until it no longer runs into a larger one next to it.
    const maiores = []
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const i2 = i + u, j2 = j + v
      if ((!u && !v) || !temRio(i2, j2)) continue
      const g = fluxo.em(i2, j2).f, p2 = desce.em(i2, j2)
      if (g < f || (g === f && (i2 > i || (i2 === i && j2 > j))) || mesmo(p2, b) || mesmo(p2, a) || (i2 === b.i && j2 === b.j)) continue
      maiores.push(trechos.em(i2, j2).pts)
    }
    let pts
    for (const solta of [1, 0.5, 0.2, 0]) { pts = tracar(solta); if (!maiores.some((q) => cruzam(pts, q))) break }
    // Still touching: then this is where it joins the larger one.
    for (const q of maiores) {
      const c = cruzam(pts, q)
      if (!c || q[c[1]][2] > n0) continue
      const [k] = c, n = q[c[1]][2]
      pts = pts.slice(0, k + 1).map((p, w) => [p[0], p[1], n0 + (n - n0) * (w / k), p[3]])
    }
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
    return { i, j, pts, fluxo: f, de: a, para: b, lago, origem, nasce, caixa: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], nome: nomeDoRio(a) }
  })
  const ALCANCE = 34
  const aguas = camada('águas por perto', NO, (i, j) => {
    const rios = [], ls = [], x0 = i * NO, z0 = j * NO, x1 = x0 + NO, z1 = z0 + NO
    for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) {
      const t = trechos.em(i + u, j + v), l = lagos.em(i + u, j + v)
      if (t && t.caixa[0] - ALCANCE < x1 && t.caixa[2] + ALCANCE > x0 && t.caixa[1] - ALCANCE < z1 && t.caixa[3] + ALCANCE > z0) rios.push(t)
      if (l && l.x - l.R * 1.3 - ALCANCE < x1 && l.x + l.R * 1.3 + ALCANCE > x0 && l.z - l.R * 1.3 - ALCANCE < z1 && l.z + l.R * 1.3 + ALCANCE > z0) ls.push(l)
    }
    return { rios, lagos: ls }
  })

  // --- the ground after the water has carved it ---
  // P holds what was learnt about the last point asked: distance to the nearest river edge and its level, lake, mountain.
  const P = { h: 0, natural: 0, serra: 0, rio: 99, nivel: -99, meia: 0, trecho: null, dir: [0, 0], lago: 99, oLago: null }
  const Q = { d: 0, nivel: 0, meia: 0, k: 0, t: 0 }
  const perto = (t, x, z) => {
    const p = t.pts
    let melhor = Infinity
    for (let k = 0; k < p.length - 1; k++) {
      const a = p[k], b = p[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], u = limitar(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), ex = a[0] + dx * u - x, ez = a[1] + dz * u - z, d = ex * ex + ez * ez
      if (d < melhor) { melhor = d; Q.k = k; Q.t = u }
    }
    const a = p[Q.k], b = p[Q.k + 1]
    Q.d = Math.sqrt(melhor); Q.nivel = a[2] + (b[2] - a[2]) * Q.t; Q.meia = a[3] + (b[3] - a[3]) * Q.t
    return Q
  }
  const vistos = []
  let ci = NaN, cj = NaN, lista = null
  const solo = (x, z) => {
    const i = Math.floor(x / NO), j = Math.floor(z / NO)
    // Neighbours first: working them out asks about other points and would overwrite what is noted about this one.
    if (i !== ci || j !== cj) { lista = aguas.em(i, j); ci = i; cj = j }
    const n = natural(x, z)
    P.natural = n; P.serra = S; P.rio = 99; P.nivel = -99; P.trecho = null; P.lago = 99; P.oLago = null
    let soma = 0, W = 0, B = 0, fora = 1
    // Where two waters share the ground, the one that is deeper inside its own bed decides.
    const manda = (e) => 2 ** (-6 * limitar(e, -1.3, 1.3))
    for (const l of lista.lagos) {
      const R = margemDoLago(l, x, z), d = Math.hypot(x - l.x, z - l.z) - R, V = 5 + 1.5 * Math.abs(n - l.nivel), b = 1 - degrau(1.5, 1.5 + V, d)
      if (d < P.lago) { P.lago = d; P.oLago = l }
      fora = Math.min(fora, degrau(-3.5, 0, d))
      if (b <= 0) continue
      const q = limitar(-d / R), alvo = d < 0 ? l.nivel - 0.1 - 2 * Math.sqrt(q) * (0.4 + 0.6 * q) : l.nivel - 0.1 + 0.5 * degrau(-0.2, 1.5, d), w = peso(b) * manda(d)
      soma += w * alvo; W += w; B = Math.max(B, b)
    }
    // Out in the sea or in a lake a river has no banks any more: it may still dig, but not pile up earth.
    const seco = degrau(-0.2, 0.8, n) * fora
    // First the lowest water that covers this point, then what each river does to the ground.
    let q = 0, baixo = null
    for (const t of lista.rios) {
      const { caixa: c } = t
      if (x < c[0] - ALCANCE || x > c[2] + ALCANCE || z < c[1] - ALCANCE || z > c[3] + ALCANCE) continue
      const { d, nivel, meia, k } = perto(t, x, z), v = (vistos[q++] ??= { t: null, d: 0, nivel: 0, m: 0, k: 0 })
      v.t = t; v.d = d; v.nivel = nivel; v.m = meia; v.k = k
      if (d < meia && (!baixo || nivel < baixo.nivel)) baixo = v
    }
    for (let i = 0; i < q; i++) {
      const { t, d, nivel, m, k } = vistos[i], e = d - m
      if (e < P.rio) { P.rio = e; P.nivel = nivel; P.meia = m; P.trecho = t; P.k = k }
      const V = Math.min(ALCANCE - 6, 3.5 + 1.55 * Math.abs(n - nivel)), r = d / m, alvo = e < 0 ? nivel - 0.03 - (0.3 + 0.17 * m) * Math.pow(1 - r * r, 0.7) : nivel - 0.03 + 0.33 * degrau(0, 1, e)
      let b = (1 - degrau(1, 1 + V, e)) * (alvo > n ? seco : fora)
      // A stream that has run into a deeper river leaves no bed of its own there.
      if (baixo && baixo !== vistos[i] && nivel > baixo.nivel + 0.05) b *= 1 - degrau(0, 0.7, baixo.m - baixo.d)
      if (b <= 0) continue
      const w = peso(b) * manda(e)
      soma += w * alvo; W += w; B = Math.max(B, b)
    }
    return (P.h = B > 0 ? n + (soma / W - n) * B : n)
  }

  // --- climate, on a coarse grid: rain comes with the west wind and ridges keep it ---
  const GC = 22
  const pontosDeClima = camada('clima', GC, (i, j) => {
    const x = i * GC, z = j * GC, h = macro(x, z), s = S
    let barra = 0
    for (const d of [45, 90, 150]) barra = Math.max(barra, macro(x - d, z) - h)
    const l = aguas.no(x, z)
    let d = 60
    for (const t of l.rios) d = Math.min(d, perto(t, x, z).d)
    for (const q of l.lagos) d = Math.min(d, Math.max(0, Math.hypot(x - q.x, z - q.z) - q.R))
    const sombra = degrau(6, 30, barra) * 0.42, g = r[10](x / 520, z / 520)
    return { umido: limitar(0.5 + r[9](x / 380, z / 380) * 0.42 + (agua - 0.5) * 0.3 - sombra + 0.24 * Math.exp(-d / 16)), sombra, serra: s, geo: g }
  })
  const C = { umido: 0, sombra: 0, serra: 0, geo: 0 }
  const clima = (x, z) => {
    const u = x / GC, v = z / GC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = pontosDeClima.em(i, j), q = pontosDeClima.em(i + 1, j), o = pontosDeClima.em(i, j + 1), t = pontosDeClima.em(i + 1, j + 1)
    for (const k in C) C[k] = mistura(mistura(p[k], q[k], a), mistura(o[k], t[k], a), b)
    return C
  }
  // The rock under the soil: it colours the cliffs and it is what people build with.
  const rocha = (x, z) => { const c = clima(x, z); return c.serra > 0.42 ? 'granito' : c.geo < -0.22 ? 'xisto' : c.geo < 0.2 ? 'calcario' : 'arenito' }

  // How much forest the climate alone would grow here, from 0 to 1.
  const bosque = (x, z) => {
    const c = clima(x, z), h = macro(x, z)
    if (h < 0.8) return 0
    const mancha = r[11](x / 95, z / 95) * 0.34 + r[11](x / 33 + 40, z / 33) * 0.12
    return limitar((degrau(0.3, 0.72, c.umido + mancha * 0.7) + mancha) * (0.35 + ajustes.mata * 1.35) * (1 - degrau(27, 38, h)) * degrau(0.6, 2.2, h))
  }

  // Nearest water within `raio`, with everything a mill, a pier or a village wants to know.
  const aguaPerto = (x, z, raio = 60) => {
    let r0 = null
    const i0 = Math.floor((x - raio) / NO), i1 = Math.floor((x + raio) / NO), j0 = Math.floor((z - raio) / NO), j1 = Math.floor((z + raio) / NO), visto = new Set()
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = aguas.em(i, j)
      for (const t of l.rios) {
        if (visto.has(t)) continue
        visto.add(t)
        const { d, nivel, meia: m, k, t: u } = perto(t, x, z)
        if (d - m < (r0?.d ?? raio)) { const a = t.pts[k], b = t.pts[k + 1], q = Math.hypot(b[0] - a[0], b[1] - a[1]); r0 = { tipo: 'rio', d: d - m, nivel, meia: m, fluxo: t.fluxo, nome: t.nome, trecho: t, x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dir: [(b[0] - a[0]) / q, (b[1] - a[1]) / q], queda: (a[2] - b[2]) / q } }
      }
      for (const g of l.lagos) {
        if (visto.has(g)) continue
        visto.add(g)
        const d = Math.hypot(x - g.x, z - g.z) - margemDoLago(g, x, z)
        if (d < (r0?.d ?? raio)) r0 = { tipo: 'lago', d, nivel: g.nivel, fluxo: g.fluxo, nome: g.nome, lago: g }
      }
    }
    return r0
  }
  return { ruidoDe, macro, natural, serraEm, solo, P, clima, rocha, bosque, aguaPerto, aguas, trechos, lagos, nos, queda, desce, saida, fluxo, foz, margemDoLago, perto, nomeDoRio, CORRE }
}
