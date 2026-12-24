// A small modeller: soft shapes made of rings, each corner tied to up to three bones. No Three.js here.
import { O } from './corpo.js'

// A colour also says, above its three numbers, whether light goes some way into it: skin does, and right through an ear or a finger.
// Paint mostly made of skin (a blush, a shaded neck) is still skin.
export const PELE = 1 << 24, FINA = 1 << 25
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), tintas = new Map()
export const tinta = (hex) => { let t = tintas.get(hex); if (!t) tintas.set(hex, (t = [linear(((hex >> 16) & 255) / 255), linear(((hex >> 8) & 255) / 255), linear((hex & 255) / 255)])); return t }
export const misturar = (a, b, k) => [16, 8, 0].reduce((r, s) => r | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), k < 0.6 ? a & (PELE | FINA) : 0)
export const sombrear = (c, k) => (k < 1 ? misturar(c, 0x140c10, 1 - k) : misturar(c, 0xfff4e0, k - 1))

export function criarForma() {
  const pos = [], cor = [], carne = [], osso = [], peso = [], idx = [], partes = {}
  // `p` is a bone name or [a, b, weightOfA] or [a, b, c, wa, wb].
  function v(x, y, z, c, p) {
    pos.push(x, y, z); const t = tinta(c); cor.push(t[0], t[1], t[2]); carne.push((c >> 24) & 3)
    if (typeof p === 'string') { osso.push(O[p], 0, 0); peso.push(1, 0, 0) } else if (p.length === 3) { osso.push(O[p[0]], O[p[1]], 0); peso.push(p[2], 1 - p[2], 0) } else { osso.push(O[p[0]], O[p[1]], O[p[2]]); peso.push(p[3], p[4], 1 - p[3] - p[4]) }
    return pos.length / 3 - 1
  }
  const tri = (a, b, c) => idx.push(a, b, c)
  // Rings one after the other: {p, rx, rz, cor, peso, u, v, r}. `cor`, `peso` and `r` may depend on the angle (cos, sin, angle).
  function anel(aneis, seg, { arco = null, vira = null, pontaA = false, pontaB = false, peso: pesoDe, cor: corDe } = {}) {
    const n = arco ? seg + 1 : seg, a0 = arco ? arco[0] : 0, passo = arco ? (arco[1] - arco[0]) / seg : (Math.PI * 2) / seg, base = []
    for (const q of aneis) {
      const u = q.u ?? [1, 0, 0], w = q.v ?? [0, 0, 1]
      base.push(pos.length / 3)
      for (let i = 0; i < n; i++) {
        const g = a0 + i * passo, c = Math.cos(g), s = Math.sin(g), k = q.r ? q.r(g, c, s) : 1, a = c * q.rx * k, b = s * q.rz * k, col = q.cor ?? corDe, p = q.peso ?? pesoDe
        let x = q.p[0] + u[0] * a + w[0] * b, y = q.p[1] + u[1] * a + w[1] * b, z = q.p[2] + u[2] * a + w[2] * b
        if (q.chao !== undefined && y < q.chao) y = q.chao
        if (q.dy) y += q.dy(g, c, s)
        v(x, y, z, typeof col === 'function' ? col(c, s, g) : col, typeof p === 'function' ? p(c, s, g) : p)
      }
    }
    const A = aneis[0], B = aneis.at(-1), u = A.u ?? [1, 0, 0], w = A.v ?? [0, 0, 1], eixo = [B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]]
    // Rings climbing along u x w have to be wound the other way round.
    const sobe = vira ?? eixo[0] * (u[1] * w[2] - u[2] * w[1]) + eixo[1] * (u[2] * w[0] - u[0] * w[2]) + eixo[2] * (u[0] * w[1] - u[1] * w[0]) > 0
    for (let k = 0; k + 1 < aneis.length; k++) for (let i = 0; i < seg; i++) {
      const a = base[k] + i, b = base[k] + ((i + 1) % n), c = base[k + 1] + i, d = base[k + 1] + ((i + 1) % n)
      if (sobe) { tri(a, c, b); tri(b, c, d) } else { tri(a, b, c); tri(b, d, c) }
    }
    const tampa = (k, ini) => {
      const q = aneis[k], p = q.peso ?? pesoDe, col = q.cor ?? corDe, m = v(q.p[0], q.p[1] + (q.chao !== undefined ? Math.max(0, q.chao - q.p[1]) : 0), q.p[2], typeof col === 'function' ? col(0, 1, 1.57) : col, typeof p === 'function' ? p(0, 1, 1.57) : p)
      for (let i = 0; i < seg; i++) { const a = base[k] + i, b = base[k] + ((i + 1) % n); if (ini !== sobe) tri(m, a, b); else tri(m, b, a) }
    }
    if (pontaA) tampa(0, false)
    if (pontaB) tampa(aneis.length - 1, true)
  }
  // An ellipsoid.
  function bola(p, rx, ry, rz, cor, peso, seg = 8, filas = 5) {
    const aneis = []
    for (let k = 0; k <= filas; k++) { const f = -Math.PI / 2 + (Math.PI * k) / filas, c = k === 0 || k === filas ? 0.001 : Math.cos(f); aneis.push({ p: [p[0], p[1] + Math.sin(f) * ry, p[2]], rx: rx * c, rz: rz * c }) }
    anel(aneis, seg, { cor, peso })
  }
  // A rounded rod from `a` to `b`, thickness going from `ra` to `rb`.
  function haste(a, b, ra, rb, cor, peso, seg = 6, pontas = true) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((q) => q / l), h = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let u = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; const m = Math.hypot(...u); u = u.map((q) => q / m)
    const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]
    anel([{ p: a, rx: ra, rz: ra, u, v: w }, { p: b, rx: rb, rz: rb, u, v: w }], seg, { cor, peso, pontaA: pontas, pontaB: pontas })
  }
  function caixa(p, w, h, d, cor, peso) {
    const [x, y, z] = [w / 2, h / 2, d / 2], c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]
    // Each face keeps its own corners, so the edges stay crisp.
    for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]) { const q = f.map((i) => v(p[0] + c[i][0] * x, p[1] + c[i][1] * y, p[2] + c[i][2] * z, cor, peso)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]) }
  }
  function fechar() {
    const n = pos.length / 3, nor = new Float32Array(n * 3)
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z }
    }
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l }
    return { n, partes, pos: Float32Array.from(pos), nor, cor: Float32Array.from(cor), carne: Uint8Array.from(carne), osso: Float32Array.from(osso), peso: Float32Array.from(peso), idx: Uint32Array.from(idx) }
  }
  // Remembers which corners belong to a named piece of clothing, for the checks.
  const parte = (nome, fazer) => { const de = pos.length / 3; fazer(); for (let i = de; i < pos.length / 3; i++) (partes[nome] ??= []).push(i) }
  return { v, tri, anel, bola, haste, caixa, parte, fechar, get n() { return pos.length / 3 } }
}
