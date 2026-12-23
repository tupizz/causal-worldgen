// Where a person can put their feet around one village, and the way from one spot to another.
// Walls, water, trunks and the lots still being built are closed; a fenced field opens only at its gate.
import { distancia, paraDentro, paraFora, portaDoCampo } from './povo.js'

export const PASSO = 0.9
const ABERTOS = new Set(['cais', 'campo'])
export function criarChao({ terra, povo, mato }, v) {
  const { solo, V, T } = povo, { P } = terra
  const plano = povo.planta.em(v.i, v.j), R = plano.alcance + 52, n = Math.ceil((R * 2) / PASSO), x0 = v.x - R, z0 = v.z - R
  const pontes = povo.pontesPerto(v.x, v.z, R).map((p) => ({ ...p, L: p.meia * 2 + 0.6, D: 1.9 }))
  // Top of a bridge, the same curve the masons follow.
  const naPonte = (p, x, z) => { const u = Math.abs((x - p.x) * Math.cos(p.giro) - (z - p.z) * Math.sin(p.giro)); if (p.tipo === 'pinguela') return p.y + 0.14; const topo = 0.46 + p.vao / 4, plano = p.vao / 2 + 0.2; return p.y + 0.12 + Math.max(0, Math.min(topo, topo - (u - plano) * (topo / 3.4))) }
  const altura = (x, z) => { const p = pontes.find((q) => distancia(q, x, z) < 0); return p ? Math.max(naPonte(p, x, z), solo(x, z)) : solo(x, z) }
  const campos = plano.lotes.filter((t) => t.campo), troncos = new Map(), cela = (x, z) => Math.floor(x / 4) * 8192 + Math.floor(z / 4)
  for (const p of mato.arvores(x0, z0, R * 2)) { const q = { x: p.x, z: p.z, r: p.sp === 'rochedo' ? 0.75 * p.k : 0.45, sp: p.sp }, k = cela(p.x, p.z); (troncos.get(k) ?? troncos.set(k, []).get(k)).push(q) }
  const noTronco = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of troncos.get(cela(x + a * 4, z + b * 4)) ?? []) if (Math.hypot(q.x - x, q.z - z) < q.r) return true; return false }
  // How hard it is to walk on a point. Zero means nobody can.
  function pesar(x, z) {
    const h = solo(x, z), via = V.via, lote = T.oLote, dl = T.lote, obra = T.futuro, acesso = T.acesso
    if (pontes.some((q) => distancia(q, x, z) < 0)) return 1
    if (Math.min(P.rio, P.lago) < 0.5 || h < 0.3 || obra < 0.3 || (lote && dl < 0.3 && !ABERTOS.has(lote.tipo)) || noTronco(x, z)) return 0
    return T.campo < 0 ? 5 : via < -0.1 ? 1 : acesso < 0.1 ? 1.15 : 2.3 + Math.max(0, 0.9 - dl)
  }
  const contas = new Float32Array(n * n).fill(-1), custo = (c) => (contas[c] >= 0 ? contas[c] : (contas[c] = pesar(x0 + (c % n) * PASSO, z0 + Math.floor(c / n) * PASSO)))
  // Does a straight step go through a fence anywhere but the gate?
  const pula = (ax, az, bx, bz) => campos.some((t) => {
    if (Math.abs(ax - t.x) > 12 || Math.abs(az - t.z) > 12) return false
    const [au, av] = paraDentro(t, ax, az), [bu, bv] = paraDentro(t, bx, bz), dentro = (u, w) => Math.abs(u) < t.L / 2 && Math.abs(w) < t.D / 2, a = dentro(au, av)
    if (a === dentro(bu, bv)) return false
    const g = portaDoCampo(t) * (t.D / 2), k = (g - av) / (bv - av || 1e-9)
    return !(k >= 0 && k <= 1 && Math.abs(au + (bu - au) * k) < 0.55)
  })
  const reta = (a, b) => { const k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); let p = a; for (let i = 1; i <= k; i++) { const q = [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k]; if (!pesar(...q) || pula(p[0], p[1], q[0], q[1])) return false; p = q } return true }
  const ponto = (c) => [x0 + (c % n) * PASSO, z0 + Math.floor(c / n) * PASSO]
  // The nearest open cell.
  const perto = ([x, z]) => { const a = Math.round((x - x0) / PASSO), b = Math.round((z - z0) / PASSO); let m = -1, e = 1e9; for (let r = 1; r <= 7 && m < 0; r += 2) for (let j = b - r; j <= b + r; j++) for (let i = a - r; i <= a + r; i++) { if (i < 0 || j < 0 || i >= n || j >= n || !custo(i + j * n)) continue; const d = (x0 + i * PASSO - x) ** 2 + (z0 + j * PASSO - z) ** 2; if (d < e) { e = d; m = i + j * n } } return m }
  // Cheapest way between two cells, looking towards the goal first.
  const g = new Float32Array(n * n), veio = new Int32Array(n * n), visto = new Int32Array(n * n)
  let vez = 0
  function procurar(de, ate) {
    vez++
    const ex = ate % n, ez = Math.floor(ate / n), fila = [[0, de]]
    g[de] = 0; visto[de] = vez; veio[de] = -1
    const entra = (q) => { let k = fila.push(q) - 1; while (k) { const p = (k - 1) >> 1; if (fila[p][0] <= q[0]) break; fila[k] = fila[p]; k = p } fila[k] = q }
    const sai = () => { const t = fila[0], u = fila.pop(); if (fila.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= fila.length) break; if (c + 1 < fila.length && fila[c + 1][0] < fila[c][0]) c++; if (fila[c][0] >= u[0]) break; fila[k] = fila[c]; k = c } fila[k] = u } return t }
    for (let voltas = 0; fila.length && voltas < 30000; voltas++) {
      const c = sai()[1]
      if (c === ate) return true
      const i = c % n, j = (c - i) / n, [cx, cz] = ponto(c)
      for (const [u, w, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]]) {
        const a = i + u, b = j + w, q = a + b * n
        if (a < 0 || b < 0 || a >= n || b >= n || !custo(q) || (u && w && (!custo(c + u) || !custo(c + w * n))) || pula(cx, cz, cx + u * PASSO, cz + w * PASSO)) continue
        const t = g[c] + d * custo(q)
        if (visto[q] === vez && t >= g[q] - 1e-4) continue
        g[q] = t; visto[q] = vez; veio[q] = c
        entra([t + Math.hypot(a - ex, b - ez), q])
      }
    }
    return false
  }
  const lembra = new Map()
  // A way from `a` to `b` as [x, z] points, or null.
  function caminho(a, b) {
    const k = `${a[0].toFixed(1)},${a[1].toFixed(1)},${b[0].toFixed(1)},${b[1].toFixed(1)}`
    if (lembra.has(k)) return lembra.get(k)
    const de = perto(a), ate = perto(b)
    let r = null
    if (de >= 0 && ate >= 0 && procurar(de, ate)) {
      let pts = []
      for (let c = ate; c >= 0; c = veio[c]) pts.unshift(ponto(c))
      // Cut the corners of the grid wherever nothing is in the way.
      const curto = [pts[0]]
      for (let i = 0; i < pts.length - 1;) { let j = Math.min(pts.length - 1, i + 6); while (j > i + 1 && !reta(pts[i], pts[j])) j--; curto.push(pts[j]); i = j }
      r = curto
    }
    lembra.set(k, r)
    return r
  }
  return { n, x0, z0, custo, pesar, altura, caminho, perto, ponto, plano, troncos, pontes, reta,
    // One bit per cell, for the page to keep people from pushing each other into a wall.
    mapa: () => ({ n, x0, z0, passo: PASSO, livre: Uint8Array.from({ length: n * n }, (_, c) => (contas[c] > 0 ? 1 : contas[c] === 0 ? 0 : 2)) }) }
}
// Just outside the door of a house, and just outside the gate of a field.
export const porta = (t) => (t.campo ? paraFora(t, 0, portaDoCampo(t) * (t.D / 2 + 0.8)) : t.tipo === 'poço' ? paraFora(t, 1.5, 0.3) : t.tipo === 'cais' ? paraFora(t, 0, -t.D / 2 - 0.6) : paraFora(t, 0, t.D / 2 + 0.75))
