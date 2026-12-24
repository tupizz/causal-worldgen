// Which faces of a finished building can ever be seen: the camera only turns around it, at one height, so what no side shows (the
// inside of the walls, stone behind stone, rafters under the thatch) need not be drawn, nor what the sun never reaches in the shadows.
// The building is looked at from every side into a small picture of depths, by the processor, away from the page.
import { RUMOS_DO_DIA, ELEVACAO } from '../cena/sol.js'
import { ESC } from './montar.js'

const LADOS = 16, PONTO = 0.08, FOLGA = 0.1, BORDA = 2 // sides looked from, metres per point, and how far behind the front a face still counts as seen: in depth, and in points around

// Marks in `vistas` each triangle of `idx` that shows from the direction `d`.
function olhar(pos, idx, d, vistas) {
  const n = pos.length / 4, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), r = Math.hypot(d[0], d[2]), k = 1 / (ESC * PONTO)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0, q = 0; i < n; i++, q += 4) {
    const x = pos[q], y = pos[q + 1], z = pos[q + 2], a = ((x * d[2] - z * d[0]) / r) * k, b = (y * r - (d[1] * (x * d[0] + z * d[2])) / r) * k
    X[i] = a; Y[i] = b; Z[i] = (x * d[0] + y * d[1] + z * d[2]) / ESC
    if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b
  }
  const L = Math.ceil(x1 - x0) + 2 * BORDA + 2, A = Math.ceil(y1 - y0) + 2 * BORDA + 2, frente = new Float32Array(L * A).fill(-1e9), faixa = new Float32Array(L * A), fundo = new Float32Array(L * A).fill(-1e9), voltados = []
  for (let i = 0; i < n; i++) { X[i] += BORDA + 1 - x0; Y[i] += BORDA + 1 - y0 }
  // Every point of the picture whose middle falls inside the triangle, until `f` answers true.
  const pintar = (t, f) => {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c], s = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (s <= 0) return s
    const i0 = Math.ceil(Math.min(ax, bx, cx) - 0.5), i1 = Math.floor(Math.max(ax, bx, cx) - 0.5), j0 = Math.ceil(Math.min(ay, by, cy) - 0.5), j1 = Math.floor(Math.max(ay, by, cy) - 0.5)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i + 0.5, y = j + 0.5, u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / s, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / s
      if (u >= 0 && v >= 0 && u + v <= 1 && f(i + j * L, u * Z[a] + v * Z[b] + (1 - u - v) * Z[c])) return s
    }
    return s
  }
  for (let t = 0; t < idx.length; t += 3) if (pintar(t, (o, z) => { if (z > frente[o]) frente[o] = z }) > -1e-3 && !vistas[t / 3]) voltados.push(t)
  // The front is pulled back to the furthest thing seen near each point, so what shows between two of the sides looked from is kept.
  for (let j = 0; j < A; j++) for (let i = BORDA; i < L - BORDA; i++) { const o = i + j * L; let m = frente[o]; for (let e = 1; e <= BORDA; e++) m = Math.min(m, frente[o - e], frente[o + e]); faixa[o] = m }
  for (let j = BORDA; j < A - BORDA; j++) for (let i = BORDA; i < L - BORDA; i++) { const o = i + j * L; let m = faixa[o]; for (let e = 1; e <= BORDA; e++) m = Math.min(m, faixa[o - e * L], faixa[o + e * L]); fundo[o] = m - FOLGA }
  const ve = (x, y, z) => z >= fundo[Math.floor(x) + Math.floor(y) * L]
  for (const t of voltados) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2]
    let sim = ve(X[a], Y[a], Z[a]) || ve(X[b], Y[b], Z[b]) || ve(X[c], Y[c], Z[c]) || ve((X[a] + X[b] + X[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3, (Z[a] + Z[b] + Z[c]) / 3)
    if (!sim) pintar(t, (o, z) => (sim = z >= fundo[o]))
    if (sim) vistas[t / 3] = 1
  }
}

// For each triangle of a building turned by `giro`, whether any side shows it and whether the sun reaches it in the morning and in the afternoon.
export function avista(pos, idx, giro) {
  const olho = new Uint8Array(idx.length / 3), c = Math.cos(giro), k = Math.sin(giro)
  for (let i = 0; i < LADOS; i++) { const a = (i / LADOS) * 2 * Math.PI; olhar(pos, idx, [Math.sin(a) * Math.cos(ELEVACAO), Math.sin(ELEVACAO), Math.cos(a) * Math.cos(ELEVACAO)], olho) }
  // A face stays if the sun or the moon reaches it at any hour of that half of the day.
  const { meio, ...partes } = RUMOS_DO_DIA, virado = ([x, y, z]) => [x * c - z * k, y, x * k + z * c], base = new Uint8Array(idx.length / 3)
  olhar(pos, idx, virado(meio), base)
  const [manha, tarde] = [partes.manha, partes.tarde].map((soes) => { const l = base.slice(); for (const s of soes) olhar(pos, idx, virado(s), l); return l })
  return { olho, manha, tarde }
}
