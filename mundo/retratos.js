// Portraits of buildings, for the far view. The camera has no perspective, so a picture of the finished building taken from its angle
// is the building, every tile of it, for two triangles. A second picture keeps how near each point was, so trees still pass in front of and behind it.
import * as THREE from 'three'
import { dividir } from './soltar.js'
import { ELEVACAO } from '../cena/luz.js'
import { luzesDoDia, amaciar } from '../cena/dia.js'
import { RUIDO } from '../cena/glsl.js'
import { AR } from './ar.js'
import { DO_RETRATO } from './floreiras.js'

const RECUO = 60, PERTO = 1, FUNDO = 140, FINO = 2, MAX = 1024
const CE = Math.cos(ELEVACAO).toFixed(5), SE = Math.sin(ELEVACAO).toFixed(5)
export function criarRetratos(renderer, uni, { pequeno, semAr }) {
  const NITIDEZ = pequeno ? 10 : 14, W = pequeno ? 2048 : 4096, H = pequeno ? 1536 : 2048, LADO = pequeno ? 512 : 768 // pixels per metre, the album, the size of the plate
  const album = new THREE.WebGLRenderTarget(W, H, { count: 2, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true })
  album.textures[0].colorSpace = THREE.SRGBColorSpace // darks need the steps
  const chapa = new THREE.WebGLRenderTarget(LADO, LADO, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(LADO, LADO, THREE.UnsignedIntType) })
  chapa.texture.colorSpace = THREE.SRGBColorSpace

  // --- the studio: the same light as the world, and a small box of shadows for one building ---
  const estudio = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, PERTO, FUNDO), luzes = luzesDoDia(), { sol } = luzes
  cam.layers.enable(DO_RETRATO)
  sol.castShadow = true; sol.shadow.mapSize.setScalar(1024); sol.shadow.camera.near = 1; sol.shadow.camera.far = 120; sol.shadow.normalBias = 0.03; sol.shadow.bias = -0.0003
  estudio.add(...luzes.todas)
  // Four samples of the plate become one point of the album.
  const revelar = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { uCor: { value: chapa.texture }, uFundura: { value: chapa.depthTexture }, uCanto: { value: new THREE.Vector2() }, uG: { value: 1 } },
    vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform highp sampler2D uCor, uFundura; uniform vec2 uCanto; uniform float uG; layout(location = 0) out vec4 cor; layout(location = 1) out vec4 fundura;
      void main() { ivec2 o = ivec2(floor(gl_FragCoord.xy - uCanto)) * ${FINO}; vec3 c = vec3(0.0); float a = 0.0, d = 0.0;
        for (int j = 0; j < ${FINO}; j++) for (int i = 0; i < ${FINO}; i++) { ivec2 q = o + ivec2(i, j); float z = texelFetch(uFundura, q, 0).r; if (z >= 1.0) continue; c += texelFetch(uCor, q, 0).rgb; a += 1.0; d += clamp((${RECUO.toFixed(1)} - ${PERTO.toFixed(1)} - z * ${(FUNDO - PERTO).toFixed(1)}) / uG * 0.5 + 0.5, 0.0, 1.0); }
        cor = vec4(c, a) / ${(FINO * FINO).toFixed(1)}; fundura = vec4(d, 0.0, 0.0, a) / ${(FINO * FINO).toFixed(1)}; }`,
  })
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), revelar), mesa = new THREE.Scene(), olho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  folha.frustumCulled = false; mesa.add(folha)

  // --- where each portrait goes: shelves of equal height ---
  let prateleiras = [], livres = [], topo = 0, vez = 0, arrumado = true, passo = '' // `passo`: which light the portraits are taken in now
  const ALTOS = [64, 96, 128, 160, 192, 256, 320, 416]
  const vaga = (w, h) => {
    let m = -1
    livres.forEach((l, i) => { if (l.w >= w && l.h >= h && l.w * l.h < w * h * 1.7 && (m < 0 || l.w * l.h < livres[m].w * livres[m].h)) m = i })
    if (m >= 0) return livres.splice(m, 1)[0]
    let p = prateleiras.filter((q) => q.h >= h && q.h <= h * 1.5 && q.x + w <= W).sort((a, b) => a.h - b.h)[0]
    if (!p) { if (topo + h > H) return null; p = { y: topo, h, x: 0 }; topo += h; prateleiras.push(p) }
    p.x += w
    return { x: p.x - w, y: p.y, w, h: p.h, vez }
  }
  const devolver = (o) => { if (!o.retrato) return; if (o.retrato.lugar.vez === vez) { livres.push(o.retrato.lugar); arrumado = false } o.retrato = null }
  // Room the building takes in a picture, the same from every side. What turns is drawn live, so it is left out.
  function medir(o) {
    let R = 0, a = Infinity, b = -Infinity; const c = Math.cos(ELEVACAO), s = Math.sin(ELEVACAO)
    for (const m of o.malha.fixas) { const p = m.geometry.attributes.position.array, e = m.scale.x; for (let i = 0; i < p.length; i += 4) { const r = Math.hypot(p[i], p[i + 2]) * e, h = p[i + 1] * e * c; if (r > R) R = r; if (h - r * s < a) a = h - r * s; if (h + r * s > b) b = h + r * s } }
    return { R: R + 0.4, a: a - 0.4, b: b + 0.4 }
  }
  function fotografar(o, giro, ultima) {
    const { R, a, b } = (o.medida ??= medir(o)), w = Math.min(LADO / FINO, Math.ceil(2 * R * NITIDEZ)), h = Math.min(LADO / FINO, Math.ceil((b - a) * NITIDEZ)), q = (v) => Math.ceil((v + 4) / 32) * 32
    if (o.retrato && o.retrato.lugar.vez !== vez) o.retrato = null
    if (!o.retrato) { const lugar = vaga(q(w), ALTOS.find((v) => v >= h + 4) ?? q(h)); if (!lugar) return false; o.retrato = { lugar, giro: null, nasce: performance.now() } }
    const { lugar } = o.retrato, G = (R + b - a) * 0.9, { grupo } = o.malha, pai = grupo.parent, c = grupo.position
    const antes = renderer.getRenderTarget(), fundo = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(), auto = renderer.autoClear
    cam.left = -R; cam.right = R; cam.bottom = a; cam.top = b; cam.updateProjectionMatrix()
    cam.position.set(Math.sin(giro) * Math.cos(ELEVACAO), Math.sin(ELEVACAO), Math.cos(giro) * Math.cos(ELEVACAO)).multiplyScalar(RECUO).add(c); cam.lookAt(c)
    luzes.vestir(); luzes.lugar(c, 60)
    const s = sol.shadow.camera, S = R + 4; s.left = s.bottom = -S; s.right = s.top = S; s.updateProjectionMatrix(); amaciar(sol)
    const visivel = grupo.visible; grupo.visible = true; o.malha.modo('retrato'); estudio.add(grupo)
    const pixel = uni.uPixel.value; uni.uPixel.value = 1 / (NITIDEZ * FINO)
    renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.shadowMap.needsUpdate = true
    chapa.viewport.set(0, 0, w * FINO, h * FINO); chapa.scissor.copy(chapa.viewport); chapa.scissorTest = true
    semAr(() => { renderer.setRenderTarget(chapa); renderer.render(estudio, cam) })
    uni.uPixel.value = pixel
    pai?.add(grupo); grupo.visible = visivel
    // Into the album, clearing the whole place first so nothing of an older portrait is left at the edge.
    renderer.autoClear = false
    album.viewport.set(lugar.x, lugar.y, lugar.w, lugar.h); album.scissor.copy(album.viewport); album.scissorTest = true
    for (const t of album.textures) t.generateMipmaps = false
    renderer.setRenderTarget(album); renderer.clear()
    album.viewport.set(lugar.x + 2, lugar.y + 2, w, h); album.scissor.copy(album.viewport)
    for (const t of album.textures) t.generateMipmaps = ultima
    revelar.uniforms.uCanto.value.set(lugar.x + 2, lugar.y + 2); revelar.uniforms.uG.value = G
    renderer.setRenderTarget(album); renderer.render(mesa, olho)
    renderer.autoClear = auto; renderer.setRenderTarget(antes); renderer.setClearColor(fundo, alfa)
    Object.assign(o.retrato, { giro, luz: passo, uv: [(lugar.x + 2) / W, (lugar.y + 2) / H, w / W, h / H], forma: [R, a, b, G] })
    return true
  }

  // --- the portraits standing in the world ---
  const mat = new THREE.ShadowMaterial({ transparent: false, side: THREE.DoubleSide, alphaToCoverage: true })
  Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
  const proprios = { uAlbum: { value: album.textures[0] }, uFunduras: { value: album.textures[1] }, uCorte: { value: new THREE.Vector2(1, 1500) } }
  mat.customProgramCacheKey = () => 'mundo-retratos'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, proprios)
    s.vertexShader = 'attribute vec4 lugar, pagina, forma; varying vec2 vUvR; varying vec3 vCentro; varying vec2 vDoCentro; varying float vG, vZ, vChega;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec3 transformed = lugar.xyz; vUvR = pagina.xy + position.xy * pagina.zw; vG = forma.w; vChega = lugar.w; vCentro = (modelMatrix * vec4(lugar.xyz, 1.0)).xyz;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vDoCentro = vec2((position.x * 2.0 - 1.0) * forma.x, mix(forma.y, forma.z, position.y)); mvPosition.xy += vDoCentro; vZ = mvPosition.z; gl_Position = projectionMatrix * mvPosition;')
    s.fragmentShader = 'uniform sampler2D uAlbum, uFunduras; uniform vec2 uCorte; varying vec2 vUvR; varying vec3 vCentro; varying vec2 vDoCentro; varying float vG, vZ, vChega;\n' + RUIDO + AR + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      vec4 t = texture2D(uAlbum, vUvR, -0.5); float a = clamp((t.a - 0.45) / max(fwidth(t.a), 0.10) + 0.5, 0.0, 1.0); if (a < 0.1 || t.a < 0.04) discard;
      // Comes in point by point over the sketch it replaces.
      if (vChega < 1.0 && sorte(vec3(floor(gl_FragCoord.xy), 3.0)) > vChega) discard;
      vec4 d = texture2D(uFunduras, vUvR, -0.5); float funda = (d.r / max(d.a, 0.04) * 2.0 - 1.0) * vG, z = vZ + funda + 0.05 + (1.0 - step(1.0, vChega)) * 0.8;
      gl_FragDepth = clamp((-z - uCorte.x) / (uCorte.y - uCorte.x), 0.0, 1.0);
      vec3 c = t.rgb / t.a; c *= mix(vec3(0.50, 0.56, 0.64), vec3(1.0), nuvem(vCentro.xz));
      // Where in the world this point of the picture is: its height decides how much of the mist lies over it.
      vec2 frente = vec2(funda * ${CE} - vDoCentro.y * ${SE}, vDoCentro.x);
      gl_FragColor = vec4(comAr(c, vCentro + vec3(uMira.z * frente.x + uMira.w * frente.y, vDoCentro.y * ${CE} + funda * ${SE}, uMira.w * frente.x - uMira.z * frente.y)), a);`)
  }
  const g = new THREE.InstancedBufferGeometry(), quadro = dividir(new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)), dados = ['lugar', 'pagina', 'forma'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a })
  g.setAttribute('position', quadro); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0
  const malha = new THREE.Mesh(g, mat)
  malha.frustumCulled = false; malha.visible = false
  return {
    malha, album, devolver,
    // Takes at most `quantos` new portraits. A full album starts again with what is in sight; what does not fit even then stays a building.
    tirar(lista, giro, quantos, todas) {
      const leva = lista.slice(0, quantos)
      for (const [i, o] of leva.entries()) {
        if (fotografar(o, giro, i === leva.length - 1 || topo > H * 0.8)) continue
        if (arrumado && ![...todas].some((q) => !q.vista && q.retrato?.lugar.vez === vez)) { o.semVaga = vez; continue }
        vez++; prateleiras = []; livres = []; topo = 0; arrumado = true
        return
      }
    },
    // As the light changes the portraits are taken again, a few at a time: until its turn comes an older one stands.
    iluminar(p) { passo = p },
    velho: (o) => o.retrato?.luz !== passo,
    cabe: (o) => o.semVaga !== vez,
    valido: (o, giro) => !!o.retrato?.uv && o.retrato.lugar.vez === vez && Math.abs(o.retrato.giro - giro) < 1e-4,
    // `chega(o)`: how much of the portrait is already there, from 0 to 1.
    mostrar(lista, centro, chega, corte) {
      malha.visible = lista.length > 0
      if (!lista.length) return
      const n = Math.min(MAX, lista.length), [l, p, f] = dados
      malha.position.set(Math.round(centro.x), 0, Math.round(centro.z)); proprios.uCorte.value.set(...corte)
      for (let i = 0; i < n; i++) { const o = lista[i], r = o.retrato; l.setXYZW(i, o.x - malha.position.x, o.y, o.z - malha.position.z, chega(o)); p.array.set(r.uv, i * 4); f.array.set(r.forma, i * 4) }
      for (const a of dados) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true }
      g.instanceCount = n
    },
  }
}
