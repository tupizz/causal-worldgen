// A building site before the first stone: four stakes and a rope. All the sites of the village are drawn together, one call for
// the posts, one for their tips and one for the ropes, instead of twelve pieces each.
import * as THREE from 'three'
import { acinzar } from '../cena/glsl.js'

export function criarEstacas(lotes, uni) {
  const grupo = new THREE.Group(), n = lotes.length * 4, material = (color) => new THREE.MeshLambertMaterial({ color })
  const [postes, pontas, cordas] = [[[0.1, 0.62, 0.1], acinzar(material(0x9a7550), uni)], [[0.115, 0.16, 0.115], material(0xf2a81d)], [[1, 0.025, 0.025], acinzar(material(0xd8c79e), uni)]].map(([t, m]) => {
    const malha = new THREE.InstancedMesh(new THREE.BoxGeometry(...t), m, n)
    malha.castShadow = malha.receiveShadow = true
    malha.frustumCulled = false
    grupo.add(malha)
    return malha
  })
  const Y = new THREE.Vector3(0, 1, 0), um = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), lote = new THREE.Matrix4(), M = new THREE.Matrix4()
  const sitios = new Map(lotes.map((l, i) => [l.id, { l, i, alto: 1 }]))
  // `alto` is the height of the whole site, 1 standing; near nothing it is gone.
  function assentar({ l, i }, alto) {
    lote.compose(p.set(l.x, 0, l.z), q.setFromAxisAngle(Y, l.giro), s.set(1, alto, 1))
    if (!alto) lote.makeScale(0, 0, 0)
    const cantos = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [(a * l.L) / 2, (b * l.D) / 2])
    cantos.forEach(([x, z], k) => {
      const [a, b] = cantos[(k + 1) % 4], em = i * 4 + k
      postes.setMatrixAt(em, M.makeTranslation(x, 0.31, z).premultiply(lote))
      pontas.setMatrixAt(em, M.makeTranslation(x, 0.58, z).premultiply(lote))
      cordas.setMatrixAt(em, M.compose(p.set((x + a) / 2, 0.42, (z + b) / 2), q.setFromAxisAngle(Y, -Math.atan2(b - z, a - x)), um.set(Math.hypot(a - x, b - z), 1, 1)).premultiply(lote))
    })
    const alguma = [...sitios.values()].some((x) => x.alto)
    for (const m of [postes, pontas, cordas]) { m.instanceMatrix.needsUpdate = true; m.visible = alguma }
  }
  for (const sitio of sitios.values()) assentar(sitio, 1)
  return {
    grupo,
    // Sinks the site of building `id` into the ground.
    baixar(id, alto) {
      const sitio = sitios.get(id)
      if (!sitio || !sitio.alto) return
      sitio.alto = alto > 0.02 ? alto : 0
      assentar(sitio, sitio.alto)
    },
    liberar() { for (const m of [postes, pontas, cordas]) { m.geometry.dispose(); m.material.dispose(); m.dispose() } },
  }
}
