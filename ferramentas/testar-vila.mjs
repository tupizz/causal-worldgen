// Uses the village page the way a person does and prints expected vs. actual for each step.
import { mkdirSync } from 'node:fs'
import { abrir, raiz, fotoDosIcones } from './navegador.mjs'
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador, novaPagina } = await abrir({ largura: 1440, altura: 900, escala: 2, arquivo: 'vila.html' })
let falhas = 0
const conferir = (o, esperado, obtido, ok = esperado === obtido) => { if (!ok) falhas++; console.log(ok ? 'ok   ' : 'FALHA', o, '| esperado:', esperado, '| obtido:', obtido) }
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const ler = (p) => p.evaluate(() => ({ nome: nome.textContent, contador: contador.textContent, n: ruina.estado.mostradas, total: ruina.estado.torre.pecas.length, q: ruina.estado.quadro, giro: ruina.estado.giro, zoom: ruina.estado.zoom, pausa: pausa.textContent, soma: [...document.querySelectorAll('#pecas li:not([hidden]) b')].reduce((t, b) => t + Number(b.textContent.slice(1)), 0) }))
const pronta = (p) => p.waitForFunction(() => ruina.estado.mostradas === ruina.estado.torre.pecas.length, null, { timeout: 40000 })
const limpos = (p, onde) => { const e = p.erros.filter((x) => !x.includes('debug_renderer')); conferir(`sem erros no console (${onde})`, 0, e.length); if (e.length) console.log(e.slice(0, 4)) }

const uso = async () => {
  const p = await novaPagina('')
  await espera(600)
  const a = await ler(p)
  conferir('montando logo ao abrir', '0 < n < total', `${a.n}/${a.total}`, a.n > 0 && a.n < a.total)
  conferir('lista soma o total de peças', a.total, a.soma)
  await p.click('#pausa')
  const c = await ler(p); await espera(400); const d = await ler(p)
  conferir('pausar congela a montagem', c.n, d.n); conferir('botão vira Continuar', 'Continuar', d.pausa)
  await p.click('#pausa'); await pronta(p)
  const b = await ler(p)
  conferir('vila completa', b.total, b.n)
  await espera(7000)
  conferir('a vila pronta fica na tela', b.nome, (await ler(p)).nome)
  await p.click('#repetir'); await espera(300)
  const r = await ler(p)
  conferir('Montar de novo recomeça a mesma vila', `${b.nome}, montando`, `${r.nome} ${r.n}/${r.total}`, r.nome === b.nome && r.n < r.total / 2)
  await p.keyboard.press('ArrowRight'); await espera(200)
  conferir('seta vai para a próxima', '2/3', (await ler(p)).contador)
  await p.click('#nova'); await espera(300)
  const f = await ler(p)
  conferir('Nova vila gera outra e volta a montar', 'sem contador, montando', `"${f.contador}" ${f.nome} ${f.n}/${f.total}`, f.contador === '' && f.n < f.total)
  limpos(p, 'uso')
}
const camera = async () => {
  const p = await novaPagina('torre=2')
  await pronta(p)
  const foto = () => p.screenshot({ clip: { x: 640, y: 360, width: 60, height: 60 } })
  await p.mouse.move(670, 390)
  await p.mouse.wheel(0, -600); await espera(200)
  const z = await ler(p)
  conferir('roda do mouse aproxima', '> 1.5x', z.zoom.toFixed(2), z.zoom > 1.5)
  await p.screenshot({ path: raiz + 'fotos/vila-de-perto.png' })
  await p.mouse.down(); await p.mouse.move(900, 390, { steps: 5 }); await p.mouse.up()
  const g = await ler(p)
  conferir('arrastar gira a vila', 'giro muda', (g.giro - z.giro).toFixed(2), Math.abs(g.giro - z.giro) > 1)
  await p.mouse.dblclick(670, 390)
  conferir('dois cliques voltam ao todo', 1, (await ler(p)).zoom)
  await p.screenshot({ path: raiz + 'fotos/vila-girada.png' })
  const eixos = () => p.evaluate(() => ruina.estado.malhas.rodas.map(({ m }) => m.quaternion.w.toFixed(4)))
  const e1 = await eixos(); await espera(500); const e2 = await eixos()
  conferir('roda e pás giram', '2 eixos mudam', `${e1} -> ${e2}`, e1.length === 2 && e1.every((v, i) => v !== e2[i]))
  // Colour can be taken away and comes back exactly.
  const media = async () => { const b = (await p.screenshot()).toString('base64'); return p.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 60; g.drawImage(i, 0, 0, 96, 60); const d = g.getImageData(0, 0, 96, 60).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]); return s / 5760 }, b) }
  const c1 = await media(); await p.click('#cor'); await espera(200); const c2 = await media(), t2 = await p.textContent('#cor'); await p.click('#cor'); await espera(200); const c3 = await media()
  conferir('Cinza tira a cor e Colorir devolve', 'cor cai para menos da metade e volta', `${c1.toFixed(1)} -> ${c2.toFixed(1)} ("${t2}") -> ${c3.toFixed(1)}`, c2 < c1 / 2 && Math.abs(c3 - c1) < c1 * 0.1 && t2 === 'Colorir')
  limpos(p, 'câmera')
}
const semente = async () => {
  const [p, q] = await Promise.all([novaPagina('semente=777&captura'), novaPagina('semente=777&captura')])
  const foto = async (x) => { await x.evaluate(() => ruina.quadro(700, 3)); return (await x.screenshot()).toString('base64') }
  const [x, y] = await Promise.all([foto(p), foto(q)])
  conferir('mesma semente, mesma imagem', true, x === y)
}
// What is built while the view stands still must show at once, the same as after turning away and back.
const parada = async () => {
  const p = await novaPagina('torre=2&captura')
  const foto = async () => (await p.screenshot()).toString('base64')
  await p.evaluate(() => ruina.quadro(899, 4))
  const antes = await foto()
  await p.setViewportSize({ width: 1400, height: 900 })
  await p.evaluate(() => { dispatchEvent(new Event('resize')); ruina.quadro(899, 4) })
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.evaluate(() => { dispatchEvent(new Event('resize')); ruina.quadro(899, 4) })
  conferir('o que nasce com a vista parada aparece: mesma imagem depois de mexer e voltar', true, antes === (await foto()))
}
const celular = async () => {
  const p = await novaPagina('torre=3&captura')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => ruina.quadro(890, 2))
  const fora = await p.evaluate(() => [...document.querySelectorAll('#pecas li:not([hidden]), button, #nome')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight }).length)
  conferir('celular: nada passa das bordas', 0, fora)
  await p.screenshot({ path: raiz + 'fotos/vila-celular.png' })
  // Two fingers moving apart, sent as real touches.
  const cdp = await p.context().newCDPSession(p), toque = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: 195 - d, y: 420, id: 1 }, { x: 195 + d, y: 420, id: 2 }] : [] })
  const z0 = (await ler(p)).zoom; await toque('touchStart', 40); for (const d of [55, 70, 85, 100]) await toque('touchMove', d); await toque('touchEnd')
  const z1 = (await ler(p)).zoom
  conferir('celular: afastar dois dedos aproxima', '2.5x', `${(z1 / z0).toFixed(2)}x`, Math.abs(z1 / z0 - 2.5) < 0.15)
}
// The list of pieces shows the same material and shadow in every frame: a piece being laid must not turn its icon white.
const icones = async () => {
  for (const [onde, tela] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
    const p = await novaPagina('torre=1&captura')
    await p.setViewportSize(tela)
    // Captures hide the buttons, so they are clicked from inside the page.
    const clicar = (id) => p.evaluate((id) => document.getElementById(id).click(), id)
    const em = async (q) => { await p.evaluate((q) => ruina.quadro(q), q); return fotoDosIcones(p) }
    const pronta = await em(899)
    // How much of each icon is nearly white: a plain silhouette is nearly all of it.
    const brancos = await p.evaluate(() => [...document.querySelectorAll('#pecas li:not([hidden]) img')].map((img) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = img.naturalWidth; c.height = img.naturalHeight; g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, b = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] === 255) { n++; if (Math.min(d[k], d[k + 1], d[k + 2]) > 235) b++ } return Math.round((100 * b) / n) }))
    conferir(`${onde}: ícones com o material de verdade`, 'menos de 50% branco em cada um', `${brancos.join()}%`, brancos.length > 0 && brancos.every((v) => v < 50))
    const mudados = []
    const varrer = async (passo) => { for (let q = 0; q <= 560; q += 20) if ((await em(q)) !== pronta) mudados.push(`${passo} ${q}`) }
    await varrer('montando')
    // Paused halfway, right after pieces were laid.
    await clicar('repetir'); await em(200); await em(203); await clicar('pausa')
    if ((await fotoDosIcones(p)) !== pronta) mudados.push('pausa')
    await clicar('repetir'); await varrer('montar de novo')
    await clicar('cor'); await clicar('repetir'); await varrer('cinza'); await clicar('cor')
    await clicar('nova'); await varrer('outra vila')
    conferir(`${onde}: nenhum ícone muda em nenhum quadro`, '', mudados.slice(0, 6).join(', '))
    limpos(p, `ícones, ${onde}`)
    await p.close()
  }
}
const memoria = async () => {
  const p = await novaPagina('captura')
  // Villages have different plants, so only coming back to the same one can be compared.
  const m = await p.evaluate(() => { const g = () => { const i = ruina.renderer.info.memory; return `${i.geometries}/${i.textures}` }, r = []; for (const s of [1, 2, 3, 1, 4, 5, 1]) { ruina.nova(s); ruina.quadro(899); if (s === 1) r.push(g()) } return r })
  conferir('voltar à mesma vila não acumula memória', 'mesmas malhas/texturas', m.join(' '), new Set(m).size === 1)
}
// `uso` runs only the steps, `fluidez` only the frame rate, so suites can share the machine without spoiling the measurement.
const parte = process.argv[2]
if (parte !== 'fluidez') await Promise.all([uso(), camera(), semente(), parada(), celular(), icones(), memoria()])
if (parte === 'uso') { await navegador.close(); process.exit(falhas ? 1 : 0) }
// Alone, so the other pages do not steal the graphics card.
for (const c of navegador.contexts()) await c.close()
const p = await novaPagina('')
await pronta(p)
const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const passo = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(passo) : ok(Math.round(n / ((performance.now() - t0) / 1000))) }; requestAnimationFrame(passo) }))
conferir('fluidez em 2880x1800, vila pronta', '>= 50 fps', fps, fps >= 50)
conferir('tempo para gerar outra vila (ms)', '< 1500', await p.evaluate(() => { ruina.nova(9); return Math.round(ruina.estado.geracao) }), (await p.evaluate(() => ruina.estado.geracao)) < 1500)
await navegador.close()
process.exitCode = falhas ? 1 : 0
