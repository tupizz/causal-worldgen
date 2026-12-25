// Solids into numbers for the graphics card: corners, normals, grain, and where each corner lies inside its solid. No Three.js here.
// Tens of thousands of corners go through here for each building, so what is worked out per face and per corner lives in these few
// tables instead of small lists made and thrown away.
let normais = new Float64Array(3 * 64)
const eixos = new Float64Array(9), MIN = new Float64Array(3), MAX = new Float64Array(3), DESVIO = new Float64Array(3)
const chave = (p) => Math.round(p[0] * 2000) * 73856093 ^ Math.round(p[1] * 2000) * 19349663 ^ Math.round(p[2] * 2000) * 83492791
// Writes one corner `p` whose surface looks along (x, y, z).
function escrever(alvo, p, x, y, z, p0, centro, cor, etiqueta, id) {
  const { pos, nor, cor: tinta, fio } = alvo, i = alvo.n++, a = i * 3, b = i * 4, dx = p[0] - p0[0], dy = p[1] - p0[1], dz = p[2] - p0[2]
  pos[a] = p[0] - centro[0]; pos[a + 1] = p[1] - centro[1]; pos[a + 2] = p[2] - centro[2]
  nor[b] = x * 127; nor[b + 1] = y * 127; nor[b + 2] = z * 127
  tinta[b] = cor[0]; tinta[b + 1] = cor[1]; tinta[b + 2] = cor[2]; tinta[b + 3] = etiqueta
  for (let k = 0; k < 3; k++) { const f = dx * eixos[k * 3] + dy * eixos[k * 3 + 1] + dz * eixos[k * 3 + 2]; if (f < MIN[k]) MIN[k] = f; if (f > MAX[k]) MAX[k] = f; fio[a + k] = f + DESVIO[k] }
  alvo.ids[i] = id
}
// Writes one solid into the buffers and measures it: longest edge first, so grain runs along beams and straws.
export function gravar(alvo, faces, cor, etiqueta, liso, id, centro, n) {
  const total = faces.length
  if (normais.length < total * 3) normais = new Float64Array(total * 6)
  let maior = -1, ux = 1, uy = 0, uz = 0, area = -1, wx = 0, wy = 1, wz = 0
  for (let j = 0; j < total; j++) {
    const f = faces[j], m = f.length
    let x = 0, y = 0, z = 0, a = f[0]
    for (let i = 0; i < m; i++) {
      const b = f[i + 1 === m ? 0 : i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = dx * dx + dy * dy + dz * dz
      x -= dy * (a[2] + b[2]); y -= dz * (a[0] + b[0]); z -= dx * (a[1] + b[1])
      if (q > maior) { maior = q; ux = dx; uy = dy; uz = dz }
      a = b
    }
    const k = Math.hypot(x, y, z) || 1, o = j * 3
    x /= k; y /= k; z /= k
    if (k > area) { area = k; wx = x; wy = y; wz = z }
    normais[o] = x; normais[o + 1] = y; normais[o + 2] = z
  }
  if (faces.eixo) { [ux, uy, uz] = faces.eixo; maior = 1 }
  const cu = Math.sqrt(maior) || 1
  ux /= cu; uy /= cu; uz /= cu
  let vx = wy * uz - wz * uy, vy = wz * ux - wx * uz, vz = wx * uy - wy * ux
  const cv = Math.hypot(vx, vy, vz) || 1
  vx /= cv; vy /= cv; vz /= cv
  wx = uy * vz - uz * vy; wy = uz * vx - ux * vz; wz = ux * vy - uy * vx
  eixos[0] = ux; eixos[1] = uy; eixos[2] = uz; eixos[3] = vx; eixos[4] = vy; eixos[5] = vz; eixos[6] = wx; eixos[7] = wy; eixos[8] = wz
  const inicio = alvo.n, p0 = faces[0][0], s = Math.sin(n * 12.9898) * 43758.5453
  DESVIO[0] = (s - Math.floor(s)) * 60; DESVIO[1] = ((s * 1.7) % 1) * 60; DESVIO[2] = ((s * 2.3) % 1) * 60
  MIN.fill(Infinity); MAX.fill(-Infinity)
  // Round things (pots, barrels) share normals between neighbouring faces.
  const doPonto = liso ? new Map() : null
  if (liso) faces.forEach((f, i) => f.forEach((p) => { const c = chave(p), m = doPonto.get(c) ?? doPonto.set(c, [0, 0, 0]).get(c); for (let k = 0; k < 3; k++) m[k] += normais[i * 3 + k] }))
  const canto = (p, o) => {
    if (!doPonto) return escrever(alvo, p, normais[o], normais[o + 1], normais[o + 2], p0, centro, cor, etiqueta, id)
    const m = doPonto.get(chave(p)), c = Math.hypot(...m) || 1
    escrever(alvo, p, m[0] / c, m[1] / c, m[2] / c, p0, centro, cor, etiqueta, id)
  }
  for (let j = 0; j < total; j++) {
    const f = faces[j], m = f.length, o = j * 3
    // With an index every corner of a face is written once.
    if (alvo.idx) { const a = alvo.n; for (let k = 0; k < m; k++) canto(f[k], o); for (let k = 1; k < m - 1; k++) alvo.idx.push(a, a + k, a + k + 1) }
    else for (let k = 1; k < m - 1; k++) { canto(f[0], o); canto(f[k], o); canto(f[k + 1], o) }
  }
  // Where each corner lies inside the box of its solid: the shader finds edges, ends and nails from this.
  const { dentro, meia, fio } = alvo, sorte1 = Math.round(((s * 3.1) % 1) * 127), sorte2 = Math.round(Math.abs((s * 5.7) % 1) * 255)
  for (let k = 0; k < 3; k++) {
    const h = Math.max(1e-4, (MAX[k] - MIN[k]) / 2), hq = Math.max(1, Math.min(255, Math.round(h * 200)))
    for (let i = inicio; i < alvo.n; i++) { dentro[i * 4 + k] = Math.max(-127, Math.min(127, Math.round(((fio[i * 3 + k] - DESVIO[k] - MIN[k]) / h - 1) * 127))); meia[i * 4 + k] = hq }
  }
  for (let i = inicio; i < alvo.n; i++) { dentro[i * 4 + 3] = sorte1; meia[i * 4 + 3] = sorte2 }
  return { p0, u: [ux, uy, uz], v: [vx, vy, vz], w: [wx, wy, wz], min: [MIN[0], MIN[1], MIN[2]], max: [MAX[0], MAX[1], MAX[2]] }
}

// Spreads the volume of a measured solid over the cells it covers: `cheia` receives pairs of cell and how full it gets.
export function espalhar(o, CEL, celula, cheia) {
  const { p0, u, v, w, min, max } = o, tx = Math.max(0.01, max[0] - min[0]), ty = Math.max(0.01, max[1] - min[1]), tz = Math.max(0.01, max[2] - min[2])
  const mx = Math.max(1, Math.ceil(tx / (CEL * 0.8))), my = Math.max(1, Math.ceil(ty / (CEL * 0.8))), mz = Math.max(1, Math.ceil(tz / (CEL * 0.8))), vol = (tx * ty * tz * 0.95) / (mx * my * mz) / CEL ** 3
  for (let a = 0; a < mx; a++) for (let b = 0; b < my; b++) for (let e = 0; e < mz; e++) {
    const x = min[0] + ((a + 0.5) / mx) * tx, y = min[1] + ((b + 0.5) / my) * ty, z = min[2] + ((e + 0.5) / mz) * tz
    const c = celula(p0[0] + u[0] * x + v[0] * y + w[0] * z, p0[1] + u[1] * x + v[1] * y + w[1] * z, p0[2] + u[2] * x + v[2] * y + w[2] * z)
    if (c >= 0) cheia.push(c, vol)
  }
}
