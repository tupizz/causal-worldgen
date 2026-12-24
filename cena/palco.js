import * as THREE from 'three'
import { materiais, montarMalhas } from './malhas.js'
import { criarAgua } from './agua.js'
import { iluminar, FUNDO, ELEVACAO, SOL } from './luz.js'
import { iluminarDia, revelar } from './dia.js'
import { criarMundo } from './mundo.js'
import { criarMundoDePecas } from './materia.js'
import { diz } from './idioma.js'

// The towers are named in Portuguese by the generator; English is only how they are shown.
const TORRES_EM_INGLES = { 'Torre do lago': 'Lake tower', 'Torre partida': 'Split tower', Atalaia: 'Watchtower', 'Torre do capitão': 'Captain’s tower', Sentinela: 'Sentinel', 'Torre caída': 'Fallen tower' }
const dito = (nome) => diz(nome, TORRES_EM_INGLES[nome] ?? nome.replace(/^Torre (?=\d+$)/, 'Tower '))

// Runs one page: `prontas` are the recipes to cycle through, `gerar` turns one into pieces.
export function iniciar({ prontas, gerar, aleatoria, amostras, tipos, ritmos, alcance, ciclo = true, colorida = false }) {
const RITMOS = ritmos, TIPOS = tipos
const url = new URLSearchParams(location.search)
const $ = (id) => document.getElementById(id)
const tempo = { value: 0 }
const mat = materiais(tempo)

const renderer = new THREE.WebGLRenderer({ canvas: $('cena'), antialias: true, preserveDrawingBuffer: url.has('captura') })
// Asking the graphics card whether each shader compiled makes the page wait for it: only the tools ask.
renderer.debug.checkShaderErrors = url.has('captura')
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const cena = new THREE.Scene()
cena.background = new THREE.Color(FUNDO)
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260)

// The village has its own world of coloured materials; the towers keep the plain grey of the original video.
const relogio = { value: 0 }, mundo = colorida ? criarMundo({ cena, renderer, tempo, relogio, cinza: url.has('cinza') }) : null
const chao = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x0a0d0d, opacity: 0.59 }))
chao.receiveShadow = true
const agua = colorida ? null : criarAgua(renderer, tempo)
if (!colorida) { iluminar(cena, true, alcance); cena.add(chao, agua.malha) }

const estado = { indice: 0, quadro: 0, torre: null, malhas: null, rodando: !url.has('captura'), segurar: !ciclo, zoom: 1, foco: null, ritmo: url.get('ritmo') === 'original' && ritmos.original ? 'original' : 'calmo', giro: Math.PI / 4, avulsa: null, mostradas: -1 }

// --- parts list ---
function desenharIcones() {
  const lado = 168
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.setSize(lado, lado, false)
  r.shadowMap.enabled = true
  const c = new THREE.Scene()
  if (colorida) { iluminarDia(c, 4, 1024); revelar(r) }
  else iluminar(c, true, 4)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), chao.material.clone())
  piso.receiveShadow = true
  c.add(piso)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  const branco = { solido: new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), planta: new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }) }
  const kit = amostras()
  for (const tipo of TIPOS) {
    const imagens = [mat, branco].map((m) => {
      let malha
      if (colorida) {
        malha = criarMundoDePecas([kit[tipo]], { ...mundo.uni, uTempo: tempo, uRelogio: { value: 9 }, uPixel: { value: 0.01 }, uFolhas: { value: 1 }, uCinza: { value: 0 }, uSol: { value: SOL } })
        malha.nascer(0, 0)
        c.overrideMaterial = m === branco ? branco.solido : null
        // The override would paint the ground that only takes the shadow, and the whole icon with it.
        piso.visible = m !== branco
      } else {
        malha = montarMalhas([kit[tipo]], { ...mat, ...m })
        malha.mostrar(1)
      }
      c.add(malha.grupo)
      const caixa = new THREE.Box3().setFromObject(malha.grupo), centro = caixa.getCenter(new THREE.Vector3())
      const raio = caixa.getSize(new THREE.Vector3()).length() * (tipo === 'planta' ? 0.52 : 0.7)
      cam.left = cam.bottom = -raio
      cam.right = cam.top = raio
      cam.position.copy(centro).add(new THREE.Vector3(1, 1, 1).multiplyScalar(20))
      cam.lookAt(centro)
      cam.updateProjectionMatrix()
      r.render(c, cam)
      c.remove(malha.grupo)
      malha.liberar()
      return r.domElement.toDataURL()
    })
    const item = document.createElement('li')
    item.innerHTML = `<span class="icone"><img class="cheio" alt=""><img class="branco" alt=""></span><b></b>`
    item.querySelector('.cheio').src = imagens[0]
    item.querySelector('.branco').src = imagens[1]
    item.dataset.tipo = tipo
    $('pecas').append(item)
  }
  r.dispose()
  r.forceContextLoss()
}

// --- tower on stage ---
function carregar(receita, contador) {
  if (estado.malhas && !mundo) {
    cena.remove(estado.malhas.grupo)
    estado.malhas.liberar()
  }
  const inicio = performance.now()
  estado.torre = gerar(receita)
  if (mundo) {
    mundo.carregar(estado.torre)
    estado.malhas = mundo.pecas
    estado.geracao = performance.now() - inicio
    estado.pontos = mundo.pecas.pontos()
  } else {
  estado.malhas = montarMalhas(estado.torre.pecas, mat)
  estado.geracao = performance.now() - inicio
  // A light sample of points is enough to frame the scene from any angle.
  estado.pontos = []
  for (const m of estado.malhas.malhas) {
    const p = m.geometry.attributes.position.array, passo = Math.max(9, Math.ceil(p.length / 3 / 24000) * 9)
    for (let i = 0; i < p.length; i += passo) estado.pontos.push(p[i] + m.position.x, p[i + 1] + m.position.y, p[i + 2] + m.position.z)
  }
    cena.add(estado.malhas.grupo)
    agua.moldar(estado.torre.lago)
  }
  for (const [x, z] of estado.torre.lago?.contorno ?? estado.torre.agua?.margem ?? []) estado.pontos.push(x, 0, z)
  estado.quadro = 0
  estado.mostradas = -1
  estado.zoom = 1
  $('contador').textContent = contador
  $('nome').textContent = dito(receita.nome)
  for (const li of $('pecas').children) {
    const n = estado.torre.total[li.dataset.tipo]
    li.hidden = !n
    li.querySelector('b').textContent = `×${n}`
    li.classList.remove('pisca')
  }
  enquadrar()
}
const irPara = (i) => {
  estado.avulsa = null
  estado.indice = (i + prontas.length) % prontas.length
  carregar(prontas[estado.indice], `${estado.indice + 1}/${prontas.length}`)
}
const nova = (semente = Math.floor(Math.random() * 1e6)) => {
  estado.avulsa = semente
  carregar(aleatoria(semente), '')
}

function enquadrar() {
  document.documentElement.classList.toggle('perto', estado.zoom > 1.15)
  const w = innerWidth, h = innerHeight
  const dir = new THREE.Vector3(Math.sin(estado.giro) * Math.cos(ELEVACAO), Math.sin(ELEVACAO), Math.cos(estado.giro) * Math.cos(ELEVACAO))
  camera.position.copy(dir).multiplyScalar(90)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const v = new THREE.Vector3(), min = [Infinity, Infinity], max = [-Infinity, -Infinity]
  const medir = (x, y, z) => {
    v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
    min[0] = Math.min(min[0], v.x); max[0] = Math.max(max[0], v.x)
    min[1] = Math.min(min[1], v.y); max[1] = Math.max(max[1], v.y)
  }
  const pts = estado.pontos
  for (let i = 0; i < pts.length; i += 3) medir(pts[i], pts[i + 1], pts[i + 2])
  // Keep clear of the counter, the name and the parts list.
  const estreita = w < 700
  const margem = { esq: estreita ? 16 : Math.max(120, w * 0.09), dir: estreita ? 16 : Math.max(40, w * 0.04), topo: h * 0.1, base: estreita ? 190 : h * 0.12 }
  let px = Math.max((max[0] - min[0]) / (w - margem.esq - margem.dir), (max[1] - min[1]) / (h - margem.topo - margem.base))
  let cx = (min[0] + max[0]) / 2 - ((margem.esq - margem.dir) / 2) * px
  let cy = (min[1] + max[1]) / 2 + ((margem.topo - margem.base) / 2) * px
  if (estado.zoom > 1) {
    // `foco` is a point on the ground kept under the same pixel while zooming and turning.
    px /= estado.zoom
    v.copy(estado.foco.chao).applyMatrix4(camera.matrixWorldInverse)
    cx = v.x - (estado.foco.x - w / 2) * px
    cy = v.y + (estado.foco.y - h / 2) * px
  }
  camera.left = cx - (w / 2) * px
  camera.right = cx + (w / 2) * px
  camera.bottom = cy - (h / 2) * px
  camera.top = cy + (h / 2) * px
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

function mostrarAte(n) {
  if (n === estado.mostradas) return
  const novas = new Set(estado.torre.pecas.slice(Math.max(0, estado.mostradas), n).map((p) => p.tipo))
  if (estado.mostradas < 0) novas.clear()
  for (const li of $('pecas').children) li.classList.toggle('pisca', novas.has(li.dataset.tipo))
  if (mundo) {
    // Each piece is born at its own moment, so going back means starting over.
    if (n < estado.mostradas || estado.mostradas < 0) { mundo.pecas.esquecer(); estado.mostradas = 0 }
    const total = estado.torre.pecas.length, dura = RITMOS[estado.ritmo].montar / 60
    for (let i = estado.mostradas; i < n; i++) mundo.pecas.nascer(i, (i / total) * dura)
  } else estado.malhas.mostrar(n)
  estado.mostradas = n
}

function desenhar() {
  const { montar } = RITMOS[estado.ritmo]
  const total = estado.torre.pecas.length
  mostrarAte(Math.round(total * Math.min(1, estado.quadro / montar)))
  if (estado.quadro > montar) for (const li of $('pecas').children) li.classList.remove('pisca')
  if (mundo) {
    relogio.value = estado.quadro / 60
    mundo.uni.uOnda.value = estado.quadro >= montar ? 99 : 4 + (estado.quadro / montar) * 34
    mundo.pecas.apontar(tempo.value)
    mundo.desenhar(camera, [], () => estado.quadro >= montar, estado.quadro >= montar || url.has('captura'))
    return
  }
  estado.malhas.girar(tempo.value)
  renderer.shadowMap.autoUpdate = true
  agua.refletir(cena, camera, [chao])
  renderer.render(cena, camera)
}

function redimensionar() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(innerWidth, innerHeight, false)
  if (!estado.torre) return
  enquadrar()
  desenhar() // resizing clears the canvas
}

function rodar(v) {
  estado.rodando = v
  $('pausa').textContent = v ? diz('Pausar', 'Pause') : diz('Continuar', 'Resume')
}
const proxima = () => (estado.avulsa === null ? irPara(estado.indice + 1) : nova())

let antes = 0, resto = 0
function laco(agora) {
  requestAnimationFrame(laco)
  const dt = Math.min(0.1, (agora - antes) / 1000)
  antes = agora
  tempo.value += dt
  if (estado.rodando) {
    resto += dt * 60
    const passos = Math.floor(resto)
    resto -= passos
    estado.quadro += passos
    if (estado.quadro >= RITMOS[estado.ritmo].total) {
      if (estado.segurar) estado.quadro = RITMOS[estado.ritmo].total
      else proxima()
    }
  }
  desenhar()
}

desenharIcones()
redimensionar()
if (url.has('semente')) nova(Number(url.get('semente')))
else irPara(Number(url.get('torre') ?? 1) - 1)
$('ritmo')?.setAttribute('aria-pressed', estado.ritmo === 'original')

addEventListener('resize', redimensionar)
$('pausa').onclick = () => {
  if (!estado.rodando) estado.segurar = !ciclo
  rodar(!estado.rodando)
}
$('nova').onclick = () => {
  estado.segurar = !ciclo
  nova()
  rodar(true)
}
if ($('repetir')) $('repetir').onclick = () => {
  estado.quadro = 0
  estado.mostradas = -1
  rodar(true)
}
if ($('ritmo')) $('ritmo').onclick = () => {
  const era = RITMOS[estado.ritmo]
  estado.ritmo = estado.ritmo === 'calmo' ? 'original' : 'calmo'
  estado.quadro = Math.round((estado.quadro / era.total) * RITMOS[estado.ritmo].total)
  $('ritmo').setAttribute('aria-pressed', estado.ritmo === 'original')
}
if ($('cor')) $('cor').onclick = () => { const v = mundo.uni.uCinza.value === 0; mundo.cinza(v); $('cor').textContent = v ? diz('Colorir', 'Colour') : diz('Cinza', 'Grey'); desenhar() }
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
  if (e.key === ' ') { e.preventDefault(); $('pausa').click() }
  if (e.key === 'n') $('nova').click()
  if (e.key === 'ArrowRight') irPara(estado.indice + 1)
  if (e.key === 'ArrowLeft') irPara(estado.indice - 1)
})
$('cena').addEventListener('wheel', (e) => {
  e.preventDefault()
  aproximar(estado.zoom * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY)
}, { passive: false })
// Zooms towards a point of the screen, keeping the ground under it still.
function aproximar(z, x, y) {
  const zoom = Math.min(8, Math.max(1, z))
  if (zoom === estado.zoom) return
  const raio = new THREE.Raycaster(), chaoPlano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ponto = new THREE.Vector3()
  raio.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  if (!raio.ray.intersectPlane(chaoPlano, ponto)) return
  estado.foco = { chao: ponto, x, y }
  estado.zoom = zoom
  estado.segurar = true
  enquadrar()
}
$('cena').addEventListener('dblclick', () => { estado.zoom = 1; enquadrar() })
let pega = null, pinca = 0
const dedos = new Map(), entre = () => { const [a, b] = [...dedos.values()]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } }
$('cena').addEventListener('pointerdown', (e) => {
  dedos.set(e.pointerId, [e.clientX, e.clientY])
  pega = dedos.size === 1 ? { x: e.clientX, giro: estado.giro } : null
  if (dedos.size === 2) pinca = estado.zoom / entre().d
  $('cena').setPointerCapture(e.pointerId)
})
$('cena').addEventListener('pointermove', (e) => {
  if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [e.clientX, e.clientY])
  if (dedos.size === 2) {
    // Two fingers: spread to come closer, slide to move over the village.
    const { d, x, y } = entre()
    aproximar(pinca * d, x, y)
    if (estado.zoom > 1) { estado.foco = { ...estado.foco, x, y, fixo: false }; enquadrar() }
    return
  }
  if (!pega) return
  if (estado.zoom > 1 && !estado.foco.fixo) {
    // Turn around what is in the middle of the screen.
    const raio = new THREE.Raycaster(), ponto = new THREE.Vector3()
    raio.setFromCamera(new THREE.Vector2(0, 0), camera)
    raio.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ponto)
    estado.foco = { chao: ponto, x: innerWidth / 2, y: innerHeight / 2, fixo: true }
  }
  // Turning by hand keeps this tower on stage instead of jumping to the next one.
  estado.segurar = true
  estado.giro = pega.giro - (e.clientX - pega.x) * 0.006
  enquadrar()
})
for (const fim of ['pointerup', 'pointercancel']) $('cena').addEventListener(fim, (e) => { dedos.delete(e.pointerId); pega = null })

window.ruina = {
  estado, TORRES: prontas, irPara, nova, tempo, renderer,
  quadro(q, t = q / 60) { estado.quadro = q; tempo.value = t; desenhar() },
}
if (url.has('captura')) desenhar()
else requestAnimationFrame((t) => { antes = t; laco(t) })
document.documentElement.dataset.pronto = '1'
}
