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
  // Remembers which corners and faces belong to a named piece of clothing: later layers lie on them, and the checks read them.
  const faces = {}
  const parte = (nome, fazer) => { const de = pos.length / 3, f = idx.length; fazer(); for (let i = de; i < pos.length / 3; i++) (partes[nome] ??= []).push(i); (faces[nome] ??= []).push([f, idx.length]) }
  // The corners of the faces of those pieces, nine numbers each, or only of those that `quer` picks.
  function pano(nomes, quer) {
    const s = []
    for (const nome of nomes) for (const [de, ate] of faces[nome] ?? []) for (let i = de; i < ate; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; if (!quer || quer(a, b, c)) s.push(pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[c], pos[c + 1], pos[c + 2]) }
    return Float64Array.from(s)
  }
  // How far out along `d` from `o` the outermost of those faces is, and where on it; 0 if there is none.
  const B = [0, 0, 0, 0]
  function longe(P, o, d) {
    const y = o[1], nivelado = d[1] === 0
    B[0] = 0; B[3] = -1
    for (let i = 0; i < P.length; i += 9) {
      const ay = P[i + 1], by = P[i + 4], cy = P[i + 7]
      if (nivelado ? (ay > y && by > y && cy > y) || (ay < y && by < y && cy < y) : ay < y && by < y && cy < y) continue
      const ax = P[i], az = P[i + 2], ux = P[i + 3] - ax, uy = by - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = cy - ay, vz = P[i + 8] - az
      const hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, k = ux * hx + uy * hy + uz * hz
      if (k > -1e-10 && k < 1e-10) continue
      const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * hx + sy * hy + sz * hz) / k
      if (u < -1e-6 || u > 1.000001) continue
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (d[0] * qx + d[1] * qy + d[2] * qz) / k
      if (w < -1e-6 || u + w > 1.000001) continue
      const t = (vx * qx + vy * qy + vz * qz) / k
      if (t > B[0]) { B[0] = t; B[1] = u; B[2] = w; B[3] = i / 9 }
    }
    return B[0]
  }
  // Out from the middle of the body: level around the chest, more and more upwards over the shoulders.
  const rumo = (x, y, z, alto) => { const h = Math.max(0, y - alto), l = Math.hypot(x, h, z) || 1; return [[0, y - h, 0], [x / l, h / l, z / l], l] }
  // A point near the body moved to just outside those pieces.
  function sobre(P, [x, y, z], folga, alto) { const [o, d] = rumo(x, y, z, alto), t = longe(P, o, d) + folga; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] }
  // How far back those pieces reach straight behind (x, y), and how high they come straight above (x, z).
  const fundo = (P, x, y) => -longe(P, [x, y, 0], [0, 0, -1])
  const topo = (P, x, z) => longe(P, [x, 0, z], [0, 1, 0])
  // Builds a layer and lets it out wherever something under it would come through: its own corners first, then its faces over the corners below.
  function vestirSobre(nome, nomes, folga, alto, fazer) {
    const P = pano(nomes), v0 = pos.length / 3, i0 = idx.length
    parte(nome, fazer)
    for (let i = v0; i < pos.length / 3; i++) { const [o, d, l] = rumo(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], alto), t = longe(P, o, d); if (t && t + folga > l) for (let k = 0; k < 3; k++) pos[i * 3 + k] = o[k] + d[k] * (t + folga) }
    let baixo = Infinity
    for (let i = v0; i < pos.length / 3; i++) baixo = Math.min(baixo, pos[i * 3 + 1])
    const dentro = []
    for (const nome of nomes) for (const i of partes[nome] ?? []) if (pos[i * 3 + 1] > baixo) dentro.push(rumo(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], alto))
    for (let volta = 0; volta < 3; volta++) {
      const Q = pano([nome]); let algum = false
      for (const [o, d, l] of dentro) {
        const t = longe(Q, o, d), falta = l + folga - t
        if (!t || falta < 1e-4) continue
        algum = true
        const w = [1 - B[1] - B[2], B[1], B[2]], soma = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, f = i0 + B[3] * 3
        for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) { const m = (d[k] * falta * w[e]) / soma; pos[idx[f + e] * 3 + k] += m; Q[B[3] * 9 + e * 3 + k] += m }
      }
      if (!algum) break
    }
  }
  // A flat band through pairs of edges, `grossa` thick on its outer side: `fora` tells which way that is at each pair.
  function tira(pares, grossa, cor, peso) {
    const base = pos.length / 3, n = pares.length
    pares.forEach(({ a, b, fora }, i) => { const g = i === 0 || i === n - 1 ? grossa * 0.6 : grossa, p = peso(a), q = peso(b); v(...a, cor, p); v(...b, cor, q); v(...b.map((e, k) => e + fora[k] * g), cor, q); v(...a.map((e, k) => e + fora[k] * g), cor, p) })
    // Wound so that the outer side faces out.
    const { a, b, fora } = pares[0], s = pares[1].a, u = b.map((q, k) => q - a[k]), w = s.map((q, k) => q - a[k]), vira = (u[1] * w[2] - u[2] * w[1]) * fora[0] + (u[2] * w[0] - u[0] * w[2]) * fora[1] + (u[0] * w[1] - u[1] * w[0]) * fora[2] > 0
    const quad = (p, q, r, t) => { if (vira) { tri(p, r, q); tri(p, t, r) } else { tri(p, q, r); tri(p, r, t) } }
    for (let i = 0; i + 1 < n; i++) for (let e = 0; e < 4; e++) { const c = base + i * 4 + e, d = base + i * 4 + ((e + 1) % 4); quad(c, d, d + 4, c + 4) }
    quad(base + 3, base + 2, base + 1, base); const f = base + (n - 1) * 4; quad(f, f + 1, f + 2, f + 3)
  }
  // Cloth thrown over a shoulder at side `x`: tight over the top and falling straight from where it leaves the body, as the outline
  // around everything it lies on, front to back, seen from the side. Returns `n` points from the front end to the back end.
  function porCima(nomes, x, folga, alto, frente, tras, n) {
    // Where the plane at `x` cuts everything under it, a little outside; below its own ends the towel does not care.
    const P = pano(nomes, (a, b, c) => Math.min(pos[a], pos[b], pos[c]) < x && Math.max(pos[a], pos[b], pos[c]) > x), pontos = []
    let zf = 0, zt = 0
    for (let i = 0; i < P.length; i += 9) {
      const l = []
      for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const p = P[i + a] - x, q = P[i + b] - x; if (p > 0 !== q > 0) { const t = p / (p - q); l.push([P[i + a + 1] + (P[i + b + 1] - P[i + a + 1]) * t, P[i + a + 2] + (P[i + b + 2] - P[i + a + 2]) * t]) } }
      if (l.length < 2) continue
      for (let [[y, z], [y2, z2]] of [l, [l[1], l[0]]]) {
        const fim = z > 0 ? frente : tras
        if (y < fim) { if (y2 < fim) continue; z += ((z2 - z) * (fim - y)) / (y2 - y); y = fim }
        const h = Math.max(0, y - alto), m = Math.hypot(h, z) || 1; pontos.push([z + (z / m) * folga, y + (h / m) * folga]); zf = Math.max(zf, z + folga); zt = Math.min(zt, z - folga)
      }
    }
    pontos.push([zf, frente], [zt, tras])
    // Upper outline, from the front (largest z) to the back.
    const topo = pontos.sort((a, b) => b[0] - a[0] || (a[0] > 0 ? a[1] - b[1] : b[1] - a[1])), l = []
    for (const p of topo) { while (l.length > 1 && (l.at(-1)[0] - l.at(-2)[0]) * (p[1] - l.at(-2)[1]) - (l.at(-1)[1] - l.at(-2)[1]) * (p[0] - l.at(-2)[0]) <= 0) l.pop(); l.push(p) }
    const passo = [0]; for (let i = 1; i < l.length; i++) passo.push(passo[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]))
    const cada = passo.at(-1) / (n - 1), r = Array.from({ length: n }, (_, k) => { const s = cada * k; let i = 1; while (i < l.length - 1 && passo[i] < s) i++; const t = (s - passo[i - 1]) / (passo[i] - passo[i - 1] || 1); return [x, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t, l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t] })
    // A stretch between two points cuts the corner of whatever is between them: both move out by as much.
    const solta = r.map(() => [0, 0])
    l.forEach(([z, y], i) => {
      const k = Math.min(n - 2, Math.floor(passo[i] / cada)), [, ya, za] = r[k], dy = r[k + 1][1] - ya, dz = r[k + 1][2] - za, m = Math.hypot(dy, dz) || 1, h = (-(y - ya) * dz + (z - za) * dy) / m
      if (h > 1e-5) for (const q of [k, k + 1]) if (h > Math.hypot(...solta[q])) solta[q] = [(-dz / m) * h, (dy / m) * h]
    })
    return r.map((p, i) => [x, p[1] + solta[i][0], p[2] + solta[i][1]])
  }
  return { v, tri, anel, bola, haste, caixa, parte, pano, sobre, fundo, topo, vestirSobre, tira, porCima, fechar, get n() { return pos.length / 3 } }
}
