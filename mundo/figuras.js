// Plants as pictures. The camera has no perspective, so a picture of a model taken from its angle is the model, for the price of two triangles.
// The pictures are taken here, when the page opens, whenever the camera turns and a few at a time as the light changes; a second set, seen from the sun, casts the shadows.
import * as THREE from 'three'
import { dividir } from './soltar.js'
import { FICHAS, fichaDe } from './fichas.js'
import { materiaisDePlanta } from '../cena/plantas-vivas.js'
import { SOL } from '../cena/luz.js'
import { LUZES, LUZ_DA_HORA, luzesDoDia, agora } from '../cena/dia.js'
import { RUIDO } from '../cena/glsl.js'
import { AR } from './ar.js'

export function criarFiguras(renderer, uni, elevacao, { reduz = 1 } = {}) {
  const n = FICHAS.length, dados = new Float32Array(n * 3 * 4), tabela = new THREE.DataTexture(dados, 3, n, THREE.RGBAFormat, THREE.FloatType), malhas = new Array(n).fill(null)
  // --- where each picture goes: rows of equal height ---
  const LARG = 4096 / reduz, lugar = new Array(n)
  let x = 0, y = 0, alto = 0
  for (const i of [...FICHAS.keys()].filter((i) => FICHAS[i].lado).sort((a, b) => FICHAS[b].lado - FICHAS[a].lado)) { const l = FICHAS[i].lado / reduz; if (x + l > LARG) { x = 0; y += alto; alto = 0 } lugar[i] = [x, y, l]; x += l; alto = Math.max(alto, l) }
  const ALT = y + alto
  const alvo = new THREE.WebGLRenderTarget(LARG, ALT, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 2 })
  const alvoSol = new THREE.WebGLRenderTarget(LARG / 2, ALT / 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })

  // --- the studio: one model at a time, in the light of the world ---
  const estudio = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), relogio = { value: 1e6 }, parado = { value: 0 }
  const luzes = luzesDoDia(), origem = new THREE.Vector3()
  estudio.add(...luzes.todas)
  const deEstudio = { ...uni, uRelogio: relogio, uTempo: parado, uFolhas: { value: 1 }, uOlho: { value: new THREE.Vector4() }, uPixel: { value: 0.012 } }, mats = materiaisDePlanta(deEstudio)
  // Ivy lies on walls, so it stays a model.
  const vivos = materiaisDePlanta({ ...deEstudio, uTempo: uni.uTempo, uPixel: uni.uPixel })
  const revelar = mats.folha.onBeforeCompile
  mats.folha.customProgramCacheKey = () => 'mundo-figura'
  // Darks need more steps than light, so the picture keeps the square root. Crowns get deeper towards their inside and foot.
  mats.folha.onBeforeCompile = (s) => { revelar(s); s.vertexShader = s.vertexShader.replace(/worldPosition\.xyz \+= uSol[^;]+;/, ''); s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor = vec4(sqrt(clamp(gl_FragColor.rgb, 0.0, 1.0)), 1.0);') }
  const eixoY = new THREE.Vector3(0, 1, 0)
  function vida() { return new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4) }
  function geometriaDe(m) {
    const g = new THREE.BufferGeometry()
    for (const [k, t, norm] of [['pos', 3], ['nor', 3], ['cor', 4, true], ['vento', 2], ['fol', 3]]) g.setAttribute({ pos: 'position', nor: 'normal' }[k] ?? k, new THREE.BufferAttribute(m[k], t, norm))
    g.setAttribute('aVida', vida())
    g.setIndex(new THREE.BufferAttribute(m.idx, 1))
    return g
  }
  // Room each model takes on the picture, the same from every side.
  const medidas = (contorno, elev) => { let R = 0, a = Infinity, b = -Infinity; const c = Math.cos(elev), s = Math.sin(elev); for (let i = 0; i < contorno.length; i += 2) { const r = contorno[i], h = contorno[i + 1] * c; if (r > R) R = r; if (h - r * s < a) a = h - r * s; if (h + r * s > b) b = h + r * s } const f = 0.03 * (b - a); return [R * 1.05, a - f, b + f] }
  const contornos = []
  function receber(giros, m) {
    const g = geometriaDe(m)
    for (const i of giros) orientar(i, g, m.contorno)
  }
  function orientar(i, g, contorno) {
    const f = FICHAS[i], malha = new THREE.InstancedMesh(g, mats.folha, 1)
    malha.setMatrixAt(0, new THREE.Matrix4().makeRotationAxis(eixoY, f.giro))
    malha.frustumCulled = false
    malhas[i] = malha
    if (!lugar[i]) return
    // Three.js asks for this to put things in order; a model is alone in its picture, so there is no need to go over its corners.
    malha.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1)
    const [u, v, l] = lugar[i], [R, a, b] = medidas(contorno, elevacao), pad = 1
    dados.set([(u + pad) / LARG, (v + pad) / ALT, (l - pad * 2) / LARG, (l - pad * 2) / ALT, R, a, b, 0, 0, 0, 0, 0], i * 12)
    contornos[i] = contorno
  }
  const todas = () => [...lugar.keys()].filter((i) => lugar[i] && malhas[i]), doOlho = (i) => [dados[i * 12 + 4], dados[i * 12 + 5], dados[i * 12 + 6]], doSol = (i) => [dados[i * 12 + 4], dados[i * 12 + 8], dados[i * 12 + 9]]
  // Takes the pictures of `lista` again, each in its own place. `ultima`: the smaller copies of the whole sheet are made after these.
  function fotografar(t, elev, giro, limites, reduzido, lista = todas(), ultima = true) {
    const antes = renderer.getRenderTarget(), cor = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(), auto = renderer.autoClear
    renderer.setClearColor(0x000000, 0)
    renderer.autoClear = false
    luzes.vestir(); luzes.lugar(origem, 40)
    cam.position.set(Math.sin(giro) * Math.cos(elev), Math.sin(elev), Math.cos(giro) * Math.cos(elev)).multiplyScalar(30)
    cam.lookAt(0, 0, 0)
    t.scissorTest = true
    lista.forEach((i, k) => {
      const [u, v, l] = lugar[i], [R, a, b] = limites(i), q = reduzido
      cam.left = -R; cam.right = R; cam.bottom = a; cam.top = b; cam.updateProjectionMatrix()
      t.viewport.set((u + 1) / q, (v + 1) / q, (l - 2) / q, (l - 2) / q); t.scissor.copy(t.viewport)
      t.texture.generateMipmaps = t === alvo && ultima && k === lista.length - 1
      estudio.add(malhas[i])
      renderer.setRenderTarget(t); renderer.clear(); renderer.render(estudio, cam)
      estudio.remove(malhas[i])
    })
    t.scissorTest = false; t.viewport.set(0, 0, t.width, t.height)
    renderer.autoClear = auto; renderer.setRenderTarget(antes); renderer.setClearColor(cor, alfa)
  }

  // --- the pictures standing in the world ---
  const proprios = { uFiguras: { value: alvo.texture }, uFigurasSol: { value: alvoSol.texture }, uTabela: { value: tabela }, uDireita: { value: new THREE.Vector3(1, 0, 0) }, uFrente: { value: new THREE.Vector3(0, 0, 1) }, uCima: { value: 1 / Math.cos(elevacao) }, uLadoSol: { value: new THREE.Vector3(1, 0, 0) }, uCimaSol: { value: 1 } }
  const CRESCE = 'float cresce = clamp((uMata * 1.6 - fract(jeito.z * 3.7) * 0.6), 0.0, 1.0); cresce = cresce * (1.0 + 0.6 * sin(cresce * 3.14159) * (1.0 - cresce)); vec4 t0 = texelFetch(uTabela, ivec2(0, int(jeito.x + 0.5)), 0), t1 = texelFetch(uTabela, ivec2(1, int(jeito.x + 0.5)), 0); float k = onde.w * cresce;'
  const cabeca = 'attribute vec4 onde, jeito; uniform highp sampler2D uTabela; uniform float uTempo, uMata, uCima; varying vec2 vUvF;\n'
  const mat = new THREE.ShadowMaterial({ transparent: false, side: THREE.DoubleSide, alphaToCoverage: true })
  // The soft edge only decides how much of a pixel is covered; it must not make the page itself see-through.
  Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
  mat.customProgramCacheKey = () => 'mundo-figuras'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, LUZES, proprios)
    s.vertexShader = cabeca + 'uniform vec3 uDireita, uFrente, uSol; varying vec3 vTom, vPe; varying float vNuvem;\n' + RUIDO + AR + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `${CRESCE}
        vec2 q = position.xy; float sobe = q.y * q.y, vento = (sin(uTempo * 0.9 + jeito.z) + 0.4 * sin(uTempo * 2.3 + jeito.z * 2.7)) * 0.014 * (t1.z - t1.y) * sobe;
        // Standing upright through the foot of the plant, leaning a little towards the camera so its near leaves are not cut by the ground.
        vec3 transformed = onde.xyz + uDireita * ((q.x * 2.0 - 1.0) * t1.x + vento) * k + vec3(0.0, mix(t1.y, t1.z, q.y) * k * uCima, 0.0) + (uFrente * 0.816 + vec3(0.0, 0.577, 0.0)) * t1.x * 0.7 * k;
        vUvF = t0.xy + q * t0.zw;
        vec2 lugarNoMundo = (modelMatrix * vec4(onde.xyz, 1.0)).xz; float manto = ru(vec3(lugarNoMundo * 0.05, 60.0)) - 0.5;
        vTom = jeito.w * vec3(1.0 + 0.16 * jeito.y + 0.25 * manto, 1.0 + 0.03 * jeito.y, 1.0 - 0.18 * jeito.y - 0.2 * manto) * (1.0 + 0.16 * manto) * mix(mix(0.95, 0.74, step(1.5, t1.z)), 1.05, smoothstep(0.05, 0.6, q.y));
        // No two maples turn on the same day: wine, rust, orange, gold.
        if (jeito.x > ${(fichaDe('bordo', 0) - 0.5).toFixed(1)} && jeito.x < ${(fichaDe('betula', 0) - 0.01).toFixed(2)}) { float dia = fract(jeito.z * 5.3 + jeito.x * 0.37); vTom *= dia < 0.5 ? mix(vec3(0.74, 0.70, 0.95), vec3(0.95, 1.05, 1.0), dia * 2.0) : mix(vec3(0.95, 1.05, 1.0), vec3(1.0, 1.85, 1.25), dia * 2.0 - 1.0); }
        // From afar a forest is one thing: stands of different age and kind, dark between the crowns, light on their tops.
        float l = longe(), dentro = fract(jeito.x) / 0.45; vPe = (modelMatrix * vec4(onde.xyz, 1.0)).xyz; vNuvem = nuvem(vPe.xz); vPe.y += mix(t1.y, t1.z, q.y) * k; // the mist hides the trunk before the crown
        if (l > 0.0 && jeito.x < ${fichaDe('rochedo-granito', 0).toFixed(1)}) {
          float talhao = ru(vec3(lugarNoMundo * 0.0085, 71.0)) * 0.62 + ru(vec3(lugarNoMundo * 0.026, 77.0)) * 0.38 - 0.5;
          vTom *= mix(vec3(1.0), vec3(1.02, 1.10, 0.92) * (1.0 + vec3(1.00, 0.70, 0.15) * talhao) * mix(1.0, mix(0.50, 1.36, smoothstep(0.14, 0.86, q.y)), dentro), l);
        }`)
      .replace('#include <shadowmap_vertex>', 'worldPosition.xyz = (modelMatrix * vec4(onde.xyz + vec3(0.0, mix(t1.y, t1.z, q.y) * k * uCima, 0.0), 1.0)).xyz + uSol * (0.3 + t1.x * 1.25 * k);\n#include <shadowmap_vertex>')
    s.fragmentShader = 'uniform sampler2D uFiguras; varying vec2 vUvF; varying vec3 vTom, vPe; varying float vNuvem;\n' + LUZ_DA_HORA + RUIDO + AR + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      vec4 t = texture2D(uFiguras, vUvF); float a = clamp((t.a - 0.42) / max(fwidth(t.a), 0.08) + 0.5, 0.0, 1.0); if (a < 0.1) discard;
      // Leaves smaller than a pixel only flicker: the colour of a crown is read from a smaller picture, its outline is not.
      float l = longe(); if (l > 0.0) { vec4 m = texture2D(uFiguras, vUvF, 2.0 * l); t = mix(t, m * (t.a / max(m.a, 0.05)), 0.7 * l); }
      vec3 c = t.rgb / t.a; c = c * c * vTom;
      gl_FragColor = vec4(comAr(c * mix(uNaSombra, vec3(1.0), getShadowMask() * vNuvem), vPe), a);`)
  }
  // Match the depth pass for alpha-to-coverage leaves when compiling ahead of the first shadow.
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, alphaTest: 0.5 })
  sombra.customProgramCacheKey = () => 'mundo-figuras-sombra'
  sombra.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, proprios)
    s.vertexShader = cabeca + 'uniform vec3 uLadoSol; uniform float uCimaSol;\n' + s.vertexShader.replace('#include <begin_vertex>', `${CRESCE}
      vec4 t2 = texelFetch(uTabela, ivec2(2, int(jeito.x + 0.5)), 0); vec2 q = position.xy; vUvF = t0.xy + q * t0.zw;
      vec3 transformed = onde.xyz + uLadoSol * (q.x * 2.0 - 1.0) * t1.x * k + vec3(0.0, mix(t2.x, t2.y, q.y) * k * uCimaSol, 0.0);`)
    s.fragmentShader = 'uniform sampler2D uFigurasSol; varying vec2 vUvF;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (texture2D(uFigurasSol, vUvF).a < 0.5) discard;')
  }
  const quadro = { pos: dividir(new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)), idx: dividir(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)) }
  let girado = null
  // --- as the day goes by ---
  // Shadows of trees may stand this far, in radians, from where the sun is, and their colours this much from the light of the moment.
  const DESVIO = 0.03, TOM = 0.025, POR_VEZ = 7
  const daSombra = { rumo: new THREE.Vector3(), fila: [], novo: new THREE.Vector3() }, daCor = { tom: [], rumo: new THREE.Vector3(), fila: [] }
  const tomDe = () => [...agora.luz, ...agora.sombra, agora.solForca, agora.ceuForca * 2]
  const contornar = (s, lista) => {
    const alto = Math.asin(s.y)
    for (const i of lista) { const [, a, b] = medidas(contornos[i], alto); dados[i * 12 + 8] = a; dados[i * 12 + 9] = b }
    tabela.needsUpdate = true
    fotografar(alvoSol, alto, Math.atan2(s.x, s.z), doSol, 2, lista)
  }
  const virarSombra = (s) => { const r = Math.hypot(s.x, s.z); daSombra.rumo.copy(s); proprios.uLadoSol.value.set(s.z / r, 0, -s.x / r); proprios.uCimaSol.value = 1 / r }
  return {
    alvo, alvoSol, vivos, malhas, receber, material: mat, sombra,
    // Every outline of the crowns as the sun sees them, at once.
    prontas() { daSombra.fila = []; contornar(SOL, todas()); virarSombra(SOL); girado = null },
    // Keeps up with the light, a few pictures a frame. True when the shadows of the plants have moved.
    acompanhar(giro, parado) {
      if (!daSombra.fila.length && agora.firme > 0 && daSombra.rumo.angleTo(SOL) > DESVIO) { daSombra.novo.copy(SOL); daSombra.fila = todas() }
      if (daSombra.fila.length) {
        contornar(daSombra.novo, daSombra.fila.splice(0, POR_VEZ))
        if (daSombra.fila.length) return false
        virarSombra(daSombra.novo)
        return true
      }
      if (!parado || girado !== giro) { daCor.fila = []; return false }
      if (!daCor.fila.length) { const t = tomDe(); if (daCor.rumo.angleTo(SOL) > DESVIO * 2 || t.some((v, i) => Math.abs(v - daCor.tom[i]) > TOM)) { daCor.tom = t; daCor.rumo.copy(SOL); daCor.fila = todas() } }
      if (daCor.fila.length) { const l = daCor.fila.splice(0, POR_VEZ); fotografar(alvo, elevacao, giro, doOlho, 1, l, !daCor.fila.length) }
      return false
    },
    // While the camera is still turning, a picture a couple of degrees old passes for the right one; taking them all is dear.
    virar(giro, parado) {
      if (girado !== null && Math.abs(giro - girado) < (parado ? 1e-4 : 0.05)) return
      girado = giro
      proprios.uDireita.value.set(Math.cos(giro), 0, -Math.sin(giro)); proprios.uFrente.value.set(Math.sin(giro), 0, Math.cos(giro))
      daCor.tom = tomDe(); daCor.rumo.copy(SOL); daCor.fila = []
      fotografar(alvo, elevacao, giro, doOlho, 1)
    },
    // `lista`: eight numbers per plant: place, size, picture, tint, phase, brightness.
    malha(lista, { comSombra = true, esfera = null } = {}) {
      const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(lista, 8)
      g.setAttribute('position', quadro.pos); g.setIndex(quadro.idx)
      g.setAttribute('onde', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('jeito', new THREE.InterleavedBufferAttribute(b, 4, 4))
      g.instanceCount = lista.length / 8
      if (esfera) g.boundingSphere = esfera
      const m = new THREE.Mesh(g, mat)
      m.customDepthMaterial = sombra
      m.castShadow = comSombra
      m.receiveShadow = true
      m.frustumCulled = !!esfera
      return m
    },
  }
}
