// The standing pieces of the village as one mesh that each pass draws only its share of: what has been built, in the squares of
// ground the pass can see, and of closed solids only the faces turned its way. Each square keeps, for each pass, the triangles
// that face it, and the index of the frame is those lists copied one after another.
import * as THREE from 'three'
import { QUADRO, SOMBRA, REFLEXO } from './recorte.js'

// Squares of ground, and how much larger than what stands on it each is taken, as pieces fly from the builder's hands.
const LADO = 7, VOO = 3
const PASSES = [QUADRO, SOMBRA, REFLEXO]

// Whether a solid has no hole: every edge is walked once each way, and it is not inside out. Only then are its back faces hidden.
function fechado(faces) {
  const arestas = new Map(), chave = (p) => `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)},${Math.round(p[2] * 2000)}`
  let volume = 0
  for (const f of faces) {
    for (let i = 1; i < f.length - 1; i++) { const a = f[0], b = f[i], c = f[i + 1]; volume += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) }
    for (let i = 0; i < f.length; i++) {
      const a = chave(f[i]), b = chave(f[(i + 1) % f.length])
      if (a === b) continue
      const k = a < b ? `${a}|${b}` : `${b}|${a}`
      arestas.set(k, (arestas.get(k) ?? 0) + (a < b ? 1 : -1))
    }
  }
  return volume > 0 && [...arestas.values()].every((v) => !v)
}

// `dados` holds the corners and triangles of every piece, `solidos[i]` the stretch of triangles of each solid of piece `i`.
export function criarMalhaEmPe(malha, dados, solidos) {
  const pos = dados.pos, tri = dados.idx, quadrados = new Map()
  const quadrado = (x, z, molha) => {
    const c = `${Math.floor(x / LADO)},${Math.floor(z / LADO)},${molha}`
    return quadrados.get(c) ?? quadrados.set(c, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], molha, pecas: [], listas: [], n: [0, 0, 0], bits: 7 }).get(c)
  }
  // Each piece: its triangles and the way each one faces, zero for the faces of open solids, which show from anywhere.
  const pecas = solidos.map((lista, i) => {
    if (!lista) return null
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    let n = 0
    for (const [de, ate] of lista) { n += ate - de; for (let k = de; k < ate; k++) for (let e = 0; e < 3; e++) { const v = pos[tri[k] * 3 + e]; if (v < min[e]) min[e] = v; if (v > max[e]) max[e] = v } }
    const idx = new Uint32Array(n), faces = new Float32Array(n)
    let m = 0
    for (const [de, ate, solido] of lista) {
      const inteiro = fechado(solido)
      for (let k = de; k < ate; k += 3, m += 3) {
        const a = tri[k] * 3, b = tri[k + 1] * 3, c = tri[k + 2] * 3
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, d = Math.hypot(x, y, z)
        idx.set(tri.slice(k, k + 3), m)
        if (inteiro && d > 0) { faces[m] = x / d; faces[m + 1] = y / d; faces[m + 2] = z / d }
      }
    }
    return { i, idx, faces, min, max, quadrado: null }
  })
  const nascidas = new Uint8Array(pecas.length), indice = new THREE.BufferAttribute(new Uint32Array(tri.length * 3), 1)
  indice.setUsage(THREE.DynamicDrawUsage)
  malha.geometry.setIndex(indice)
  // Until somebody asks for the passes to be told apart, everything built is one stretch that they all draw.
  let recortando = false, total = 0, mudou = false, antes = ''
  const faixas = [[0, 0], [0, 0], [0, 0]], vistas = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const usar = (passe) => malha.geometry.setDrawRange(...faixas[passe])
  malha.onBeforeRender = (r, cena, camera) => usar(camera.userData.espelho ? REFLEXO : QUADRO)
  malha.onBeforeShadow = () => usar(SOMBRA)
  malha.geometry.setDrawRange(0, 0)
  const enviar = (quanto) => { indice.clearUpdateRanges(); indice.addUpdateRange(0, quanto); indice.needsUpdate = true }

  // Adds the triangles of one piece that face one pass to the list of its square.
  function virar(p, passe) {
    const q = p.quadrado, lista = q.listas[passe], [x, y, z] = vistas[passe], { idx, faces } = p
    let n = q.n[passe]
    for (let k = 0; k < idx.length; k += 3) if (faces[k] * x + faces[k + 1] * y + faces[k + 2] * z > -0.01) { lista[n++] = idx[k]; lista[n++] = idx[k + 1]; lista[n++] = idx[k + 2] }
    q.n[passe] = n
  }
  function montar() {
    let n = 0
    for (const passe of PASSES) {
      const inicio = n
      for (const q of quadrados.values()) if (q.bits & (1 << passe) && q.n[passe]) { indice.array.set(q.listas[passe].subarray(0, q.n[passe]), n); n += q.n[passe] }
      faixas[passe] = [inicio, n - inicio]
    }
    enviar(n)
  }
  return {
    nascer(i) {
      const p = pecas[i]
      if (!p || nascidas[i]) return
      nascidas[i] = 1
      mudou = true
      if (recortando) { for (const passe of PASSES) virar(p, passe); return }
      indice.array.set(p.idx, total)
      total += p.idx.length
      faixas.forEach((f) => (f[1] = total))
      enviar(total)
    },
    esquecer() {
      nascidas.fill(0)
      for (const q of quadrados.values()) q.n.fill(0)
      total = 0; mudou = true
      faixas.forEach((f) => (f[0] = f[1] = 0))
    },
    recortar(recorte) {
      if (!recortando) {
        recortando = true
        // Each piece goes to its square, apart from those of the square that the river cannot mirror.
        for (const p of pecas) if (p) {
          const x = (p.min[0] + p.max[0]) / 2, z = (p.min[2] + p.max[2]) / 2
          const q = (p.quadrado = quadrado(x, z, recorte.molha(x, z, p.max[1], Math.hypot(p.max[0] - x, p.max[2] - z))))
          for (let e = 0; e < 3; e++) { q.min[e] = Math.min(q.min[e], p.min[e]); q.max[e] = Math.max(q.max[e], p.max[e]) }
          q.pecas.push(p)
        }
        for (const q of quadrados.values()) { const cabe = q.pecas.reduce((s, p) => s + p.idx.length, 0); q.listas = PASSES.map(() => new Uint32Array(cabe)) }
      }
      let chave = ''
      for (const q of quadrados.values()) {
        const x = (q.min[0] + q.max[0]) / 2, y = (q.min[1] + q.max[1]) / 2, z = (q.min[2] + q.max[2]) / 2
        q.bits = recorte.passes(x, y, z, Math.hypot(q.max[0] - x, q.max[1] - y, q.max[2] - z) + VOO, q.max[1] + VOO, q.molha)
        chave += q.bits
      }
      // A pass that turned sorts its faces again; the others only take the pieces born since.
      for (const passe of PASSES) {
        const olho = recorte.olho(passe)
        if (vistas[passe].every((v, e) => Math.abs(v - olho[e]) < 0.004)) continue
        vistas[passe] = [...olho]
        mudou = true
        for (const q of quadrados.values()) { q.n[passe] = 0; for (const p of q.pecas) if (nascidas[p.i]) virar(p, passe) }
      }
      if (mudou || chave !== antes) { mudou = false; antes = chave; montar() }
    },
  }
}
