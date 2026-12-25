// The standing pieces of the village as one mesh that each pass draws only its share of: what has been built, in the squares of
// ground the pass can see, and of closed solids only the faces turned its way. Each square keeps, for each pass, the triangles
// that face it, and the index of the frame is those lists copied one after another.
import * as THREE from 'three'
import { QUADRO, SOMBRA, REFLEXO } from './recorte.js'

// Squares of ground, and how much larger than what stands on it each is taken, as pieces fly from the builder's hands.
const LADO = 7, VOO = 3
const PASSES = [QUADRO, SOMBRA, REFLEXO]

// Whether a solid has no hole: every edge is walked once each way, and it is not inside out. Only then are its back faces hidden.
// A village has some twenty thousand solids, so the corners that fall together get a small number each and an edge is a place in a table.
const CABEM = 256, casas = new Int32Array(1024), cantos = new Int32Array(CABEM * 3), passos = new Int8Array(CABEM * CABEM), andadas = []
let numerados = 0
function numerar(p) {
  const x = Math.round(p[0] * 2000), y = Math.round(p[1] * 2000), z = Math.round(p[2] * 2000)
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0
  for (h = (h ^ (h >>> 15)) & 1023; casas[h]; h = (h + 1) & 1023) { const c = (casas[h] - 1) * 3; if (cantos[c] === x && cantos[c + 1] === y && cantos[c + 2] === z) return casas[h] - 1 }
  if (numerados === CABEM) return -1
  const c = numerados * 3
  cantos[c] = x; cantos[c + 1] = y; cantos[c + 2] = z
  casas[h] = ++numerados
  return numerados - 1
}
function fechado(faces) {
  let volume = 0
  for (const f of faces) for (let i = 1; i < f.length - 1; i++) { const a = f[0], b = f[i], c = f[i + 1]; volume += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) }
  if (!(volume > 0)) return false
  casas.fill(0); numerados = 0; andadas.length = 0
  let sobra = false
  for (const f of faces) {
    let a = numerar(f[f.length - 1])
    for (let i = 0; i < f.length && !sobra; i++) {
      const b = numerar(f[i])
      if (a < 0 || b < 0) { sobra = true; break }
      if (a !== b) { const k = a < b ? a * CABEM + b : b * CABEM + a; passos[k] += a < b ? 1 : -1; andadas.push(k) }
      a = b
    }
    if (sobra) break
  }
  let inteiro = true
  for (const k of andadas) if (passos[k]) { inteiro = false; passos[k] = 0 }
  return sobra ? fechadoGrande(faces) : inteiro
}
// The same for the rare solid with more corners than the table has room for.
function fechadoGrande(faces) {
  const nomes = new Map(), arestas = new Map(), nome = (p) => { const c = p.map((v) => Math.round(v * 2000)).join(); return nomes.get(c) ?? nomes.set(c, nomes.size).get(c) }
  for (const f of faces) f.forEach((p, i) => { const a = nome(p), b = nome(f[(i + 1) % f.length]), k = Math.min(a, b) * 1e6 + Math.max(a, b); if (a !== b) arestas.set(k, (arestas.get(k) ?? 0) + (a < b ? 1 : -1)) })
  return [...arestas.values()].every((v) => !v)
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
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, d = Math.sqrt(x * x + y * y + z * z)
        idx[m] = tri[k]; idx[m + 1] = tri[k + 1]; idx[m + 2] = tri[k + 2]
        if (inteiro && d > 0) { faces[m] = x / d; faces[m + 1] = y / d; faces[m + 2] = z / d }
      }
    }
    return { i, idx, faces, min, max, quadrado: null }
  })
  // The index keeps a stretch for each pass, with room for the whole village, so a new piece only adds to the end of each.
  const nascidas = new Uint8Array(pecas.length), cabe = tri.length, indice = new THREE.BufferAttribute(new Uint32Array(cabe * 3), 1)
  indice.setUsage(THREE.DynamicDrawUsage)
  malha.geometry.setIndex(indice)
  // Until somebody asks for the passes to be told apart, everything built is the first stretch and all of them draw it.
  let recortando = false, mudou = false
  const quantos = [0, 0, 0], vistas = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], quais = ['', '', '']
  const usar = (passe) => (recortando ? malha.geometry.setDrawRange(passe * cabe, quantos[passe]) : malha.geometry.setDrawRange(0, quantos[0]))
  malha.onBeforeRender = (r, cena, camera) => usar(camera.userData.espelho ? REFLEXO : QUADRO)
  malha.onBeforeShadow = () => usar(SOMBRA)
  malha.geometry.setDrawRange(0, 0)
  function juntar(passe, lista) {
    const em = passe * cabe + quantos[passe]
    indice.array.set(lista, em)
    indice.addUpdateRange(em, lista.length)
    indice.needsUpdate = true
    quantos[passe] += lista.length
  }

  // Adds the triangles of one piece that face one pass to the list of its square.
  function virar(p, passe) {
    const q = p.quadrado, lista = q.listas[passe], [x, y, z] = vistas[passe], { idx, faces } = p
    let n = q.n[passe]
    for (let k = 0; k < idx.length; k += 3) if (faces[k] * x + faces[k + 1] * y + faces[k + 2] * z > -0.01) { lista[n++] = idx[k]; lista[n++] = idx[k + 1]; lista[n++] = idx[k + 2] }
    q.n[passe] = n
  }
  function montar(passe) {
    quantos[passe] = 0
    for (const q of quadrados.values()) if (q.bits & (1 << passe) && q.n[passe]) juntar(passe, q.listas[passe].subarray(0, q.n[passe]))
  }
  return {
    nascer(i) {
      const p = pecas[i]
      if (!p || nascidas[i]) return
      nascidas[i] = 1
      if (!recortando) return juntar(0, p.idx)
      const q = p.quadrado
      for (const passe of PASSES) {
        const de = q.n[passe]
        virar(p, passe)
        if (q.bits & (1 << passe) && q.n[passe] > de) juntar(passe, q.listas[passe].subarray(de, q.n[passe]))
      }
    },
    esquecer() {
      nascidas.fill(0)
      for (const q of quadrados.values()) q.n.fill(0)
      quantos.fill(0)
      mudou = true
    },
    recortar(recorte) {
      if (!recortando) {
        recortando = true
        mudou = true
        // Each piece goes to its square, apart from those of the square that the river cannot mirror.
        for (const p of pecas) if (p) {
          const x = (p.min[0] + p.max[0]) / 2, z = (p.min[2] + p.max[2]) / 2
          const q = (p.quadrado = quadrado(x, z, recorte.molha(x, z, p.max[1], Math.hypot(p.max[0] - x, p.max[2] - z))))
          for (let e = 0; e < 3; e++) { q.min[e] = Math.min(q.min[e], p.min[e]); q.max[e] = Math.max(q.max[e], p.max[e]) }
          q.pecas.push(p)
        }
        for (const q of quadrados.values()) { const n = q.pecas.reduce((s, p) => s + p.idx.length, 0); q.listas = PASSES.map(() => new Uint32Array(n)) }
      }
      if (!recorte.mudou && !mudou) return
      for (const q of quadrados.values()) {
        const x = (q.min[0] + q.max[0]) / 2, y = (q.min[1] + q.max[1]) / 2, z = (q.min[2] + q.max[2]) / 2
        q.bits = recorte.passes(x, y, z, Math.hypot(q.max[0] - x, q.max[1] - y, q.max[2] - z) + VOO, q.max[1] + VOO, q.molha)
      }
      // A pass is put together again when it turned, when the squares it sees changed, or after starting over.
      for (const passe of PASSES) {
        let refazer = mudou, chave = ''
        for (const q of quadrados.values()) chave += (q.bits >> passe) & 1
        const olho = recorte.olho(passe)
        if (mudou || vistas[passe].some((v, e) => Math.abs(v - olho[e]) >= 0.004)) {
          vistas[passe] = [...olho]
          for (const q of quadrados.values()) { q.n[passe] = 0; for (const p of q.pecas) if (nascidas[p.i]) virar(p, passe) }
          refazer = true
        }
        if (refazer || chave !== quais[passe]) { quais[passe] = chave; montar(passe) }
      }
      mudou = false
    },
  }
}
