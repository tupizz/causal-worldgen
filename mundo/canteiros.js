// The building sites: every future house of a village, shown exactly as far as its builders have got, with the heaps beside it.
// The house is built from the very pieces of the finished one; a piece shows while its number is inside the window of its layer.
import * as THREE from 'three'
import { malhaDePredio } from './predios.js'
import { AR } from './ar.js'
import { RUIDO } from '../cena/glsl.js'

// Layers that are taken down last piece first; the others come off in the order they went up.
const DE_TRAS = new Set(['andaime', 'vala'])
// How the heap of each material looks: one piece, how many fit side by side, and its colour.
const MONTE = {
  pedra: { g: () => new THREE.DodecahedronGeometry(0.17).scale(1.15, 0.8, 1), cor: 0x9b968b, por: 4, passo: [0.3, 0.2, 0.28], cada: 8 },
  madeira: { g: () => new THREE.CylinderGeometry(0.085, 0.085, 1.25, 7).rotateZ(Math.PI / 2), cor: 0x8a6440, por: 5, passo: [0, 0.16, 0.19], cada: 8 },
  cobertura: { g: () => new THREE.BoxGeometry(0.34, 0.07, 0.26), cor: 0xb5603f, por: 3, passo: [0.38, 0.085, 0.3], cada: 12 },
  barro: { g: () => new THREE.IcosahedronGeometry(0.19).scale(1.1, 0.7, 1.1), cor: 0x8a6a4a, por: 3, passo: [0.3, 0.14, 0.28], cada: 3 },
}
const POR_MONTE = 36
const quantos = (lista, t) => { let a = 0, b = lista.length; while (a < b) { const m = (a + b) >> 1; if (lista[m] <= t) a = m + 1; else b = m } return a }

// People and heaps stand in the same air as the land: the same cloud shadows and the same veil towards the back.
export function comNevoa(mat, uni) {
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey()
  mat.onBeforeCompile = (s, r) => {
    antes.call(mat, s, r)
    Object.assign(s.uniforms, { uRuido: uni.uRuido, uAr: uni.uAr, uMira: uni.uMira, uSolNuvem: uni.uSolNuvem, uCorDoAr: uni.uCorDoAr, uNevoa: uni.uNevoa, uAreaNevoa: uni.uAreaNevoa, uCorNevoa: uni.uCorNevoa, uNevoaNaAgua: uni.uNevoaNaAgua })
    s.vertexShader = 'varying vec3 vNoMundo;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 noMundo = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        noMundo = instanceMatrix * noMundo;
      #endif
      vNoMundo = (modelMatrix * noMundo).xyz;`)
    s.fragmentShader = 'varying vec3 vNoMundo;\n' + RUIDO + AR + s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse *= nuvem(vNoMundo.xz);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = comAr(gl_FragColor.rgb, vNoMundo);')
  }
  mat.customProgramCacheKey = () => `ar-${chave}`
  return mat
}

export function criarCanteiros({ cena, matPredio, uni }) {
  const sitios = new Map() // `${village}/${house}` -> what is drawn
  const geos = Object.fromEntries(Object.entries(MONTE).map(([m, q]) => [m, q.g()])), matMonte = comNevoa(new THREE.MeshLambertMaterial(), uni), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), um = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), cor = new THREE.Color()

  // The same material as a house that is rising, but each piece is shown whole or not at all.
  function roupa() {
    const k = matPredio.nascendo(), uDe = { value: 0 }, uAte = { value: 0 }
    k.uNasce.value = 1
    for (const [m, nome] of [[k.solido, 'obra'], [k.sombra, 'obra-sombra']]) {
      const antes = m.onBeforeCompile
      m.onBeforeCompile = (s, r) => { antes(s, r); Object.assign(s.uniforms, { uDe, uAte }); s.vertexShader = 'uniform float uDe, uAte;\n' + s.vertexShader.replace('vec3 transformed = cair(position);', 'vec3 transformed = fio.w > uDe && fio.w <= uAte ? position : vec3(0.0);') }
      m.customProgramCacheKey = () => `mundo-${nome}`
    }
    return { ...k, uDe, uAte }
  }

  // Use the first layer's material for the warm-up so its program lives until the site arrives.
  let primeira = null, sombraDoMonte
  function preparar(renderer, camera) {
    primeira = roupa()
    const monte = new THREE.InstancedMesh(geos.madeira, matMonte, 1)
    monte.setColorAt(0, cor)
    monte.add(new THREE.Mesh(new THREE.BufferGeometry(), primeira.solido))
    renderer.compile(monte, camera, cena)
    // The same instancing and back faces the shadow pass uses for heaps.
    sombraDoMonte = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.BackSide })
    monte.material = sombraDoMonte
    monte.children[0].material = primeira.sombra
    return monte
  }

  function receber(chave, obra, r) {
    const lote = obra.lote, camadas = []
    for (const [nome, c] of Object.entries(r.camadas)) {
      if (!c.n) continue
      const malha = malhaDePredio(c.partes, matPredio, lote), k = primeira ?? roupa(), tempos = obra.camadas[nome]
      primeira = null
      malha.vestir(k); malha.grupo.visible = false; cena.add(malha.grupo)
      // Times in each list only grow, so how many pieces are in or out is a search away.
      camadas.push({ nome, n: c.n, malha, k, poe: nome === 'mato' ? null : Array.from(tempos.poe).sort((a, b) => a - b), tira: Array.from(tempos.tira).sort((a, b) => a - b), janela: '' })
    }
    const montes = obra.montes.map((m) => {
      const q = MONTE[m.m], e = new THREE.InstancedMesh(geos[m.m], matMonte, POR_MONTE)
      for (let i = 0; i < POR_MONTE; i++) {
        const andar = Math.floor(i / (q.por * (q.passo[0] ? 2 : 1))), k = i % (q.por * (q.passo[0] ? 2 : 1)), x = q.passo[0] ? (k % q.por - (q.por - 1) / 2) * q.passo[0] : 0, z = q.passo[0] ? (Math.floor(k / q.por) - 0.5) * q.passo[2] : (k - (q.por - 1) / 2) * q.passo[2]
        Q.setFromAxisAngle(Y, m.ang + (((i * 0.618) % 1) - 0.5) * (m.m === 'madeira' ? 0.08 : 0.9))
        v.set(x, q.passo[1] * (andar + 0.5), z).applyAxisAngle(Y, m.ang)
        e.setMatrixAt(i, M.compose(v.add({ x: m.x, y: m.y, z: m.z }), Q, um))
        e.setColorAt(i, cor.setHex(q.cor).multiplyScalar(0.86 + ((i * 0.382) % 1) * 0.28))
      }
      e.customDepthMaterial = sombraDoMonte
      e.castShadow = e.receiveShadow = true; e.count = 0; e.computeBoundingSphere?.()
      e.frustumCulled = false; e.visible = false; cena.add(e)
      return { ...m, malha: e, cada: q.cada }
    })
    sitios.set(chave, { obra, camadas, montes, bocas: r.bocas, janelas: r.janelas, lampada: r.lampada })
  }

  // Sets every site to time `t`. Says whether anything moved.
  function atualizar(t, casas) {
    let mudou = false
    for (const s of sitios.values()) {
      const o = s.obra, comecou = t >= o.t0 && casas
      for (const c of s.camadas) {
        const posto = c.poe ? quantos(c.poe, t) : c.n, tirado = quantos(c.tira, t), a = DE_TRAS.has(c.nome) ? 0 : tirado, b = DE_TRAS.has(c.nome) ? Math.min(posto, c.n - tirado) : posto, ve = comecou && b > a
        const janela = ve ? `${a}:${b}` : ''
        if (janela === c.janela) continue
        c.janela = janela; c.malha.grupo.visible = !!ve; c.k.uDe.value = (a + 0.5) / c.n; c.k.uAte.value = (b + 0.5) / c.n; mudou = true
      }
      for (const m of s.montes) {
        let tem = 0
        for (const [quando, n] of m.eventos) { if (quando > t) break; tem += n }
        m.tem = tem
        const n = comecou && t < o.t1 ? Math.min(POR_MONTE, Math.ceil(tem / m.cada)) : 0
        if (n !== m.malha.count || m.malha.visible !== n > 0) { m.malha.count = n; m.malha.visible = n > 0; mudou = true }
      }
    }
    return mudou
  }
  // The stage a site is at, or null when the house is done or not begun.
  const etapaEm = (o, t) => (t >= o.t0 && t < o.t1 ? o.etapas.findIndex((e) => t < e.t1) : -1)

  // The site under the finger: the line of sight against the box of each house begun.
  function tocar({ de, para }, t) {
    let melhor = null, perto = 2
    for (const [chave, s] of sitios) {
      const l = s.obra.lote
      if (t < s.obra.t0) continue
      const c = Math.cos(l.giro), k = Math.sin(l.giro), local = ([x, y, z]) => [(x - l.x) * c - (z - l.z) * k, y - l.y, (x - l.x) * k + (z - l.z) * c], a = local(de), b = local(para)
      const caixa = [[-l.L / 2 - 1, l.L / 2 + 1], [-0.5, t < s.obra.t1 ? l.alto * 0.7 : l.alto * 0.85], [-l.D / 2 - 1, l.D / 2 + 1]]
      let t0 = 0, t1 = 1
      for (let e = 0; e < 3; e++) { const d = b[e] - a[e] || 1e-9, p = (caixa[e][0] - a[e]) / d, q = (caixa[e][1] - a[e]) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) }
      if (t0 < t1 && t0 < perto) { perto = t0; melhor = chave }
    }
    return melhor
  }
  function liberar(s) {
    for (const c of s.camadas) { cena.remove(c.malha.grupo); c.malha.liberar(); c.k.solido.dispose(); c.k.sombra.dispose() }
    for (const m of s.montes) { cena.remove(m.malha); m.malha.dispose() }
  }
  return {
    sitios, preparar, receber, atualizar, tocar, etapaEm,
    limpar() { for (const s of sitios.values()) liberar(s); sitios.clear() },
  }
}
