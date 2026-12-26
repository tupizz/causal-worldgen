// Where things meet the ground: a small map of how much of the sky each point of the land in view still sees, drawn from above.
// Buildings bring theirs already worked out (`mundo/rente.js`); trunks, bushes, rocks, heaps and feet are soft round marks.
// The ground reads it once and takes it from the light of the sky alone: whatever the sun reaches stays as bright as it was.
import * as THREE from 'three'

export const CONTATO = /* glsl */ `
  uniform sampler2D uContato; uniform vec4 uAreaContato; // corner of the map, one over its size, how much of it shows
  float contato(vec2 p) { return uAreaContato.w <= 0.0 ? 1.0 : mix(1.0, textureLod(uContato, (p - uAreaContato.xy) * uAreaContato.z, 0.0).r, uAreaContato.w); }
`
const QUADRO = { pos: [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], idx: [0, 2, 1, 0, 3, 2], esfera: new THREE.Sphere(new THREE.Vector3(), Math.SQRT2) }
const instancias = (attrs) => {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(QUADRO.pos, 3)); g.setIndex(QUADRO.idx); g.boundingSphere = QUADRO.esfera
  for (const [nome, dados, n] of attrs) { const a = new THREE.InstancedBufferAttribute(dados, n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nome, a) }
  return g
}
// How wide a mark each thing that grows or lies on the land leaves at its foot, for a plant of size one, and how dark it is.
export const PE = { carvalho: [0.75, 0.6], bordo: [0.6, 0.6], betula: [0.42, 0.55], salgueiro: [0.7, 0.6], pinheiro: [0.6, 0.6], cipreste: [0.55, 0.6], macieira: [0.42, 0.55], rochedo: [1.35, 0.75], moita: [0.62, 0.7], roseira: [0.5, 0.6], samambaia: [0.42, 0.45], junco: [0.3, 0.4], toco: [0.42, 0.65], ovelha: [0.5, 0.55], girassol: [0.16, 0.4], tomateiro: [0.26, 0.45], repolho: [0.24, 0.5], capimAlto: [0.22, 0.35], galho: [0.3, 0.3] }
// Marks laid over one another multiply, in any order.
const material = (vertexShader, fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor })

// `camadas`: how many buildings fit, `celas`: the squares of each one's grid.
export function criarContato(renderer, uni, { pequeno, camadas = 0, celas = 96, marcas = 128 }) {
  const LADO = pequeno ? 512 : 1024, novo = () => new THREE.WebGLRenderTarget(LADO, LADO, { format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  // What stands still is kept apart from who moves: people only cost a copy and their own marks.
  const parado = novo(), inteiro = novo(), area = new THREE.Vector4(0, 0, 1, 0)
  Object.assign(uni, { uContato: { value: parado.texture }, uAreaContato: { value: area } })
  const olho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2), fixas = new THREE.Scene(), moveis = new THREE.Scene(), limpa = new THREE.Color()
  olho.position.set(0, 1, 0); olho.up.set(0, 0, 1); olho.lookAt(0, 0, 0)
  fixas.matrixWorldAutoUpdate = moveis.matrixWorldAutoUpdate = false
  // Straight to the corners of the map, so the ground finds a point by one subtraction and one product.
  const uArea = { value: area }, NO_MAPA = 'uniform vec4 uAreaContato; vec4 noMapa(vec2 p) { return vec4((p - uAreaContato.xy) * uAreaContato.z * 2.0 - 1.0, 0.0, 1.0); }'
  const matMarca = material(`${NO_MAPA} attribute vec4 marca; varying vec3 vM; void main() { vM = vec3(position.xz, marca.w); gl_Position = noMapa(marca.xy + position.xz * marca.z); }`,
    'varying vec3 vM; void main() { float d = dot(vM.xy, vM.xy); if (d >= 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(1.0 - vM.z * k * k); }', { uAreaContato: uArea })
  const malha = (g, mat, onde) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; onde.add(m); return m }

  // --- buildings: one picture each in a stack of them ---
  let atlas = null, casas = null, vagas = [], sujo = true
  if (camadas) {
    atlas = new THREE.DataArrayTexture(new Uint8Array(celas * celas * camadas), celas, celas, camadas)
    atlas.format = THREE.RedFormat; atlas.minFilter = atlas.magFilter = THREE.LinearFilter; atlas.unpackAlignment = 1; atlas.needsUpdate = true
    vagas = Array.from({ length: camadas }, (_, i) => camadas - 1 - i)
    casas = malha(instancias([['lugar', new Float32Array(camadas * 4), 4], ['medida', new Float32Array(camadas * 4), 4]]), material(
      `${NO_MAPA} attribute vec4 lugar, medida; varying vec3 vUvw; varying float vForca; void main() { vec2 q = position.xz * medida.xy; vUvw = vec3(position.xz * 0.5 + 0.5, medida.z); vForca = medida.w; gl_Position = noMapa(lugar.xy + vec2(q.x * lugar.z + q.y * lugar.w, q.y * lugar.z - q.x * lugar.w)); }`,
      'precision highp sampler2DArray; uniform sampler2DArray uRente; varying vec3 vUvw; varying float vForca; void main() { gl_FragColor = vec4(mix(1.0, texture(uRente, vUvw).r, vForca)); }', { uAreaContato: uArea, uRente: { value: atlas } }), fixas)
    casas.geometry.instanceCount = 0
  }
  // Who moves is laid over a copy of what stands still in one single draw, because to the processor a second one costs as much as the
  // first: instance 0 is that copy, as wide as the map, and the marks come after it.
  const gente = malha(instancias([['marca', new Float32Array((marcas + 1) * 4), 4]]), material(
    `${NO_MAPA} attribute vec4 marca; varying vec3 vM; void main() { vM = vec3(position.xz, marca.w); gl_Position = marca.w < 0.0 ? vec4(position.xz, 0.0, 1.0) : noMapa(marca.xy + position.xz * marca.z); }`,
    'uniform sampler2D uMapa; varying vec3 vM; void main() { if (vM.z < 0.0) { gl_FragColor = texelFetch(uMapa, ivec2(gl_FragCoord.xy), 0); return; } float d = dot(vM.xy, vM.xy); if (d >= 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(1.0 - vM.z * k * k); }', { uAreaContato: uArea, uMapa: { value: parado.texture } }), moveis), quem = gente.geometry.attributes.marca
  quem.setXYZW(0, 0, 0, 0, -1)
  let assinatura = '', comGente = false
  const pintar = (cena, alvo) => {
    const antes = renderer.getRenderTarget(), alfa = renderer.getClearAlpha(), auto = renderer.autoClear, sombra = renderer.shadowMap.needsUpdate
    renderer.getClearColor(limpa); renderer.setClearColor(0xffffff, 1); renderer.autoClear = true; renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(alvo); renderer.render(cena, olho)
    renderer.setRenderTarget(antes); renderer.setClearColor(limpa, alfa); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = sombra
  }
  return {
    compilar() {
      renderer.compile(moveis, olho)
      renderer.compile(new THREE.Mesh(new THREE.BufferGeometry(), matMarca), olho)
    },
    LADO, alvo: parado, sujar() { sujo = true },
    // The room of a building in the stack, or -1 when there is none left: it then keeps the plain shade of its plot.
    guardar({ luz, mx, mz }) { const c = vagas.pop() ?? -1; if (c < 0) return null; atlas.image.data.set(luz, c * celas * celas); atlas.addLayerUpdate(c); atlas.needsUpdate = true; return { c, mx, mz } },
    devolver(r) { if (r) vagas.push(r.c) },
    // `lista`: { rente, x, z, giro, forca } of every building in sight. Paints again only when something in it changed.
    casas(lista) {
      const nova = lista.map((o) => `${o.rente.c}:${o.forca.toFixed(2)}:${o.x.toFixed(1)}`).join()
      if (nova === assinatura) return
      assinatura = nova; sujo = true
      const { lugar, medida } = casas.geometry.attributes, n = Math.min(lista.length, camadas)
      for (let i = 0; i < n; i++) { const o = lista[i]; lugar.setXYZW(i, o.x, o.z, Math.cos(o.giro), Math.sin(o.giro)); medida.setXYZW(i, o.rente.mx, o.rente.mz, o.rente.c, o.forca) }
      casas.geometry.instanceCount = n; lugar.needsUpdate = medida.needsUpdate = true
    },
    // Marks that stay where they are: four numbers each, x, z, radius and strength.
    marcas(dados) { const m = malha(instancias([['marca', dados, 4]]), matMarca, fixas); m.geometry.instanceCount = dados.length / 4; sujo = true; return m },
    tirar(m) { fixas.remove(m); m.geometry.dispose(); sujo = true },
    // Before the picture of the world. The map covers a square of `lado` metres around (x, z), moved by whole points of its own so
    // it does not crawl. `forca` 0 turns it off. `pes` holds four numbers for each mark of who moves, `n` of them; `mexeu` says they moved.
    preparar(x, z, lado, forca, pes = null, n = 0, mexeu = true) {
      area.w = forca
      if (forca <= 0) return
      const passo = lado / 32, ax = Math.round(x / passo) * passo - lado / 2, az = Math.round(z / passo) * passo - lado / 2, mudou = ax !== area.x || az !== area.y || area.z !== 1 / lado
      if (mudou || sujo) { area.set(ax, az, 1 / lado, forca); pintar(fixas, parado); comGente = false }
      const tem = n > 0
      if (tem && (mexeu || mudou || sujo || !comGente)) { const k = Math.min(n, marcas); quem.array.set(pes.subarray(0, k * 4), 4); quem.clearUpdateRanges(); quem.addUpdateRange(0, (k + 1) * 4); quem.needsUpdate = true; gente.geometry.instanceCount = k + 1; pintar(moveis, inteiro) }
      comGente = tem; sujo = false
      uni.uContato.value = (tem ? inteiro : parado).texture
    },
  }
}
// The marks of somebody's feet: one under each, lighter as it lifts, and a wide faint one under the body. Returns how many were written.
export function pisadas(b, saida, n) {
  const pes = b.boneco?.passo.pes, k = b.boneco?.k ?? 1
  if (!pes || (n + 3) * 4 > saida.length || pes[0].x === undefined) return n
  for (const p of pes) { const y = Math.max(0, p.y - Math.min(pes[0].y, pes[1].y)); saida.set([p.x, p.z, 0.21 * k, 0.62 / (1 + y * 14)], n++ * 4) }
  saida.set([(pes[0].x + pes[1].x + b.x) / 3, (pes[0].z + pes[1].z + b.z) / 3, 0.52 * k, 0.34], n++ * 4)
  return n
}
