// Every plant and small thing the world repeats, in a fixed order: workers and the page speak of them by number.
import { criarSorteio, pedra, mover, bloco } from '../gerador/base.js'
import { ESPECIES, modelo } from '../gerador/flora.js'
import { PEDRAS } from '../gerador/materiais.js'

const ROCHAS = ['granito', 'xisto', 'calcario', 'arenito']
// [species, models, turns, size of its picture]
const LISTA = [
  ['carvalho', 3, 2, 512], ['bordo', 2, 2, 512], ['betula', 3, 2, 512], ['salgueiro', 2, 2, 512], ['pinheiro', 2, 3, 512], ['cipreste', 2, 1, 384], ['macieira', 3, 2, 256],
  ...ROCHAS.map((r) => [`rochedo-${r}`, 2, 2, 160]), ['ovelha', 1, 4, 128],
  ['moita', 3, 1, 128], ['roseira', 2, 1, 128], ['samambaia', 3, 1, 128], ['capim', 4, 1, 96], ['capimAlto', 3, 1, 128], ['junco', 3, 1, 160], ['ninfeia', 2, 1, 96],
  ['margarida', 2, 1, 96], ['papoula', 2, 1, 96], ['lavanda', 2, 1, 96], ['dente', 2, 1, 96], ['centaurea', 2, 1, 96], ['seixos', 4, 1, 64], ['cogumelo', 3, 1, 64], ['trevo', 3, 1, 64], ['toco', 3, 1, 96], ['galho', 3, 1, 96],
  ['girassol', 3, 1, 160], ['repolho', 2, 1, 96], ['trigo', 3, 1, 96], ['tomateiro', 2, 1, 128], ['hera', 4, 1, 0],
]
export const FICHAS = LISTA.flatMap(([sp, n, g, lado]) => Array.from({ length: n * g }, (_, k) => ({ sp, v: Math.floor(k / g), giro: ((k % g) / g) * Math.PI * 2 + 0.4 * Math.floor(k / g), lado })))
const primeira = new Map(), quantas = new Map()
FICHAS.forEach((f, i) => { if (!primeira.has(f.sp)) primeira.set(f.sp, i); quantas.set(f.sp, (quantas.get(f.sp) ?? 0) + 1) })
export const fichaDe = (sp, v) => primeira.get(sp) + (((v % quantas.get(sp)) + quantas.get(sp)) % quantas.get(sp))
export const ARVORES = new Set(['carvalho', 'bordo', 'betula', 'salgueiro', 'pinheiro', 'cipreste', 'macieira'])

// Things that are not plants, in the same format as the plants: flat faces, no wind.
function objeto(solidos) {
  const pos = [], nor = [], cor = [], idx = []
  for (const [f, c] of solidos) for (const q of f) {
    const [a, b] = [q[0], q[1]], d = q[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = Math.hypot(...n) || 1, base = pos.length / 3
    for (const p of q) { pos.push(...p); nor.push(n[0] / k, n[1] / k, n[2] / k); cor.push((c >> 16) & 255, (c >> 8) & 255, c & 255, 0) }
    for (let i = 1; i < q.length - 1; i++) idx.push(base, base + i, base + i + 1)
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), cor: Uint8Array.from(cor), vento: new Float32Array((pos.length / 3) * 2), fol: new Float32Array(pos.length), idx: Uint32Array.from(idx), tronco: idx.length }
}
function rochedo(rocha, v) {
  const s = criarSorteio(v * 77 + rocha.length * 5 + rocha.charCodeAt(0)), c = PEDRAS[rocha], r = []
  for (let i = 0; i < 3; i++) { const k = i ? s.entre(0.35, 0.6) : 1, a = s.entre(0, 6.28), d = i ? s.entre(0.6, 0.85) : 0, tom = s.entre(0.72, 0.95), q = [16, 8, 0].reduce((m, w) => m | (Math.round(((c >> w) & 255) * tom) << w), 0); r.push([mover(pedra(s, 1.5 * k, 1.15 * k, 1.2 * k, { gasto: 0.2, lascas: 9, tamanhoLasca: 0.7, torto: 0.2 }), [Math.cos(a) * d, 0.32 * k, Math.sin(a) * d], [s.mais(0.35), s.entre(0, 6), s.mais(0.35)]), q]) }
  return objeto(r)
}
function ovelha() {
  const la = 0xe9e2d2, bola = (rx, ry, rz, x, y, z, c, n = 9, m = 6) => { const f = [], p = (i, j) => { const a = (i / n) * 6.2832, b = (j / m) * Math.PI; return [x + Math.cos(a) * Math.sin(b) * rx, y + Math.cos(b) * ry, z + Math.sin(a) * Math.sin(b) * rz] }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.push([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)].filter((q, k, l) => l.findIndex((w) => Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]) < 1e-5) === k)); return [f.filter((q) => q.length > 2), c] }
  return objeto([bola(0.36, 0.25, 0.23, 0, 0.47, 0, la), bola(0.2, 0.18, 0.2, 0.22, 0.52, 0, la), bola(0.13, 0.1, 0.09, 0.45, 0.55, 0, 0x4a4038, 7, 5), ...[[-0.2, -0.11], [-0.2, 0.11], [0.2, -0.11], [0.2, 0.11]].map(([x, z]) => [mover(bloco(0.06, 0.3, 0.06), [x, 0.14, z]), 0x4a4038])])
}
export const moldar = ({ sp, v }) => (sp === 'ovelha' ? ovelha() : sp.startsWith('rochedo') ? rochedo(sp.slice(8), v) : modelo(sp, v))
export { ESPECIES }

// Turned around the upright axis, a model reaches only as far as the outer rim of its corners, each taken as how far from the axis and
// how high. Seen from any height, the edges of its picture come from that rim: a dozen points instead of tens of thousands of corners.
const LADO_R = Float64Array.from({ length: 8 }, (_, k) => Math.sin((k / 7) * Math.PI)), LADO_H = Float64Array.from({ length: 8 }, (_, k) => -Math.cos((k / 7) * Math.PI))
export function contornoDe(pos) {
  const n = pos.length / 3, r = new Float64Array(n), rim = [], pontas = new Int32Array(8), longe = new Float64Array(8).fill(-Infinity)
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2], h = pos[i * 3 + 1], q = (r[i] = Math.hypot(x, z))
    for (let k = 0; k < 8; k++) { const v = q * LADO_R[k] + h * LADO_H[k]; if (v > longe[k]) { longe[k] = v; pontas[k] = i } }
  }
  // Whatever lies inside the lines between the farthest points of eight directions is not on the rim, and that is nearly all of it.
  const ordem = []
  for (let i = 0; i < n; i++) {
    const h = pos[i * 3 + 1]
    let dentro = true
    for (let k = 0; k < 7 && dentro; k++) { const a = pontas[k], b = pontas[k + 1], ax = r[a], ay = pos[a * 3 + 1]; dentro = a === b || (r[b] - ax) * (h - ay) - (pos[b * 3 + 1] - ay) * (r[i] - ax) > 1e-9 }
    if (!dentro) ordem.push(i)
  }
  ordem.sort((i, j) => pos[i * 3 + 1] - pos[j * 3 + 1] || r[i] - r[j])
  for (const i of ordem) {
    const h = pos[i * 3 + 1]
    for (let k = rim.length; k >= 4; k -= 2) { const ax = rim[k - 4], ay = rim[k - 3]; if ((rim[k - 2] - ax) * (h - ay) - (rim[k - 1] - ay) * (r[i] - ax) > 0) break; rim.length -= 2 }
    rim.push(r[i], h)
  }
  return Float64Array.from(rim)
}
