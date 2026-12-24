// The stage behind the pictures of docs/assets: each scene calls the real generators and returns a labelled card, or the frames of a film.
// Built on the fly by `fotos-assets.mjs`; never published.
import * as THREE from 'three'
import { criarSorteio, pedra, tabua, chapa, placa, viga, tora, seguir, torneado, mover, pousar } from '../gerador/base.js'
import { gerarTorre, planejarMuralha, assentar, TORRES, VASO } from '../gerador/torre.js'
import * as obras from '../gerador/obras.js'
import { OFICIOS } from '../gerador/oficios.js'
import { PEDRAS, MADEIRAS, REBOCOS } from '../gerador/materiais.js'
import { montarMalhas, materiais } from '../cena/malhas.js'
import { criarMundoDePecas } from '../cena/materia.js'
import { iluminar, iluminarDia, SOL } from '../cena/luz.js'
import { texturaDeRuido } from '../cena/texturas.js'
import { criarPlantas, materiaisDePlanta } from '../cena/plantas-vivas.js'
import { ESPECIES, modelo, espiado, folha, novoMolde } from '../gerador/flora.js'

const PAPEL = '#ebe8df', TINTA = '#23261f', VERMELHO = '#c0392b', LARGURA = 1600

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap

// --- cameras and cards ---
// An orthographic camera that looks from `giro` around and `eleva` up, framed on the points it is given.
// `chao` is the height of the floor that catches the shadow: the frame makes room for all of it, so no edge of the picture cuts it.
function camera(pontos, w, h, { giro = Math.PI / 4, eleva = 0.6155, folga = 1.08, chao = 0 } = {}) {
  const sombras = chao === null ? [] : pontos.map((p) => { const t = Math.max(0, p[1] - chao) / SOL.y; return [p[0] - SOL.x * t, chao, p[2] - SOL.z * t] })
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  const de = new THREE.Vector3(Math.sin(giro) * Math.cos(eleva), Math.sin(eleva), Math.cos(giro) * Math.cos(eleva))
  c.position.copy(de).multiplyScalar(100)
  c.lookAt(0, 0, 0)
  c.updateMatrixWorld()
  const inversa = c.matrixWorldInverse, v = new THREE.Vector3(), min = [Infinity, Infinity], max = [-Infinity, -Infinity]
  for (const p of [...pontos, ...sombras]) {
    v.set(...p).applyMatrix4(inversa)
    min[0] = Math.min(min[0], v.x); max[0] = Math.max(max[0], v.x)
    min[1] = Math.min(min[1], v.y); max[1] = Math.max(max[1], v.y)
  }
  const meio = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2], alto = (Math.max(max[1] - min[1], ((max[0] - min[0]) * h) / w) * folga) / 2, largo = (alto * w) / h
  Object.assign(c, { left: meio[0] - largo, right: meio[0] + largo, top: meio[1] + alto, bottom: meio[1] - alto })
  c.updateProjectionMatrix()
  return c
}
function folhaEmBranco(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  g.fillStyle = PAPEL
  g.fillRect(0, 0, w, h)
  return [c, g]
}
function escrever(g, texto, x, y, { corpo = 30, cor = TINTA, peso = 600, centro = false } = {}) {
  g.font = `${peso} ${corpo}px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`
  g.fillStyle = cor
  g.textAlign = centro ? 'center' : 'left'
  g.textBaseline = 'alphabetic'
  g.fillText(texto, x, y)
}
function desenhar(g, cena, cam, x, y, w, h) {
  renderer.setSize(w, h, false)
  renderer.setClearColor(0x000000, 0)
  renderer.render(cena, cam)
  g.drawImage(renderer.domElement, x, y, w, h)
}
// A grid of views, each with its label under it. `paineis`: { rotulo, cena, camera(w, h) }.
function cartaz(paineis, { colunas, alto, rotulo = 30 }) {
  const w = Math.floor(LARGURA / colunas), faixa = rotulo * 2, linhas = Math.ceil(paineis.length / colunas)
  const [c, g] = folhaEmBranco(LARGURA, linhas * (alto + faixa))
  paineis.forEach((p, i) => {
    const x = (i % colunas) * w, y = Math.floor(i / colunas) * (alto + faixa)
    desenhar(g, p.cena, p.camera(w, alto), x, y, w, alto)
    if (p.sobre) p.sobre(g, x, y, w, alto)
    escrever(g, p.rotulo, x + w / 2, y + alto + rotulo, { corpo: rotulo, centro: true })
  })
  return { foto: c.toDataURL('image/png') }
}
function filme(quadros, desenho, opcoes) {
  window.quadro = (k) => desenho(k).toDataURL('image/png')
  return { quadros, ...opcoes }
}

// --- scenes made of faces ---
function cenaSimples() {
  const cena = new THREE.Scene()
  iluminarDia(cena, 8)
  return cena
}
function chaoDeSombra(cena, y = 0) {
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x20261a, opacity: 0.22 }))
  chao.position.y = y
  chao.receiveShadow = true
  cena.add(chao)
}
// Flat-shaded solid with the outline of every face, so each cut can be read. `cores[i]` colours face i.
function solido(faces, cores = () => 0xaeb0aa) {
  const pos = [], cor = [], linhas = [], c = new THREE.Color()
  faces.forEach((f, i) => {
    c.set(cores(i))
    for (let k = 1; k < f.length - 1; k++) for (const p of [f[0], f[k], f[k + 1]]) { pos.push(...p); cor.push(c.r, c.g, c.b) }
    f.forEach((p, k) => linhas.push(...p, ...f[(k + 1) % f.length]))
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3))
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }))
  m.castShadow = true
  const bordas = new THREE.BufferGeometry()
  bordas.setAttribute('position', new THREE.Float32BufferAttribute(linhas, 3))
  const grupo = new THREE.Group()
  grupo.add(m, new THREE.LineSegments(bordas, new THREE.LineBasicMaterial({ color: 0x34372f })))
  return grupo
}
const vertices = (faces) => faces.flat()
const pontosDas = (pecas) => pecas.flatMap((p) => (p.flora ? [[p.flora.x, p.flora.y, p.flora.z], [p.flora.x, p.flora.y + 0.6, p.flora.z]] : p.solidos.flat(2)))

// --- pieces with the real materials ---
const uniformes = () => ({ uTempo: { value: 0 }, uRelogio: { value: 100 }, uPixel: { value: 0.01 }, uFolhas: { value: 1 }, uCinza: { value: 0 }, uSol: { value: SOL }, uRuido: { value: texturaDeRuido() }, uOlho: { value: new THREE.Vector4() } })
// The same uniforms the village page sets up, then every piece is laid at once, or one by one for a film.
function vestir(pecas, { alcance = 8, chao = true } = {}) {
  const uni = uniformes()
  const cena = new THREE.Scene()
  iluminarDia(cena, alcance)
  const mundo = criarMundoDePecas(pecas, uni)
  cena.add(mundo.grupo)
  if (chao) chaoDeSombra(cena)
  const tudo = (quando = -10) => { pecas.forEach((_, i) => mundo.nascer(i, quando)); mundo.ocupa.enviar(1, true) }
  // `uPixel` is the size of one pixel in metres: the shader drops the detail smaller than that.
  const olhar = (pontos, w, h, opcoes) => { const c = camera(pontos, w, h, opcoes); uni.uPixel.value = (c.top - c.bottom) / h; return c }
  return { cena, mundo, uni, tudo, olhar }
}
// Loose pieces from a building recipe, placed at the origin, in the order they would be laid.
function obra(semente, paleta, fazer) {
  const pecas = [], s = criarSorteio(semente), o = obras.abrirObra(s, pecas, { x: 0, z: 0, id: 1, paleta })
  fazer(o, s)
  return pecas.sort((a, b) => a.ordem - b.ordem)
}
const TELHADO = { palha: 0xcfae6c, telha: 0xc07a55, ardosia: 0x77838d }
const paletaDe = (nome, extra = {}) => {
  const o = OFICIOS[nome]
  return { pedra: PEDRAS.calcario, reboco: REBOCOS.creme, madeira: MADEIRAS.castanho, ...o.paleta, telhado: o.telhado, corTelhado: TELHADO[o.telhado], musgo: 0.35, ...extra }
}
const CASA = { L: 5.2, D: 3.6, terreo: 2.15, andar: 1.8, inclina: 1.1, empenaPedra: false, chamineEm: -1, portaEm: 0.3, sacada: true }
const casaDe = (nome, semente = 12, medidas = {}) => obra(semente, paletaDe(nome), (o) => obras.casa(o, { ...CASA, oficio: OFICIOS[nome], anexoEm: 1, ...medidas }))

// --- one wall of the tower recipe, alone ---
const PAREDE = { L: 7, D: 4, esp: 0.52, alto: 3.6 }
const linhaDaRuina = (x) => 3.35 - 2.5 * Math.min(1, Math.max(0, x / PAREDE.L + 0.5)) ** 1.4 + 0.22 * Math.sin(x * 3.3) + 0.12 * Math.sin(x * 7.1)
function parede(semente, arruinada) {
  const s = criarSorteio(semente), pecas = []
  const r = {
    id: 'w', cx: 0, cz: -PAREDE.D / 2 + PAREDE.esp / 2, L: PAREDE.L, D: PAREDE.D, esp: PAREDE.esp, y0: 0, maximo: PAREDE.alto, lados: [0], livre: true, arcos: [],
    topo: arruinada ? (x) => linhaDaRuina(x) : () => 99,
    aberturas: [{ lado: 0, u0: -2.3, u1: -1.2, y0: 0, y1: 1.4, arco: true }, { lado: 0, u0: 0.7, u1: 1.5, y0: 1.0, y1: 1.95 }],
  }
  const fiadas = planejarMuralha(s, r)
  // Kept as planned: laying consumes the list's order and nothing else.
  const plano = fiadas.map((f) => f.map((b) => ({ ...b })))
  assentar(s, r, fiadas, (tipo, ordem, solidos, tom, extra) => pecas.push({ tipo, ordem, solidos, tom, musgo: 0.35, ...extra }))
  pecas.sort((a, b) => a.ordem - b.ordem)
  return { pecas, plano, r }
}
function riscoDaRuina(cena) {
  const pontos = Array.from({ length: 141 }, (_, i) => { const x = -PAREDE.L / 2 - 0.2 + (i / 140) * (PAREDE.L + 0.4); return new THREE.Vector3(x, linhaDaRuina(x), 0.4) })
  const linha = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 300, 0.028, 8), new THREE.MeshBasicMaterial({ color: VERMELHO }))
  cena.add(linha)
  return linha
}
const moldura = [[-3.7, 0, 0.3], [3.7, 0, 0.3], [-3.7, 4.0, -0.3], [3.7, 4.0, -0.3]]
const VISTA_DA_PAREDE = { giro: 0.32, eleva: 0.3 }

// --- plants with their real material ---
// `lista`: { sp, v, x, z, giro }. Already grown unless `nascidas` is false.
function canteiro(lista, { alcance = 5, chao = true, nascidas = true } = {}) {
  const uni = uniformes(), cena = new THREE.Scene()
  iluminarDia(cena, alcance)
  const plantas = lista.map((p, i) => ({ i, v: 0, x: 0, y: 0, z: 0, giro: 0, k: 1, ...p })), grupo = criarPlantas(plantas, materiaisDePlanta(uni))
  cena.add(grupo.grupo)
  if (chao) chaoDeSombra(cena)
  if (nascidas) plantas.forEach((p) => grupo.nascer(p.i, -10))
  const olhar = (pontos, w, h, opcoes) => { const c = camera(pontos, w, h, opcoes); uni.uPixel.value = (c.top - c.bottom) / h; return c }
  return { cena, grupo, uni, olhar, plantas }
}
// The corners of the box a model fills, to frame it.
const caixaDe = (sp, v = 0, x = 0, z = 0) => { const m = modelo(sp, v); return [-1, 1].flatMap((i) => [-1, 1].flatMap((k) => [[x + i * m.raio * 0.8, 0, z + k * m.raio * 0.8], [x + i * m.raio * 0.8, m.alto, z + k * m.raio * 0.8]])) }
const VISTA_DA_PLANTA = { giro: 0.5, eleva: 0.22, folga: 1.06 }
const linhas = (pontos, cor) => new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pontos.flat(2), 3)), new THREE.LineBasicMaterial({ color: cor }))
const bolas = (pontos, cor, tamanho) => new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pontos.flat(), 3)), new THREE.PointsMaterial({ color: cor, size: tamanho, sizeAttenuation: false }))

window.cenas = {
  // The oak of the village, stopped along the way: the points, the skeleton, the wood, the leaves.
  'tree-steps'() {
    modelo('carvalho', 0)
    const { nos, alvos, o } = espiado.ultima
    const vista = (w, h) => camera(caixaDe('carvalho'), w, h, VISTA_DA_PLANTA)
    const esqueleto = (quantos, rotulo) => {
      const cena = cenaSimples(), parte = nos.slice(0, quantos)
      const faltam = alvos.filter((a) => !parte.some((n) => Math.hypot(n.p[0] - a[0], n.p[1] - a[1], n.p[2] - a[2]) < o.corte))
      cena.add(linhas(parte.filter((n) => n.pai >= 0).map((n) => [nos[n.pai].p, n.p]), 0x4a3a28), bolas(faltam, 0xc0392b, 3))
      return { rotulo, cena, camera: vista }
    }
    const madeira = canteiro([{ sp: 'carvalho' }])
    madeira.grupo.folhagem(0)
    const inteiro = canteiro([{ sp: 'carvalho' }])
    const legendado = (m, rotulo) => ({ rotulo, cena: m.cena, camera: (w, h) => m.olhar(caixaDe('carvalho'), w, h, VISTA_DA_PLANTA) })
    return cartaz([
      esqueleto(o.tronco.length, `1. a trunk and ${alvos.length} points in the crown`),
      esqueleto(Math.round(nos.length * 0.3), '2. branches grow towards the points'),
      esqueleto(Math.round(nos.length * 0.65), '3. a point reached is taken away'),
      esqueleto(nos.length, `4. the skeleton: ${nos.length} joints`),
      legendado(madeira, '5. thickness from what each branch carries'),
      legendado(inteiro, '6. leaves on the thin ends'),
    ], { colunas: 3, alto: 420, rotulo: 26 })
  },

  // The models a village actually has of three trees: one recipe, one seed each.
  'tree-seeds'() {
    return cartaz([['carvalho', 'oak'], ['betula', 'birch'], ['macieira', 'apple tree']].flatMap(([sp, nome]) => [0, 1, 2].map((v) => {
      const m = canteiro([{ sp, v }])
      return { rotulo: `${nome}, seed ${v + 1}`, cena: m.cena, camera: (w, h) => m.olhar(caixaDe(sp, 0), w, h, VISTA_DA_PLANTA) }
    })), { colunas: 3, alto: 420, rotulo: 24 })
  },

  'all-plants'() {
    const nomes = { carvalho: 'oak', macieira: 'apple', betula: 'birch', bordo: 'maple', salgueiro: 'willow', pinheiro: 'pine', cipreste: 'cypress', moita: 'bush', roseira: 'rose bush', samambaia: 'fern', capim: 'grass', capimAlto: 'tall grass', junco: 'reeds', ninfeia: 'water lily', margarida: 'daisy', papoula: 'poppy', lavanda: 'lavender', dente: 'dandelion', centaurea: 'cornflower', seixos: 'pebbles', cogumelo: 'mushrooms', trevo: 'clover', toco: 'stump', galho: 'fallen branch', girassol: 'sunflower', hera: 'ivy', repolho: 'cabbage', trigo: 'wheat', tomateiro: 'tomato' }
    const especies = Object.keys(ESPECIES)
    return cartaz(especies.map((sp) => {
      const m = canteiro([{ sp }], { alcance: 4 }), baixa = modelo(sp, 0).alto < 0.2
      return { rotulo: nomes[sp] ?? sp, cena: m.cena, camera: (w, h) => m.olhar(caixaDe(sp), w, h, { ...VISTA_DA_PLANTA, eleva: baixa ? 0.75 : 0.22, folga: 1.12 }) }
    }), { colunas: 6, alto: 240, rotulo: 22 })
  },

  // One leaf as `folha` makes it: five points, four triangles.
  'leaf-fold'() {
    const m = novoMolde()
    folha(criarSorteio(3), m, { de: [0, 0, 0], dir: [1, 0, 0], cima: [0, 1, 0], comp: 1, larg: 0.3, n: [0, 1, 0], cor: [0x8a, 0xa8, 0x5a] })
    const p = (i) => m.pos.slice(i * 3, i * 3 + 3), idx = m.folhas[0]
    const faces = Array.from({ length: idx.length / 3 }, (_, k) => [p(idx[k * 3]), p(idx[k * 3 + 1]), p(idx[k * 3 + 2])])
    return cartaz([
      ['from above: five points, four triangles', { giro: 0, eleva: 1.5707 }],
      ['from the tip: folded along the midrib', { giro: Math.PI / 2, eleva: 0.12 }],
      ['from the side: the tip droops', { giro: 0, eleva: 0.04 }],
    ].map(([rotulo, v]) => {
      const cena = cenaSimples()
      cena.add(solido(faces, () => 0x8aa85a), bolas(Array.from({ length: m.pos.length / 3 }, (_, i) => p(i)), 0xc0392b, 9))
      return { rotulo, cena, camera: (w, h) => camera(faces.flat(), w, h, { ...v, folga: 1.3, chao: null }) }
    }), { colunas: 3, alto: 240, rotulo: 24 })
  },

  // The leaves of one oak in plain clay, without colour or shadow, so only the direction of the light differs.
  'crown-light'() {
    const m = modelo('carvalho', 0)
    const painel = (rotulo, pelaCopa) => {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(m.pos, 3))
      geo.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3))
      geo.setIndex(new THREE.BufferAttribute(m.idx.slice(m.tronco), 1))
      const barro = new THREE.MeshLambertMaterial({ color: 0xa9b98c, side: THREE.DoubleSide, flatShading: !pelaCopa })
      // What `plantas-vivas.js` does: the normal stored with the leaf is used whichever side is seen.
      if (pelaCopa) barro.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
      barro.customProgramCacheKey = () => `barro-${pelaCopa}`
      const cena = cenaSimples()
      cena.add(new THREE.Mesh(geo, barro))
      return { rotulo, cena, camera: (w, h) => camera(caixaDe('carvalho').filter((p) => p[1] > 0).concat([[0, 1.3, 0]]), w, h, { ...VISTA_DA_PLANTA, chao: null }) }
    }
    return cartaz([painel('lit by the angle of each leaf', false), painel('lit by the shape of the crown', true)], { colunas: 2, alto: 620 })
  },

  // Blades for grass, reeds and wheat, and ivy on a wall.
  'blades-and-ivy'() {
    const paineis = [['capimAlto', 'blades: tall grass'], ['junco', 'blades and tubes: reeds'], ['trigo', 'wheat']].map(([sp, rotulo]) => {
      const m = canteiro([{ sp }])
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(caixaDe(sp), w, h, { ...VISTA_DA_PLANTA, eleva: 0.3 }) }
    })
    const muro = parede(75, true), v = vestir(muro.pecas)
    v.tudo()
    const heras = [[-2.7, 0, 1.2], [-0.55, 1, 1.0], [2.4, 2, 0.85]].map(([x, va, k], i) => ({ i, sp: 'hera', v: va, x, y: 0, z: 0.28, giro: 0, k }))
    const hera = criarPlantas(heras, materiaisDePlanta(v.uni))
    heras.forEach((h) => hera.nascer(h.i, -10))
    v.cena.add(hera.grupo)
    paineis.push({ rotulo: 'ivy: stems that wander up a wall', cena: v.cena, camera: (w, h) => v.olhar([...moldura, [-4, 0, 0.3]], w, h, { giro: 0.22, eleva: 0.2 }) })
    return cartaz(paineis, { colunas: 2, alto: 420, rotulo: 26 })
  },

  // Born one after the other, then left in the wind.
  'plants-wind'() {
    const lista = [{ sp: 'salgueiro', x: -2.7 }, { sp: 'betula', x: 0.3, z: -0.6 }, { sp: 'junco', x: 2.0, z: 0.6 }, { sp: 'capimAlto', x: 2.9, z: 0.9 }, { sp: 'papoula', x: 1.1, z: 1.0 }]
    const m = canteiro(lista, { nascidas: false }), w = 480, h = 320, [c, g] = folhaEmBranco(w, h)
    const pontos = lista.flatMap((p) => caixaDe(p.sp, 0, p.x, p.z ?? 0))
    return filme(30, (k) => {
      g.fillStyle = PAPEL
      g.fillRect(0, 0, w, h)
      const agora = k / 10
      lista.forEach((_, i) => { if (k === i * 3) m.grupo.nascer(i, agora) })
      m.uni.uRelogio.value = agora + 0.05
      m.uni.uTempo.value = agora
      desenhar(g, m.cena, m.olhar(pontos, w, h, { giro: 0.12, eleva: 0.16, folga: 1.04 }), 0, 0, w, h)
      return c
    }, { fps: 10, pausa: 0, cores: 48 })
  },

  // A box, then the same seed run with one more family of cuts each time.
  'stone-steps'() {
    const medidas = [1.2, 0.7, 0.75], usadas = { gasto: 0.075, lascas: 3, tamanhoLasca: 0.55, torto: 0.1 }
    const caixa = pedra(criarSorteio(21), ...medidas, { gasto: 0, lascas: 0, torto: 0, bordas: false })
    const passos = [
      ['1. a box', caixa],
      ['2. six crooked cuts', pedra(criarSorteio(21), ...medidas, { ...usadas, lascas: 0, bordas: false })],
      ['3. twelve worn edges', pedra(criarSorteio(21), ...medidas, { ...usadas, lascas: 0 })],
      ['4. a few chips', pedra(criarSorteio(21), ...medidas, usadas)],
    ]
    // Newell's sum, so three corners in a line do not fool it.
    const normal = (f) => f.reduce((n, a, k) => { const b = f[(k + 1) % f.length]; return n.add(new THREE.Vector3((a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1]))) }, new THREE.Vector3()).normalize()
    let antes = null
    const paineis = passos.map(([rotulo, faces]) => {
      // A face is new when nothing in the step before faced the same way.
      const velhas = antes?.map(normal), novas = new Set(antes ? faces.map((f, i) => (velhas.some((v) => v.dot(normal(f)) > 0.9999) ? -1 : i)) : [])
      antes = faces
      const cena = cenaSimples()
      cena.add(solido(faces, (i) => (novas.has(i) ? 0xe0975a : 0xaeb0aa)))
      chaoDeSombra(cena, -medidas[1] / 2)
      return { rotulo, cena, camera: (w, h) => camera(vertices(caixa), w, h, { giro: 0.6, eleva: 0.5, folga: 1.14, chao: -medidas[1] / 2 }) }
    })
    return cartaz(paineis, { colunas: 4, alto: 320 })
  },

  // The other shapes the recipes are built from.
  parts() {
    const s = criarSorteio(4)
    const itens = [
      ['plank: tabua', [tabua(s, 1.6, 0.12, 0.34)]],
      ['bent timber: tora', [tora(s, [-0.8, 0, 0], [0.8, 0, 0], 0.22, 0.2, 0.08)]],
      ['roof tiles: chapa', Array.from({ length: 6 }, (_, i) => mover(chapa(s, 0.34, 0.05, 0.46, 0.04), [-0.36 + (i % 3) * 0.36, Math.floor(i / 3) * 0.075, -0.2 + Math.floor(i / 3) * 0.36], [0.16, s.mais(0.05), 0]))],
      ['straw: seguir', Array.from({ length: 5 }, (_, i) => seguir([[-0.5 + i * 0.25, 0.34, -0.4], [-0.5 + i * 0.25 + s.mais(0.03), 0.22, 0], [-0.5 + i * 0.25 + s.mais(0.06), 0.02, 0.45]], [[-0.13, -0.02], [-0.08, -0.07], [0.08, -0.07], [0.13, -0.02], [0.07, 0.075], [-0.07, 0.075]], (q) => 0.72 + 0.34 * Math.sin(Math.PI * (0.25 + q * 0.5))))],
      ['a jar: torneado', [torneado(VASO(s), 14)]],
    ]
    const cores = [0x96734f, 0x8a6a49, 0xc07a55, 0xcfae6c, 0xb26f4b]
    return cartaz(itens.map(([rotulo, solidos], i) => {
      const cena = cenaSimples(), no = solidos.map((f) => pousar(f, Math.min(...vertices(f).map((p) => p[1])) - Math.min(...vertices(solidos.flat()).map((p) => p[1]))))
      cena.add(...no.map((f) => solido(f, () => cores[i])))
      chaoDeSombra(cena)
      return { rotulo, cena, camera: (w, h) => camera(no.flat(2), w, h, { giro: 0.6, eleva: 0.55, folga: 1.2 }) }
    }), { colunas: 5, alto: 260, rotulo: 26 })
  },

  'wall-steps'() {
    const inteira = parede(75, false), ruina = parede(75, true)
    const vista = (p, filtro, risco, rotulo) => {
      const m = vestir(p.pecas.filter(filtro))
      m.tudo()
      if (risco) riscoDaRuina(m.cena)
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(moldura, w, h, VISTA_DA_PAREDE) }
    }
    return cartaz([
      vista(inteira, (p) => p.apoio?.fiada < 3, false, '1. courses, split around openings'),
      vista(inteira, () => true, false, '2. lintel, arch and the rest'),
      vista(inteira, () => true, true, '3. the line the ruin draws'),
      vista(ruina, () => true, false, '4. what the same seed leaves under it'),
    ], { colunas: 2, alto: 420 })
  },

  // The wall going up in the order of its list, and then the ruined one.
  'wall-rising'() {
    const inteira = parede(75, false), ruina = parede(75, true)
    const a = vestir(inteira.pecas), b = vestir(ruina.pecas)
    b.tudo()
    const linha = riscoDaRuina(a.cena)
    const w = 800, h = 440, [c, g] = folhaEmBranco(w, h), n = inteira.pecas.length
    const SOBE = 56, LINHA = 12, CAIDA = 14
    let postas = 0
    return filme(SOBE + LINHA + CAIDA, (k) => {
      g.fillStyle = PAPEL
      g.fillRect(0, 0, w, h)
      const agora = k * 0.1, ate = Math.min(n, Math.ceil(((k + 1) / SOBE) * n))
      for (; postas < ate; postas++) a.mundo.nascer(postas, agora)
      // Time runs a little past the last stone, so it lands before the line shows.
      a.uni.uRelogio.value = agora + 0.1
      a.mundo.ocupa.enviar(agora, true)
      linha.visible = k >= SOBE
      const caida = k >= SOBE + LINHA
      const m = caida ? b : a
      desenhar(g, m.cena, m.olhar(moldura, w, h - 50, VISTA_DA_PAREDE), 0, 0, w, h - 50)
      escrever(g, caida ? 'ruined: same seed, a lower ceiling' : k >= SOBE ? 'the ceiling of the ruin' : `course by course: ${ate} of ${n} stones`, w / 2, h - 18, { corpo: 24, centro: true })
      return c
    }, { fps: 10, pausa: 2.5, cores: 112 })
  },

  // Front view of the plan itself: what the ruin took and what the support rule took after it.
  'wall-support'() {
    const inteira = parede(75, false), ruina = parede(75, true)
    const w = LARGURA, h = 900, k = 190, x0 = w / 2, y0 = h - 110, [c, g] = folhaEmBranco(w, h)
    const ficou = new Set(ruina.plano.flat().map((b) => `${b.fiada} ${b.x.toFixed(4)}`))
    const conta = { fica: 0, ruina: 0, apoio: 0 }
    for (const b of inteira.plano.flat()) {
      const [u0, u1] = b.planta, tipo = ficou.has(`${b.fiada} ${b.x.toFixed(4)}`) ? 'fica' : b.y + b.h / 2 > linhaDaRuina(b.x) ? 'ruina' : 'apoio'
      conta[tipo]++
      g.beginPath()
      g.roundRect(x0 + u0 * k + 3, y0 - (b.y + b.h) * k + 3, (u1 - u0) * k - 6, b.h * k - 6, 8)
      if (tipo === 'ruina') { g.setLineDash([9, 8]); g.lineWidth = 2.5; g.strokeStyle = '#8d8f86'; g.stroke(); g.setLineDash([]) }
      else { g.fillStyle = tipo === 'fica' ? '#a9aba3' : '#e8833a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = TINTA; g.stroke() }
    }
    g.beginPath()
    for (let i = 0; i <= 300; i++) { const x = -PAREDE.L / 2 + (i / 300) * PAREDE.L; g[i ? 'lineTo' : 'moveTo'](x0 + x * k, y0 - linhaDaRuina(x) * k) }
    g.strokeStyle = VERMELHO
    g.lineWidth = 6
    g.stroke()
    const legenda = [['#a9aba3', `stays: ${conta.fica}`], [null, `above the line: ${conta.ruina}`], ['#e8833a', `under it with less than half resting: ${conta.apoio}`]]
    let x = 100
    for (const [cor, texto] of legenda) {
      g.beginPath()
      g.roundRect(x, h - 66, 52, 30, 6)
      if (cor) { g.fillStyle = cor; g.fill(); g.strokeStyle = TINTA; g.lineWidth = 2; g.stroke() } else { g.setLineDash([7, 6]); g.strokeStyle = '#8d8f86'; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]) }
      escrever(g, texto, x + 66, h - 41, { corpo: 30 })
      g.font = '600 30px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif'
      x += 66 + g.measureText(texto).width + 60
    }
    return { foto: c.toDataURL('image/png') }
  },

  'house-stages'() {
    const pecas = casaDe('padeiro')
    const todas = ['fundacao', 'piso', 'parede', 'chamine', 'vigamento', 'esqueleto', 'enchimento', 'caibro', 'ripa', 'telha']
    const etapas = [
      ['1. stone footing and floor', ['fundacao', 'piso']],
      ['2. walls, course by course', ['parede', 'chamine']],
      ['3. floor beams and timber frame', ['vigamento', 'esqueleto']],
      ['4. plaster between the timbers', ['enchimento']],
      ['5. rafters and battens', ['caibro', 'ripa']],
      ['6. roof, doors and the bakery', null],
    ]
    const tem = new Set()
    return cartaz(etapas.map(([rotulo, partes]) => {
      partes?.forEach((p) => tem.add(p))
      const desta = new Set(tem)
      // Doors and windows go in with the roof, so the earlier steps show the bare openings.
      const m = vestir(partes ? pecas.filter((p) => desta.has(p.parte) && todas.includes(p.parte)) : pecas)
      m.tudo()
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(pontosDas(pecas), w, h, { giro: 0.62, eleva: 0.5 }) }
    }), { colunas: 3, alto: 440, rotulo: 28 })
  },

  'house-building'() {
    const pecas = casaDe('padeiro'), m = vestir(pecas), w = 560, h = 460, [c, g] = folhaEmBranco(w, h)
    const total = 70, n = pecas.length
    let postas = 0
    return filme(total + 6, (k) => {
      g.fillStyle = PAPEL
      g.fillRect(0, 0, w, h)
      const agora = k * 0.1, ate = Math.min(n, Math.ceil(((k + 1) / total) * n))
      for (; postas < ate; postas++) m.mundo.nascer(postas, agora)
      m.uni.uRelogio.value = agora + 0.1
      m.mundo.ocupa.enviar(agora, true)
      desenhar(g, m.cena, m.olhar(pontosDas(pecas), w, h, { giro: 0.62, eleva: 0.5 }), 0, 0, w, h)
      return c
    }, { fps: 10, pausa: 2.5, cores: 96 })
  },

  // Front view of rafters and battens, with a straight string from gable to gable.
  'roof-sag'() {
    const medidas = { ...CASA, L: 7, andar: 0, oficio: null, anexoEm: 0, sacada: false, chamineEm: 0, empenaPedra: true }
    const pecas = obra(5, paletaDe('carpinteiro'), (o) => obras.casa(o, medidas))
    const m = vestir(pecas.filter((p) => ['fundacao', 'piso', 'parede', 'frechal', 'enchimento', 'esqueleto', 'caibro', 'ripa'].includes(p.parte)))
    m.tudo()
    // The ridge of a sound roof would sit at this height from end to end (the same sum `casa` does).
    const cume = 0.18 + medidas.terreo + (medidas.D / 2) * medidas.inclina
    const barbante = new THREE.Mesh(new THREE.BoxGeometry(medidas.L + 0.64, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: VERMELHO, depthTest: false }))
    barbante.position.set(0, cume + 0.07, 0)
    barbante.renderOrder = 9
    m.cena.add(barbante)
    return cartaz([{ rotulo: 'the red string is straight: the ridge of an old roof is not', cena: m.cena, camera: (w, h) => m.olhar(pontosDas(pecas), w, h, { giro: 0, eleva: 0.12, folga: 1.1 }) }], { colunas: 1, alto: 640 })
  },

  trades() {
    const nomes = [['padeiro', 'baker', 12], ['ferreiro', 'smith', 31], ['oleiro', 'potter', 44], ['apicultora', 'beekeeper', 58]]
    return cartaz(nomes.map(([nome, rotulo, semente]) => {
      const pecas = casaDe(nome, semente, { andar: 0, sacada: false, empenaPedra: true }), m = vestir(pecas)
      m.tudo()
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(pontosDas(pecas), w, h, { giro: 0.75, eleva: 0.55 }) }
    }), { colunas: 2, alto: 520 })
  },

  // The same list of pieces drawn twice: grey faces, then materials computed in the shader.
  'bare-and-finished'() {
    const pecas = casaDe('padeiro')
    const nua = new THREE.Scene()
    iluminarDia(nua, 8)
    // The grey mesher of the tower page knows solids only, so the plants stay out of this side.
    const malhas = montarMalhas(pecas.filter((p) => !p.flora).map((p) => ({ ...p, tom: Math.max(0.55, p.tom) })), materiais({ value: 0 }))
    malhas.mostrar(pecas.filter((p) => !p.flora).length)
    nua.add(malhas.grupo)
    chaoDeSombra(nua)
    const m = vestir(pecas)
    m.tudo()
    const vista = { giro: 0.62, eleva: 0.5 }
    return cartaz([
      { rotulo: `the geometry: ${pecas.length} pieces`, cena: nua, camera: (w, h) => camera(pontosDas(pecas), w, h, vista) },
      { rotulo: 'the same pieces with their materials', cena: m.cena, camera: (w, h) => m.olhar(pontosDas(pecas), w, h, vista) },
    ], { colunas: 2, alto: 660 })
  },

  // The first thing the project made: a tower that puts itself together, grey like the tower page.
  'tower-building'() {
    const torre = gerarTorre(TORRES[0]), malhas = montarMalhas(torre.pecas, materiais({ value: 0 }))
    const cena = new THREE.Scene()
    iluminar(cena, true, 11)
    cena.add(malhas.grupo)
    chaoDeSombra(cena)
    const w = 640, h = 640, [c, g] = folhaEmBranco(w, h), total = 72, n = torre.pecas.length
    const pontos = torre.pecas.flatMap((p) => (p.planta ? Array.from({ length: p.planta.pos.length / 90 }, (_, i) => p.planta.pos.slice(i * 90, i * 90 + 3)) : p.solidos.flat(2)))
    const cam = camera(pontos, w, h, { folga: 1.04 })
    return filme(total, (k) => {
      g.fillStyle = PAPEL
      g.fillRect(0, 0, w, h)
      malhas.mostrar(Math.ceil(((k + 1) / total) * n))
      desenhar(g, cena, cam, 0, 0, w, h)
      return c
    }, { fps: 12, pausa: 2.5, cores: 64 })
  },
}
document.documentElement.dataset.pronto = '1'
