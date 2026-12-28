import * as THREE from 'three'
import { ELEVACAO } from '../cena/luz.js'
import { criarMundo } from '../cena/mundo.js'
import { gerarVila, vilaAleatoria, VILAS } from '../gerador/vila.js'
import { OFICIOS } from '../gerador/oficios.js'
import { aoTrocar, diz, trazido } from '../cena/idioma.js'
import { limites } from '../gerador/base.js'
import { criarSimulacao, REGRAS } from './simulacao.js'
import { criarBonecos } from './bonecos.js'
import { criarPiso } from './gente/piso.js'
import { criarCanteiros } from './canteiro.js'
import { criarEstacas } from './estacas.js'
import { criarSom } from './som.js'
import { criarToque } from './toque.js'
import { vibrar, voarMoedas, bater, criarOndas, porRumo } from './tela.js'

const $ = (id) => document.getElementById(id)
// Lots are named in Portuguese by the generator and the simulation; English is only how they are shown.
const EM_INGLES = new Map([['Sobrado', 'Two-storey house'], ['Casa', 'House'], ['Horta', 'Kitchen garden'], ['Igreja', 'Church'], ['Ponte', 'Bridge'], ['Poço', 'Well'], ['Barraca', 'Market stall'], ['Barco', 'Boat'], ['Carroça', 'Cart'], ['Feno', 'Haystack'], ['Moinho d’água', 'Water mill'], ['Moinho de vento', 'Windmill'], ['Torre de vigia', 'Watchtower'], ...Object.values(OFICIOS).map((o) => [o.nome, o.en])])
const dito = (nome) => diz(nome, EM_INGLES.get(nome) ?? nome)
const url = new URLSearchParams(location.search)
const tempo = { value: 0 }, som = criarSom()
// Fingers get their own layout, framing and controls; a mouse keeps the page as it always was.
const dedo = matchMedia('(pointer: coarse)').matches, captura = url.has('captura')
document.documentElement.classList.toggle('toque', dedo)

const renderer = new THREE.WebGLRenderer({ canvas: $('cena'), antialias: true, preserveDrawingBuffer: url.has('captura') })
// Asking the graphics card whether each shader compiled makes the page wait for it: only the tools ask.
renderer.debug.checkShaderErrors = captura
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const cena = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260)
const mundo = criarMundo({ cena, renderer, tempo, cinza: url.has('cinza'), nuvens: true })
const festejos = criarOndas(cena)
const bonecos = criarBonecos(mundo.uni)
const marca = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2a81d, transparent: true }))
marca.visible = false
cena.add(bonecos.grupo, bonecos.silhueta, marca)

const j = { sim: null, vila: null, malhas: null, estacas: null, canteiros: null, pisadaEm: -1, giro: Math.PI / 4, giroAlvo: Math.PI / 4, vista: 19, vistaAlvo: 19, zoom: 1, foco: new THREE.Vector3(), frente: [0, 0], antes: [0, 0], rumo: null, rumoEm: -1, andou: false, festaEm: 0 }

function comecar(receita, { equipe = 0, moedas = 0, salvo = null } = {}) {
  if (j.malhas) {
    cena.remove(j.canteiros.grupo)
    j.canteiros.liberar()
    cena.remove(j.estacas.grupo)
    j.estacas.liberar()
  }
  j.vila = gerarVila(receita, { nova: true })
  j.sim = criarSimulacao(j.vila, { equipe, moedas, salvo })
  tempo.value = j.sim.tempo
  mundo.carregar(j.vila)
  j.malhas = mundo.pecas
  if (salvo) retomar()
  j.canteiros = criarCanteiros(j.sim, j.vila.pecas, mundo.uni)
  cena.add(j.canteiros.grupo)
  j.pisadaEm = -1
  j.estacas = criarEstacas([...j.sim.obras.values()].filter((o) => o.tipo !== 'barco').map((o) => ({ ...o.lote, id: o.id })), mundo.uni)
  cena.add(j.estacas.grupo)
  j.alturas = new Map([...j.sim.obras.values()].map((o) => [o.id, o.fila.reduce((m, i) => Math.max(m, j.vila.pecas[i].solidos ? limites(j.vila.pecas[i].solidos.flat()).max[1] : 0), 0)]))
  j.foco.set(j.sim.voce.x, 0, j.sim.voce.z)
  j.zoom = 1
  j.vista = j.vistaAlvo = enquadrar()
  j.antes = [j.sim.voce.x, j.sim.voce.z]
  j.frente = [0, 0]
  j.rumo = null
  j.rumoEm = -1
  j.festaEm = 0
  marca.visible = false
  document.documentElement.classList.remove('festa')
  $('fim').hidden = true
  $('acoes').hidden = false
  $('vila').querySelector('b').textContent = receita.nome
  document.querySelectorAll('.ganho, .voa').forEach((e) => e.remove())
  painel(true)
  guardar()
}
// A game brought back: what was already built stands, and the ground around it is awake.
function retomar() {
  const s = j.sim
  s.quando.forEach((q, i) => {
    if (q < 0) return
    j.malhas.nascer(i, q, null)
    const p = j.vila.pecas[i]
    if (!p.obra) mundo.chao.pisar(...(p.flora ? [p.flora.x, p.flora.z] : [p.solidos[0][0][0][0], p.solidos[0][0][0][2]]), 1.6)
  })
  for (const o of s.obras.values()) if (o.feito) mundo.chao.pisar(o.lote.x, o.lote.z, Math.hypot(o.lote.L, o.lote.D) / 2 + (o.pronta ? 2.5 : 1))
  j.andou = true
  $('dica').hidden = true
}

// --- saved game, only where the browser lets a page keep one ---
const CHAVE = 'construtor-de-vilas'
// A finished village leaves only what goes on to the next one.
const partida = () => (j.sim.pronta ? { v: 1, pronta: true, equipe: j.sim.contratados(), moedas: j.sim.moedas } : j.sim.guardar())
function guardar() {
  if (captura || !j.sim) return
  try { localStorage.setItem(CHAVE, JSON.stringify(partida())) } catch {}
}
function lembrado() {
  if (captura) return null
  try { const s = JSON.parse(localStorage.getItem(CHAVE)); return s?.v === 1 ? s : null } catch { return null }
}

// --- camera ---
const cheia = () => { const a = innerWidth / innerHeight; return Math.max(37, 54 / a) }
// How much of the ground fits from top to bottom. A phone shows about 14 units across standing up, so people and doors are big enough to see.
function enquadrar() {
  if (!dedo || Math.min(innerWidth, innerHeight) >= 600) return 19
  const a = innerWidth / innerHeight
  return a < 1 ? Math.min(26, Math.max(20, 14.5 / a)) : 14.5
}
function mirar(dt) {
  const v = j.sim.voce, k = 1 - Math.exp(-dt * 5)
  const alvo = j.festaEm ? [-0.4, 0.5, -1.4] : [v.x, 0.8, v.z]
  if (dedo && !j.festaEm) {
    // Look a little ahead of the walk, easing in and out, and keep the builder above the middle of a standing screen, clear of the thumb.
    const dx = v.x - j.antes[0], dz = v.z - j.antes[1], d = Math.hypot(dx, dz), passo = d > 1e-3 && d < 1 ? 1.7 / d : 0, m = 1 - Math.exp(-dt * 1.8), desce = innerWidth < innerHeight ? (0.045 * j.vista) / Math.sin(ELEVACAO) : 0
    j.frente[0] += (dx * passo - j.frente[0]) * m
    j.frente[1] += (dz * passo - j.frente[1]) * m
    alvo[0] += j.frente[0] + Math.sin(j.giro) * desce
    alvo[2] += j.frente[1] + Math.cos(j.giro) * desce
  }
  j.antes = [v.x, v.z]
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
const emTela = (x, y, z) => { natela.set(x, y, z).project(camera); return [((natela.x + 1) / 2) * innerWidth, ((1 - natela.y) / 2) * innerHeight] }
const natela = new THREE.Vector3()
function prender(el, x, y, z) {
  natela.set(x, y, z).project(camera)
  const r = el.getBoundingClientRect(), px = ((natela.x + 1) / 2) * innerWidth, py = ((1 - natela.y) / 2) * innerHeight
  const X = Math.min(innerWidth - r.width - 12, Math.max(12, px - r.width / 2)), Y = Math.min(innerHeight - r.height - 84, Math.max(innerWidth > 760 ? 84 : 124, py - r.height))
  el.style.transform = `translate(${Math.round(X)}px, ${Math.round(Y)}px)`
}

// --- numbers on screen ---
const emObra = (n) => diz(`${n} obras`, n === 1 ? '1 site' : `${n} sites`)
const visto = {}
const escrever = (id, valor, fazer) => { if (visto[id] !== valor) { visto[id] = valor; fazer(valor) } }
// The open site the marker points to: the closest one somebody can reach from here.
function proxima() {
  const s = j.sim, v = s.voce, casa = s.mapa.areaDe(v.x, v.z), longe = (o) => s.mapa.distancia(o.lote, v.x, v.z)
  return [...s.obras.values()].filter((o) => !o.pronta).sort((a, b) => longe(a) - longe(b)).find((o) => s.mapa.postos(o.lote, casa).length) ?? null
}
let medidas = {}
function marcar() {
  const s = j.sim, el = $('rumo')
  if (s.tempo - j.rumoEm > 0.4 || j.rumo?.pronta || j.rumoEm > s.tempo) { j.rumoEm = s.tempo; j.rumo = proxima() }
  const o = j.rumo, v = s.voce, mostra = !!o && !s.obraPerto && !j.festaEm
  el.hidden = !mostra
  if (!mostra) return
  escrever('rumo', o.nome, (n) => (el.querySelector('b').textContent = dito(n)))
  // Measuring the page forces a layout, so sizes are read only when the screen or the label changes.
  const chave = `${o.nome} ${innerWidth}x${innerHeight}`
  if (medidas.chave !== chave) medidas = { chave, w: el.offsetWidth, h: el.offsetHeight, esq: 10, dir: innerWidth - 10, topo: Math.max($('topo').getBoundingClientRect().bottom + 46, $('lingua').getBoundingClientRect().bottom + 8), base: $('acoes').getBoundingClientRect().top - 8 }
  porRumo(el, emTela(o.lote.x, 1.2, o.lote.z), emTela(v.x, s.mapa.altura(v.x, v.z) + 0.6, v.z), medidas)
}
function painel(tudo = false) {
  if (tudo) for (const k in visto) delete visto[k]
  const s = j.sim, contratar = $('contratar'), ajuda = $('ajuda'), custo = s.custo()
  escrever('moedas', s.moedas, (v) => ($('moedas').textContent = v))
  escrever('equipe', s.bonecos.length, (v) => ($('equipe').textContent = v))
  const o = s.obraPerto, vila = $('vila'), inteira = Math.floor((s.colocadas / s.total) * 100), aqui = o ? Math.floor((o.feito / o.fila.length) * 100) : 0
  // On a phone one card says both things: the site at hand, or the village and how many sites are left.
  const cartao = !dedo ? [j.vila.receita.nome, `${inteira}%`, inteira] : o ? [o.nome, `${aqui}%`, aqui] : [j.vila.receita.nome, emObra([...s.obras.values()].filter((q) => !q.pronta).length), inteira]
  escrever('cartao', cartao[0], (v) => (vila.querySelector('b').textContent = dito(v)))
  escrever('resta', cartao[1], (v) => (vila.querySelector('span').textContent = v))
  escrever('pct', cartao[2], (v) => (vila.querySelector('i').style.transform = `scaleX(${v / 100})`))
  escrever('custo', custo, (v) => { contratar.querySelector('span').textContent = v === null ? diz('Equipe completa', 'Full crew') : diz('Contratar', 'Hire'); contratar.querySelector('b').textContent = v ?? ''; contratar.querySelector('.moeda').hidden = v === null })
  escrever('pode', custo !== null && s.moedas >= custo, (v) => {
    contratar.disabled = !v
    // The moment hiring becomes possible is worth noticing.
    if (v && dedo && !tudo) { bater(contratar, 1.04); som.pode(); vibrar(15) }
  })
  if (dedo) {
    escrever('junta', custo === null ? 1 : Math.min(1, s.moedas / custo), (v) => contratar.style.setProperty('--cheio', v))
    escrever('descansa', Math.max(0, Math.min(1, 1 - (s.ajudaEm - s.tempo) / REGRAS.ajudaEspera)), (v) => ajuda.style.setProperty('--cheio', v.toFixed(2)))
    escrever('quantos', s.vizinhosPerto(), (v) => (ajuda.querySelector('b').textContent = `+${v}`))
  }
  const espera = Math.ceil(s.ajudaEm - s.tempo), dura = Math.ceil(s.ajudaAte - s.tempo)
  const pedivel = diz('Pedir ajuda', 'Ask for help')
  escrever('ajuda', dura > 0 ? diz(`Ajudando ${dura} s`, `Helping ${dura} s`) : espera > 0 ? diz(`Pedir ajuda em ${espera} s`, `Ask for help in ${espera} s`) : pedivel, (v) => { ajuda.querySelector('span').textContent = v; ajuda.disabled = v !== pedivel })
  const etiqueta = $('obra')
  etiqueta.classList.toggle('on', !!o)
  if (o && !dedo) {
    escrever('obra', o.nome, (v) => (etiqueta.querySelector('b').textContent = dito(v)))
    escrever('feito', Math.floor((o.feito / o.fila.length) * 100), (v) => { etiqueta.querySelector('span').textContent = `${v}%`; etiqueta.querySelector('i').style.transform = `scaleX(${v / 100})` })
    prender(etiqueta, o.lote.x, Math.max(1.4, j.alturas.get(o.id) * Math.min(1, (o.feito / o.fila.length) * 1.1) + 0.9), o.lote.z)
  }
  if (!j.andou && !dedo) prender($('dica'), s.voce.x, 2.6, s.voce.z)
  if (dedo) marcar()
}
function ganho(o, premio) {
  // On a phone the coins fly to the counter and the sum shows under it, away from the builder.
  const anterior = dedo ? document.querySelector('.ganho') : null, soma = premio + Number(anterior?.dataset.soma ?? 0)
  anterior?.remove()
  const e = document.createElement('div')
  e.className = 'solto ganho placa'
  e.dataset.soma = soma
  e.innerHTML = `<i class="moeda"></i>+${soma}`
  document.body.append(e)
  setTimeout(() => e.remove(), 1500)
  if (!dedo) return prender(e, o.lote.x, Math.min(4, j.alturas.get(o.id)) + 1, o.lote.z)
  const r = $('conta').getBoundingClientRect()
  e.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.bottom + 8)}px)`
  voarMoedas(emTela(o.lote.x, 1.2, o.lote.z), $('moedas').parentElement)
}
let zumbiu = 0

function ouvirEventos() {
  for (const e of j.sim.eventos.splice(0)) {
    if (e.tipo === 'peca') {
      j.malhas.nascer(e.i, e.quando, e.de)
      const p = j.vila.pecas[e.i]
      if (!p.flora) {
        som.peca(p.tipo === 'viga')
        // A tick under the thumb for your own hands only.
        if (dedo && e.de && e.de[0] === j.sim.voce.x && e.de[2] === j.sim.voce.z && performance.now() - zumbiu > 260) { zumbiu = performance.now(); vibrar(4) }
      }
    } else if (e.tipo === 'obra') {
      som.obra()
      ganho(e.obra, e.premio)
      e.obra.fim = j.sim.tempo
      mundo.chao.pisar(e.obra.lote.x, e.obra.lote.z, Math.hypot(e.obra.lote.L, e.obra.lote.D) / 2 + 2.5)
      festejos.abrir(e.obra.lote.x, 0, e.obra.lote.z, Math.hypot(e.obra.lote.L, e.obra.lote.D) / 2 + 0.6, j.sim.tempo)
      som.moeda()
      vibrar([22, 50, 34])
      guardar()
    } else if (e.tipo === 'ajuda' || e.tipo === 'contratou') {
      som.chamar()
      vibrar(e.tipo === 'ajuda' ? [15, 40, 15] : 30)
      if (dedo) { bater($('equipe').parentElement); const b = e.boneco; if (b) festejos.abrir(b.x, j.sim.mapa.altura(b.x, b.z), b.z, 0.8, j.sim.tempo) }
      guardar()
    } else if (e.tipo === 'vila') { j.festaEm = j.sim.tempo + 1.2; vibrar([30, 60, 30, 60, 60]); guardar() }
  }
}

// --- input ---
const teclas = new Set()
const LADO = { a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0], w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1] }
function direcao() {
  let a = 0, b = 0, forca = 1
  for (const t of teclas) if (LADO[t]) { a += LADO[t][0]; b += LADO[t][1] }
  if (!a && !b) {
    const e = controle.empurrao()
    if (!e) return null
    // The ground is seen at a slant: undo it, so he walks where the thumb points on the glass.
    a = e[0]; b = e[1] / Math.sin(ELEVACAO); forca = e[2]
  }
  const n = Math.hypot(a, b) / forca, c = Math.cos(j.giro), s = Math.sin(j.giro)
  return [(a * c - b * s) / n, (-a * s - b * c) / n]
}
const andou = () => { if (!dedo) som.abrir(); if (j.andou) return; j.andou = true; $('dica').style.opacity = 0; $('alavanca').classList.remove('mostra'); setTimeout(() => ($('dica').hidden = true), 300) }
const raio = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ponto = new THREE.Vector3()
function irAte(x, y) {
  raio.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  if (!raio.ray.intersectPlane(plano, ponto)) return
  j.sim.irPara(ponto.x, ponto.z)
  marcarDestino()
}
// A finger aims at what it sees: on a building or its lot, go to the closest place to work on it.
const caixa = new THREE.Box3(), local = new THREE.Ray(), Y = new THREE.Vector3(0, 1, 0), bate = new THREE.Vector3()
function obraEm(x, y) {
  raio.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  let melhor = null, d = Infinity
  for (const o of j.sim.obras.values()) {
    const l = o.lote, alto = Math.max(0.5, j.alturas.get(o.id) * Math.min(1, (o.feito / o.fila.length) * 1.1))
    local.copy(raio.ray)
    local.origin.sub(bate.set(l.x, 0, l.z)).applyAxisAngle(Y, -l.giro)
    local.direction.applyAxisAngle(Y, -l.giro)
    caixa.min.set(-l.L / 2, 0, -l.D / 2)
    caixa.max.set(l.L / 2, alto, l.D / 2)
    if (!local.intersectBox(caixa, bate)) continue
    const e = bate.distanceTo(local.origin)
    if (e < d) { d = e; melhor = o }
  }
  return melhor
}
function irAObra(o) {
  const s = j.sim, v = s.voce, perto = s.mapa.postos(o.lote, s.mapa.areaDe(v.x, v.z)).sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.z) - Math.hypot(b[0] - v.x, b[1] - v.z))[0]
  s.irPara(...(perto ?? [o.lote.x, o.lote.z]))
  marcarDestino()
}
function tocar(x, y) {
  const o = obraEm(x, y)
  if (o) irAObra(o)
  else irAte(x, y)
}
function marcarDestino() {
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
const tela = $('cena')
const aproximar = (v) => { j.vistaAlvo = Math.min(cheia(), Math.max(8, v)); j.zoom = j.vistaAlvo / enquadrar() }
const controle = criarToque(tela, $('alavanca'), $('rumo'), {
  tocar: (x, y, noMarcador) => { if (!menu(false)) noMarcador ? irAoRumo() : tocar(x, y) },
  pegou: () => { menu(false); j.sim.voce.caminho = []; marca.visible = false; andou() },
  zoom: () => j.vistaAlvo, aproximar, acordar: () => som.abrir(),
})
// The mouse stays as it was: click to go, hold to keep going.
let segura = null, seguraEm = 0
tela.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  tela.setPointerCapture(e.pointerId)
  irAte(e.clientX, e.clientY)
  segura = [e.clientX, e.clientY]
  seguraEm = performance.now()
})
tela.addEventListener('pointermove', (e) => { if (segura && e.pointerType === 'mouse') segura = [e.clientX, e.clientY] })
for (const f of ['pointerup', 'pointercancel']) tela.addEventListener(f, (e) => { if (e.pointerType === 'mouse') segura = null })
// Nothing stays pressed when the app, the orientation or the focus changes under the fingers.
const soltar = () => { teclas.clear(); controle.soltar(); segura = null }
addEventListener('blur', soltar)
addEventListener('pagehide', () => { soltar(); guardar() })
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return
  soltar()
  if (dedo) { j.sim.voce.caminho = []; som.calar() }
  guardar()
})
addEventListener('contextmenu', (e) => { if (dedo) e.preventDefault() })
document.addEventListener('gesturestart', (e) => e.preventDefault())
addEventListener('wheel', (e) => { e.preventDefault(); aproximar(j.vistaAlvo * Math.exp(e.deltaY * 0.0018)) }, { passive: false })
$('ajuda').onclick = pedir
function irAoRumo() { som.abrir(); if (j.rumo) irAObra(j.rumo); andou() }
// Fingers reach the marker through the gesture reader above.
$('rumo').onclick = (e) => { if (e.pointerType !== 'touch') irAoRumo() }
// Returns whether it was open, so the tap that closes it does nothing else.
function menu(abrir) {
  const estava = document.documentElement.classList.contains('menu')
  document.documentElement.classList.toggle('menu', abrir)
  $('menu').setAttribute('aria-expanded', abrir)
  if (!abrir) desarmar()
  return estava
}
$('menu').onclick = () => menu(!document.documentElement.classList.contains('menu'))
$('contratar').onclick = contratar
const alternarSom = () => { const l = som.alternar(); $('som').setAttribute('aria-pressed', l); $('som').textContent = l ? diz('Som', 'Sound') : diz('Sem som', 'Sound off'); return l }
let comSom = true
$('som').onclick = () => { som.abrir(); comSom = alternarSom() }
const outra = (manter) => comecar(vilaAleatoria(Math.floor(Math.random() * 1e6)), manter ? { equipe: j.sim.contratados(), moedas: j.sim.moedas } : {})
$('cor').onclick = () => { const v = mundo.uni.uCinza.value === 0; mundo.cinza(v); $('cor').textContent = v ? diz('Colorir', 'Colour') : diz('Cinza', 'Grey') }
if (url.has('cinza')) $('cor').textContent = diz('Colorir', 'Colour')
// Leaving a village with work in it takes two taps.
let armado = 0, desarme = 0
function desarmar() {
  armado = 0
  clearTimeout(desarme)
  $('outra').textContent = diz('Outra vila', 'Another village')
  $('outra').classList.remove('perigo')
}
$('outra').onclick = (e) => {
  const agora = e.timeStamp, comecada = !j.sim.pronta && (j.sim.moedas > 0 || j.sim.contratados() > 0 || [...j.sim.obras.values()].some((o) => o.feito))
  if (comecada && !armado) {
    armado = agora
    $('outra').textContent = diz('Apagar vila?', 'Erase village?')
    $('outra').classList.add('perigo')
    desarme = setTimeout(desarmar, 4000)
  } else if (!comecada || agora - armado > 450) { menu(false); outra(false) }
}
$('proxima').onclick = () => outra(true)
for (const b of document.querySelectorAll('button')) {
  b.addEventListener('click', () => b.blur()) // keep the space bar and arrows for walking
  // Browsers only make a click out of the first finger down: a second one, with the thumb still walking, presses here.
  b.addEventListener('pointerup', (e) => {
    const r = b.getBoundingClientRect()
    if (b.id !== 'rumo' && e.pointerType === 'touch' && !e.isPrimary && !b.disabled && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) b.click()
  })
}

// --- loop ---
let razao = Math.min(devicePixelRatio, 2), largura = innerWidth
function medir() {
  renderer.setPixelRatio(razao)
  renderer.setSize(innerWidth, innerHeight, false)
}
function passo(dt) {
  j.sim.avancar(dt, direcao())
  if (segura && performance.now() - seguraEm > 220) { seguraEm = performance.now() - 100; irAte(...segura) }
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
  for (const o of j.sim.obras.values()) if (o.pronta) j.estacas.baixar(o.id, 1 - (tempo.value - o.fim) / 0.3)
  j.malhas.girar(dt, (ids) => ids.every((i) => j.sim.quando[i] >= 0 && j.sim.quando[i] + 1 < tempo.value))
  const festa = j.festaEm && tempo.value > j.festaEm
  bonecos.posar(j.sim.bonecos, tempo.value, j.piso?.de === j.sim ? j.piso : (j.piso = Object.assign(criarPiso(j.vila, j.sim), { de: j.sim })), festa)
  j.canteiros.atualizar(dt)
  if (j.festaEm) mundo.uni.uOnda.value = (tempo.value - j.festaEm + 1.2) * 9
  if (festa && j.vistaAlvo !== cheia()) j.vistaAlvo = cheia()
  if (festa && $('fim').hidden) {
    const t = Math.round(j.sim.duracao), n = j.sim.contratados()
    som.vila()
    menu(false)
    // A tap already on its way must not skip the ending.
    if (dedo) { $('proxima').disabled = true; setTimeout(() => ($('proxima').disabled = false), 700) }
    $('acoes').hidden = true
    document.documentElement.classList.add('festa')
    $('fim').hidden = false
    $('fim').querySelector('h1').textContent = diz(`${j.vila.receita.nome} está pronta`, `${j.vila.receita.nome} is finished`)
    $('fim').querySelector('p').textContent = `${Math.floor(t / 60)} min ${t % 60} s, ${n === 0 ? diz('sem contratar ninguém', 'without hiring anyone') : n === 1 ? diz('1 contratado', '1 hired') : diz(`${n} contratados`, `${n} hired`)}`
  }
  mirar(dt)
  painel()
  festejos.atualizar(tempo.value)
  const v = j.sim.voce
  olho.set(v.x, j.sim.mapa.altura(v.x, v.z) + 0.8, v.z).applyMatrix4(camera.matrixWorldInverse)
  mundo.uni.uOlho.value.set(-olho.x, -olho.y, -olho.z, j.festaEm ? 0 : 1)
  mundo.gente = j.sim.bonecos
  mundo.desenhar(camera, [bonecos.silhueta, marca, ...festejos.meshes()], obraPronta)
}
let antes = 0, lentos = 0, guardou = 0, mexeu = 0
function laco(agora) {
  requestAnimationFrame(laco)
  const real = (agora - antes) / 1000, dt = Math.min(0.05, real)
  // A phone draws at most 60 times a second, and half that while nothing happens, so it stays cool.
  if (dedo) {
    const v = j.sim.voce
    // The closing wave counts as something happening; the finished village afterwards does not.
    if (v.andando || v.trabalhando || controle.segurando || (j.festaEm && j.sim.tempo - j.festaEm < 6)) mexeu = agora
    // With some slack, so a 60 Hz screen whose frames arrive a little early does not lose every other one.
    if (real < (agora - mexeu > 3000 ? 1 / 30 : 1 / 60) - 0.006) return
  }
  if (agora - guardou > 4000) { guardou = agora; guardar() }
  antes = agora
  // Slower graphics card: draw fewer pixels instead of dropping frames.
  lentos = real > (dedo && agora - mexeu > 3000 ? 0.045 : 0.026) && real < 0.5 ? lentos + 1 : Math.max(0, lentos - 1)
  if (lentos > 90 && razao > 1) { razao = Math.max(1, razao - 0.5); lentos = 0; medir() }
  passo(dt)
  desenhar(dt)
}
addEventListener('resize', () => {
  if (innerWidth !== largura) { largura = innerWidth; controle.soltar() }
  medir()
  j.vistaAlvo = j.festaEm ? cheia() : Math.min(cheia(), Math.max(8, enquadrar() * j.zoom))
})
medir()
// With fingers there is no sentence to read: a ghost stick shows the gesture.
if (dedo) { $('dica').hidden = true; $('alavanca').classList.add('mostra') }
else $('dica').textContent = diz('Ande com W A S D ou clique no chão', 'Walk with W A S D or click the ground')
{
  const pedida = url.has('semente') ? vilaAleatoria(Number(url.get('semente'))) : url.has('vila') ? VILAS[Math.max(0, Number(url.get('vila')) - 1) % VILAS.length] : null, salvo = trazido?.partida ?? lembrado()
  if (salvo?.pronta && (trazido || !pedida)) comecar(vilaAleatoria(Math.floor(Math.random() * 1e6)), salvo)
  else if (salvo && !salvo.pronta && (trazido || !pedida || pedida.semente === salvo.semente)) comecar(vilaAleatoria(salvo.semente), { salvo })
  else comecar(pedida ?? VILAS[0])
  if (j.andou) $('alavanca').classList.remove('mostra')
}
// The language switch goes on with the same game, whatever village the address names, also where nothing can be saved.
if (trazido) {
  const { giro, zoom, vista } = trazido
  Object.assign(j, { giro, giroAlvo: giro, zoom, vista, vistaAlvo: vista })
  if (trazido.cinza !== (mundo.uni.uCinza.value !== 0)) $('cor').click()
  if (!trazido.som) comSom = alternarSom()
}
aoTrocar(() => ({ partida: partida(), giro: j.giroAlvo, zoom: j.zoom, vista: j.vistaAlvo, cinza: mundo.uni.uCinza.value !== 0, som: comSom }))

window.jogo = {
  sombraDeNuvem: mundo.sombraDeNuvem,
  estado: j, bonecos, mundo, tempo, renderer, comecar, vilaAleatoria, REGRAS, camera,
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
