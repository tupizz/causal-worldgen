// Checks of the light on matter that can be counted, on the pictures the page really paints: the shade of contact leaves the sun alone,
// never brightens anything and is there where things meet; nothing sparkles more than in an older build as the view slides; the mist lies
// low in the morning and is gone by day; and dust rises from dry earth, shows, and settles.
//   node ferramentas/testar-materia.mjs [older-build.html]
import { resolve } from 'node:path'
import { raiz } from './navegador.mjs'
import { abrirNavegador } from './medidor.mjs'
import { DIA, segundoDe } from '../engine/hora.js'

const antiga = process.argv[2], navegador = await abrirNavegador(), VISTAS = [['perto', 7], ['vila', 24]]
let falhas = 0
const ver = (certo, texto) => { console.log(`${certo ? 'ok   ' : 'FALHA'} ${texto}`); if (!certo) falhas++ }

// Runs inside the page: paints the world as it stands and reads it back, with the camera moved by parts of a point.
function preparar() {
  const R = mundo.renderer, gl = R.getContext(), C = mundo.camera
  window.pintar = (dx = 0) => {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, p = mundo.uni.uPixel.value, l = C.left, r = C.right
    C.left = l + dx * p; C.right = r + dx * p; C.updateProjectionMatrix()
    R.shadowMap.needsUpdate = false; R.render(mundo.cena, C)
    const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)
    C.left = l; C.right = r; C.updateProjectionMatrix()
    return { b, W, H }
  }
  // How far a point is, half way between two others, from what lies between them: detail that comes and goes, not detail that slides.
  window.faisca = () => {
    const a = pintar(0), m = pintar(0.5), c = pintar(1); let s = 0, n = 0
    for (let y = 0; y < a.H; y += 2) for (let x = 0; x < a.W - 1; x++) { const o = (y * a.W + x) * 4; for (let k = 0; k < 3; k++) { const e = Math.abs(m.b[o + k] - (a.b[o + k] + a.b[o + 4 + k]) / 2); s += e * e; n++ } }
    let anda = 0, q = 0
    for (let y = 0; y < a.H; y += 2) for (let x = 0; x < a.W - 1; x++) { const o = (y * a.W + x) * 4; anda += Math.abs(c.b[o] - a.b[o + 4]); q++ }
    return { faisca: Math.sqrt(s / n), anda: anda / q }
  }
  // How much of the picture changes when `f` is undone, and how far the furthest point goes.
  window.diferenca = (com, sem) => { let mudou = 0, muito = 0, maior = 0; for (let i = 0; i < com.b.length; i += 4) { const d = Math.max(Math.abs(com.b[i] - sem.b[i]), Math.abs(com.b[i + 1] - sem.b[i + 1]), Math.abs(com.b[i + 2] - sem.b[i + 2])); if (d > 3) mudou++; if (d > 90) muito++; if (d > maior) maior = d } const n = com.b.length / 4; return { mudou: mudou / n, muito: muito / n, maior } }
  window.semNeblina = () => { const a = mundo.uni.uAreaNevoa.value, w = a.w, com = pintar(), f = faisca().faisca; a.w = 0; const sem = pintar(), g = faisca().faisca; a.w = w; return { ...diferenca(com, sem), quanto: w, f, g } }
  window.contatoSemSol = () => {
    const u = mundo.uni, L = u.uContato, mapa = L.value
    const T = mundo.uni.uPele.value.constructor.__proto__ // THREE.Texture
    const papel = new T(Object.assign(document.createElement('canvas'), { width: 1, height: 1 })); papel.image.getContext('2d').fillStyle = '#fff'; papel.image.getContext('2d').fillRect(0, 0, 1, 1); papel.needsUpdate = true
    const olhar = () => { L.value = mapa; const com = pintar(); L.value = papel; const sem = pintar(); L.value = mapa; let clareou = 0, escureceu = 0, maior = 0; for (let i = 0; i < com.b.length; i += 4) { const d = sem.b[i + 1] - com.b[i + 1]; if (d < -1) clareou++; if (d > 6) escureceu++; if (d > maior) maior = d } return { clareou, escureceu, maior, pontos: com.b.length / 4 } }
    const inteira = olhar(), sombra = mundo.luzes.uNaSombra.value, antes = sombra.clone()
    sombra.set(0, 0, 0); const soSol = olhar(); sombra.copy(antes); papel.dispose()
    return { inteira, soSol }
  }
}
async function abrir(arquivo, hora = '&hora=12', mundo = 2) {
  const p = await (await navegador.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 })).newPage()
  p.on('pageerror', (e) => ver(false, String(e))); p.on('console', (e) => e.type() === 'error' && ver(false, e.text().slice(0, 400)))
  await p.goto(`file://${resolve(arquivo)}?captura&lang=pt${hora}#m=${mundo}`); await p.waitForSelector('html[data-pronto]', { state: 'attached', timeout: 120000 })
  await p.evaluate(preparar)
  return p
}
const paginas = await Promise.all([raiz + 'mundo.html', ...(antiga ? [antiga] : [])].map((a) => abrir(a)))
for (const [vista, alt] of VISTAS) {
  await Promise.all(paginas.map(async (p) => { await p.evaluate((a) => mundo.ver(mundo.alvo.x, mundo.alvo.z, a), alt); await p.waitForTimeout(300); await p.waitForFunction(() => mundo.cheio()); await p.waitForTimeout(500) }))
  const c = await paginas[0].evaluate(() => contatoSemSol())
  ver(c.inteira.clareou === 0, `${vista}: a sombra de contato não clareia nada (${c.inteira.clareou} pontos)`)
  ver(c.inteira.escureceu > c.inteira.pontos * 0.002, `${vista}: há sombra onde as coisas se encontram (${((c.inteira.escureceu / c.inteira.pontos) * 100).toFixed(1)}% dos pontos, até ${c.inteira.maior} de 255)`)
  ver(c.soSol.maior <= 1 && c.soSol.clareou === 0, `${vista}: a luz do sol fica como estava (diferença máxima ${c.soSol.maior})`)
  if (antiga) { const [n, v] = await Promise.all(paginas.map((p) => p.evaluate(() => faisca()))); ver(n.faisca <= v.faisca * 1.1, `${vista}: não cintila mais do que antes ao deslizar (${n.faisca.toFixed(2)} contra ${v.faisca.toFixed(2)})`) }
}
await Promise.all(paginas.map((p) => p.context().close()))

// --- the air: one page whose clock is moved ---
const p = await abrir(raiz + 'mundo.html', ''), por = async (h, espera = 700) => { await p.evaluate((t) => mundo.relogio.por(t), 2 * DIA + segundoDe(h)); await p.waitForTimeout(espera); await p.waitForFunction(() => mundo.cheio()); await p.waitForTimeout(300) }
await p.evaluate(() => mundo.ver(mundo.alvo.x, mundo.alvo.z, 24))
await por(12)
const dia = await p.evaluate(() => ({ nevoa: mundo.uni.uAreaNevoa.value.w, graos: mundo.poeira.proprios.uGraos.value }))
ver(dia.nevoa === 0 && dia.graos === 0, `meio-dia: ar limpo, sem neblina nem ciscos (${dia.nevoa}, ${dia.graos})`)
await por(6.5)
const n = await p.evaluate(() => semNeblina())
ver(n.mudou > 0.05, `6h30: há neblina na vista da vila (${(n.mudou * 100).toFixed(0)}% dos pontos)`)
ver(n.muito < 0.35, `6h30: a neblina não esconde a vila (${(n.muito * 100).toFixed(0)}% dos pontos muito cobertos)`)
ver(n.f <= n.g * 1.05, `6h30: a neblina não cintila ao deslizar (${n.f.toFixed(2)} com ela, ${n.g.toFixed(2)} sem)`)
// Touch the misty river: the world says why the mist is there, and at noon says nothing of it.
const tocar = () => p.evaluate(async () => {
  let m = null
  for (let y = 60; y < innerHeight - 90; y += 12) for (let x = 20; x < innerWidth - 20; x += 12) { const { de, para } = mundo.raio(x, y), k = de[1] / (de[1] - para[1]); for (const q of mundo.pedacos.values()) if (q.r) { const L = 32 * 2 ** q.n, w = q.r.nevoa, a = ((de[0] + (para[0] - de[0]) * k) - q.i * L) / 8, b = ((de[2] + (para[2] - de[2]) * k) - q.j * L) / 8, N = L / 8; if (a >= 0 && b >= 0 && a < N && b < N) { const f = w[(Math.round(a) + Math.round(b) * (N + 1)) * 2 + 1]; if (!m || f > m[2]) m = [x, y, f] } } }
  mundo.perguntar(m[0], m[1]); return m
}).then(async (m) => { await p.waitForTimeout(1500); return { m, r: await p.evaluate(() => mundo.resposta?.razoes.join(' ') ?? '') } })
const cedo = await tocar(); ver(/Há neblina aqui: .+/.test(cedo.r), `6h30: tocar na neblina diz por que ela está ali (${cedo.r.slice(cedo.r.indexOf('Há neblina'), cedo.r.indexOf('Há neblina') + 110)})`)
await por(12); const tarde = await tocar(); ver(tarde.r.length > 0 && !/neblina/.test(tarde.r), 'meio-dia: a resposta não fala de neblina')
// Dust: nobody raises it from paving, grass or water, and what is raised shows and then settles.
const po = await p.evaluate(async () => {
  const P = mundo.poeira, t = mundo.uni.uTempo, { x, y, z } = mundo.vista, espera = (ms) => new Promise((r) => setTimeout(r, ms)), antes = t.value, seguir = P.seguir
  // Moving the clock moves the villagers too, and their steps raise dust of their own: here only what the test raises counts.
  P.seguir = () => {}; mundo.ver(x, z, 8); await espera(700); P.malha.visible = false; const sem = pintar()
  for (let i = 0; i < 12; i++) P.levantar(x + Math.cos(i) * 2, y + 2.5, z + Math.sin(i) * 2, 0.3, 0.7, i % 3)
  t.value = antes + 0.5; await espera(300); const vista = P.malha.visible; P.malha.visible = false; const s2 = pintar(); P.malha.visible = true; const cheio = diferenca(pintar(), s2)
  t.value = antes + 3; await espera(300); const depois = P.malha.visible; t.value = antes; P.seguir = seguir
  return { cheio, vista, depois, largura: sem.W }
})
ver(po.vista && po.cheio.mudou > 0.0005, `poeira levantada aparece (${(po.cheio.mudou * 100).toFixed(2)}% dos pontos)`)
ver(!po.depois, 'poeira assenta: três segundos depois nada dela é desenhado')
await navegador.close()
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo')
process.exitCode = falhas ? 1 : 0
