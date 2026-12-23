// Turns the list of pieces into two meshes sorted by order, so showing the first N pieces is just a draw range.
import * as THREE from 'three'

const PEDRA = [0.545, 0.565, 0.56]

export function empilhar(alvo, faces, tom, liso) {
  const normais = new Map()
  const chave = (p) => p.map((v) => Math.round(v * 2000)).join()
  const daFace = faces.map((f) => {
    const n = [0, 0, 0]
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length]
      n[0] += (a[1] - b[1]) * (a[2] + b[2])
      n[1] += (a[2] - b[2]) * (a[0] + b[0])
      n[2] += (a[0] - b[0]) * (a[1] + b[1])
    }
    const k = Math.hypot(...n) || 1
    return n.map((v) => v / k)
  })
  if (liso) {
    faces.forEach((f, i) => f.forEach((p) => {
      const c = chave(p), v = normais.get(c) ?? [0, 0, 0]
      normais.set(c, v.map((x, j) => x + daFace[i][j]))
    }))
  }
  faces.forEach((f, i) => {
    for (let k = 1; k < f.length - 1; k++) {
      for (const p of [f[0], f[k], f[k + 1]]) {
        alvo.pos.push(p[0], p[1], p[2])
        alvo.nor.push(...(liso ? normais.get(chave(p)) : daFace[i]))
        alvo.cor.push(PEDRA[0] * tom, PEDRA[1] * tom, PEDRA[2] * tom)
      }
    }
  })
}

export function geometria({ pos, nor, cor, vento }) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3))
  if (vento) g.setAttribute('vento', new THREE.Float32BufferAttribute(vento, 2))
  g.normalizeNormals()
  return g
}

export function empilharPlanta(alvo, { pos, vento, tronco }, tomFolha) {
  for (let i = 0; i < pos.length; i += 9) {
    const tom = tronco.has(i / 9) ? 0.3 : tomFolha
    const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2]
    const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2]
    const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
    const k = Math.hypot(...n) || 1
    for (let v = 0; v < 3; v++) {
      alvo.nor.push(n[0] / k, n[1] / k, n[2] / k)
      alvo.cor.push(PEDRA[0] * tom, PEDRA[1] * tom, PEDRA[2] * tom)
    }
  }
  for (const v of pos) alvo.pos.push(v)
  for (const v of vento) alvo.vento.push(v)
}

export const VENTO = /* glsl */ `
  attribute vec2 vento;
  uniform float uTempo;
  vec3 balancar(vec3 p) {
    float f = vento.y;
    float rajada = 0.6 + 0.4 * sin(uTempo * 0.7 + p.x * 0.35 - p.z * 0.25);
    vec3 d = vec3(sin(uTempo * 2.1 + f), 0.35 * sin(uTempo * 3.3 + f * 1.7), cos(uTempo * 1.7 + f));
    return p + d * vento.x * 0.05 * rajada;
  }
`
function comVento(material, tempo) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uTempo = tempo
    s.vertexShader = VENTO + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = balancar(position);')
  }
  return material
}

export const materiais = (tempo) => ({
  solido: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
  planta: comVento(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), tempo),
  sombraPlanta: comVento(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), tempo),
})

export function montarMalhas(pecas, mat) {
  const novo = () => ({ pos: [], nor: [], cor: [] })
  const solido = novo(), planta = { ...novo(), vento: [] }
  // Wheels and sails: one mesh per axle, with vertices relative to it.
  const giros = new Map()
  for (const { gira } of pecas) if (gira && !giros.has(gira)) giros.set(gira, novo())
  const alvos = [solido, planta, ...giros.values()], fins = alvos.map(() => [0])
  for (const p of pecas) {
    if (p.planta) empilharPlanta(planta, p.planta, p.tom)
    else for (const faces of p.solidos) {
      const c = p.gira?.centro
      empilhar(p.gira ? giros.get(p.gira) : solido, c ? faces.map((f) => f.map((v) => [v[0] - c[0], v[1] - c[1], v[2] - c[2]])) : faces, p.tom, p.liso)
    }
    alvos.forEach((a, i) => fins[i].push(a.pos.length / 3))
  }
  const grupo = new THREE.Group()
  const a = new THREE.Mesh(geometria(solido), mat.solido)
  const b = new THREE.Mesh(geometria(planta), mat.planta)
  b.customDepthMaterial = mat.sombraPlanta
  const rodas = [...giros].map(([gira, dados]) => {
    const m = new THREE.Mesh(geometria(dados), mat.solido)
    m.position.set(...gira.centro)
    m.userData = { eixo: new THREE.Vector3(...gira.direcao), vel: gira.vel }
    return m
  })
  const malhas = [a, b, ...rodas]
  for (const m of malhas) {
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    grupo.add(m)
  }
  return {
    grupo,
    malhas,
    triangulos: alvos.reduce((t, x) => t + x.pos.length, 0) / 9,
    mostrar(n) {
      malhas.forEach((m, i) => m.geometry.setDrawRange(0, fins[i][n]))
    },
    girar(t) {
      for (const m of rodas) m.quaternion.setFromAxisAngle(m.userData.eixo, t * m.userData.vel)
    },
    liberar() {
      for (const m of malhas) m.geometry.dispose()
    },
  }
}
