// Random numbers and convex stones. No Three.js here, so this file can be ported to Unity as is.

export function criarSorteio(semente) {
  let a = semente >>> 0
  const r = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    r,
    entre: (min, max) => min + (max - min) * r(),
    mais: (amplitude) => (r() * 2 - 1) * amplitude,
    inteiro: (min, max) => Math.floor(min + (max - min + 1) * r()),
    chance: (p) => r() < p,
    um: (lista) => lista[Math.floor(r() * lista.length)],
  }
}

export const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cruz = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unitario = (a) => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}

// Euler rotation: x, then z, then y.
export function girar(p, [rx, ry, rz]) {
  let [x, y, z] = p
  let c = Math.cos(rx), s = Math.sin(rx)
  ;[y, z] = [y * c - z * s, y * s + z * c]
  c = Math.cos(rz); s = Math.sin(rz)
  ;[x, y] = [x * c - y * s, x * s + y * c]
  c = Math.cos(ry); s = Math.sin(ry)
  ;[x, z] = [x * c + z * s, -x * s + z * c]
  return [x, y, z]
}

function caixa(hx, hy, hz) {
  const v = (x, y, z) => [x * hx, y * hy, z * hz]
  return [
    [v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1)],
    [v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), v(-1, -1, -1)],
    [v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)],
    [v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1)],
    [v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)],
    [v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1)],
  ]
}

// Keep the part of a convex solid where dot(n, p) <= d and close the cut with a new face.
// This runs a few hundred thousand times per village, so it measures each corner once and copies only the faces it changes.
const medida = new Float64Array(256)
export function cortar(faces, n, d) {
  const [nx, ny, nz] = n
  let fora = false
  for (const face of faces) for (const p of face) if (nx * p[0] + ny * p[1] + nz * p[2] - d > 1e-7) { fora = true; break }
  if (!fora) return faces
  const saida = [], unicos = []
  for (const face of faces) {
    const m = face.length
    let dentro = 0, alem = 0
    for (let i = 0; i < m; i++) { const p = face[i], v = (medida[i] = nx * p[0] + ny * p[1] + nz * p[2] - d); if (v > 1e-7) alem++; else dentro++ }
    if (!alem) { saida.push(face); continue }
    if (!dentro) continue
    const nova = []
    for (let i = 0; i < m; i++) {
      const j = i + 1 === m ? 0 : i + 1, a = face[i], da = medida[i], db = medida[j]
      if (da <= 1e-7) nova.push(a)
      if ((da > 1e-7 && db < -1e-7) || (da < -1e-7 && db > 1e-7)) {
        const b = face[j], k = da / (da - db), p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
        nova.push(p)
        let repetido = false
        for (const q of unicos) { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2]; if (x * x + y * y + z * z < 1e-12) { repetido = true; break } }
        if (!repetido) unicos.push(p)
      }
    }
    if (nova.length >= 3) saida.push(nova)
  }
  if (faces.tinta) saida.tinta = faces.tinta
  if (faces.eixo) saida.eixo = faces.eixo
  if (unicos.length < 3) return saida
  const centro = vezes(unicos.reduce(soma), 1 / unicos.length)
  const u = unitario(menos(unicos[0], centro))
  const w = cruz(n, u)
  saida.push(unicos.map((p) => { const q = menos(p, centro); return [Math.atan2(ponto(q, w), ponto(q, u)), p] }).sort((a, b) => a[0] - b[0]).map((x) => x[1]))
  return saida
}

// A stone is a box cut by planes: slightly crooked faces, 12 worn edges and a few big chips.
export function pedra(sorteio, largura, altura, fundo, { gasto = 0.05, lascas = 1, tamanhoLasca = 0.3, torto = 0.05, bordas = true } = {}) {
  const h = [largura / 2, altura / 2, fundo / 2]
  const menor = Math.min(...h)
  let faces = caixa(...h)

  for (let eixo = 0; eixo < 3; eixo++) {
    for (const lado of [-1, 1]) {
      const n = [sorteio.mais(torto), sorteio.mais(torto), sorteio.mais(torto)]
      n[eixo] = lado
      faces = cortar(faces, unitario(n), h[eixo] * 0.995)
    }
  }
  if (bordas) for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      for (const sa of [-1, 1]) {
        for (const sb of [-1, 1]) {
          const n = [0, 0, 0]
          n[a] = sa
          n[b] = sb
          n[3 - a - b] = sorteio.mais(0.06)
          const raio = menor * gasto * sorteio.entre(0.7, 2.2)
          faces = cortar(faces, unitario(n), (h[a] + h[b] - raio * 2) / Math.hypot(...n))
        }
      }
    }
  }
  for (let i = 0; i < lascas; i++) {
    const canto = [sorteio.um([-1, 1]), sorteio.chance(0.75) ? 1 : -1, sorteio.um([-1, 1])]
    const n = unitario([
      canto[0] * sorteio.entre(0.15, 1),
      canto[1] * sorteio.entre(0.35, 1.1),
      canto[2] * sorteio.entre(0.15, 1),
    ])
    const alcance = Math.abs(n[0]) * h[0] + Math.abs(n[1]) * h[1] + Math.abs(n[2]) * h[2]
    faces = cortar(faces, n, alcance - menor * tamanhoLasca * sorteio.entre(0.5, 1.6))
  }
  return faces
}

export function tabua(sorteio, comprimento, altura, fundo) {
  return pedra(sorteio, comprimento, altura, fundo, { gasto: 0.09, lascas: sorteio.chance(0.3) ? 1 : 0, tamanhoLasca: 0.35, torto: 0.012 })
}

// Thin flat part (roof tile, plaster panel, door): crooked faces only, no worn edges.
export const placa = (sorteio, largura, altura, fundo, opcoes = {}) =>
  pedra(sorteio, largura, altura, fundo, { bordas: false, lascas: 0, torto: 0.012, ...opcoes })

// The same kind of part made by nudging the corners of a box: many times cheaper, for tiles and boards laid by the thousand.
export function chapa(s, w, h, d, torto = 0.02) {
  const x = w / 2, y = h / 2, z = d / 2, v = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => [a * x + s.mais(torto * w), b * y + s.mais(torto * h), c * z + s.mais(torto * d)])))
  return [[4, 6, 7, 5], [1, 3, 2, 0], [3, 7, 6, 2], [0, 4, 5, 1], [1, 5, 7, 3], [4, 0, 2, 6]].map((f) => f.map((i) => v[i]))
}

export function mover(faces, posicao, giro = [0, 0, 0]) {
  const cx = Math.cos(giro[0]), sx = Math.sin(giro[0]), cy = Math.cos(giro[1]), sy = Math.sin(giro[1]), cz = Math.cos(giro[2]), sz = Math.sin(giro[2])
  const r = faces.map((f) => f.map((p) => {
    // Same steps as `girar`, with the angles worked out once for the whole part.
    const y = p[1] * cx - p[2] * sx, z = p[1] * sx + p[2] * cx
    const x = p[0] * cz - y * sz
    return [x * cy + z * sy + posicao[0], p[0] * sz + y * cz + posicao[1], -x * sy + z * cy + posicao[2]]
  }))
  if (faces.tinta) r.tinta = faces.tinta
  if (faces.eixo) r.eixo = girar(faces.eixo, giro)
  return r
}

// Timber between two points, used for posts, braces, rails and ladders.
// `forma` is what gets stretched between them; worn edges eat the tips of very long timbers, so those use `placa`.
export function viga(sorteio, de, ate, espessura, fundo = espessura, forma = tabua) {
  const eixo = menos(ate, de)
  const comprimento = Math.hypot(...eixo)
  const x = unitario(eixo)
  const apoio = Math.abs(x[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]
  const z = unitario(cruz(x, apoio))
  const y = cruz(z, x)
  const meio = vezes(soma(de, ate), 0.5)
  return forma(sorteio, comprimento, espessura, fundo).map((f) =>
    f.map((p) => soma(meio, soma(vezes(x, p[0]), soma(vezes(y, p[1]), vezes(z, p[2]))))),
  )
}

// Vases and barrels: a profile [radius, height] turned around the vertical axis.
export function torneado(perfil, lados = 14) {
  const faces = []
  const anel = ([raio, y]) =>
    Array.from({ length: lados }, (_, i) => {
      const a = (i / lados) * Math.PI * 2
      return [Math.cos(a) * raio, y, Math.sin(a) * raio]
    })
  for (let i = 0; i < perfil.length - 1; i++) {
    const a = anel(perfil[i]), b = anel(perfil[i + 1])
    for (let k = 0; k < lados; k++) {
      const j = (k + 1) % lados
      faces.push([a[k], b[k], b[j], a[j]])
    }
  }
  return faces
}

export function limites(faces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const f of faces) for (const p of f) for (let i = 0; i < 3; i++) {
    if (p[i] < min[i]) min[i] = p[i]
    if (p[i] > max[i]) max[i] = p[i]
  }
  return { min, max }
}

export const pousar = (faces, y = 0) => mover(faces, [0, y - limites(faces).min[1], 0])

// Plain box, centred on the origin.
export const bloco = (w, h, d) => caixa(w / 2, h / 2, d / 2)

// A solid that follows a line of points: `perfil` is the outline of the cut, as [side, up] pairs, and `larg(t)` scales it along the way.
// Used for bent timber, straw bundles and curved tiles. `eixo` records which way the grain runs.
export function seguir(pontos, perfil, larg = () => 1, cima = [0, 1, 0]) {
  const n = perfil.length, aneis = pontos.map((p, i) => {
    const d = unitario(menos(pontos[Math.min(i + 1, pontos.length - 1)], pontos[Math.max(i - 1, 0)])), x = unitario(cruz(d, Math.abs(ponto(d, cima)) > 0.95 ? [0, 0, 1] : cima)), y = cruz(x, d), k = larg(i / (pontos.length - 1))
    return perfil.map(([a, b]) => soma(p, soma(vezes(x, a * k), vezes(y, b * k))))
  })
  const faces = [aneis[0], [...aneis.at(-1)].reverse()]
  for (let i = 1; i < aneis.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; faces.push([aneis[i - 1][j], aneis[i - 1][k], aneis[i][k], aneis[i][j]]) }
  faces.eixo = unitario(menos(pontos.at(-1), pontos[0]))
  return faces
}
const chanfrado = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]]
// Hand-hewn timber: a little bent, thinner at one end, with worn corners.
export function tora(s, de, ate, esp, fundo = esp, curva = 0.02) {
  const comp = Math.hypot(...menos(ate, de)), a = s.mais(curva * comp), b = s.mais(curva * comp), d = unitario(menos(ate, de)), x = unitario(cruz(d, Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0])), y = cruz(x, d), fina = s.entre(0.84, 1), n = comp > 1.2 ? 4 : 3
  const pontos = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(t * Math.PI); return soma(soma(de, vezes(menos(ate, de), t)), soma(vezes(x, a * k), vezes(y, b * k))) })
  return seguir(pontos, chanfrado(fundo / 2, esp / 2, Math.min(esp, fundo) * s.entre(0.14, 0.24)), (t) => 1 + (fina - 1) * t)
}
