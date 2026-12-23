import * as THREE from 'three'
import { ELEVACAO } from '../cena/luz.js'
import { criarMundo } from '../cena/mundo.js'
import { acinzar } from '../cena/glsl.js'
import { gerarVila, vilaAleatoria, VILAS } from '../gerador/vila.js'
import { limites } from '../gerador/base.js'
import { criarSimulacao, REGRAS } from './simulacao.js'
import { criarBonecos } from './bonecos.js'
import { criarCanteiros } from './canteiro.js'
import { criarSom } from './som.js'

const $ = (id) => document.getElementById(id)
const url = new URLSearchParams(location.search)
const tempo = { value: 0 }, som = criarSom()

const renderer = new THREE.WebGLRenderer({ canvas: $('cena'), antialias: true, preserveDrawingBuffer: url.has('captura') })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const cena = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260)
const mundo = criarMundo({ cena, renderer, tempo, cinza: url.has('cinza') })
const bonecos = criarBonecos(mundo.uni)
const marca = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2a81d, transparent: true }))
marca.visible = false
cena.add(bonecos.grupo, bonecos.silhueta, marca)

const j = { sim: null, vila: null, malhas: null, estacas: new Map(), canteiros: null, pisadaEm: -1, giro: Math.PI / 4, giroAlvo: Math.PI / 4, vista: 19, vistaAlvo: 19, foco: new THREE.Vector3(), andou: false, festaEm: 0 }

// --- a building site before the first stone: four stakes and a rope ---
function estacas(lote) {
  const g = new THREE.Group(), madeira = acinzar(new THREE.MeshLambertMaterial({ color: 0x9a7550 }), mundo.uni), topo = new THREE.MeshLambertMaterial({ color: 0xf2a81d }), corda = acinzar(new THREE.MeshLambertMaterial({ color: 0xd8c79e }), mundo.uni)
  const cantos = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [(a * lote.L) / 2, (b * lote.D) / 2])
  cantos.forEach(([x, z], i) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), madeira), t = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.16, 0.115), topo)
    p.position.set(x, 0.31, z)
    t.position.set(x, 0.58, z)
    const [a, b] = cantos[(i + 1) % 4], c = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(a - x, b - z), 0.025, 0.025), corda)
    c.position.set((x + a) / 2, 0.42, (z + b) / 2)
    c.rotation.y = -Math.atan2(b - z, a - x)
    g.add(p, t, c)
  })
  g.traverse((o) => { o.castShadow = o.receiveShadow = !!o.isMesh })
  g.position.set(lote.x, 0, lote.z)
  g.rotation.y = lote.giro
  return g
}

function comecar(receita, { equipe = 0, moedas = 0 } = {}) {
  if (j.malhas) {
    cena.remove(j.canteiros.grupo)
    j.canteiros.liberar()
    for (const g of j.estacas.values()) { cena.remove(g); g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() }) }
  }
  j.vila = gerarVila(receita, { nova: true })
  j.sim = criarSimulacao(j.vila, { equipe, moedas })
  tempo.value = 0
  mundo.carregar(j.vila)
  j.malhas = mundo.pecas
  j.canteiros = criarCanteiros(j.sim, j.vila.pecas, mundo.uni)
  cena.add(j.canteiros.grupo)
  j.pisadaEm = -1
  j.estacas = new Map([...j.sim.obras.values()].filter((o) => o.tipo !== 'barco').map((o) => [o.id, estacas(o.lote)]))
  for (const g of j.estacas.values()) cena.add(g)
  j.alturas = new Map([...j.sim.obras.values()].map((o) => [o.id, o.fila.reduce((m, i) => Math.max(m, j.vila.pecas[i].solidos ? limites(j.vila.pecas[i].solidos.flat()).max[1] : 0), 0)]))
  j.foco.set(j.sim.voce.x, 0, j.sim.voce.z)
  j.vistaAlvo = 19
  j.festaEm = 0
  marca.visible = false
  document.documentElement.classList.remove('festa')
  $('fim').hidden = true
  $('acoes').hidden = false
  $('vila').querySelector('b').textContent = receita.nome
  document.querySelectorAll('.ganho').forEach((e) => e.remove())
  painel(true)
}

// --- camera ---
const cheia = () => { const a = innerWidth / innerHeight; return Math.max(37, 54 / a) }
function mirar(dt) {
  const v = j.sim.voce, k = 1 - Math.exp(-dt * 5)
  const alvo = j.festaEm ? [-0.4, 0.5, -1.4] : [v.x, 0.8, v.z]
  j.foco.x += (alvo[0] - j.foco.x) * k
  j.foco.y += (alvo[1] - j.foco.y) * k
  j.foco.z += (alvo[2] - j.foco.z) * k
  j.vista += (j.vistaAlvo - j.vista) * (1 - Math.exp(-dt * (j.festaEm ? 1.6 : 9)))
  j.giro += (j.giroAlvo - j.giro) * (1 - Math.exp(-dt * 9))
  camera.position.set(Math.sin(j.giro) * Math.cos(ELEVACAO), Math.sin(ELEVACAO), Math.cos(j.giro) * Math.cos(ELEVACAO)).multiplyScalar(90).add(j.foco)
  camera.lookAt(j.foco)
  const h = j.vista / 2, w = (h * innerWidth) / innerHeight
  camera.left = -w; camera.right = w; camera.top = h; camera.bottom = -h
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
const natela = new THREE.Vector3()
function prender(el, x, y, z) {
  natela.set(x, y, z).project(camera)
  const r = el.getBoundingClientRect(), px = ((natela.x + 1) / 2) * innerWidth, py = ((1 - natela.y) / 2) * innerHeight
  const X = Math.min(innerWidth - r.width - 12, Math.max(12, px - r.width / 2)), Y = Math.min(innerHeight - r.height - 84, Math.max(innerWidth > 760 ? 84 : 124, py - r.height))
  el.style.transform = `translate(${Math.round(X)}px, ${Math.round(Y)}px)`
}

// --- numbers on screen ---
const visto = {}
const escrever = (id, valor, fazer) => { if (visto[id] !== valor) { visto[id] = valor; fazer(valor) } }
function painel(tudo = false) {
  if (tudo) for (const k in visto) delete visto[k]
  const s = j.sim, contratar = $('contratar'), ajuda = $('ajuda'), custo = s.custo()
  escrever('moedas', s.moedas, (v) => ($('moedas').textContent = v))
  escrever('equipe', s.bonecos.length, (v) => ($('equipe').textContent = v))
  escrever('pct', Math.floor((s.colocadas / s.total) * 100), (v) => { $('vila').querySelector('span').textContent = `${v}%`; $('vila').querySelector('i').style.transform = `scaleX(${v / 100})` })
  escrever('custo', custo, (v) => { contratar.querySelector('span').textContent = v === null ? 'Equipe completa' : 'Contratar'; contratar.querySelector('b').textContent = v ?? ''; contratar.querySelector('.moeda').hidden = v === null })
  escrever('pode', custo !== null && s.moedas >= custo, (v) => (contratar.disabled = !v))
  const espera = Math.ceil(s.ajudaEm - s.tempo), dura = Math.ceil(s.ajudaAte - s.tempo)
  escrever('ajuda', dura > 0 ? `Ajudando ${dura} s` : espera > 0 ? `Pedir ajuda em ${espera} s` : 'Pedir ajuda', (v) => { ajuda.querySelector('span').textContent = v; ajuda.disabled = v !== 'Pedir ajuda' })
  const o = s.obraPerto, etiqueta = $('obra')
  etiqueta.classList.toggle('on', !!o)
  if (o) {
    escrever('obra', o.nome, (v) => (etiqueta.querySelector('b').textContent = v))
    escrever('feito', Math.floor((o.feito / o.fila.length) * 100), (v) => { etiqueta.querySelector('span').textContent = `${v}%`; etiqueta.querySelector('i').style.transform = `scaleX(${v / 100})` })
    prender(etiqueta, o.lote.x, Math.max(1.4, j.alturas.get(o.id) * Math.min(1, (o.feito / o.fila.length) * 1.1) + 0.9), o.lote.z)
  }
  if (!j.andou) prender($('dica'), s.voce.x, 2.6, s.voce.z)
}
function ganho(o, premio) {
  const e = document.createElement('div')
  e.className = 'solto ganho placa'
  e.innerHTML = `<i class="moeda"></i>+${premio}`
  document.body.append(e)
  const y = Math.min(4, j.alturas.get(o.id)) + 1
  prender(e, o.lote.x, y, o.lote.z)
  setTimeout(() => e.remove(), 1500)
}

function ouvirEventos() {
  for (const e of j.sim.eventos.splice(0)) {
    if (e.tipo === 'peca') {
      j.malhas.nascer(e.i, e.quando, e.de)
      const p = j.vila.pecas[e.i]
      if (!p.flora) som.peca(p.tipo === 'viga')
    } else if (e.tipo === 'obra') {
      som.obra()
      ganho(e.obra, e.premio)
      e.obra.fim = j.sim.tempo
      mundo.chao.pisar(e.obra.lote.x, e.obra.lote.z, Math.hypot(e.obra.lote.L, e.obra.lote.D) / 2 + 2.5)
    } else if (e.tipo === 'ajuda' || e.tipo === 'contratou') som.chamar()
    else if (e.tipo === 'vila') j.festaEm = j.sim.tempo + 1.2
  }
}

// --- input ---
const teclas = new Set(), dedos = new Map()
const LADO = { a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0], w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1] }
function direcao() {
  let a = 0, b = 0
  for (const t of teclas) if (LADO[t]) { a += LADO[t][0]; b += LADO[t][1] }
  if (!a && !b) return null
  const n = Math.hypot(a, b), c = Math.cos(j.giro), s = Math.sin(j.giro)
  return [(a * c - b * s) / n, (-a * s - b * c) / n]
}
const andou = () => { som.abrir(); if (j.andou) return; j.andou = true; $('dica').style.opacity = 0; setTimeout(() => ($('dica').hidden = true), 300) }
const raio = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ponto = new THREE.Vector3()
function irAte(x, y) {
  raio.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  if (!raio.ray.intersectPlane(plano, ponto)) return
  j.sim.irPara(ponto.x, ponto.z)
  const fim = j.sim.voce.caminho.at(-1)
  if (fim) { marca.position.set(fim[0], j.sim.mapa.altura(...fim) + 0.1, fim[1]); marca.visible = true; marca.userData.em = j.sim.tempo }
  andou()
}
const pedir = () => { som.abrir(); j.sim.pedirAjuda(); painel() }
const contratar = () => { som.abrir(); j.sim.contratar(); painel() }
addEventListener('keydown', (e) => {
  const t = e.key.toLowerCase()
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (LADO[t]) { e.preventDefault(); teclas.add(t); marca.visible = false; andou() }
  if (e.repeat) return
  if (t === 'f') pedir()
  if (t === 'c') contratar()
  if (t === 'q') j.giroAlvo -= Math.PI / 2
  if (t === 'e') j.giroAlvo += Math.PI / 2
})
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()))
addEventListener('blur', () => { teclas.clear(); dedos.clear() })
const tela = $('cena')
let segura = 0, pinca = 0
tela.addEventListener('pointerdown', (e) => {
  dedos.set(e.pointerId, [e.clientX, e.clientY])
  tela.setPointerCapture(e.pointerId)
  if (dedos.size === 1 && e.button === 0) { irAte(e.clientX, e.clientY); segura = performance.now() }
  if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = Math.hypot(a[0] - b[0], a[1] - b[1]) * j.vistaAlvo }
})
tela.addEventListener('pointermove', (e) => {
  if (!dedos.has(e.pointerId)) return
  dedos.set(e.pointerId, [e.clientX, e.clientY])
  if (dedos.size === 2) { const [a, b] = [...dedos.values()]; aproximar(pinca / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]))) }
})
for (const f of ['pointerup', 'pointercancel']) tela.addEventListener(f, (e) => dedos.delete(e.pointerId))
const aproximar = (v) => (j.vistaAlvo = Math.min(cheia(), Math.max(8, v)))
addEventListener('wheel', (e) => { e.preventDefault(); aproximar(j.vistaAlvo * Math.exp(e.deltaY * 0.0018)) }, { passive: false })
$('ajuda').onclick = pedir
$('contratar').onclick = contratar
$('som').onclick = () => { som.abrir(); const l = som.alternar(); $('som').setAttribute('aria-pressed', l); $('som').textContent = l ? 'Som' : 'Sem som' }
const outra = (manter) => comecar(vilaAleatoria(Math.floor(Math.random() * 1e6)), manter ? { equipe: j.sim.contratados(), moedas: j.sim.moedas } : {})
$('cor').onclick = () => { const v = mundo.uni.uCinza.value === 0; mundo.cinza(v); $('cor').textContent = v ? 'Colorir' : 'Cinza' }
if (url.has('cinza')) $('cor').textContent = 'Colorir'
$('outra').onclick = () => outra(false)
$('proxima').onclick = () => outra(true)
for (const b of document.querySelectorAll('button')) b.addEventListener('click', () => b.blur()) // keep the space bar and arrows for walking

// --- loop ---
let razao = Math.min(devicePixelRatio, 2)
function medir() {
  renderer.setPixelRatio(razao)
  renderer.setSize(innerWidth, innerHeight, false)
}
function passo(dt) {
  j.sim.avancar(dt, direcao())
  if (dedos.size === 1 && segura && performance.now() - segura > 220) { segura = performance.now() - 100; irAte(...dedos.values().next().value) }
  ouvirEventos()
  // The land wakes up around everybody who walks on it.
  if (j.sim.tempo - j.pisadaEm > 0.1) { j.pisadaEm = j.sim.tempo; for (const b of j.sim.bonecos) mundo.chao.pisar(b.x, b.z, b.tipo === 'voce' ? 4.4 : 2.6) }
}
const obraPronta = (id, i) => (i === undefined ? !!j.sim.obras.get(id)?.pronta : j.sim.quando[i] >= 0), olho = new THREE.Vector3()
function desenhar(dt) {
  tempo.value = j.sim.tempo
  if (marca.visible) {
    const f = (tempo.value - marca.userData.em) / 0.6
    marca.material.opacity = j.sim.voce.caminho.length ? 1 : 0
    marca.scale.setScalar(1 + 0.25 * Math.max(0, 1 - f))
    marca.visible = j.sim.voce.caminho.length > 0
  }
  for (const [id, g] of j.estacas) {
    const o = j.sim.obras.get(id)
    if (o.pronta && g.visible) { g.scale.y = Math.max(0.01, 1 - (tempo.value - o.fim) / 0.3); g.visible = g.scale.y > 0.02 }
  }
  j.malhas.girar(dt, (ids) => ids.every((i) => j.sim.quando[i] >= 0 && j.sim.quando[i] + 1 < tempo.value))
  const festa = j.festaEm && tempo.value > j.festaEm
  bonecos.posar(j.sim.bonecos, tempo.value, j.sim.mapa.altura, festa)
  j.canteiros.atualizar(dt)
  if (j.festaEm) mundo.uni.uOnda.value = (tempo.value - j.festaEm + 1.2) * 9
  if (festa && j.vistaAlvo !== cheia()) j.vistaAlvo = cheia()
  if (festa && $('fim').hidden) {
    const t = Math.round(j.sim.duracao), n = j.sim.contratados()
    som.vila()
    $('acoes').hidden = true
    document.documentElement.classList.add('festa')
    $('fim').hidden = false
    $('fim').querySelector('h1').textContent = `${j.vila.receita.nome} está pronta`
    $('fim').querySelector('p').textContent = `${Math.floor(t / 60)} min ${t % 60} s, ${n === 0 ? 'sem contratar ninguém' : n === 1 ? '1 contratado' : `${n} contratados`}`
  }
  mirar(dt)
  painel()
  const v = j.sim.voce
  olho.set(v.x, j.sim.mapa.altura(v.x, v.z) + 0.8, v.z).applyMatrix4(camera.matrixWorldInverse)
  mundo.uni.uOlho.value.set(-olho.x, -olho.y, -olho.z, j.festaEm ? 0 : 1)
  mundo.desenhar(camera, [bonecos.silhueta, marca], obraPronta)
}
let antes = 0, lentos = 0
function laco(agora) {
  requestAnimationFrame(laco)
  const real = (agora - antes) / 1000, dt = Math.min(0.05, real)
  antes = agora
  // Slower graphics card: draw fewer pixels instead of dropping frames.
  lentos = real > 0.026 && real < 0.5 ? lentos + 1 : Math.max(0, lentos - 1)
  if (lentos > 90 && razao > 1) { razao = Math.max(1, razao - 0.5); lentos = 0; medir() }
  passo(dt)
  desenhar(dt)
}
addEventListener('resize', () => { medir(); if (j.festaEm) j.vistaAlvo = cheia() })
medir()
$('dica').textContent = matchMedia('(hover: none)').matches ? 'Toque no chão para andar' : 'Ande com W A S D ou clique no chão'
comecar(url.has('semente') ? vilaAleatoria(Number(url.get('semente'))) : VILAS[Math.max(0, Number(url.get('vila') ?? 1) - 1) % VILAS.length])

window.jogo = {
  estado: j, mundo, tempo, renderer, comecar, vilaAleatoria, REGRAS, camera,
  // Runs the game faster than the clock, for tests and recordings.
  avancar(seg, dt = 1 / 30) { for (let t = 0; t < seg - 1e-6; t += dt) passo(dt) },
  desenhar,
  // One decision of somebody in a hurry: click on the nearest open site, hire and ask for help when possible.
  robo(ajudar) {
    const s = j.sim
    if (!s.obraPerto && !s.voce.caminho.length && !s.pronta) {
      const casa = s.mapa.areaDe(s.voce.x, s.voce.z), longe = (o) => s.mapa.distancia(o.lote, s.voce.x, s.voce.z)
      const o = [...s.obras.values()].filter((o) => !o.pronta && s.mapa.postos(o.lote, casa).length).sort((a, b) => longe(a) - longe(b))[0]
      if (o) s.irPara(o.lote.x, o.lote.z)
    }
    if (ajudar) { s.contratar(); s.pedirAjuda() }
  },
  andar(dt) { passo(dt); mirar(dt) },
}
if (!url.has('captura')) requestAnimationFrame((t) => { antes = t; laco(t) })
else { mirar(10); desenhar(0.016) }
document.documentElement.dataset.pronto = '1'
