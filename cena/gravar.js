// Solids into numbers for the graphics card: corners, normals, grain, and where each corner lies inside its solid. No Three.js here.
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
// Writes one solid into the buffers and measures it: longest edge first, so grain runs along beams and straws.
export function gravar(alvo, faces, cor, etiqueta, liso, id, centro, n) {
  let maior = -1, u = [1, 0, 0], area = -1, w = [0, 1, 0]
  const normais = faces.map((f) => {
    let x = 0, y = 0, z = 0
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[i + 1 === f.length ? 0 : i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = dx * dx + dy * dy + dz * dz
      x -= dy * (a[2] + b[2]); y -= dz * (a[0] + b[0]); z -= dx * (a[1] + b[1])
      if (q > maior) { maior = q; u = [dx, dy, dz] }
    }
    const k = Math.hypot(x, y, z) || 1
    if (k > area) { area = k; w = [x / k, y / k, z / k] }
    return [x / k, y / k, z / k]
  })
  if (faces.eixo) { u = faces.eixo; maior = 1 }
  const cu = Math.sqrt(maior) || 1
  u = [u[0] / cu, u[1] / cu, u[2] / cu]
  let v = cruz(w, u)
  const cv = Math.hypot(...v) || 1
  v = [v[0] / cv, v[1] / cv, v[2] / cv]
  w = cruz(u, v)
  // Round things (pots, barrels) share normals between neighbouring faces.
  let doPonto = null
  const chave = (p) => Math.round(p[0] * 2000) * 73856093 ^ Math.round(p[1] * 2000) * 19349663 ^ Math.round(p[2] * 2000) * 83492791
  if (liso) { doPonto = new Map(); faces.forEach((f, i) => f.forEach((p) => { const c = chave(p), m = doPonto.get(c) ?? doPonto.set(c, [0, 0, 0]).get(c); for (let k = 0; k < 3; k++) m[k] += normais[i][k] })) }
  const inicio = alvo.n, p0 = faces[0][0], s = Math.sin(n * 12.9898) * 43758.5453, desvio = [(s - Math.floor(s)) * 60, ((s * 1.7) % 1) * 60, ((s * 2.3) % 1) * 60], min = [9, 9, 9].map(() => Infinity), max = [-Infinity, -Infinity, -Infinity]
  const escrever = (p, m) => {
    const i = alvo.n++, a = i * 3, b = i * 4, dx = p[0] - p0[0], dy = p[1] - p0[1], dz = p[2] - p0[2]
    alvo.pos[a] = p[0] - centro[0]; alvo.pos[a + 1] = p[1] - centro[1]; alvo.pos[a + 2] = p[2] - centro[2]
    alvo.nor[b] = m[0] * 127; alvo.nor[b + 1] = m[1] * 127; alvo.nor[b + 2] = m[2] * 127
    alvo.cor[b] = cor[0]; alvo.cor[b + 1] = cor[1]; alvo.cor[b + 2] = cor[2]; alvo.cor[b + 3] = etiqueta
    const f = [dx * u[0] + dy * u[1] + dz * u[2], dx * v[0] + dy * v[1] + dz * v[2], dx * w[0] + dy * w[1] + dz * w[2]]
    for (let k = 0; k < 3; k++) { if (f[k] < min[k]) min[k] = f[k]; if (f[k] > max[k]) max[k] = f[k]; alvo.fio[a + k] = f[k] + desvio[k] }
    alvo.ids[i] = id
  }
  const canto = (p, i) => {
    if (!liso) return escrever(p, normais[i])
    const m = doPonto.get(chave(p)), c = Math.hypot(...m) || 1
    escrever(p, [m[0] / c, m[1] / c, m[2] / c])
  }
  faces.forEach((f, i) => {
    // With an index every corner of a face is written once.
    if (alvo.idx) { const a = alvo.n; for (const p of f) canto(p, i); for (let k = 1; k < f.length - 1; k++) alvo.idx.push(a, a + k, a + k + 1); return }
    for (let k = 1; k < f.length - 1; k++) for (const p of [f[0], f[k], f[k + 1]]) canto(p, i)
  })
  // Where each corner lies inside the box of its solid: the shader finds edges, ends and nails from this.
  const sorte1 = Math.round(((s * 3.1) % 1) * 127) , sorte2 = Math.round(Math.abs((s * 5.7) % 1) * 255), h = [0, 1, 2].map((k) => Math.max(1e-4, (max[k] - min[k]) / 2)), hq = h.map((v) => Math.max(1, Math.min(255, Math.round(v * 200))))
  for (let i = inicio; i < alvo.n; i++) {
    const b = i * 4
    for (let k = 0; k < 3; k++) { alvo.dentro[b + k] = Math.max(-127, Math.min(127, Math.round(((alvo.fio[i * 3 + k] - desvio[k] - min[k]) / h[k] - 1) * 127))); alvo.meia[b + k] = hq[k] }
    alvo.dentro[b + 3] = sorte1; alvo.meia[b + 3] = sorte2
  }
  return { p0, u, v, w, min, max }
}

// Spreads the volume of a measured solid over the cells it covers: `cheia` receives pairs of cell and how full it gets.
export function espalhar(o, CEL, celula, cheia) {
  const t = [0, 1, 2].map((k) => Math.max(0.01, o.max[k] - o.min[k])), m = t.map((v) => Math.max(1, Math.ceil(v / (CEL * 0.8)))), vol = (t[0] * t[1] * t[2] * 0.95) / (m[0] * m[1] * m[2]) / CEL ** 3
  for (let a = 0; a < m[0]; a++) for (let b = 0; b < m[1]; b++) for (let e = 0; e < m[2]; e++) {
    const q = [a, b, e].map((v, k) => o.min[k] + ((v + 0.5) / m[k]) * t[k]), c = celula(...[0, 1, 2].map((k) => o.p0[k] + o.u[k] * q[0] + o.v[k] * q[1] + o.w[k] * q[2]))
    if (c >= 0) cheia.push(c, vol)
  }
}
