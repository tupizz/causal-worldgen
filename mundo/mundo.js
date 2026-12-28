// The page: an endless land under a camera that never tires. Decides what is worth having, asks the workers for it and draws it.
import * as THREE from 'three'
import { criarOficiais } from './oficiais.js'
import { N, LADO, DIST } from './oficina.js'
import { FICHAS } from './fichas.js'
import { materialDoTerreno, malhaDoTerreno } from './terreno.js'
import { materialDaAgua, malhaDaAgua } from './aguas.js'
import { criarReflexo } from './reflexo.js'
import { criarNuvens } from './nuvens.js'
import { materiaisDePredio, malhaDePredio, malhaDeEsbocos } from './predios.js'
import { criarFiguras } from './figuras.js'
import { criarRetratos } from './retratos.js'
import { criarAr } from './ar.js'
import { soltar } from './soltar.js'
import { Firme } from './firme.js'
import { criarFloreiras } from './floreiras.js'
import { criarEngine } from '../engine/engine.js'
import { criarBonecos, vestir } from '../jogo/bonecos.js'
import { criarMoradores, criarRelogio } from './moradores.js'
import { LINGUA, aoTrocar, diz, trazido } from '../cena/idioma.js'
import { criarCanteiros, comNevoa } from './canteiros.js'
import { estadoDe, casaDeNoite } from '../engine/crescer.js'
import { criarFumaca } from '../cena/fumaca.js'
import { criarPoeira } from '../cena/poeira.js'
import { terraSeca } from '../engine/poeira.js'
import { neblinaNaHora } from '../engine/neblina.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { texturaDeRuido, chegou } from '../cena/texturas.js'
import { texturaDaPele } from '../cena/pele.js'
import { texturaDosSolos } from '../cena/solo.js'
import { SOL, ELEVACAO } from '../cena/luz.js'
import { luzesDoDia, amaciar, revelar, revelada, porHora, agora as luz, LUZES } from '../cena/dia.js'
import { horaDe } from '../engine/hora.js'
import { criarLumes } from './lumes.js'
import { criarContato, pisadas, PE } from '../cena/contato.js'
import { RENTE } from './rente.js'

const $ = (id) => document.getElementById(id), url = new URLSearchParams(location.search), captura = url.has('captura'), limitar = (v, a, b) => Math.min(b, Math.max(a, v)), pequeno = Math.min(innerWidth, innerHeight) < 600
const CE = Math.cos(ELEVACAO), SE = Math.sin(ELEVACAO), PERTO = 5.5, LONGE = 150
// Half the height of the view, in metres, where one amount of detail gives way to the next.
const TROCA = pequeno ? [17, 50] : [21, 62]
const LADO_DO_SOLO = pequeno ? 256 : 512

// --- which world ---
const numero = (v) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.abs(Math.floor(+v)) % 100000 : null)
const inicio = new URLSearchParams(location.hash.slice(1)), DIAIS = ['agua', 'serra', 'mata', 'gente']
const mundo = { lingua: LINGUA, semente: numero(inicio.get('m')) ?? numero(url.get('m')) ?? 1, ajustes: Object.fromEntries(DIAIS.map((k) => [k, limitar(+(inicio.get(k) ?? url.get(k) ?? 50) || 0, 0, 100) / 100])) }
// `?hora=18.5` holds the page at one hour, so a picture can be taken twice.
const horaFixa = url.has('hora') ? ((+url.get('hora') % 24) + 24) % 24 : null
const relogio = criarRelogio(mundo, horaFixa)
let sombraViva = false, semSombraHa = 0
let versao = 0, bruto = null // `bruto` only knows the big shapes; good enough to guess which squares are in sight
const vista = { x: 0, z: 0, y: 0, alt: 40, giro: Math.PI / 4 }, alvo = { ...vista }
const pedacos = new Map(), obras = new Map(), oficiais = criarOficiais({ sozinho: url.has('sozinho'), maximo: pequeno ? 4 : 6 })
let nivel = 1, quer = 1, visiveis = [], folhas = [], obrasVistas = [], pinturas = [['uSolos', { faz: 'solos', lado: LADO_DO_SOLO }], ['uPele', { faz: 'pele' }]], pintadas = 0, comeco = null, sombraVelha = true, passo = 5
const PINTURAS = pinturas.length, chave = (n, i, j) => `${n}/${i}/${j}`

// All turns of one model share its geometry. Ask for it once, even when different workers are free.
const porModelo = new Map()
FICHAS.forEach(({ sp, v }, i) => {
  const k = `${sp}/${v}`
  if (!porModelo.has(k)) porModelo.set(k, [])
  porModelo.get(k).push(i)
})
const modelosFaltando = [...porModelo.values()]
let modelos = 0, comecando = false, pergunta = null
let pedidos = [], vivos = [], vivendo = 0, enxugando = 0
// Start the village and textures while the page acquires its WebGL context. Replies arrive after this script.
oficiais.escolher(proximo)
// The language switch comes back to the same place and moment; the clock is set after the world opens it by day.
if (trazido) { Object.assign(vista, trazido.vista); Object.assign(alvo, trazido.vista) }
abrirMundo(true, trazido && { fica: true })
if (trazido) relogio.por(trazido.agora)

// --- stage ---
const renderer = new THREE.WebGLRenderer({ canvas: $('cena'), antialias: true, preserveDrawingBuffer: captura, powerPreference: 'high-performance' })
// Asking the graphics card whether each shader compiled makes the page wait for it: only the tools ask.
renderer.debug.checkShaderErrors = captura
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false
const cena = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1500)
cena.background = revelada(0xe4ecec)
const uni = { uTempo: { value: 0 }, uPixel: { value: 0.05 }, uSol: { value: SOL }, uRuido: { value: texturaDeRuido() }, uPele: { value: texturaDaPele(null) }, uCinza: { value: 0 }, uSolos: { value: texturaDosSolos(LADO_DO_SOLO, null) }, uRelevo: { value: 0 }, uClima: { value: 0 }, uAguas: { value: 1 }, uVias: { value: 1 }, uCampos: { value: 1 }, uCasas: { value: 1 }, uMata: { value: 1 } }
revelar(renderer)
const luzes = luzesDoDia(), { sol } = luzes
sol.castShadow = true; sol.shadow.mapSize.setScalar(pequeno ? 2048 : 4096); sol.shadow.camera.near = 1; sol.shadow.camera.far = 1400
cena.add(...luzes.todas)
const ar = criarAr(uni), matChao = materialDoTerreno(uni), matAgua = materialDaAgua(uni), matPredio = materiaisDePredio(uni), figuras = criarFiguras(renderer, uni, ELEVACAO, { reduz: pequeno ? 2 : 1 })
const contato = criarContato(renderer, uni, { pequeno, camadas: pequeno ? 56 : 144, celas: RENTE, marcas: 48 * 3 }), pes = new Float32Array(48 * 3 * 4)
const contorno = new Line2(new LineGeometry(), new LineMaterial({ color: 0xf2a81d, linewidth: 2.5, depthTest: false, transparent: true })); contorno.renderOrder = 9; contorno.visible = false; contorno.frustumCulled = false; cena.add(contorno)
const bonecos = criarBonecos(uni), fumaca = criarFumaca(uni); cena.add(bonecos.grupo, fumaca.malha)
const retratos = criarRetratos(renderer, uni, { pequeno, semAr: ar.semAr }); cena.add(retratos.malha)
const floreiras = criarFloreiras(figuras, cena)
const reflexo = criarReflexo(renderer, uni, { pequeno }), nuvens = criarNuvens(renderer, uni, { pequeno })
cena.add(nuvens.manto)
const poeira = criarPoeira(uni, { pequeno, calmo: matchMedia('(prefers-reduced-motion: reduce)').matches }); cena.add(poeira.malha)
const lumes = criarLumes(uni); cena.add(lumes.malha)
const moradores = criarMoradores(), canteiros = criarCanteiros({ cena, matPredio, uni })
for (const m of new Set(bonecos.grupo.children.map((o) => o.material))) comNevoa(m, uni)

// Link the programs while the workers build the village. Reading program parameters on the first draw
// can otherwise stop a whole frame for each new material. Reflections use the linear offscreen variants.
if (!pequeno && renderer.extensions.has('KHR_parallel_shader_compile')) {
  const g = new THREE.BufferGeometry(), refletidos = new THREE.Mesh(g, [figuras.material, matPredio.pronto.solido])
  refletidos.add(new THREE.InstancedMesh(g, figuras.vivos.folha, 1))
  renderer.compile(refletidos, camera, cena)
  renderer.compile(new THREE.Mesh(g, [matChao, matAgua]), camera, cena)
  renderer.compile(bonecos.grupo, camera, cena)
  renderer.compile(poeira.malha, camera, cena)
  const sombras = canteiros.preparar(renderer, camera)
  renderer.setRenderTarget(figuras.alvoSol)
  contato.compilar()
  sombras.add(new THREE.Mesh(g, [matPredio.pronto.sombra, figuras.sombra, bonecos.grupo.children[0].customDepthMaterial]))
  renderer.compile(sombras, camera, cena)
  renderer.compile(refletidos, camera, cena)
  renderer.setRenderTarget(null)
}

// --- what the camera sees ---
const dir = () => ({ dx: Math.cos(vista.giro), dz: -Math.sin(vista.giro), fx: Math.sin(vista.giro), fz: Math.cos(vista.giro) })
const faixas = new Map() // lowest and highest ground of a square, guessed
const faixaDe = (n, i, j) => {
  const k = chave(n, i, j), p = pedacos.get(k)
  if (p?.r) return p.faixa
  if (!faixas.has(k)) { const L = LADO[n]; let a = Infinity, b = -Infinity; for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) { const h = bruto.terra.macro((i + u / 4) * L, (j + v / 4) * L); a = Math.min(a, h); b = Math.max(b, h) } faixas.set(k, [a - 3 - n, b + 4 + n * 3]) }
  return faixas.get(k)
}
// Squares of one size that touch the view, nearest first. `sobra` widens the view.
function emVista(n, sobra = 0) {
  const L = LADO[n], { dx, dz, fx, fz } = dir(), H = vista.alt * (1 + sobra), W = H * camera.aspecto, lista = [], R = Math.ceil((Math.hypot(W, H / SE) + 60) / L), ci = Math.floor(vista.x / L), cj = Math.floor(vista.z / L)
  for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
    const cx = (i + 0.5) * L - vista.x, cz = (j + 0.5) * L - vista.z, meio = (Math.abs(dx) + Math.abs(dz)) * L / 2, u = cx * dx + cz * dz
    if (Math.abs(u) > W + meio + 3) continue
    const w = -(cx * fx + cz * fz) * SE, f = (Math.abs(fx) + Math.abs(fz)) * (L / 2) * SE, [a, b] = faixaDe(n, i, j)
    if (w + f + (b - vista.y + 6) * CE < -H || w - f + (a - vista.y) * CE > H) continue
    lista.push({ n, i, j, k: chave(n, i, j), d: Math.hypot(cx, cz) })
  }
  return lista.sort((a, b) => a.d - b.d)
}

// --- what to ask for next ---
function planejar() {
  // Textures sometimes arrive before the starting village. The origin is not the camera's destination.
  if (!comeco) return
  const h = alvo.alt, q = h < TROCA[0] ? 0 : h < TROCA[1] ? 1 : 2
  // A little slack, so standing on the limit does not swing back and forth.
  if (q !== quer && !(Math.abs(h - TROCA[Math.min(q, quer)]) < h * 0.06)) quer = q
  const lista = emVista(quer), falta = lista.filter((p) => !pedacos.get(p.k)?.r)
  if (nivel !== quer && !falta.length) { nivel = quer; sombraVelha = true }
  if (!visiveis.length) nivel = quer
  const vistos = nivel === quer ? lista : emVista(nivel)
  const agora = new Set(vistos.map((p) => p.k))
  for (const [k, p] of pedacos) if (p.r && pintadas === PINTURAS && p.grupo.visible !== agora.has(k)) { p.grupo.visible = agora.has(k); if (p.marcas) contato.sujar(); sombraVelha = true }
  visiveis = vistos.map((p) => pedacos.get(p.k)).filter((p) => p?.r)
  folhas = visiveis.flatMap((p) => (p.grupo.visible ? p.grupo.children.filter((m) => m.userData.agua) : []))
  // Squares of the detail that is still arriving count as used, or a wide view would throw them away before showing them.
  const t = (plano = performance.now()); for (const p of visiveis) p.usado = t; for (const { k } of lista) { const p = pedacos.get(k); if (p) p.usado = t }
  // The life of each village in sight, and the houses its people have begun.
  if (vista.alt < 90) for (const n of [...nomes.values()].sort((a, b) => Math.hypot(a.x - vista.x, a.z - vista.z) - Math.hypot(b.x - vista.x, b.z - vista.z))) if (Math.hypot(n.x - vista.x, n.z - vista.z) < Math.min(150, vista.alt * Math.max(1.6, camera.aspecto)) + 45 && moradores.pedir(n.id)) vivos.push({ vida: n })
  // Detailed buildings: those of the squares in sight. From afar they are only needed for their portraits.
  const fonte = visiveis, vao = new Map()
  for (const p of fonte) for (const o of p.r.obras) if (naTela(o)) vao.set(o.id, o)
  obrasVistas = [...vao.values()]
  for (const [id, o] of obras) { o.vista = vao.has(id); if (o.vista) o.usado = t }
  vestirObras()
  const perto = (o) => Math.hypot(o.x - vista.x, o.z - vista.z)
  const novas = obrasVistas.filter((o) => !obras.has(o.id)).sort((a, b) => perto(a) - perto(b))
  pedidos = [...falta.filter((p) => !pedacos.has(p.k)), ...novas, ...(captura || oficiais.local || pequeno ? [] : emVista(quer, 0.45).filter((p) => !pedacos.has(p.k)))]
  oficiais.servir()
}
// Each building in one of three ways: the building itself, its portrait, or (until the workers finish it) a sketch.
const CHEGA = 420
let retratadas = [], semRetrato = 0, espera = 0
function vestirObras() {
  const t = performance.now(), longe = nivel === 2, parado = Math.abs(alvo.giro - vista.giro) < 1e-4, pode = longe && uni.uCasas.value >= 1 && modelos === FICHAS.length, lista = [], faltam = []
  // The portraits are taken a little before they are needed, so nothing changes when the detail does.
  if (parado && modelos === FICHAS.length && (longe || Math.max(alvo.alt, vista.alt) > TROCA[1] * 0.8)) for (const o of obras.values()) if (o.vista && o.malha && !o.roupa && !retratos.valido(o, vista.giro) && retratos.cabe(o)) faltam.push(o)
  semRetrato = longe ? faltam.length : 0
  // With nothing missing, the ones taken in an older light are taken again, oldest first.
  if (longe && parado && !faltam.length && ++espera % 3 === 0) {
    const velhos = [...obras.values()].filter((o) => o.vista && o.malha && !o.roupa && retratos.valido(o, vista.giro) && retratos.velho(o)).slice(0, captura ? 400 : 3)
    if (velhos.length) retratos.tirar(velhos, vista.giro, velhos.length, obras.values())
  }
  if (faltam.length) { faltam.sort((a, b) => Math.hypot(a.x - vista.x, a.z - vista.z) - Math.hypot(b.x - vista.x, b.z - vista.z)); retratos.tirar(faltam, vista.giro, captura ? 12 : pequeno ? 1 : 3, obras.values()) }
  for (const o of obras.values()) {
    if (!o.malha) continue
    const com = pode && o.vista && !o.roupa && retratos.valido(o, vista.giro), inteiro = o.vista && !com && (!longe || uni.uCasas.value >= 1), g = o.malha.grupo
    if (com && !o.com) o.desde = o.cedeu === 2 || captura || calmo ? -1e9 : t // only a sketch needs time to give way
    o.com = com
    if (com) lista.push(o)
    const ve = inteiro || (com && o.malha.rodas.length > 0)
    if (inteiro && (!g.visible || o.cedeu !== 2)) sombraVelha = true
    if (g.visible !== ve) { g.visible = ve; if (!longe) sombraVelha = true }
    o.malha.modo(com ? 'rodas' : 'inteiro')
    o.cedeu = com ? (t - o.desde > CHEGA ? 1 : 0) : inteiro ? 2 : 0
    if (longe) { const e = esbocoDe.get(o.id); if (e && matPredio.ceder(e.fila, e.i, o.cedeu)) sombraVelha = true }
  }
  retratadas = lista
  retratos.mostrar(lista, vista, (o) => Math.min(1, (t - o.desde) / CHEGA), [camera.near, camera.far])
}
const esbocoDe = new Map() // which sketch stands for each building
const naTela = (o) => { const { dx, dz, fx, fz } = dir(), x = o.x - vista.x, z = o.z - vista.z, H = vista.alt, R = o.raio + 3; return Math.abs(x * dx + z * dz) < H * camera.aspecto + R && Math.abs(-(x * fx + z * fz) * SE + (o.y - vista.y + o.alto / 2) * CE) < H + R + o.alto }
function proximo() {
  const v = versao, deste = (f) => (r) => { if (v === versao && r) f(r) }
  if (pergunta) { const { pedido, pronto } = pergunta; pergunta = null; return { pedido: { ...pedido, mundo }, pronto: deste(pronto) } }
  if (!comeco && !comecando) { comecando = true; return { pedido: { faz: 'comecar', mundo, repartir: oficiais.total > 1 }, pronto: (r) => { comecando = false; if (v === versao && r) chegar(r); else planejar() } } }
  // The land waits for what it is made of, and all of it is painted at once by whoever is free.
  if (pinturas.length) { const q = pinturas.shift(); return { pedido: q[1], pronto: (r) => { if (!r) { pinturas.push(q); return } chegou(uni[q[0]].value, r.dados); if (++pintadas === PINTURAS) planejar() } } }
  // The worker that found the village already knows its roads and lots. Give it the central square straight away.
  if (modelosFaltando.length && !(oficiais.total >= 4 && comeco && !pedacos.size && pedidos.length)) {
    const giros = modelosFaltando.shift()
    return { pedido: { faz: 'modelo', ficha: giros[0] }, pronto: (r) => {
      if (!r) { modelosFaltando.push(giros); return }
      figuras.receber(giros, r)
      modelos += giros.length
      if (modelos === FICHAS.length) { figuras.prontas(); sombraVelha = true }
    } }
  }
  // Dispatch the visible ground first. Larger pools can then plan village life alongside the buildings.
  if (vivos.length && !vivendo && (!pedidos.length || (oficiais.total > 4 && !pedidos[0].k))) {
    const p = vivos.shift(), pronto = (f) => (r) => { vivendo--; if (v === versao && r) f(r) }
    vivendo++
    if (p.vida) {
      const { i, j, id } = p.vida
      const inicial = !pequeno && !oficiais.local && comeco?.vila?.i === i && comeco.vila.j === j
      return { pedido: { faz: 'vida', mundo, i, j, preparar: inicial ? relogio.agora : null }, pronto: pronto((r) => { moradores.receber(id, r); mudou = true }) }
    }
    const q = p.canteiro
    return { pedido: { faz: 'canteiro', mundo, i: q.i, j: q.j, k: q.k }, pronto: pronto((r) => { canteiros.receber(q.chave, q.obra, r); canteiros.sitios.get(q.chave).rente = contato.guardar(r.rente); sombraVelha = true }) }
  }
  while (pedidos.length) {
    const p = pedidos.shift()
    if (p.k) {
      if (pedacos.has(p.k)) continue
      pedacos.set(p.k, { ...p })
      return { partida: comeco.partida, pedido: { faz: 'terreno', mundo, nivel: p.n, i: p.i, j: p.j }, pronto: (r) => { if (v !== versao) return; if (!r) { pedacos.delete(p.k); return } receberPedaco(p, r) } }
    }
    if (obras.has(p.id)) continue
    obras.set(p.id, { ...p })
    return { pedido: { faz: 'obra', mundo, id: p.id, x: p.x, z: p.z }, pronto: (r) => { if (v !== versao) return; if (!r) { obras.delete(p.id); return } receberObra(p, r) } }
  }
  // Nothing left to ask: the buildings in sight are gone over again, one at a time, to leave out the faces nobody can see.
  const o = !enxugando && oficiais.total > 1 && nivel < 2 && quer < 2 && obrasVistas.map((q) => obras.get(q.id)).find((q) => q?.malha && !q.enxuta)
  if (o) { o.enxuta = true; enxugando++; return { pedido: { faz: 'enxugar', mundo, id: o.id, x: o.x, z: o.z }, pronto: (r) => { enxugando--; if (r && obras.get(o.id) === o) o.malha.enxugar(r.partes) } } }
  return null
}

function receberPedaco(p, r) {
  const L = LADO[p.n], g = new Firme(), x0 = p.i * L, z0 = p.j * L, meio = (r.baixo + r.alto) / 2, esfera = new THREE.Sphere(new THREE.Vector3(L / 2, meio, L / 2), L * 0.72 + (r.alto - r.baixo) / 2 + 6)
  g.position.set(x0, 0, z0)
  g.add(malhaDoTerreno(r, matChao, L))
  if (r.agua) g.add(malhaDaAgua(r.agua, matAgua, L))
  const c = r.grandes * 8
  if (c) g.add(figuras.malha(r.plantas.subarray(0, c), { esfera }))
  if (c < r.plantas.length) g.add(figuras.malha(r.plantas.slice(c), { esfera, comSombra: false }))
  let fila = null
  if (r.esbocos) { fila = matPredio.reservar(); g.add(malhaDeEsbocos(r.esbocos, matPredio, fila)); r.obras.forEach((o, i) => esbocoDe.set(o.id, { fila, i: Math.min(i, 63) })) }
  g.visible = false
  cena.add(g)
  const marcas = p.n < 2 ? marcasDe(r.plantas, x0, z0) : null
  pedacos.set(p.k, { ...p, r, fila, marcas, grupo: g, faixa: [r.baixo, r.alto], usado: performance.now() })
  ar.outraTerra()
  // Remembered after it is dropped, or a square on the rim looks in sight again and is asked for over and over.
  faixas.set(p.k, [r.baixo, r.alto])
  for (const v of r.vilas) nomear(v)
  mudou = true
  esquecer()
}
// What each square of land leaves on that map with its plants, rocks and sheep.
const PES = FICHAS.map((f) => PE[f.sp.split('-')[0]] ?? null)
function marcasDe(plantas, x0, z0) {
  const l = []
  for (let i = 0; i < plantas.length; i += 8) { const q = PES[Math.floor(plantas[i + 4])]; if (q) l.push(x0 + plantas[i], z0 + plantas[i + 2], q[0] * plantas[i + 3], q[1]) }
  return l.length ? contato.marcas(Float32Array.from(l)) : null
}
function receberObra(p, r) {
  const m = malhaDePredio(r.partes, matPredio, p), o = { ...p, bocas: r.bocas, janelas: r.janelas, lampada: r.lampada, rente: r.rente && contato.guardar(r.rente), malha: m, nasce: performance.now(), usado: performance.now() }
  const flor = r.plantas.filter((f) => f.ficha >= 0)
  // Everything that grows on the building hides with it while it is not up.
  m.grupo.add((o.flora = new THREE.Group()))
  // Flowers of the building stand in the world, because pictures always face the camera.
  const c = Math.cos(p.giro), k = Math.sin(p.giro), lugar = (f) => [f.x * c + f.z * k, f.y, f.z * c - f.x * k]
  if (flor.length) { const d = new Float32Array(flor.length * 8); flor.forEach((f, i) => d.set([...lugar(f), f.k ?? 1, f.ficha, f.tom ?? 0, i, f.brilho ?? 1], i * 8)); o.flora.add((o.flores = floreiras.guardar(d, p.giro))) }
  for (const h of r.plantas) if (h.ficha < 0) { const a = FICHAS.findIndex((f) => f.sp === 'hera' && f.v === (h.v ?? 0) % 4), q = figuras.malhas[a]; if (!q) continue; const e = new THREE.InstancedMesh(q.geometry, figuras.vivos.folha, 1); e.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(h.x, h.y, h.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.giro ?? 0), new THREE.Vector3().setScalar(h.k ?? 1))); e.receiveShadow = true; o.flora.add(e) }
  if (captura || calmo || nivel === 2) o.nasce = -1e9
  else m.vestir(o.roupa = matPredio.nascendo())
  m.grupo.visible = false
  cena.add(m.grupo)
  obras.set(p.id, o)
  mudou = true
}
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
let mudou = true
// The oldest things nobody looks at go first.
let plano = 0
function esquecer() {
  const velhos = (mapa, max, soltar) => { const l = [...mapa].filter(([, p]) => p.grupo || p.malha); if (l.length <= max) return; for (const [k, p] of l.filter(([, p]) => p.usado < plano).sort((a, b) => a[1].usado - b[1].usado).slice(0, l.length - max)) { soltar(p); mapa.delete(k) } }
  velhos(pedacos, pequeno ? 60 : 130, soltarPedaco); velhos(obras, pequeno ? 45 : 130, soltarObra)
  if (faixas.size > 4000) faixas.clear()
}
const soltarPedaco = (p) => { if (p.marcas) contato.tirar(p.marcas); if (p.fila !== null) { matPredio.soltar(p.fila); for (const o of p.r.obras) esbocoDe.delete(o.id) } cena.remove(p.grupo); p.grupo.traverse((o) => { if (o.geometry) soltar(o.geometry) }) }
const soltarObra = (o) => { contato.devolver(o.rente); retratos.devolver(o); cena.remove(o.malha.grupo); o.malha.liberar(); if (o.flores) soltar(o.flores.geometry) }

// --- a new world ---
function criar(leva) {
  versao++
  for (const p of pedacos.values()) if (p.r) soltarPedaco(p)
  for (const o of obras.values()) if (o.malha) soltarObra(o)
  pedacos.clear(); obras.clear(); ar.outraTerra(); faixas.clear(); visiveis = []; obrasVistas = []; pedidos = []
  vivos = []; moradores.limpar(); for (const s of canteiros.sitios.values()) contato.devolver(s.rente); canteiros.limpar(); pedidas.clear()
  for (const n of nomes.values()) n.el.remove(); nomes.clear(); emOrdem = null; folhas = []
  fecharCartao()
  abrirMundo(leva)
}
// `lugar` is where to begin when that is known already; otherwise the village to begin at is looked for.
function abrirMundo(leva, lugar = null) {
  relogio.abrir()
  bruto = criarEngine(mundo)
  comeco = leva ? lugar : { fica: true }
  comecando = false
  $('semente').textContent = mundo.semente
  try { history.replaceState(null, '', `#m=${mundo.semente}${DIAIS.filter((k) => mundo.ajustes[k] !== 0.5).map((k) => `&${k}=${Math.round(mundo.ajustes[k] * 100)}`).join('')}`) } catch { /* some viewers keep the address to themselves */ }
  if (leva) oficiais.servir(); else planejar()
}
function chegar(c) { comeco = c; vista.x = alvo.x = c.x; vista.z = alvo.z = c.z; vista.y = alvo.y = c.y; mudou = true; planejar() }

// --- names of the villages ---
const nomes = new Map(), v3 = new THREE.Vector3()
function nomear(v) { if (nomes.has(v.id)) return; const el = document.createElement('button'); el.className = 'nome'; el.innerHTML = `<b></b>`; el.firstChild.textContent = v.nome; el.onclick = () => irPara(v); $('nomes').append(el); nomes.set(v.id, { ...v, el, on: null }); emOrdem = null }
function irPara(v) { alvo.x = v.x; alvo.z = v.z; if (alvo.alt > TROCA[1] * 0.8) alvo.alt = TROCA[1] * 0.45 }
let emOrdem = null
const nomesVistos = new Float64Array(8)
function porNomes() {
  const W = innerWidth, H = innerHeight, postos = [], agora = [vista.x, vista.y, vista.z, vista.alt, vista.giro, W, H, passo]
  // A name moves only when the view does: by more than a thirtieth of a point of the screen.
  if (emOrdem && agora.every((v, i) => Math.abs(v - nomesVistos[i]) <= (i < 3 ? vista.alt * 1e-4 : i < 5 ? 1e-5 : 0))) return
  nomesVistos.set(agora)
  emOrdem ??= [...nomes.values()].sort((a, b) => b.casas - a.casas)
  for (const n of emOrdem) {
    v3.set(n.x, n.y + 11, n.z).project(camera)
    const x = (v3.x * 0.5 + 0.5) * W, y = (0.5 - v3.y * 0.5) * H, larg = n.nome.length * 7.3 + 20, on = passo > 2 && vista.alt > 15 && x > larg / 2 && x < W - larg / 2 && y > 60 && y < H - 70 && !postos.some(([a, b, l]) => Math.abs(a - x) < (l + larg) / 2 + 4 && Math.abs(b - y) < 30)
    if (on) { postos.push([x, y, larg]); n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)` }
    if (on !== n.on) { n.on = on; n.el.classList.toggle('on', on); n.el.tabIndex = on ? 0 : -1 }
  }
}

// --- the answer to a touch ---
function raio(px, py) {
  const { dx, dz, fx, fz } = dir(), a = ((px / innerWidth) * 2 - 1) * vista.alt * camera.aspecto, b = (1 - (py / innerHeight) * 2) * vista.alt
  // From above the highest thing down to under the lowest.
  const p = [vista.x + dx * a - fx * b * SE, vista.y + b * CE, vista.z + dz * a - fz * b * SE], n = [fx * CE, SE, fz * CE], em = (y) => { const t = (y - p[1]) / n[1]; return p.map((v, i) => v + n[i] * t) }
  let alto = 3, baixo = 0; for (const q of visiveis) { alto = Math.max(alto, q.r.alto); baixo = Math.min(baixo, q.r.baixo) }
  return { de: em(alto + 12), para: em(baixo - 1) }
}
function perguntar(px, py) {
  const b = quemEsta(px, py)
  if (b) { seguido = b; olhado = null; responder(sobreAlguem(b)); return }
  seguido = null
  const obra = uni.uCasas.value > 0.9 ? canteiros.tocar(raio(px, py), relogio.agora) : null
  if (obra) { olhado = obra; responder(sobreAObra(obra)); return }
  olhado = null; pergunta = { pedido: { faz: 'tocar', hora: horaVista, ...raio(px, py) }, pronto: (r) => { if (r.casa) olhado = r; responder(r.casa ? sobreACasa(r) : r) } }; oficiais.servir()
}
// Who is at home comes first in the dark; the reasons of the house are the same at any hour.
const quemDorme = (gente, id) => casaDeNoite(gente, id, relogio.agora, horaDe(relogio.agora), diz) ?? []
const sobreACasa = (r) => ({ ...r, razoes: [...quemDorme([...moradores.vilas.values()].flatMap((v) => v?.gente ?? []), r.casa), ...r.razoes] })
// What somebody is doing now, and why.
const sobreAlguem = (b) => ({ nome: b.cargo ? `${b.cargo}` : b.nome, onde: b.vila, razoes: [b.faz], ponto: [b.x, b.y, b.z], anel: true })
// Where a building site stands: its stage, what is left, who is on it and what lies in the heaps.
function sobreAObra(chave) {
  if (chave.casa) return sobreACasa(chave)
  const s = canteiros.sitios.get(chave), o = s.obra, l = o.lote, t = relogio.agora, k = canteiros.etapaEm(o, t), [id] = chave.split('/'), r = moradores.vilas.get(id), razoes = []
  if (t >= o.t1) razoes.push(diz('Obra terminada: já tem morador.', 'The work is done: somebody lives here now.'), ...quemDorme(r.gente, l.id), ...l.porque)
  else {
    razoes.push(diz(`Agora: ${o.etapas[k].nome.toLowerCase()} (etapa ${k + 1} de ${o.etapas.length}).`, `Now: ${o.etapas[k].nome.toLowerCase()} (stage ${k + 1} of ${o.etapas.length}).`))
    if (k + 1 < o.etapas.length) razoes.push(diz('Falta: ', 'Still to come: ') + `${o.etapas.slice(k + 1).map((e) => e.nome.toLowerCase()).join('; ')}.`)
    const quem = r.gente.filter((p) => p.obra && estadoDe(p, t)?.s.obra === o.k).map((p) => p.cargo.toLowerCase())
    if (quem.length) razoes.push(diz('Trabalham aqui: ', 'Working here: ') + `${quem.join(', ')}.`)
    else if (r.gente.some((p) => p.obra && estadoDe(p, t)?.s.some)) razoes.push(diz('Ninguém trabalha aqui no escuro: a obra continua de manhã.', 'Nobody works here in the dark: the building goes on in the morning.'))
    const tem = s.montes.filter((m) => m.tem > 0).map((m) => `${m.nome.toLowerCase()} ${m.tem}`)
    razoes.push(tem.length ? diz('No canteiro: ', 'On the site: ') + `${tem.join(', ')}.` : diz('Sem material no canteiro agora.', 'No material on the site right now.'))
  }
  const c = Math.cos(l.giro), q = Math.sin(l.giro), volta = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([a, b]) => { const u = a * (l.L / 2 + 0.3), w = b * (l.D / 2 + 0.3); return [l.x + u * c + w * q, l.y + 0.08, l.z - u * q + w * c] })
  return { nome: t >= o.t1 ? l.nome : diz('Obra: ', 'Building site: ') + l.nome.toLowerCase(), onde: r.v.nome, razoes, ponto: [l.x, l.y, l.z], volta: Float32Array.from(volta) }
}
let resposta = null
function responder(r) {
  resposta = r
  $('cartao').querySelector('h2').textContent = r.nome[0].toUpperCase() + r.nome.slice(1)
  const onde = $('cartao').querySelector('p'); onde.textContent = r.onde ?? ''; onde.hidden = !r.onde
  $('cartao').querySelector('ul').replaceChildren(...r.razoes.map((t) => Object.assign(document.createElement('li'), { textContent: t })))
  $('cartao').hidden = false
  contorno.visible = true
  if (r.anel) return
  const q = r.volta ?? Float32Array.from(Array.from({ length: 25 }, (_, k) => [r.ponto[0] + Math.cos((k / 24) * 6.2832) * 0.7, r.ponto[1] + 0.1, r.ponto[2] + Math.sin((k / 24) * 6.2832) * 0.7]).flat())
  tracar(q)
}
// Points are measured from the first one, so the line stays steady far from the centre of the world.
function tracar(q) { const o = [q[0], q[1], q[2]]; contorno.position.set(...o); contorno.geometry.dispose(); contorno.geometry = new LineGeometry().setPositions(Array.from(q, (v, i) => v - o[i % 3])) }
function fecharCartao() { $('cartao').hidden = true; contorno.visible = false; resposta = null; seguido = null; olhado = null }

// --- layers, one cause after the other ---
const CAMADAS = [{ uRelevo: 1, uClima: 0, uAguas: 0, uVias: 0, uCampos: 0, uCasas: 0, uMata: 0 }, { uAguas: 1 }, { uRelevo: 0, uClima: 1 }, { uClima: 0, uVias: 1 }, { uCampos: 1, uCasas: 1 }, { uMata: 1 }].reduce((l, c) => [...l, { ...l.at(-1), ...c }], []).map(Object.entries)
const botoes = [...$('camadas').children]
function mostrar(k) { passo = k; botoes.forEach((b, i) => { b.setAttribute('aria-pressed', i === k); b.classList.toggle('feita', i < k) }) }
botoes.forEach((b, i) => (b.onclick = () => mostrar(i)))

// --- hands ---
const dedos = new Map(), tela = $('cena')
let toque = null, pinca = null
const arrastar = (dx, dy) => { const { dx: rx, dz: rz, fx, fz } = dir(), k = (2 * vista.alt) / innerHeight; alvo.x -= rx * dx * k + (fx * dy * k) / SE; alvo.z -= rz * dx * k + (fz * dy * k) / SE; vista.x -= rx * dx * k + (fx * dy * k) / SE; vista.z -= rz * dx * k + (fz * dy * k) / SE }
// Zooming keeps the point under the finger where it is.
const aproximar = (f, px, py) => { const antes = alvo.alt; alvo.alt = limitar(antes * f, PERTO, LONGE); const { dx, dz, fx, fz } = dir(), a = ((px / innerWidth) * 2 - 1) * camera.aspecto, b = ((py / innerHeight) * 2 - 1) / SE, d = antes - alvo.alt; alvo.x += (dx * a + fx * b) * d; alvo.z += (dz * a + fz * b) * d }
tela.addEventListener('pointerdown', (e) => { tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); toque = dedos.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), giro: e.button === 2 || e.shiftKey, longe: 0 } : null; pinca = null })
tela.addEventListener('pointermove', (e) => {
  const d = dedos.get(e.pointerId)
  if (!d) return
  const [x, y] = d, nx = e.clientX, ny = e.clientY
  dedos.set(e.pointerId, [nx, ny])
  if (dedos.size === 1) { if (toque) { toque.longe += Math.hypot(nx - x, ny - y); if (toque.longe < 6) return } if (toque?.giro) alvo.giro -= (nx - x) * 0.006; else arrastar(nx - x, ny - y); return }
  const [[ax, ay], [bx, by]] = [...dedos.values()], q = { d: Math.hypot(ax - bx, ay - by), a: Math.atan2(by - ay, bx - ax), x: (ax + bx) / 2, y: (ay + by) / 2 }
  if (pinca) { aproximar(pinca.d / Math.max(20, q.d), q.x, q.y); arrastar(q.x - pinca.x, q.y - pinca.y); const g = Math.atan2(Math.sin(q.a - pinca.a), Math.cos(q.a - pinca.a)); alvo.giro += g }
  pinca = q
})
const solta = (e) => { const era = toque; dedos.delete(e.pointerId); pinca = null; toque = null; if (e.type === 'pointerup' && era && !era.giro && era.longe < 6 && performance.now() - era.t < 600) perguntar(e.clientX, e.clientY) }
tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta)
tela.addEventListener('contextmenu', (e) => e.preventDefault())
// The wheel zooms over a village's name too.
for (const el of [tela, $('nomes')]) el.addEventListener('wheel', (e) => { e.preventDefault(); aproximar(Math.exp(limitar(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY) }, { passive: false })
const teclas = new Set(), virar = (k) => { alvo.giro = (Math.round((alvo.giro - Math.PI / 4) / (Math.PI / 4)) + k) * (Math.PI / 4) + Math.PI / 4 }
addEventListener('keydown', (e) => { if (e.target.matches('input')) return; const k = e.key.toLowerCase(); if (k === 'q' || k === 'e') { if (!e.repeat) virar(k === 'q' ? -1 : 1) } else if (k === '+' || k === '=') alvo.alt = limitar(alvo.alt / 1.3, PERTO, LONGE); else if (k === '-') alvo.alt = limitar(alvo.alt * 1.3, PERTO, LONGE); else if (k === 'escape') { fecharCartao(); $('ajustes').hidden = true; $('abrir').setAttribute('aria-expanded', false) } else if (/^[1-6]$/.test(k)) mostrar(+k - 1); else teclas.add(k) })
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase())); addEventListener('blur', () => teclas.clear())
$('esquerda').onclick = () => virar(-1); $('direita').onclick = () => virar(1)
$('fechar').onclick = fecharCartao
$('outro').onclick = () => { mundo.semente = 1 + Math.floor(Math.random() * 99999); criar(true) }
$('abrir').onclick = () => { const a = $('ajustes').hidden; $('ajustes').hidden = !a; $('abrir').setAttribute('aria-expanded', a) }
for (const k of DIAIS) { const i = $(k); i.value = mundo.ajustes[k] * 100; i.onchange = () => { mundo.ajustes[k] = i.value / 100; criar(true) } }

// --- every frame ---
function medir() { const dpr = Math.min(devicePixelRatio || 1, pequeno ? 2 : 2) * escala; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspecto = innerWidth / innerHeight; mudou = true }
let escala = 1
addEventListener('resize', medir)
const alturaEm = (x, z) => { for (const p of visiveis) { const L = LADO[p.n], u = x / L - p.i, v = z / L - p.j; if (u >= 0 && v >= 0 && u < 1 && v < 1) return p.r.altura[Math.round(u * N) + Math.round(v * N) * (N + 1)] } return null }
// How dry and bare the ground is at a point in sight, from the same numbers that colour it; the dew of a misty morning holds it down.
function secura(x, z) {
  for (const p of visiveis) {
    const L = LADO[p.n], u = x / L - p.i, v = z / L - p.j
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue
    const q = (Math.round(u * N) + Math.round(v * N) * (N + 1)) * 4, { dist, clima, lavra } = p.r, metros = (b) => DIST[0] + (b / 255) * (DIST[1] - DIST[0])
    return terraSeca({ via: metros(dist[q]), agua: metros(dist[q + 1]), lote: metros(dist[q + 2]), acesso: (lavra[q + 3] / 255) * 4 - 1, calcado: lavra[q + 2] / 255, umido: clima[q] / 255, orvalho: neblinaNaHora(horaVista) * 0.85 })
  }
  return 0
}
function enquadrar() {
  const H = vista.alt, W = H * camera.aspecto, { fx, fz } = dir()
  camera.left = -W; camera.right = W; camera.top = H; camera.bottom = -H
  camera.position.set(vista.x + fx * CE * 600, vista.y + SE * 600, vista.z + fz * CE * 600); camera.up.set(0, 1, 0); camera.lookAt(vista.x, vista.y, vista.z)
  camera.updateProjectionMatrix(); camera.updateMatrixWorld()
  uni.uPixel.value = (2 * H) / renderer.domElement.height
}
const sx = new THREE.Vector3(), sy = new THREE.Vector3(), sombraAntes = { sol: new THREE.Vector3(), R: 0, x: 1e9, y: 0, z: 0 }
function iluminar() {
  // The box of shadows is a little wider than the view and follows it in steps of 1/24 of its size, whole pixels of its own each:
  // edges do not crawl, and walking redraws it now and then instead of on every frame.
  const H = vista.alt, need = Math.hypot(H * camera.aspecto, H / SE) * 1.09 + 8, R = 1.2 ** Math.ceil(Math.log(need) / Math.log(1.2)), t = (2 * R) / sol.shadow.mapSize.x, passo = t * Math.round(sol.shadow.mapSize.x / 48)
  sx.set(SOL.z, 0, -SOL.x).normalize(); sy.crossVectors(SOL, sx)
  const u = Math.round((vista.x * sx.x + vista.y * sx.y + vista.z * sx.z) / passo) * passo, v = Math.round((vista.x * sy.x + vista.y * sy.y + vista.z * sy.z) / passo) * passo, w = Math.round((vista.x * SOL.x + vista.y * SOL.y + vista.z * SOL.z) / 8) * 8
  const x = sx.x * u + sy.x * v + SOL.x * w, y = sx.y * u + sy.y * v + SOL.y * w, z = sx.z * u + sy.z * v + SOL.z * w
  if (R === sombraAntes.R && SOL.equals(sombraAntes.sol) && Math.hypot(x - sombraAntes.x, y - sombraAntes.y, z - sombraAntes.z) < t * 0.5) return false
  Object.assign(sombraAntes, { R, x, y, z }); sombraAntes.sol.copy(SOL)
  sol.target.position.set(x, y, z); sol.position.set(x + SOL.x * 700, y + SOL.y * 700, z + SOL.z * 700); sol.target.updateMatrixWorld()
  const c = sol.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); amaciar(sol); sol.shadow.normalBias = t * 1.1; sol.shadow.bias = -0.00012
  return true
}
// --- the hour: the sun, the lamps and the colours follow the world's clock ---
// The sun moves in steps of about half a degree: between two of them the shadows stand still and need not be painted.
const PASSOS_DO_SOL = 32
let horaVista = null
function anoitecer() {
  const h = Math.round((horaFixa ?? horaDe(relogio.agora)) * PASSOS_DO_SOL) / PASSOS_DO_SOL % 24
  if (h !== horaVista) {
    const firme = luz.firme, x = SOL.x, z = SOL.z
    horaVista = h; porHora(h); luzes.vestir(); revelar(renderer); cena.background = revelada(0xe4ecec).multiply(new THREE.Color(...luz.luz))
    if (luz.firme > 0 && (SOL.x !== x || SOL.z !== z || !firme)) sombraVelha = true
    // The portraits stay a little behind: every quarter of an hour while the light changes, and as lamps go out.
    retratos.iluminar(Math.round(h * 4))
  }
  if (modelos === FICHAS.length && figuras.acompanhar(vista.giro, vista.giro === alvo.giro)) sombraVelha = true
}
// --- people on their errands and the houses they build: both follow from the world's clock ---
let seguido = null, olhado = null, escrito = 0, aVista = []
function viver(dt) {
  if (!captura) relogio.andar(dt)
  const t = relogio.agora, casas = uni.uCasas.value > 0.9
  // Ask for a site's pieces once its work has begun.
  for (const [id, r] of moradores.vilas) if (r) for (const obra of r.obras) {
    const chave = `${id}/${obra.k}`
    if (t >= obra.t0 && !pedidas.has(chave)) { pedidas.add(chave); vivos.unshift({ canteiro: { chave, obra, i: r.v.i, j: r.v.j, k: obra.k } }); oficiais.servir() }
  }
  if (canteiros.atualizar(t, casas)) sombraVelha = true
  const { dx, dz, fx, fz } = dir()
  aVista = nivel < 2 && casas && vista.alt < 48 ? moradores.andar(t, dt, { max: 48, centro: vista, seguido, naTela: (x, y, z) => Math.abs((x - vista.x) * dx + (z - vista.z) * dz) < vista.alt * camera.aspecto + 2 && Math.abs(-((x - vista.x) * fx + (z - vista.z) * fz) * SE + (y - vista.y) * CE) < vista.alt + 3 }) : []
  bonecos.grupo.visible = aVista.length > 0
  if (aVista.length) {
    bonecos.posar(aVista, uni.uTempo.value + 10, () => 0, false)
    if (vista.alt < 40) sombraViva = true
  }
  if (seguido) tracar(Float32Array.from(Array.from({ length: 25 }, (_, k) => [seguido.x + Math.cos((k / 24) * 6.2832) * 0.55, seguido.y + 0.06, seguido.z + Math.sin((k / 24) * 6.2832) * 0.55]).flat()))
  // The open card keeps up with what is happening.
  if ((seguido || olhado) && !$('cartao').hidden && performance.now() - escrito > 700) { escrito = performance.now(); responder(seguido ? sobreAlguem(seguido) : sobreAObra(olhado)) }
}
const pedidas = new Set()
addEventListener('pagehide', () => relogio.gravar())
// Somebody behind a house cannot be touched.
function escondido(b) {
  const { fx, fz } = dir()
  for (const o of [...obras.values(), ...[...canteiros.sitios.values()].filter((s) => relogio.agora >= s.obra.t1).map((s) => ({ ...s.obra.lote, malha: { grupo: { visible: true } } }))]) {
    if (!o.malha?.grupo.visible || Math.hypot(o.x - b.x, o.z - b.z) > 14 + o.raio) continue
    const c = Math.cos(o.giro), k = Math.sin(o.giro)
    for (let t = 0.5; t < 14; t += 0.5) { const x = b.x + fx * CE * t - o.x, y = b.y + 0.9 + SE * t - o.y, z = b.z + fz * CE * t - o.z; if (y > o.alto * 0.85) break; if (Math.abs(x * c - z * k) < o.L / 2 && Math.abs(x * k + z * c) < o.D / 2) return true }
  }
  return false
}
function quemEsta(px, py) { let m = null, e = matchMedia('(pointer: coarse)').matches ? 24 : 15; for (const b of aVista) { if (escondido(b)) continue; v3.set(b.x, b.y + 0.8, b.z).project(camera); const d = Math.hypot((v3.x * 0.5 + 0.5) * innerWidth - px, (0.5 - v3.y * 0.5) * innerHeight - py); if (d < e) { e = d; m = b } } return m }
let fumam = []
function fumegar() {
  const casas = uni.uCasas.value > 0.9
  let n = 0, outros = false
  const conta = (id, lista) => { if (lista.length) { if (fumam[n] !== id) { outros = true; fumam[n] = id } n++ } }
  if (casas) for (const o of obras.values()) if (o.malha && (o.malha.grupo.visible || o.com) && !o.roupa) conta(o.id, o.bocas)
  // New houses smoke once somebody has moved in.
  if (casas && nivel < 2) for (const [chave, s] of canteiros.sitios) if (relogio.agora >= s.obra.t1) conta(chave, s.bocas)
  if (!outros && n === fumam.length) return
  fumam.length = n
  const l = []
  for (const id of fumam) { const o = obras.get(id) ?? canteiros.sitios.get(id), { x, y, z, giro } = o.obra?.lote ?? o, c = Math.cos(giro), k = Math.sin(giro); for (const b of o.bocas) l.push({ obra: id, x: x + b[0] * c + b[2] * k, y: y + b[1], z: z + b[2] * c - b[0] * k }) }
  fumaca.moldar(l.slice(0, 60)); fumaca.atualizar(() => true, uni.uTempo.value, true)
}
function alumiar() {
  if (LUZES.uLume.value.x <= 0) { lumes.malha.visible = false; return }
  const casas = uni.uCasas.value > 0.9 ? [...obras.values()].filter((o) => o.lampada && !o.roupa && (o.com || o.malha.grupo.visible)) : []
  if (uni.uCasas.value > 0.9 && nivel < 2) for (const [id, s] of canteiros.sitios) if (s.lampada && relogio.agora >= s.obra.t1) casas.push({ ...s.obra.lote, id, janelas: s.janelas, lampada: s.lampada })
  lumes.por(casas, uni.uCasas.value > 0.9 ? moradores.lanternas(relogio.agora) : [], vista)
}
// Where houses, trunks and feet meet the ground. From afar it is smaller than a point of the picture and the plot of the house stands for it.
let comPlantas = true, arrumar = 0, semPes = 0, devePes = false, pisados = 0
function encostar(mexeu, mudaram) {
  const H = vista.alt, forca = nivel < 2 ? 1 - THREE.MathUtils.smoothstep(H, TROCA[1] * 0.55, TROCA[1] * 0.92) : 0, casas = uni.uCasas.value, need = Math.hypot(H * camera.aspecto, H / SE) * 1.05 + 1, lado = 2 * 1.2 ** Math.ceil(Math.log(need) / Math.log(1.2)), plantas = uni.uMata.value > 0.5
  // The list of houses is only gone over when one came, went or grew, and now and then for the building sites.
  if (forca > 0 && (mudaram || plantas !== comPlantas || --arrumar < 0)) {
    arrumar = 30
    if (plantas !== comPlantas) contato.sujar()
    comPlantas = plantas
    for (const p of pedacos.values()) if (p.marcas) p.marcas.visible = p.grupo.visible && plantas
    const lista = [...obras.values()].filter((o) => o.rente && o.malha.grupo.visible).map((o) => ({ ...o, forca: o.roupa ? o.roupa.uNasce.value : 1 }))
    if (casas > 0.9) for (const s of canteiros.sitios.values()) if (s.rente && relogio.agora > s.obra.t0) lista.push({ ...s.obra.lote, rente: s.rente, forca: Math.round(limitar((relogio.agora - s.obra.t0) / (s.obra.t1 - s.obra.t0), 0, 1) * 20) / 20 })
    contato.casas(lista)
  }
  // A foot on the ground stays where it is and a lifted one hardly marks it, so every fourth frame is enough, both to look where the feet
  // are and to paint them: each painting is a whole pass to the processor.
  semPes++; devePes ||= mexeu
  // They keep off the frames that repaint the shadows, so that no frame carries both.
  const pisa = devePes && semPes >= (mexeu ? 7 : 4)
  if (pisa) {
    semPes = 0; devePes = false; pisados = 0
    // Feet on a scaffold or a bridge are not on the ground.
    if (forca > 0 && H < 40) for (const b of aVista) if (!b.alto && Math.abs(b.y - (alturaEm(b.x, b.z) ?? b.y)) < 0.35) pisados = pisadas(b, pes, pisados)
  }
  contato.preparar(vista.x, vista.z, lado, forca, pes, H < 40 ? pisados : 0, pisa)
}
let deveReflexo = false, esperaReflexo = 0
let antes = performance.now(), lento = 0, rapido = 0, contar = 0, giroVisto = null, olhada = false
function quadro(agora) {
  const dt = Math.min(0.1, (agora - antes) / 1000), bruta = agora - antes; antes = agora
  if (!captura) uni.uTempo.value += dt
  const lado = (teclas.has('d') || teclas.has('arrowright')) - (teclas.has('a') || teclas.has('arrowleft')), fundo = (teclas.has('s') || teclas.has('arrowdown')) - (teclas.has('w') || teclas.has('arrowup'))
  if (lado || fundo) { const { dx, dz, fx, fz } = dir(), v = vista.alt * 1.1 * dt / Math.hypot(lado, fundo); alvo.x += (dx * lado + (fx * fundo) / SE) * v; alvo.z += (dz * lado + (fz * fundo) / SE) * v }
  const chao = alturaEm(vista.x, vista.z); if (chao !== null) alvo.y = Math.max(0, chao)
  const e = captura ? 1 : 1 - Math.exp(-dt * 9), lentoE = captura ? 1 : 1 - Math.exp(-dt * 3), ant = [vista.x, vista.z, vista.y, vista.alt, vista.giro]
  vista.x += (alvo.x - vista.x) * e; vista.z += (alvo.z - vista.z) * e; vista.alt += (alvo.alt - vista.alt) * e; vista.giro += (alvo.giro - vista.giro) * e; vista.y += (alvo.y - vista.y) * lentoE
  if (Math.abs(alvo.giro - vista.giro) < 1e-3) vista.giro = alvo.giro
  if (Math.abs(ant[0] - vista.x) + Math.abs(ant[1] - vista.z) + Math.abs(ant[2] - vista.y) + Math.abs(ant[3] - vista.alt) + Math.abs(ant[4] - vista.giro) > 1e-4) mudou = true
  // Layers fade in one after the other.
  for (const [k, v] of CAMADAS[passo]) { const u = uni[k], d = v - u.value; if (d) { u.value = captura || calmo || Math.abs(d) < 0.004 ? v : u.value + Math.sign(d) * Math.min(Math.abs(d), dt * (k === 'uMata' || k === 'uCasas' ? 1.1 : 2.2)); if (k === 'uMata' || k === 'uCasas') sombraVelha = true } }
  if (bruto && mudou && (comeco || !visiveis.length)) { mudou = false; if (comeco) planejar() }
  enquadrar()
  // Buildings rise once, and mills turn.
  const casas = uni.uCasas.value
  for (const o of obras.values()) {
    if (!o.malha?.grupo.visible) continue
    const t = Math.min(calmo ? 1 : (agora - o.nasce) / 1100, casas)
    if (t < 1) { o.roupa ??= matPredio.nascendo(); o.roupa.uNasce.value = Math.max(0, t); o.malha.vestir(o.roupa); sombraVelha = true; o.flora.visible = false } else if (o.roupa) { o.malha.vestir(matPredio.pronto); o.roupa.solido.dispose(); o.roupa.sombra.dispose(); o.roupa = null; sombraVelha = true; o.flora.visible = true }
    for (const r of o.malha.rodas) { r.m.quaternion.setFromAxisAngle(r.eixo, uni.uTempo.value * r.vel); if (vista.alt < 40) sombraViva = true }
  }
  if (modelos === FICHAS.length) figuras.virar(vista.giro, vista.giro === alvo.giro)
  anoitecer()
  ar.respirar(vista, nuvens.semSombra); ar.enevoar(horaVista, vista, pedacos.values())
  if (nivel === 2 || vista.alt > TROCA[1] * 0.75) vestirObras()
  floreiras.juntar(obras.values())
  viver(dt); fumegar(); alumiar()
  // People and wheels move a little at a time: their shadows are redrawn every other frame, everything else at once.
  semSombraHa++
  const novo = sombraVelha
  if (novo && deveReflexo) esperaReflexo++
  deveReflexo ||= novo
  if (iluminar() || sombraVelha || (sombraViva && semSombraHa >= 2)) { renderer.shadowMap.needsUpdate = true; sombraVelha = sombraViva = false; semSombraHa = 0 }
  encostar(renderer.shadowMap.needsUpdate, novo)
  // A step or a stroke lasts many frames, and what is looked for is the change since the last look.
  if (vista.alt < 30 && (olhada = !olhada)) poeira.seguir(aVista, secura)
  poeira.preparar(vista.x, vista.y, vista.z, uni.uCasas.value > 0.9 ? vista.alt : 99)
  nuvens.preparar(camera, vista)
  const sombreou = renderer.shadowMap.needsUpdate
  renderer.render(cena, camera)
  // After the picture, so it is taken with shadows already up to date; the water shows it from the next frame on. When something changed,
  // it waits for a frame that does not repaint the shadows, or that one would carry both.
  const reflete = deveReflexo && (!sombreou || esperaReflexo > 2)
  if (reflete) { deveReflexo = false; esperaReflexo = 0 }
  reflexo.atualizar(cena, camera, vista, uni.uAguas.value > 0 ? folhas : [], reflete)
  porNomes()
  // Slow machines draw fewer pixels.
  if (!captura && document.visibilityState === 'visible' && bruta < 300) { if (bruta > 26) lento++; else if (bruta < 18) rapido++; if (++contar === 90) { if (lento > 55 && escala > 0.6) { escala -= 0.15; medir() } lento = rapido = contar = 0 } }
  const cheio = modelos === FICHAS.length && pintadas === PINTURAS && comeco && oficiais.ocupados <= vivendo + enxugando && !pedidos.length && visiveis.length > 0 && nivel === quer && !(nivel === 2 && semRetrato)
  if (cheio && !document.documentElement.dataset.pronto) { document.documentElement.dataset.pronto = '1'; $('espera').hidden = true }
  if (!captura) requestAnimationFrame(quadro)
}
medir()
mostrar(trazido?.passo ?? +(url.get('camada') ?? 5))
if (trazido?.ajustes) $('abrir').click()
aoTrocar(() => ({ vista: { ...alvo }, agora: relogio.agora, passo, ajustes: !$('ajustes').hidden }))
if (url.has('alt') && !trazido) { vista.alt = alvo.alt = +url.get('alt') }
window.mundo = { luz, poeira, secura, luzes: LUZES, contato, get hora() { return horaVista }, nuvens, bonecos, camera, vista, alvo, raio, elevacao: SE, gente: () => aVista, relogio, moradores, canteiros, mundo, uni, renderer, pedacos, obras, perguntar, mostrar, criar, figuras, cena, oficiais, get resposta() { return resposta }, get apurando() { return enxugando }, get nivel() { return nivel }, get visiveis() { return visiveis.length }, get escala() { return escala }, cheio: () => modelos === FICHAS.length && pintadas === PINTURAS && !!comeco && oficiais.ocupados <= vivendo + enxugando && !pedidos.length && nivel === quer && visiveis.length > 0 && !(nivel === 2 && semRetrato), retratos, get retratadas() { return retratadas.length }, troca: TROCA,
  ver(x, z, alt, giro) { Object.assign(alvo, { x, z }); if (alt) alvo.alt = alt; if (giro !== undefined) alvo.giro = giro; mudou = true } }
if (captura) { const bate = () => { mudou = true; quadro(performance.now()); setTimeout(bate, 60) }; bate() } else requestAnimationFrame(quadro)
