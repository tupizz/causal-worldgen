// The edge of the shadows as it reaches the eye, on the pages as built: node ferramentas/testar-sombra.mjs [dir with the pages]
// Each view is painted with and without the sun's shadow and one is divided by the other, which leaves the shadow alone, without
// the stones and leaves under it. Then it asks three things: no loose dots, ropes without gaps, and the same picture when the view
// moves by whole points of the screen, as it does behind somebody who walks.
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { raiz } from './navegador.mjs'
const pasta = resolve(process.argv[2] ?? raiz)
const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
let falhas = 0
const conferir = (o, esperado, obtido, ok) => { if (!ok) falhas++; console.log(ok ? 'ok   ' : 'FALHA', o, '| esperado:', esperado, '| obtido:', obtido) }

// Runs in the page. `quem` holds the renderer and `repintar` makes the page paint itself once, which is how the scene is found.
function olhar({ quem, repintar, L, A, cordas, copa }) {
  const { renderer } = window[quem], render = renderer.render, gl = renderer.getContext()
  let { cena, camera } = window[quem]
  renderer.render = function (c, k) { let sol = false; c.traverse((o) => { sol ||= o.isDirectionalLight && o.castShadow }); if (sol && !renderer.getRenderTarget()) { cena = c; camera = k } return render.call(this, c, k) }
  if (repintar) new Function(repintar)()
  renderer.render = render
  let sol; cena.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sol = o })
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, l = Math.min(L, w), a = Math.min(A, h), x0 = (w - l) >> 1, y0 = (h - a) >> 1
  const auto = renderer.shadowMap.autoUpdate, limpa = renderer.autoClear
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = true
  const pintar = (forca) => { sol.shadow.intensity = forca; renderer.render(cena, camera); const b = new Uint8Array(l * a * 4); gl.readPixels(x0, y0, l, a, gl.RGBA, gl.UNSIGNED_BYTE, b); const r = new Float32Array(l * a); for (let i = 0; i < r.length; i++) r[i] = b[i * 4] * 0.3 + b[i * 4 + 1] * 0.59 + b[i * 4 + 2] * 0.11; return r }
  const sombra = () => { const com = pintar(1), sem = pintar(0); return com.map((v, i) => (sem[i] < 25 ? 1 : Math.min(1, v / sem[i]))) }
  const S = sombra()
  // Ropes: how dark the darkest point across the shadow is, along its way.
  const natela = (p) => { const v = camera.position.clone().set(...p).project(camera); return [((v.x + 1) / 2) * w - x0, ((v.y + 1) / 2) * h - y0] }
  const faixas = (cordas ? new Function('return ' + cordas)()(sol) : []).map(([p, q]) => {
    const [ax, ay] = natela(p), [bx, by] = natela(q), n = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / n, ty = (by - ay) / n, r = []
    for (let s = n * 0.1; s < n * 0.9; s++) { let m = 1, dentro = true; for (let d = -4; d <= 4; d++) { const x = Math.round(ax + tx * s - ty * d), y = Math.round(ay + ty * s + tx * d); if (x < 0 || y < 0 || x >= l || y >= a) dentro = false; else m = Math.min(m, S[y * l + x]) } if (dentro) r.push(1 - m) }
    if (r.length < 60) return null
    const meio = r.toSorted((x, y) => x - y)[r.length >> 1], salto = r.slice(1).map((v, i) => Math.abs(v - r[i])).sort((x, y) => x - y)
    return meio < 0.02 ? null : salto[Math.floor(salto.length * 0.75)] / meio
  }).filter((v) => v !== null).sort((x, y) => x - y)
  // Under the tree, on the stones around `copa`: how much light and shade there is in flecks a few centimetres wide, and how much
  // changes from one point to the next.
  const metro = (h * camera.zoom) / (camera.top - camera.bottom)
  const alisar = (F, r) => { for (const [n, m, e, f] of [[a, l, 1, l], [l, a, l, 1]]) { const G = new Float32Array(F.length); for (let j = 0; j < n; j++) { let v = 0, c = 0; for (let i = -r; i < m; i++) { if (i + r < m) { v += F[j * f + (i + r) * e]; c++ } if (i - r - 1 >= 0) { v -= F[j * f + (i - r - 1) * e]; c-- } if (i >= 0) G[j * f + i * e] = v / c } } F = G } return F }
  let manchas = null
  if (copa) {
    const fino = alisar(S, Math.max(1, Math.round(0.025 * metro))), largo = alisar(S, Math.round(0.2 * metro)), [cx, cy] = natela(new Function('return ' + copa)()(sol)), R = 0.75 * metro
    let forma = 0, grao = 0, n = 0
    for (let y = Math.max(0, Math.round(cy - R / 2)); y < Math.min(a, cy + R / 2); y++) for (let x = Math.max(0, Math.round(cx - R)); x < Math.min(l - 1, cx + R); x++) { forma += Math.abs(fino[y * l + x] - largo[y * l + x]); grao += Math.abs(S[y * l + x] - S[y * l + x + 1]); n++ }
    manchas = [forma / n, grao / n]
  }
  // The view moves 3 points to the side and 2 up: what stood still in the world must look the same.
  const dx = 3, dy = 2, e = camera.matrixWorld.elements, px = (camera.right - camera.left) / camera.zoom / w, py = (camera.top - camera.bottom) / camera.zoom / h, p = camera.position.clone()
  camera.position.set(p.x + e[0] * dx * px + e[4] * dy * py, p.y + e[1] * dx * px + e[5] * dy * py, p.z + e[2] * dx * px + e[6] * dy * py); camera.updateMatrixWorld()
  const T = sombra()
  camera.position.copy(p); camera.updateMatrixWorld(); sol.shadow.intensity = 1
  renderer.shadowMap.autoUpdate = auto; renderer.autoClear = limpa
  let soma = 0, muda = 0
  for (let y = 0; y < a - dy; y++) for (let x = 0; x < l - dx; x++) { const u = S[(y + dy) * l + x + dx], v = T[y * l + x]; if (Math.min(u, v) < 0.97) { soma++; if (Math.abs(u - v) > 0.06) muda++ } }
  return { muda: muda / soma, corda: faixas.length ? faixas[faixas.length >> 1] : null, manchas }
}
// The shadow of the ropes of every site still to be built, on flat ground.
const CORDAS = `(sol) => { const d = sol.position.clone().sub(sol.target.position).normalize(); return [...jogo.estado.sim.obras.values()].filter((o) => o.tipo !== 'barco').flatMap(({ lote: l }) => { const c = Math.cos(l.giro), s = Math.sin(l.giro), q = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [(a * l.L) / 2, (b * l.D) / 2]).map(([x, z]) => [l.x + x * c + z * s - (d.x / d.y) * 0.42, 0, l.z - x * s + z * c - (d.z / d.y) * 0.42]); return q.map((p, i) => [p, q[(i + 1) % 4]]) }) }`
const construtor = { quem: 'jogo', arquivo: 'construtor.html?vila=1&captura', repintar: 'jogo.desenhar(1 / 30)' }
const CENAS = {
  'construtor, começo': { ...construtor, cordas: CORDAS, copa: '() => [jogo.estado.sim.voce.x + 1.15, 0, jogo.estado.sim.voce.z + 0.1]', antes: () => { jogo.estado.zoom = 1.8; for (let q = 0; q < 30; q++) { jogo.andar(1 / 30); jogo.desenhar(1 / 30) } } },
  'vila': { quem: 'ruina', arquivo: 'vila.html?captura&torre=1', repintar: 'ruina.quadro(899, 4)', antes: () => ruina.quadro(899, 4) },
  'mundo de perto': { quem: 'mundo', arquivo: 'mundo.html?captura&hora=11#m=7', ver: [-300, -165, 9] },
  // The longest shadows of the day, where each point of the map lies stretched over the ground.
  'mundo ao amanhecer': { quem: 'mundo', arquivo: 'mundo.html?captura&hora=6.5#m=7', ver: [-300, -165, 9] },
  'mundo no fim da tarde': { quem: 'mundo', arquivo: 'mundo.html?captura&hora=18.25#m=7', ver: [-300, -165, 9] },
}
for (const [nome, c] of Object.entries(CENAS)) for (const densidade of [1, 2, 3]) {
  const fone = densidade === 3, p = await (await navegador.newContext(fone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: densidade })).newPage()
  p.on('pageerror', (e) => conferir('sem erros na página', 'nenhum', String(e), false))
  await p.goto(`file://${pasta}/${c.arquivo}`)
  await p.waitForSelector('html[data-pronto]', { state: 'attached', timeout: 120000 }).catch(() => {})
  if (c.antes) await p.evaluate(c.antes)
  if (c.ver) { const cheio = () => p.waitForFunction(() => window.mundo?.cheio(), null, { timeout: 240000 }); await cheio(); await p.evaluate((v) => mundo.ver(...v), c.ver); await p.waitForTimeout(1200); await cheio(); await p.waitForTimeout(600) }
  const r = await p.evaluate(olhar, { quem: c.quem, repintar: c.repintar ?? '', L: 1400, A: 1400, cordas: c.cordas, copa: c.copa })
  const onde = `${nome}, densidade ${densidade}`, pc = (v) => (v * 100).toFixed(1) + '%'
  conferir(`${onde}: a sombra não cintila quando a vista anda`, 'menos de 3% dos pontos mudam', pc(r.muda), r.muda < 0.03)
  // On a plain screen the line is a point wide and steps from one to the next, whatever the shadow does.
  if (r.corda !== null) conferir(`${onde}: a sombra das cordas é uma linha inteira`, `salto entre pontos menor que ${densidade > 1 ? 0.2 : 0.4}`, r.corda.toFixed(2), r.corda < (densidade > 1 ? 0.2 : 0.4))
  if (r.manchas) conferir(`${onde}: debaixo da árvore há manchas de sol e não grão`, 'mais mancha que grão', (r.manchas[0] / r.manchas[1]).toFixed(2), r.manchas[0] > r.manchas[1])
  await p.close()
}
await navegador.close()
console.log(falhas ? `${falhas} falhas` : 'tudo certo')
process.exit(falhas ? 1 : 0)
