// The workbench: one item at a time on a turntable, to look at each part of the village up close. Made for a phone first.
import * as THREE from 'three'
import { criarPlantas, materiaisDePlanta } from './plantas-vivas.js'
import { ESPECIES } from '../gerador/flora.js'
import { texturaDeRuido } from './texturas.js'
import { SOL } from './luz.js'
import { luzesDoDia, amaciar, revelar, revelada } from './dia.js'
import { aoTrocar, diz, trazido } from './idioma.js'

const NOMES = { bordo: 'Bordo', dente: 'Dente-de-leão', centaurea: 'Centáurea', seixos: 'Seixos', cogumelo: 'Cogumelos', trevo: 'Trevo', toco: 'Toco', galho: 'Galho caído', girassol: 'Girassol', carvalho: 'Carvalho', macieira: 'Macieira', betula: 'Bétula', salgueiro: 'Salgueiro', pinheiro: 'Pinheiro', cipreste: 'Cipreste', moita: 'Moita', roseira: 'Roseira', samambaia: 'Samambaia', capim: 'Capim', capimAlto: 'Capim alto', junco: 'Taboa', ninfeia: 'Ninfeia', margarida: 'Margarida', papoula: 'Papoula', lavanda: 'Lavanda', hera: 'Hera', repolho: 'Repolho', trigo: 'Trigo', tomateiro: 'Tomateiro' }
const EN = { bordo: 'Maple', dente: 'Dandelion', centaurea: 'Cornflower', seixos: 'Pebbles', cogumelo: 'Mushrooms', trevo: 'Clover', toco: 'Stump', galho: 'Fallen branch', girassol: 'Sunflower', carvalho: 'Oak', macieira: 'Apple tree', betula: 'Birch', salgueiro: 'Willow', pinheiro: 'Pine', cipreste: 'Cypress', moita: 'Shrub', roseira: 'Rose bush', samambaia: 'Fern', capim: 'Grass', capimAlto: 'Tall grass', junco: 'Cattail', ninfeia: 'Water lily', margarida: 'Daisy', papoula: 'Poppy', lavanda: 'Lavender', hera: 'Ivy', repolho: 'Cabbage', trigo: 'Wheat', tomateiro: 'Tomato plant' }
const $ = (id) => document.getElementById(id), tela = $('cena')
const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true })
r.shadowMap.enabled = true
r.shadowMap.type = THREE.PCFShadowMap
const cena = new THREE.Scene(), camera = new THREE.OrthographicCamera(), dir = SOL
cena.background = revelada(0xedf0ef)
revelar(r)
const { sol, todas } = luzesDoDia()
sol.castShadow = true
sol.shadow.mapSize.set(2048, 2048)
sol.shadow.bias = -0.0006
sol.shadow.normalBias = 0.02
cena.add(...todas)
const chao = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x1a2420, opacity: 0.38 }))
chao.receiveShadow = true
cena.add(chao)
const uni = { uTempo: { value: 0 }, uRelogio: { value: 0 }, uFolhas: { value: 1 }, uCinza: { value: 0 }, uSol: { value: dir }, uRuido: { value: texturaDeRuido() }, uPixel: { value: 0.005 }, uOlho: { value: new THREE.Vector4() } }, mats = materiaisDePlanta(uni)

const e = { atual: null, giro: 0.5, vel: 0.25, zoom: 1, meio: 1, raio: 1 }
function mostrar(sp, v = Math.floor(Math.random() * 9)) {
  if (e.atual) { cena.remove(e.atual.grupo); e.atual.liberar() }
  const [, , alto] = ESPECIES[sp], pequena = alto < 0.7
  // Small plants grow in a patch; trees stand alone.
  const lista = pequena ? Array.from({ length: 7 }, (_, i) => ({ i, sp, v: i, x: i ? Math.cos(i * 1.05) * alto * 1.5 : 0, z: i ? Math.sin(i * 1.05) * alto * 1.5 : 0, giro: i * 2.3, k: 0.9 + (i % 3) * 0.1, tom: Math.sin(i * 5) * 0.7 })) : [{ i: 0, sp, v, x: 0, z: 0 }]
  e.atual = criarPlantas(lista, mats)
  lista.forEach((p) => e.atual.nascer(p.i, uni.uRelogio.value + p.i * 0.08))
  cena.add(e.atual.grupo)
  e.meio = alto * 0.48
  e.raio = Math.max(alto * 0.62, pequena ? alto * 2.4 : 0)
  e.zoom = 1
  Object.assign(e, { sp, v })
  const c = sol.shadow.camera, s = e.raio * 2.6
  c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 80
  c.updateProjectionMatrix(); amaciar(sol)
  sol.position.copy(dir).multiplyScalar(30)
  for (const b of $('lista').children) b.setAttribute('aria-pressed', b.dataset.sp === sp)
  $('lista').querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
}
for (const sp in ESPECIES) {
  const b = document.createElement('button')
  b.textContent = diz(NOMES[sp], EN[sp])
  b.dataset.sp = sp
  b.onclick = () => mostrar(sp)
  $('lista').append(b)
}
const dedos = new Map()
let pinca = 0
tela.onpointerdown = (v) => { dedos.set(v.pointerId, [v.clientX, v.clientY]); tela.setPointerCapture(v.pointerId); e.vel = 0; if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = Math.hypot(a[0] - b[0], a[1] - b[1]) / e.zoom } }
tela.onpointermove = (v) => {
  const antes = dedos.get(v.pointerId)
  if (!antes) return
  dedos.set(v.pointerId, [v.clientX, v.clientY])
  if (dedos.size === 1) e.giro -= (v.clientX - antes[0]) * 0.01
  else { const [a, b] = [...dedos.values()]; e.zoom = Math.min(6, Math.max(0.7, Math.hypot(a[0] - b[0], a[1] - b[1]) / pinca)) }
}
tela.onpointerup = tela.onpointercancel = (v) => { dedos.delete(v.pointerId); if (!dedos.size) e.vel = 0.25 }
addEventListener('wheel', (v) => { v.preventDefault(); e.zoom = Math.min(6, Math.max(0.7, e.zoom * Math.exp(-v.deltaY * 0.002))) }, { passive: false })
const medir = () => { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight, false) }
addEventListener('resize', medir)
medir()
let antes = 0
function laco(t) {
  requestAnimationFrame(laco)
  const dt = Math.min(0.05, (t - antes) / 1000)
  antes = t
  uni.uTempo.value += dt
  uni.uRelogio.value += dt
  e.giro += e.vel * dt
  const px = (2 * e.raio) / Math.min(innerWidth, innerHeight - 190) / e.zoom, w = (innerWidth / 2) * px, h = (innerHeight / 2) * px
  camera.left = -w; camera.right = w; camera.top = h; camera.bottom = -h; camera.near = 0.1; camera.far = 120
  camera.updateProjectionMatrix()
  camera.position.set(Math.sin(e.giro) * 0.85, 0.52, Math.cos(e.giro) * 0.85).multiplyScalar(40)
  camera.lookAt(0, 0, 0)
  camera.position.y += e.meio
  uni.uPixel.value = (camera.top - camera.bottom) / r.domElement.height
  uni.uFolhas.value = e.atual.folhagem(1)
  r.render(cena, camera)
}
mostrar(trazido?.sp ?? 'salgueiro', trazido?.v)
if (trazido) Object.assign(e, { giro: trazido.giro, zoom: trazido.zoom })
aoTrocar(() => ({ sp: e.sp, v: e.v, giro: e.giro, zoom: e.zoom }))
requestAnimationFrame(laco)
document.documentElement.dataset.pronto = '1'
