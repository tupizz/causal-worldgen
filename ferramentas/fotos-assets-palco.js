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
import { iluminar, SOL } from '../cena/luz.js'
import { iluminarDia, luzesDoDia, amaciar, prepararDia, revelar, revelada } from '../cena/dia.js'
import { texturaDeRuido } from '../cena/texturas.js'
import { texturaDaPele } from '../cena/pele.js'
import { criarPlantas, materiaisDePlanta } from '../cena/plantas-vivas.js'
import { texturaDosSolos, MATERIAS, SOLO } from '../cena/solo.js'
import { RUIDO } from '../cena/glsl.js'
import { materialDoTerreno } from '../mundo/terreno.js'
import { criarBonecos } from '../jogo/bonecos.js'
import { vestir as sortearPessoa, vestirGrupo } from '../jogo/gente/aparencia.js'
import { criarForma } from '../jogo/gente/forma.js'
import { medidas as medidasDe, O } from '../jogo/gente/corpo.js'
import { corpo } from '../jogo/gente/roupa.js'
import { cabeca } from '../jogo/gente/cabeca.js'
import { ESPECIES, modelo, espiado, folha, novoMolde } from '../gerador/flora.js'

import { criarOficina, LADO as LADOS } from '../mundo/oficina.js'
import { malhaDoTerreno } from '../mundo/terreno.js'
import { materialDaAgua, malhaDaAgua } from '../mundo/aguas.js'
import { materiaisDePredio, malhaDePredio } from '../mundo/predios.js'
import { criarAr, AR, ALTURA_NUVEM } from '../mundo/ar.js'
import { criarNuvens } from '../mundo/nuvens.js'
import { criarReflexo } from '../mundo/reflexo.js'
import { criarFumaca } from '../cena/fumaca.js'
import { criarSom } from '../jogo/som.js'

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
  // The grade the coloured pages give their picture. The grey tower and the bare geometry go without, as on the tower page.
  if (cena.userData.cinza) renderer.toneMapping = THREE.NoToneMapping
  else revelar(renderer)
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
const uniformes = () => ({ uTempo: { value: 0 }, uRelogio: { value: 100 }, uPixel: { value: 0.01 }, uFolhas: { value: 1 }, uCinza: { value: 0 }, uSol: { value: SOL }, uPele: { value: texturaDaPele() }, uRuido: { value: texturaDeRuido() }, uOlho: { value: new THREE.Vector4() } })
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

// --- the ground ---
const NOMES_DOS_SOLOS = { grama: 'grass', trevo: 'clover', terra: 'earth', areia: 'sand', lama: 'mud', pedra: 'stone', folhas: 'leaves' }
let solos = null
const texturaDoSolo = () => (solos ??= texturaDosSolos(512))
// One channel of one layer as a grey square: 2 is the tone, 3 the height.
function camadaEmCinza(camada, canal, n = 512) {
  const dados = texturaDoSolo().image.data, [c, g] = folhaEmBranco(n, n), img = g.createImageData(n, n)
  for (let i = 0; i < n * n; i++) { const v = dados[(camada * n * n + i) * 4 + canal]; img.data.set([v, v, v, 255], i * 4) }
  g.putImageData(img, 0, 0)
  return c
}
// A flat strip of land, `L` by `D` metres, drawn by the terrain shader of the endless world. `causa(t)` says what the engine
// would know at the fraction `t` of the way from left to right.
function faixaDeTerra(L, D, causa) {
  const uni = { ...uniformes(), uSolos: { value: texturaDoSolo() }, uRelevo: { value: 0 }, uClima: { value: 0 }, uAguas: { value: 0 }, uVias: { value: 0 }, uCampos: { value: 1 }, uMata: { value: 1 }, uAr: { value: new THREE.Vector4() }, uMira: { value: new THREE.Vector4() }, uClaro: { value: 0 } }
  const geo = new THREE.PlaneGeometry(L, D, 160, 30).rotateX(-Math.PI / 2), pos = geo.getAttribute('position'), n = pos.count
  const a = { altura: new Float32Array(n), nor: new Float32Array(n * 4), dist: new Float32Array(n * 4), clima: new Float32Array(n * 4), lavra: new Float32Array(n * 4) }
  // Distances travel as 0..1 for -3..7 metres; 1 is far from any road, water, lot or field.
  const perto = (m) => (m + 3) / 10
  for (let i = 0; i < n; i++) {
    const c = { umido: 0.5, serra: 0, geo: 0, mata: 0, altura: 4, ladeira: 0, agua: 7, ...causa(pos.getX(i) / L + 0.5) }
    a.altura[i] = c.altura
    a.nor.set([Math.sqrt(1 - (1 - c.ladeira) ** 2), 1 - c.ladeira, 0, 0], i * 4) // `ladeira` is 0 for flat ground
    a.dist.set([1, perto(c.agua), 1, 1], i * 4)
    a.clima.set([c.umido, c.serra, (c.geo + 1) / 2, c.mata], i * 4)
    a.lavra[i * 4 + 3] = 1 // no worn path to any door
  }
  for (const [nome, v] of Object.entries(a)) geo.setAttribute(nome, new THREE.BufferAttribute(v, nome === 'altura' ? 1 : 4))
  const cena = new THREE.Scene()
  iluminarDia(cena, L)
  const malha = new THREE.Mesh(geo, materialDoTerreno(uni))
  malha.receiveShadow = true
  cena.add(malha)
  const camera = (w, h) => { const c = new THREE.OrthographicCamera(-L / 2, L / 2, (L * h) / w / 2, (-L * h) / w / 2, 0.1, 200); c.position.set(0, 100, 0); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); uni.uPixel.value = L / w; return c }
  return { cena, camera }
}
const rampa = (t, de, ate) => Math.min(1, Math.max(0, (t - de) / (ate - de)))

// --- people ---
const vizinho = (o) => ({ tipo: 'vizinho', nasceu: -10, some: null, andou: 0, ang: 0, x: 0, z: 0, andando: false, gesto: null, carga: null, trabalhando: false, obra: null, ...o })
// The villagers of the game on an empty floor. `ate(t)` runs their animation up to the time `t`.
function povoado(gente, { alcance = 4 } = {}) {
  const uni = uniformes(), cena = new THREE.Scene()
  iluminarDia(cena, alcance, 2048)
  const bonecos = criarBonecos(uni)
  cena.add(bonecos.grupo)
  chaoDeSombra(cena)
  let t = 0
  const olhar = (pontos, w, h, opcoes) => { const c = camera(pontos, w, h, opcoes); uni.uPixel.value = (c.top - c.bottom) / h; return c }
  const posar = (agora) => { uni.uTempo.value = agora; bonecos.posar(gente, agora, () => 0, false) }
  // Bodies are built a few per frame, so a few frames pass before everybody is there.
  const ate = (fim) => { uni.uPixel.value = 0.003; for (; t < fim; t += 1 / 30) posar(t) }
  return { cena, uni, olhar, posar, ate }
}
// A box around somebody standing at `x`, so that everybody in a row is drawn at the same scale.
const emPe = (x, z = 0) => [-0.45, 0.45].flatMap((dx) => [[x + dx, 0, z], [x + dx, 1.58, z]])
// The mesh of one person at rest, as `malha.js` builds it, in separate layers.
function parado(r, comCabeca) {
  const F = criarForma(), m = medidasDe(r)
  corpo(F, r, m, 0)
  if (comCabeca) cabeca(F, r, m, 0)
  return { malha: F.fechar(), m }
}
function geometria(f) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(f.nor, 3))
  g.setAttribute('color', new THREE.BufferAttribute(f.cor, 3))
  g.setIndex(new THREE.BufferAttribute(f.idx, 1))
  return g
}
const FERREIRO = { id: 4, oficio: 'ferreiro', fem: false, idade: 'adulto' }

window.cenas = {
  // One villager from the joints out: skeleton, rings, body and clothes, head.
  'person-layers'() {
    const r = sortearPessoa(vizinho(FERREIRO)), semCabeca = parado(r, false), inteiro = parado(r, true), { P } = inteiro.m
    const em = (n) => [P[O[n] * 3], P[O[n] * 3 + 1], P[O[n] * 3 + 2]]
    const CORRENTES = [['quadril', 'cintura', 'peito', 'pescoco', 'cabeca'], ...['E', 'D'].flatMap((l) => [['peito', `braco${l}`, `ante${l}`, `mao${l}`, `dedos${l}`], ['quadril', `coxa${l}`, `canela${l}`, `pe${l}`]])]
    const topo = inteiro.m.hc + 0.22, quadroDe = [[-0.33, 0, 0], [0.33, 0, 0], [-0.33, topo, 0], [0.33, topo, 0]]
    const vista = (w, h) => camera(quadroDe, w, h, { giro: 0.5, eleva: 0.18, folga: 1.04, chao: null })
    const cena = (...objetos) => { const c = cenaSimples(); c.add(...objetos); return c }
    const solidoDe = (f) => new THREE.Mesh(geometria(f), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    return cartaz([
      { rotulo: '1. joints, from the measures', cena: cena(linhas(CORRENTES.flatMap((c) => c.slice(1).map((n, i) => [em(c[i]), em(n)])), 0x4a3a28), bolas([...new Set(CORRENTES.flat())].map(em), 0xc0392b, 9)), camera: vista },
      { rotulo: '2. rings around the joints', cena: cena(new THREE.Mesh(geometria(inteiro.malha), new THREE.MeshBasicMaterial({ color: 0x55584f, wireframe: true }))), camera: vista },
      { rotulo: '3. body and clothes', cena: cena(solidoDe(semCabeca.malha)), camera: vista },
      { rotulo: '4. head, face, hair and hat', cena: cena(solidoDe(inteiro.malha)), camera: vista },
    ], { colunas: 4, alto: 620, rotulo: 26 })
  },

  // Twelve of a village, dressed together so that no two come out alike.
  villagers() {
    const quem = [['padeiro', 'baker', true], ['ferreiro', 'smith', false], ['pescador', 'fisher', false], ['tecela', 'weaver', true], ['apicultora', 'beekeeper', true], ['lenhador', 'woodcutter', false], ['oleiro', 'potter', true], ['lavrador', 'farmer', false], ['taberneiro', 'innkeeper', false], ['pedreiro', 'mason', true], ['morador', 'child', false, 'crianca'], ['morador', 'elder', true, 'idoso']]
    const gente = quem.map(([oficio, , fem, idade = 'adulto'], i) => vizinho({ id: i + 3, oficio, fem, idade, x: i * 3, ang: 0.45 }))
    vestirGrupo(gente)
    // The row is long, so the sun's shadow has to cover all of it.
    const m = povoado(gente, { alcance: 40 })
    m.ate(1.5)
    return cartaz(gente.map((b, i) => ({ rotulo: quem[i][1], cena: m.cena, camera: (w, h) => m.olhar(emPe(b.x), w, h, { giro: 0, eleva: 0.3, folga: 1 }) })), { colunas: 6, alto: 380, rotulo: 26 })
  },

  // One blow of the smith, six moments of it.
  'gesture-steps'() {
    // Turned so that the sun falls on the face, which looks down at the anvil: the camera is low and nearly in front.
    const ang = -1.2, b = vizinho({ ...FERREIRO, gesto: 'martelar', ang }), m = povoado([b], { alcance: 2 })
    b.roupa = sortearPessoa(b)
    // The animation keeps its own clock for each person: a blow takes 1.05 of its seconds.
    const ciclo = 1.05 / b.roupa.jeito.ritmo, inicio = 3 * ciclo - (b.roupa.jeito.fase % 1.05) / b.roupa.jeito.ritmo
    const momentos = [['raises', 0.2], ['holds', 0.53], ['comes down', 0.68], ['strikes', 0.745], ['bounces', 0.8], ['gathers', 0.93]]
    let t = 0
    m.uni.uPixel.value = 0.003
    return cartaz(momentos.map(([rotulo, u]) => {
      const alvo = inicio + u * ciclo
      for (; t < alvo; t = Math.min(alvo, t + 1 / 60)) m.posar(t)
      m.posar(alvo)
      const [c, g] = folhaEmBranco(533, 613)
      desenhar(g, m.cena, m.olhar([[0, -0.25], [0, 0.95], [1.4, -0.25], [1.4, 0.95]].map(([y, z]) => [z * Math.sin(ang), y, z * Math.cos(ang)]), 533, 613, { giro: ang + 0.85, eleva: 0.18, folga: 1.04 }), 0, 0, 533, 613)
      return { rotulo, imagem: c }
    }).map(({ rotulo, imagem }) => ({ rotulo, cena: new THREE.Scene(), camera: () => new THREE.Camera(), sobre: (g, x, y, w, h) => g.drawImage(imagem, x, y, w, h) })), { colunas: 3, alto: Math.round((Math.floor(LARGURA / 3) * 460) / 400), rotulo: 28 })
  },

  // Walking: a planted foot stays where it was put. Each red dot is a place a foot stood.
  'walking'() {
    const b = vizinho({ id: 9, oficio: 'padeiro', fem: true, x: -1.6, ang: Math.PI / 2, andando: true }), m = povoado([b], { alcance: 3 })
    b.roupa = { ...sortearPessoa(b), saia: false, roupaTopo: 'tunica', comprimento: 0 }
    const w = 720, h = 330, [c, g] = folhaEmBranco(w, h), apoiado = [false, false], marcas = []
    m.uni.uPixel.value = 0.004
    const pontos = [[-1.9, 0, 0], [1.8, 0, 0], [-1.9, 1.55, 0], [1.8, 1.55, 0]]
    let t = 0
    return filme(48, (k) => {
      for (let i = 0; i < 2; i++) {
        t += 1 / 30
        b.x += 0.62 / 30
        m.posar(t)
        b.boneco.passo.pes.forEach((p, i) => {
          if (p.apoio && !apoiado[i]) { const marca = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: VERMELHO })); marca.position.set(p.x, 0.004, p.z); m.cena.add(marca); marcas.push(marca) }
          apoiado[i] = p.apoio
        })
      }
      g.fillStyle = PAPEL
      g.fillRect(0, 0, w, h)
      desenhar(g, m.cena, m.olhar(pontos, w, h, { giro: 0.25, eleva: 0.42, folga: 1.02 }), 0, 0, w, h)
      return c
    }, { fps: 15, pausa: 1.5, cores: 80 })
  },

  // The seven tiles the program draws when the page opens: their tone above, their height below.
  'ground-layers'() {
    const nomes = Object.keys(SOLO), lado = Math.floor(LARGURA / nomes.length), [c, g] = folhaEmBranco(LARGURA, lado * 2 + 120)
    nomes.forEach((nome, i) => {
      g.drawImage(camadaEmCinza(SOLO[nome], 2), i * lado + 4, 4, lado - 8, lado - 8)
      g.drawImage(camadaEmCinza(SOLO[nome], 3), i * lado + 4, lado + 48, lado - 8, lado - 8)
      escrever(g, NOMES_DOS_SOLOS[nome], i * lado + lado / 2, lado + 30, { corpo: 28, centro: true })
    })
    escrever(g, 'above: the tone of each tile.  below: its height, white is high', LARGURA / 2, lado * 2 + 100, { corpo: 28, centro: true })
    return { foto: c.toDataURL('image/png') }
  },

  // Stone over earth, fading like paint and then by height, with the sum the terrain shader does.
  'ground-meeting'() {
    const dados = texturaDoSolo().image.data, n = 512, w = 1600, h = 220, [c, g] = folhaEmBranco(w, h * 2 + 110)
    const ler = (camada, x, y) => { const o = (camada * n * n + (y % n) * n + (x % n)) * 4; return [dados[o + 2] / 255, dados[o + 3] / 255] }
    const TERRA = [150, 108, 66], PEDRA = [186, 180, 166]
    for (const [linha, porAltura, rotulo] of [[0, false, 'faded like paint: two ghosts on top of each other'], [1, true, 'met by height: the stones stick out and the earth fills between them']]) {
      const img = g.createImageData(w, h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const t = rampa(x / w, 0.15, 0.85), [tomA, altA] = ler(SOLO.terra, x, y), [tomB, altB] = ler(SOLO.pedra, x, y)
        let a = 1 - t, b = t
        if (porAltura) { const pa = 1 - t + (altA - 0.5) * 0.5, pb = t + (altB - 0.5) * 0.5, m = Math.max(pa, pb) - 0.25; a = Math.max(pa - m, 0); b = Math.max(pb - m, 0); const s = a + b; a /= s; b /= s }
        img.data.set([0, 1, 2].map((k) => TERRA[k] * (0.5 + 1.05 * tomA) * a + PEDRA[k] * (0.58 + 0.8 * tomB) * b).concat(255), (y * w + x) * 4)
      }
      g.putImageData(img, 0, linha * (h + 55))
      escrever(g, rotulo, w / 2, linha * (h + 55) + h + 38, { corpo: 28, centro: true })
    }
    return { foto: c.toDataURL('image/png') }
  },

  // One tile laid over 14 metres, as it is and then read the way the shader reads it.
  'ground-repeat'() {
    const uni = uniformes(), L = 14, D = 3.2, w = LARGURA, h = Math.round((w * D) / L), [c, g] = folhaEmBranco(w, h * 2 + 110)
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    for (const [linha, variado, rotulo] of [[0, false, 'one tile of fallen leaves repeated: the eye finds the grid'], [1, true, 'shifted copies picked by slow noise, the higher grain first']]) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uRuido: uni.uRuido, uSolos: { value: texturaDoSolo() } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: RUIDO + MATERIAS + `varying vec2 vUv; void main() {
          vec2 p = vUv * vec2(${L.toFixed(1)}, ${D.toFixed(1)}), dx = dFdx(p), dy = dFdy(p); float s = 1.0 / METROS[${SOLO.folhas}];
          vec4 t = ${variado ? `materia(${SOLO.folhas}, p, dx, dy, ru(vec3(p * 0.23, 3.0)))` : `textureGrad(uSolos, vec3(p * s, ${SOLO.folhas}.0), dx * s, dy * s)`};
          gl_FragColor = vec4(vec3(0.62, 0.48, 0.24) * (0.25 + 1.25 * t.b) * (0.6 + 0.6 * t.a), 1.0); }`,
      })
      const cena = new THREE.Scene()
      cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat))
      desenhar(g, cena, cam, 0, linha * (h + 55), w, h)
      escrever(g, rotulo, w / 2, linha * (h + 55) + h + 38, { corpo: 28, centro: true })
    }
    return { foto: c.toDataURL('image/png') }
  },

  // The terrain shader of the endless world, with one cause changing from left to right.
  'ground-causes'() {
    const L = 16, D = 2.6
    return cartaz([
      ['dry to wet: earth, grass, clover', (t) => ({ umido: rampa(t, 0.05, 0.95) })],
      ['down to the shore: grass, then sand under and by the water', (t) => ({ altura: 2.4 - 2.8 * t, agua: 3 - 4 * t })],
      ['open ground into woodland: shade, broad low leaves, litter', (t) => ({ mata: rampa(t, 0.15, 0.85), umido: 0.55 })],
      ['a slope getting steeper in the mountains: stone breaks through', (t) => ({ serra: 0.45, ladeira: 0.27 * rampa(t, 0.1, 0.9) })],
    ].map(([rotulo, causa]) => ({ rotulo, ...faixaDeTerra(L, D, causa) })), { colunas: 1, alto: Math.round((LARGURA * D) / L), rotulo: 28 })
  },

  // Close views of real houses: every surface is a formula in `cena/materia.js`.
  surfaces() {
    const vista = (nome, rotulo, semente, centro, lado, opcoes = {}) => {
      const pecas = casaDe(nome, semente), m = vestir(pecas)
      m.tudo()
      const pontos = [-1, 1].flatMap((i) => [-1, 1].map((j) => [centro[0] + (i * lado) / 2, centro[1] + (j * lado) / 2, centro[2]]))
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(pontos, w, h, { giro: 0.3, eleva: 0.22, folga: 1, chao: null, ...opcoes }) }
    }
    return cartaz([
      vista('padeiro', 'stone: joints, chisel marks, damp', 12, [-1.7, 0.8, 1.8], 1.5),
      vista('padeiro', 'plaster, brick behind it, timber', 12, [-1.5, 3.1, 2], 1.5),
      vista('padeiro', 'clay tiles: each one its own shade', 12, [-1.4, 4.9, 1.2], 1.5, { eleva: 0.6 }),
      vista('ferreiro', 'slate', 31, [-1.4, 4.9, 1.2], 1.5, { eleva: 0.6 }),
      vista('lavrador', 'thatch', 58, [-1.4, 4.9, 1.2], 1.5, { eleva: 0.6 }),
      vista('padeiro', 'leaded glass, shutters, nails', 12, [-1.95, 1.35, 1.8], 0.9, { giro: 0.12, eleva: 0.15 }),
    ], { colunas: 3, alto: 440, rotulo: 28 })
  },

  // The same house without and with the coarse map of what is built, which darkens whatever is closed in.
  'contact-shade'() {
    const pecas = casaDe('padeiro'), vista = { giro: 0.62, eleva: 0.3 }
    const painel = (rotulo, com) => {
      const m = vestir(pecas)
      pecas.forEach((_, i) => m.mundo.nascer(i, -10))
      if (com) m.mundo.ocupa.enviar(1, true)
      const perto = [[-2.8, 0, 2.2], [1, 0, 2.2], [-2.8, 3.6, 2.2], [1, 3.6, 2.2]]
      return { rotulo, cena: m.cena, camera: (w, h) => m.olhar(perto, w, h, { ...vista, folga: 1, chao: null }) }
    }
    const paineis = [painel('sun and sky only', false), painel('with contact shade', true)]
    const w = Math.floor(LARGURA / 3), h = 560, [c, g] = folhaEmBranco(LARGURA, h + 60)
    const vistas = paineis.map((p, i) => {
      const [parte, pg] = folhaEmBranco(w, h)
      desenhar(pg, p.cena, p.camera(w, h), 0, 0, w, h)
      g.drawImage(parte, i * w, 0)
      escrever(g, p.rotulo, i * w + w / 2, h + 40, { corpo: 28, centro: true })
      return pg.getImageData(0, 0, w, h).data
    })
    // The third view is the other two subtracted, made stronger: all that the map changes.
    const diferenca = g.createImageData(w, h)
    for (let i = 0; i < w * h * 4; i += 4) {
      const d = vistas[0][i] + vistas[0][i + 1] + vistas[0][i + 2] - vistas[1][i] - vistas[1][i + 1] - vistas[1][i + 2], v = Math.max(0, 250 - d * 2.5)
      diferenca.data.set([v, v, v, 255], i)
    }
    g.putImageData(diferenca, 2 * w, 0)
    escrever(g, 'what the map darkens', 2 * w + w / 2, h + 40, { corpo: 28, centro: true })
    return { foto: c.toDataURL('image/png') }
  },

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
    nua.userData.cinza = true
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
    cena.userData.cinza = true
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
// --- a real piece of the endless world ---
const oficina = criarOficina()
// The terrain, water and buildings the world's own workshop makes around (x, z), lit as `mundo/mundo.js` lights them.
// Everything is moved so that (x, z) is at the origin. Trees and bushes are left out.
function mundoReal({ semente, x, z, raio, nivel = 1, casas = true, solos = 512 }) {
  const mundo = { semente }, lado = LADOS[nivel]
  const uni = { ...uniformes(), uSolos: { value: texturaDosSolos(solos) }, uRelevo: { value: 0 }, uClima: { value: 0 }, uAguas: { value: 1 }, uVias: { value: 1 }, uCampos: { value: 1 }, uCasas: { value: 1 }, uMata: { value: 1 } }
  const cena = new THREE.Scene()
  cena.background = revelada(0xe4ecec)
  prepararDia()
  const { sol, todas } = luzesDoDia()
  sol.castShadow = true
  sol.shadow.mapSize.setScalar(4096)
  sol.position.copy(SOL).multiplyScalar(700)
  Object.assign(sol.shadow.camera, { left: -raio, right: raio, top: raio, bottom: -raio, near: 1, far: 1400 })
  amaciar(sol)
  sol.shadow.normalBias = (2 * raio * 1.1) / 4096
  sol.shadow.bias = -0.00012
  cena.add(...todas)
  const ar = criarAr(uni), matChao = materialDoTerreno(uni), matAgua = materialDaAgua(uni), matPredio = materiaisDePredio(uni)
  criarReflexo(renderer, uni, { pequeno: false }) // only for its uniforms: nothing is mirrored here
  uni.uReflete.value = 0
  const grupo = new THREE.Group()
  grupo.position.set(-x, 0, -z)
  cena.add(grupo)
  const tiles = [], obras = []
  let altura = null
  for (let i = Math.floor((x - raio) / lado); i * lado < x + raio; i++) for (let j = Math.floor((z - raio) / lado); j * lado < z + raio; j++) {
    const r = oficina.fazer({ faz: 'terreno', mundo, nivel, i, j })
    const chao = malhaDoTerreno(r, matChao, lado)
    chao.position.set(i * lado, 0, j * lado)
    grupo.add(chao)
    if (r.agua) {
      const m = malhaDaAgua(r.agua, matAgua, lado)
      m.position.set(i * lado, 0, j * lado)
      grupo.add(m)
    }
    tiles.push({ r, i, j, lado })
    const u = Math.floor(x / lado), v = Math.floor(z / lado)
    if (i === u && j === v) altura = r.altura[Math.round(((z / lado) % 1 + 1) % 1 * 128) * 129 + Math.round(((x / lado) % 1 + 1) % 1 * 128)]
    if (casas) for (const o of r.obras) {
      if (Math.hypot(o.x - x, o.z - z) > raio) continue
      const p = oficina.fazer({ faz: 'obra', mundo, id: o.id, x: o.x, z: o.z })
      const m = malhaDePredio(p.partes, matPredio, o)
      grupo.add(m.grupo)
      obras.push({ ...o, grupo: m.grupo })
    }
  }
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1500)
  // The world's own camera: `alt` is half the height of the view in metres, `giro` the way it looks from.
  const olhar = (w, h, { alt, giro = Math.PI / 4, ar: comOAr = false, t = 0 }) => {
    const E = Math.atan(Math.SQRT1_2), W = (alt * w) / h
    Object.assign(camera, { left: -W, right: W, top: alt, bottom: -alt })
    camera.position.set(Math.sin(giro) * Math.cos(E) * 600, altura + Math.sin(E) * 600, Math.cos(giro) * Math.cos(E) * 600)
    camera.lookAt(0, altura, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    uni.uTempo.value = t
    uni.uPixel.value = (2 * alt) / h
    if (comOAr) ar.respirar({ x: 0, z: 0, alt, giro }, false)
    return camera
  }
  return { cena, uni, grupo, tiles, obras, olhar, altura }
}
// What the water is told, drawn flat over it: how deep, or which way it runs.
function dadosDaAgua(m, campo) {
  const grupo = new THREE.Group(), raso = new THREE.Color(0xcfe6f2), fundo = new THREE.Color(0x0d3656), c = new THREE.Color(), setas = []
  for (const { r, i, j, lado } of m.tiles) {
    if (!r.agua) continue
    const { nivel, prof, fluxo, idx } = r.agua, pos = new Float32Array(129 * 129 * 3), cor = new Float32Array(129 * 129 * 3)
    for (let b = 0; b < 129; b++) for (let a = 0; a < 129; a++) {
      const o = a + b * 129
      pos.set([(i + a / 128) * lado, nivel[o] + 0.05, (j + b / 128) * lado], o * 3)
      c.copy(raso).lerp(fundo, Math.min(1, Math.max(0, prof[o]) / 2.5)).toArray(cor, o * 3)
      if (a % 8 || b % 8 || prof[o] < 0.05) continue
      const fx = fluxo[o * 4] / 127, fz = fluxo[o * 4 + 1] / 127, n = Math.hypot(fx, fz)
      if (n < 0.2) continue
      const x = (i + a / 128) * lado, y = nivel[o] + 0.15, z = (j + b / 128) * lado, u = fx / n, v = fz / n, L = 1.1 + fluxo[o * 4 + 2] / 127
      const ponta = [x + u * L, y, z + v * L], cauda = [x - u * L, y, z - v * L]
      for (const p of [[cauda, ponta], [ponta, [x + u * L * 0.2 - v * 0.6, y, z + v * L * 0.2 + u * 0.6]], [ponta, [x + u * L * 0.2 + v * 0.6, y, z + v * L * 0.2 - u * 0.6]]]) setas.push(...p[0], ...p[1])
    }
    // Only where there is water above the ground.
    const molhado = []
    for (let k = 0; k < idx.length; k += 3) if (prof[idx[k]] > 0 || prof[idx[k + 1]] > 0 || prof[idx[k + 2]] > 0) molhado.push(idx[k], idx[k + 1], idx[k + 2])
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3))
    g.setIndex(molhado)
    grupo.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })))
  }
  if (campo === 'fluxo') {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(setas, 3))
    grupo.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff })))
  }
  return grupo
}

// A river with a mill and a bridge over it, in the world of seed 7.
const RIO = { semente: 7, x: 289, z: -146, raio: 40, nivel: 0 }
const NUVEM = { semente: 7, x: 314, z: -162, raio: 420, nivel: 2, casas: false, solos: 256 }

Object.assign(window.cenas, {
  'water-steps'() {
    const m = mundoReal(RIO), vista = { alt: 15, t: 3 }
    const painel = (rotulo, aguas, extra) => {
      const w = 800, h = 560, [c] = folhaEmBranco(w, h)
      m.uni.uAguas.value = aguas
      if (extra) m.grupo.add(extra)
      const [, g] = [c, c.getContext('2d')]
      desenhar(g, m.cena, m.olhar(w, h, vista), 0, 0, w, h)
      if (extra) m.grupo.remove(extra)
      return { rotulo, c }
    }
    const paineis = [painel('1. the bed, carved in the ground', 0), painel('2. how deep it is', 0, dadosDaAgua(m, 'prof')), painel('3. which way it runs', 0, dadosDaAgua(m, 'fluxo')), painel('4. the water, drawn from those numbers', 1)]
    const [c, g] = folhaEmBranco(LARGURA, 2 * 620)
    paineis.forEach((p, i) => {
      const x = (i % 2) * 800, y = Math.floor(i / 2) * 620
      g.drawImage(p.c, x + 2, y, 796, 557)
      escrever(g, p.rotulo, x + 400, y + 595, { centro: true })
    })
    return { foto: c.toDataURL('image/png') }
  },
  'water-moving'() {
    const m = mundoReal({ ...RIO, x: 277, z: -148 }), w = 640, h = 440, [c, g] = folhaEmBranco(w, h)
    return filme(36, (k) => {
      desenhar(g, m.cena, m.olhar(w, h, { alt: 8, t: 3 + k / 12 }), 0, 0, w, h)
      return c
    }, { fps: 12, pausa: 0, cores: 64 })
  },
  clouds() {
    const m = mundoReal(NUVEM), nuvens = criarNuvens(renderer, m.uni, { pequeno: false }), alt = 100, w = 533, h = 640
    m.cena.add(nuvens.manto)
    // The same question the volume and the shadows ask, painted on a flat sheet.
    const mapa = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: m.uni, transparent: true, depthTest: false,
      vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: RUIDO + AR + 'varying vec2 vP; void main() { float n = fartura(vP); gl_FragColor = vec4(mix(vec3(0.10, 0.12, 0.16), vec3(1.0), smoothstep(0.54, 0.66, n)) * (1.0 - 0.3 * smoothstep(0.66, 0.55, n) * step(0.55, n)), 0.8); }',
    }))
    // Laid at the height where the eye sees the clouds, so the map lies exactly under the volume of the third picture.
    mapa.position.y = ALTURA_NUVEM
    mapa.renderOrder = 10
    const [c, g] = folhaEmBranco(LARGURA, h + 70)
    const passos = ['1. the map: where a cloud is', '2. its shadow on the ground', '3. the volume, over its shadow']
    passos.forEach((rotulo, k) => {
      const camera = m.olhar(w, h, { alt, ar: true, t: 40 })
      // Haze is left out, so that only the clouds change from one picture to the next.
      m.uni.uAr.value.y = 0
      nuvens.manto.visible = false
      if (k === 0) m.cena.add(mapa)
      if (k === 2) nuvens.preparar(camera, { x: 0, z: 0, alt, giro: Math.PI / 4 })
      desenhar(g, m.cena, camera, k * w + 2, 0, w - 4, h)
      if (k === 0) m.cena.remove(mapa)
      escrever(g, rotulo, k * w + w / 2, h + 42, { centro: true, corpo: 28 })
    })
    return { foto: c.toDataURL('image/png') }
  },
  smoke() {
    const pecas = casaDe('padeiro'), m = vestir(pecas), fumaca = criarFumaca(m.uni)
    m.tudo()
    const vasos = pecas.filter((p) => p.tipo === 'vaso' && p.solidos).map((p) => p.solidos.flat(2)).filter((v) => Math.min(...v.map((q) => q[1])) > 2.75)
    if (!vasos.length) throw new Error('the house has no chimney pot: pick another')
    const bocas = vasos.map((v) => { const eixo = (e) => [Math.min(...v.map((q) => q[e])), Math.max(...v.map((q) => q[e]))]; const [x, y, z] = [eixo(0), eixo(1), eixo(2)]; return { obra: 1, x: (x[0] + x[1]) / 2, y: y[1], z: (z[0] + z[1]) / 2, escura: false } })
    fumaca.moldar(bocas)
    fumaca.atualizar(() => true, 0, true)
    m.cena.add(fumaca.malha)
    const w = 480, h = 480, [c, g] = folhaEmBranco(w, h)
    const topo = bocas.flatMap((b) => [[b.x + 2, b.y + 2.6, b.z - 0.8], [b.x, b.y + 2.6, b.z]])
    const perto = bocas.flatMap((b) => [[b.x - 1.4, b.y - 1.8, b.z], [b.x + 2.2, b.y - 1.8, b.z]])
    const cam = m.olhar([...perto, ...topo], w, h, { giro: 0.62, eleva: 0.3, chao: null, folga: 1.05 })
    return filme(36, (k) => {
      // A patch of sky: smoke this pale is lost on paper.
      g.fillStyle = '#8fabc2'
      g.fillRect(0, 0, w, h)
      m.uni.uTempo.value = 20 + k / 12
      desenhar(g, m.cena, cam, 0, 0, w, h)
      return c
    }, { fps: 12, pausa: 0, cores: 96 })
  },
  // The six sounds of the game, rendered to samples instead of to the speakers, and drawn.
  async sounds() {
    const taxa = 44100, dura = 0.9, verdadeiro = window.AudioContext, tocar = [['a piece of stone lands', (s) => s.peca(false)], ['a piece of wood lands', (s) => s.peca(true)], ['a building is finished', (s) => s.obra()], ['somebody is called', (s) => s.chamar()], ['a coin', (s) => s.moeda()], ['the village is complete', (s) => s.vila()]]
    const [c, g] = folhaEmBranco(LARGURA, 3 * 250)
    for (let k = 0; k < tocar.length; k++) {
      let ctx
      window.AudioContext = function () {
        ctx = new OfflineAudioContext(1, taxa * dura, taxa)
        Object.defineProperties(ctx, { state: { value: 'running' }, currentTime: { value: 0.08 }, resume: { value: () => {} } })
        return ctx
      }
      const som = criarSom(), acaso = Math.random
      som.abrir()
      // A landing is pitched by chance: held still here, so the picture is the same every time.
      Math.random = () => 0.5
      tocar[k][1](som)
      Math.random = acaso
      const onda = (await ctx.startRendering()).getChannelData(0), x0 = (k % 2) * 800 + 40, y0 = Math.floor(k / 2) * 250 + 110
      g.strokeStyle = '#3d6b7d'
      g.lineWidth = 2
      for (let x = 0; x < 720; x++) {
        const parte = onda.subarray(Math.floor((x / 720) * onda.length), Math.floor(((x + 1) / 720) * onda.length))
        let min = 0, max = 0
        for (const v of parte) { min = Math.min(min, v); max = Math.max(max, v) }
        g.beginPath(); g.moveTo(x0 + x, y0 - max * 900); g.lineTo(x0 + x, y0 - min * 900 + 1); g.stroke()
      }
      escrever(g, tocar[k][0], x0 + 360, y0 + 115, { centro: true })
    }
    window.AudioContext = verdadeiro
    return { foto: c.toDataURL('image/png') }
  },
})
// The village of the pictures, in the world of seed 7.
const VILA = { semente: 7, x: 307, z: -147, raio: 150, nivel: 1 }

Object.assign(window.cenas, {
  // The same piece of world with one more thing decided in each picture, using the switches of the world page.
  'land-layers'() {
    const m = mundoReal(VILA), w = 533, h = 480, [c, g] = folhaEmBranco(LARGURA, 2 * (h + 60))
    const passos = [
      ['1. the ground, with its river beds', { uRelevo: 1, uClima: 0, uAguas: 0, uVias: 0, uCampos: 0, uMata: 0 }, false],
      ['2. water in the beds', { uAguas: 1 }, false],
      ['3. climate: where it is wet or dry', { uRelevo: 0, uClima: 1 }, false],
      ['4. a village site, and roads to it', { uClima: 0, uVias: 1 }, false],
      ['5. the rules claim lots', { uCampos: 1 }, true],
      ['6. the same lots, from closer', {}, true, 30],
    ]
    const estado = {}
    passos.forEach(([rotulo, muda, casas, alt = 62], k) => {
      for (const [nome, v] of Object.entries(Object.assign(estado, muda))) m.uni[nome].value = v
      m.obras.forEach((o) => (o.grupo.visible = casas))
      const x = (k % 3) * w, y = Math.floor(k / 3) * (h + 60)
      desenhar(g, m.cena, m.olhar(w, h, { alt }), x + 2, y, w - 4, h)
      escrever(g, rotulo, x + w / 2, y + h + 38, { centro: true, corpo: 27 })
    })
    return { foto: c.toDataURL('image/png') }
  },
  // Each building appears in the order in which its rule claimed the ground.
  'village-order'() {
    const m = mundoReal(VILA), w = 720, h = 480, [c, g] = folhaEmBranco(w, h)
    // Bridges are no lot of the plan: they stand from the start.
    const ordem = (o) => (o.id.includes('/') ? Number(o.id.split('/')[1]) : -1)
    const lotes = m.obras.filter((o) => o.id.startsWith('v1,-1/')).sort((a, b) => ordem(a) - ordem(b))
    if (lotes.length < 10) throw new Error('the village of the picture is gone: pick another')
    const nomes = { 'poço': 'the well', barraca: 'market stalls', 'moinho d’água': 'the water mill', igreja: 'the church', casa: 'houses', 'moinho de vento': 'the windmill', campo: 'fields', feno: 'haystacks', placa: 'signposts' }
    const passos = 34
    return filme(passos, (k) => {
      const n = Math.ceil((k / (passos - 1)) * lotes.length)
      lotes.forEach((o, i) => (o.grupo.visible = i < n))
      desenhar(g, m.cena, m.olhar(w, h, { alt: 42 }), 0, 0, w, h)
      const agora = n ? (nomes[lotes[n - 1].tipo] ?? lotes[n - 1].tipo) : 'empty ground'
      g.fillStyle = PAPEL
      g.fillRect(14, h - 58, 250, 44)
      escrever(g, agora, 30, h - 28, { corpo: 24 })
      return c
    }, { fps: 5, pausa: 3, cores: 96 })
  },
  'land-seeds'() {
    const w = 400, h = 400, [c, g] = folhaEmBranco(LARGURA, h + 60)
    ;[1, 2, 3, 7].forEach((semente, k) => {
      const s = oficina.fazer({ faz: 'comecar', mundo: { semente } })
      const m = mundoReal({ semente, x: s.x, z: s.z, raio: 420, nivel: 2, casas: false, solos: 256 })
      desenhar(g, m.cena, m.olhar(w, h, { alt: 170 }), k * w + 2, 0, w - 4, h)
      escrever(g, `seed ${semente}: ${s.nome}`, k * w + w / 2, h + 38, { centro: true, corpo: 27 })
    })
    return { foto: c.toDataURL('image/png') }
  },
})
document.documentElement.dataset.pronto = '1'
