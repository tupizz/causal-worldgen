// What stands at the water's edge, seen upside down: houses, bridges and trees drawn from the mirrored camera into a small picture.
// The picture is tied to places of the world, not of the screen, so it is kept while the camera only drifts a little.
import * as THREE from 'three'

const FOLGA = 1.25 // the picture is a little wider than the view, so walking does not bare its edges
const APARECE = /^(mundo-figuras|mundo-predio-(?!sombra)|flora(?!-sombra))/

export function criarReflexo(renderer, uni, { pequeno }) {
  const alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(4, 4) })
  const espelho = new THREE.OrthographicCamera(), matriz = new THREE.Matrix4(), inversa = new THREE.Matrix4(), limpo = new THREE.Color(), tam = new THREE.Vector2()
  espelho.userData.espelho = true
  Object.assign(uni, { uReflexo: { value: alvo.texture }, uEspelho: { value: matriz }, uFundoReflexo: { value: alvo.depthTexture }, uAlturaReflexo: { value: new THREE.Vector4() }, uNivel: { value: 0 }, uReflete: { value: 1 }, uOlho3: { value: new THREE.Vector3(0, 0.577, 0.816) } })
  let feito = null, quando = 0, quadros = 0
  // The height of the water in sight: the middle one of a few points of each visible sheet near the centre.
  function nivelEm(folhas, vista, camera) {
    const alturas = [], raio = vista.alt * (1 + camera.aspecto)
    for (const m of folhas) {
      const g = m.geometry, idx = g.index.array, pos = g.attributes.position, nivel = g.attributes.nivel, p = m.parent.position
      for (let k = 0; k < idx.length; k += 97) { const q = idx[k]; if (Math.hypot(p.x + pos.getX(q) * m.scale.x - vista.x, p.z + pos.getZ(q) * m.scale.z - vista.z) < raio) alturas.push(nivel.getX(q)) }
    }
    return alturas.length ? alturas.sort((a, b) => a - b)[alturas.length >> 1] : null
  }
  return {
    // `folhas`: the sheets of water in sight. `sujo`: something of the world changed since the last frame.
    atualizar(cena, camera, vista, folhas, sujo) {
      uni.uOlho3.value.set(Math.sin(vista.giro) * 0.816, 0.577, Math.cos(vista.giro) * 0.816)
      quadros++
      // From far up a reflection is smaller than a point.
      if (!folhas.length || vista.alt > 48 || uni.uReflete.value <= 0) return
      const agora = performance.now(), movido = !feito || Math.hypot(vista.x - feito.x, vista.z - feito.z) > vista.alt * 0.16 || Math.abs(vista.y - feito.y) > 1 || Math.abs(Math.log(vista.alt / feito.alt)) > 0.08
      // While turning, every third frame passes; standing still it is taken again now and then, for what sways and turns.
      const girou = feito && Math.abs(vista.giro - feito.giro) > 0.004
      if (!movido && !sujo && !(girou && quadros % 3 === 0) && agora - quando < 700) return
      const nivel = nivelEm(folhas, vista, camera)
      if (nivel === null) return
      feito = { x: vista.x, y: vista.y, z: vista.z, alt: vista.alt, giro: vista.giro }; quando = agora
      renderer.getDrawingBufferSize(tam).multiplyScalar((pequeno ? 0.28 : 0.4) * FOLGA).floor()
      if (alvo.width !== tam.x || alvo.height !== tam.y) alvo.setSize(tam.x, tam.y)
      const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), frente = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
      espelho.position.copy(camera.position).setY(2 * nivel - camera.position.y)
      espelho.up.set(cima.x, -cima.y, cima.z)
      espelho.lookAt(frente.x, 2 * nivel - frente.y, frente.z)
      Object.assign(espelho, { left: camera.left * FOLGA, right: camera.right * FOLGA, top: camera.top * FOLGA, bottom: camera.bottom * FOLGA, near: camera.near, far: camera.far })
      espelho.updateProjectionMatrix(); espelho.updateMatrixWorld()
      uni.uNivel.value = nivel
      matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(espelho.projectionMatrix).multiply(espelho.matrixWorldInverse)
      // How high above the water stands what each point of the picture shows: the height read back from its depth.
      const v = inversa.copy(matriz).invert().elements
      uni.uAlturaReflexo.value.set(v[1], v[5], v[9], v[13] - nivel)

      const escondidos = [], plantas = []
      cena.traverseVisible((o) => {
        if (!o.isMesh && !o.isPoints && !o.isLine) return
        const m = o.material
        if (!APARECE.test(m.customProgramCacheKey?.() ?? '')) escondidos.push(o)
        else if (m.blending === THREE.CustomBlending && !plantas.includes(m)) plantas.push(m)
      })
      for (const o of escondidos) o.visible = false
      // The cards of the plants keep the page opaque on screen; here their alpha says where there is something to reflect.
      for (const m of plantas) { m.blendSrcAlpha = THREE.OneFactor }
      // Seen from below, faces turn away from the sun: light from all round keeps the colour of stone and tile.
      const ceu = []
      cena.traverse((o) => { if (o.isHemisphereLight) ceu.push([o, o.intensity, o.groundColor.getHex()]) })
      for (const [o] of ceu) { o.intensity *= 2.1; o.groundColor.copy(o.color) }
      const alfa = renderer.getClearAlpha(), fundo = cena.background, sombras = renderer.shadowMap.needsUpdate
      renderer.getClearColor(limpo); cena.background = null; renderer.setClearColor(0x000000, 0); renderer.shadowMap.needsUpdate = false
      renderer.setRenderTarget(alvo); renderer.clear(); renderer.render(cena, espelho); renderer.setRenderTarget(null)
      renderer.setClearColor(limpo, alfa); cena.background = fundo; renderer.shadowMap.needsUpdate = sombras
      for (const m of plantas) m.blendSrcAlpha = THREE.ZeroFactor
      for (const [o, i, c] of ceu) { o.intensity = i; o.groundColor.setHex(c) }
      for (const o of escondidos) o.visible = true
    },
  }
}
