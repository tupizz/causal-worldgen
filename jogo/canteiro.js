// The stock of each building site: stones, timber, tiles and sand by the corner, used up as the work goes on.
import * as THREE from 'three'
import { criarSorteio, pedra, tabua } from '../gerador/base.js'
import { PEDRAS, MADEIRAS } from '../gerador/materiais.js'
import { ESPECIES } from '../gerador/flora.js'
import { acinzar } from '../cena/glsl.js'

const malhaDe = (faces) => {
  const pos = [], nor = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (const f of faces) for (let k = 1; k < f.length - 1; k++) {
    a.set(...f[0]); b.set(...f[k]); c.set(...f[k + 1])
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}
export function criarCanteiros(sim, pecas, uni) {
  const obras = [...sim.obras.values()], mapa = sim.mapa
  const s = criarSorteio(3), grupo = new THREE.Group(), tipos = {
    pedra: malhaDe(pedra(s, 0.34, 0.2, 0.24, { gasto: 0.14, lascas: 3, tamanhoLasca: 0.4 })), viga: malhaDe(tabua(s, 1.25, 0.1, 0.12)), telha: malhaDe(pedra(s, 0.26, 0.045, 0.3, { gasto: 0.2, lascas: 0 })),
    areia: new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1),
  }
  const itens = { pedra: [], viga: [], telha: [], areia: [] }, usados = [], troncos = pecas.filter((p) => p.flora && p.flora.k && ESPECIES[p.flora.sp][2] * p.flora.k > 0.5).map((p) => p.flora)
  // Free ground: dry, away from other sites, from trunks and from other heaps.
  const cabe = (o, x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => mapa.altura(x + a, z + b) > -0.03 && !mapa.naAgua(x + a, z + b)) && obras.every((q) => q === o || mapa.distancia(q.lote, x, z) > r) && troncos.every((f) => Math.hypot(f.x - x, f.z - z) > r + 0.25) && usados.every((u) => Math.hypot(u.x - x, u.z - z) > r + u.r)
  for (const o of obras) {
    const l = o.lote
    if (!/casa|igreja|moinho|torre|ponte/.test(l.tipo)) continue
    const c = Math.cos(l.giro), k = Math.sin(l.giro)
    const monte = (tipo, r, encher) => {
      const lugares = []
      for (const f of [0.74, -0.74, 0.36, -0.36]) for (const m of [r + 0.12, r + 0.45]) lugares.push([(f * l.L) / 2, l.D / 2 + m], [l.L / 2 + m, (f * l.D) / 2], [-l.L / 2 - m, (f * l.D) / 2], [(f * l.L) / 2, -l.D / 2 - m])
      for (const [u, v] of lugares) {
        const x = l.x + u * c + v * k, z = l.z - u * k + v * c
        if (!cabe(o, x, z, r)) continue
        usados.push({ x, z, r })
        const giro = l.giro + (Math.abs(u) > l.L / 2 ? Math.PI / 2 : 0) + s.mais(0.12), C = Math.cos(giro), K = Math.sin(giro), y0 = mapa.altura(x, z)
        // `quando` is the share of the work after which this item has been used.
        encher((a, y, b, vira, quando, cor) => itens[tipo].push({ o, x: x + a * C + b * K, y: y + y0, z: z - a * K + b * C, giro: giro + vira, quando, cor }))
        return
      }
    }
    monte('pedra', 0.55, (por) => { for (let i = 0; i < 9; i++) por((i % 3) * 0.37 - 0.37 + (i > 5 ? 0.12 : 0), i < 6 ? 0.1 : 0.3, i < 6 ? (i > 2 ? 0.15 : -0.15) : 0, s.mais(0.12), 0.52 * (1 - i / 9) + 0.04, s.um(Object.values(PEDRAS))) })
    monte('viga', 0.6, (por) => { for (let i = 0; i < 7; i++) por(0, i > 3 ? 0.17 : 0.055, (i % 4) * 0.14 - 0.21 + (i > 3 ? 0.07 : 0), s.mais(0.04), 0.72 * (1 - i / 7) + 0.1, s.um(Object.values(MADEIRAS))) })
    if (l.tipo !== 'ponte') monte('telha', 0.4, (por) => { for (let i = 0; i < 12; i++) por((i % 2) * 0.32 - 0.16, 0.025 + Math.floor(i / 2) * 0.048, 0, s.mais(0.08), 0.98 - (i / 12) * 0.36, s.um([0xb8694a, 0xa65c42, 0xc97f5a])) })
    monte('areia', 0.4, (por) => por(0, 0, 0, 0, 0.6, 0xcdb88c))
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), t = new THREE.Vector3(), malhas = Object.entries(itens).map(([tipo, l]) => {
    const m = new THREE.InstancedMesh(tipos[tipo], acinzar(new THREE.MeshLambertMaterial(), uni), Math.max(1, l.length)), cor = new THREE.Color()
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    m.count = l.length
    l.forEach((i, n) => { m.setColorAt(n, cor.setHex(i.cor)); i.k = 1; m.setMatrixAt(n, M.compose(p.set(i.x, i.y, i.z), q.setFromAxisAngle(Y, i.giro), t.setScalar(1))) })
    grupo.add(m)
    return { m, l }
  })
  return {
    grupo,
    atualizar(dt) {
      for (const { m, l } of malhas) l.forEach((i, n) => {
        const alvo = i.o.feito / i.o.fila.length >= i.quando ? 0 : 1
        if (i.k === alvo) return
        i.k = alvo ? 1 : Math.max(0, i.k - dt * 4)
        m.setMatrixAt(n, M.compose(p.set(i.x, i.y, i.z), q.setFromAxisAngle(Y, i.giro), t.setScalar(i.k)))
        m.instanceMatrix.needsUpdate = true
      })
    },
    liberar() { for (const { m } of malhas) { m.geometry.dispose(); m.material.dispose(); m.dispose() } },
  }
}
