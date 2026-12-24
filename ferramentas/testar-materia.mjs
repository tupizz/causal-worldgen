// Checks of the light on matter that can be counted, on the pictures the page really paints: the shade of contact leaves the sun alone,
// never brightens anything and is there where things meet; and nothing sparkles more than in an older build as the view slides.
//   node ferramentas/testar-materia.mjs [older-build.html]
import { resolve } from 'node:path'
import { raiz } from './navegador.mjs'
import { abrirNavegador } from './medidor.mjs'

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
async function abrir(arquivo) {
  const p = await (await navegador.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 })).newPage()
  p.on('pageerror', (e) => ver(false, String(e))); p.on('console', (e) => e.type() === 'error' && ver(false, e.text().slice(0, 400)))
  await p.goto(`file://${resolve(arquivo)}?captura&hora=12#m=2`); await p.waitForSelector('html[data-pronto]', { state: 'attached', timeout: 120000 })
  await p.evaluate(preparar)
  return p
}
const paginas = await Promise.all([raiz + 'mundo.html', ...(antiga ? [antiga] : [])].map(abrir))
for (const [vista, alt] of VISTAS) {
  await Promise.all(paginas.map(async (p) => { await p.evaluate((a) => mundo.ver(mundo.alvo.x, mundo.alvo.z, a), alt); await p.waitForTimeout(300); await p.waitForFunction(() => mundo.cheio()); await p.waitForTimeout(500) }))
  const c = await paginas[0].evaluate(() => contatoSemSol())
  ver(c.inteira.clareou === 0, `${vista}: a sombra de contato não clareia nada (${c.inteira.clareou} pontos)`)
  ver(c.inteira.escureceu > c.inteira.pontos * 0.002, `${vista}: há sombra onde as coisas se encontram (${((c.inteira.escureceu / c.inteira.pontos) * 100).toFixed(1)}% dos pontos, até ${c.inteira.maior} de 255)`)
  ver(c.soSol.maior <= 1 && c.soSol.clareou === 0, `${vista}: a luz do sol fica como estava (diferença máxima ${c.soSol.maior})`)
  if (antiga) { const [n, v] = await Promise.all(paginas.map((p) => p.evaluate(() => faisca()))); ver(n.faisca <= v.faisca * 1.1, `${vista}: não cintila mais do que antes ao deslizar (${n.faisca.toFixed(2)} contra ${v.faisca.toFixed(2)})`) }
}
await navegador.close()
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo')
process.exitCode = falhas ? 1 : 0
