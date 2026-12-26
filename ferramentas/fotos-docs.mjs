// Takes the pictures and the moving pictures of the docs and of the website from the running pages: node ferramentas/fotos-docs.mjs [name ...]
// Every page is opened with `?captura`, which holds its clock, so each frame is stepped by hand and comes out the same on a busy machine.
// Build the pages first. Needs Google Chrome and ffmpeg.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { raiz } from './navegador.mjs'

const saida = raiz + 'docs/media/', LIMITE = 1.5e6, TOTAL = 15e6
mkdirSync(saida, { recursive: true })
const rascunho = mkdtempSync(join(tmpdir(), 'fotos-docs-'))
const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const erros = []

async function abrir(arquivo, busca, { largura = 1200, altura = 750, escala = 1, celular = false, hash = '', limpo = false } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala, isMobile: celular, hasTouch: celular })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => erros.push(`${arquivo}: ${e}`))
  p.on('console', (m) => m.type() === 'error' && erros.push(`${arquivo}: ${m.text()}`))
  await p.goto(`file://${arquivo.startsWith('/') ? '' : raiz}${arquivo}?captura&lang=en${busca ? '&' + busca : ''}${hash}`)
  await p.waitForSelector('html[data-pronto]', { timeout: 180000 })
  // `limpo` leaves only the world: no panels, buttons or names.
  if (limpo) await p.addStyleTag({ content: 'body > :not(canvas):not(script) { display: none !important }' })
  return p
}
const quadros = (p, n = 3) => p.evaluate((n) => new Promise((ok) => { const f = () => (n-- ? requestAnimationFrame(f) : ok()); f() }), n)

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed')
}
function guardar(nome) {
  const t = statSync(saida + nome).size
  console.log(nome, `${Math.round(t / 1024)} KB`, t > LIMITE ? 'TOO BIG' : '')
  if (t > LIMITE) process.exitCode = 1
}
// A still, as WebP (or JPEG for whoever does not read it).
async function foto(p, nome, { q = 82, recorte } = {}) {
  const png = join(rascunho, nome + '.png')
  await p.screenshot({ path: png, ...(recorte && { clip: recorte }) })
  ffmpeg(['-i', png, ...(nome.endsWith('.jpg') ? ['-q:v', '3'] : ['-c:v', 'libwebp', '-quality', String(q)]), saida + nome])
  guardar(nome)
}
// A moving picture: `passo(k)` sets up frame k.
async function filme(p, nome, total, passo, { fps = 10, largura = 720, cores = 160, pausa = 0 } = {}) {
  const pasta = mkdtempSync(join(rascunho, 'q-'))
  for (let k = 0; k < total; k++) {
    await passo(k)
    await p.screenshot({ path: join(pasta, String(k).padStart(4, '0') + '.png') })
  }
  ffmpeg(['-framerate', String(fps), '-i', join(pasta, '%04d.png'), '-vf', `tpad=stop_mode=clone:stop_duration=${pausa},scale=${largura}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${cores}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, saida + nome])
  rmSync(pasta, { recursive: true })
  guardar(nome)
}

// --- the example of docs/engine.md ---
// The engine as the page "Teaching it something new" leaves it: a copy of the sources with the example pasted in, so the
// picture is of the code the docs show and the engine of the repository stays as it is.
function ensinar() {
  const copia = join(rascunho, 'ensino') + '/'
  for (const pasta of ['engine', 'gerador', 'cena', 'mundo', 'jogo', 'ferramentas', 'package.json']) cpSync(raiz + pasta, copia + pasta, { recursive: true })
  symlinkSync(raiz + 'node_modules', copia + 'node_modules')
  const pagina = readFileSync(raiz + 'docs/engine.md', 'utf8').split('## Teaching it something new')[1]
  const [regra, forma] = [...pagina.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1])
  const colar = (arquivo, onde, por) => {
    const antes = readFileSync(copia + arquivo, 'utf8')
    if (!onde.test(antes)) throw new Error(`${arquivo} changed: the example of docs/engine.md no longer fits`)
    writeFileSync(copia + arquivo, antes.replace(onde, por))
  }
  colar('engine/regras.js', /(export const REGRAS = \[[\s\S]*?)\n\]/, (_, lista) => `${lista}\n${regra}]`)
  colar('engine/construir.js', /const PERTO = \{\n/, (inicio) => inicio + forma)
  colar('engine/construir.js', /export const ALTURA = \{ /, (inicio) => `${inicio}colmeias: 0.7, `)
  const r = spawnSync('node', [copia + 'ferramentas/build.mjs', 'mundo.html'], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('the page with the example did not build')
  return copia
}

// --- the endless world ---
const cheio = (p) => p.waitForFunction(() => window.mundo.cheio(), null, { timeout: 300000, polling: 500 })
async function mundo({ hora = 11, ...opcoes } = {}, semente = 7) {
  const p = await abrir('mundo.html', `hora=${hora}`, { hash: `#m=${semente}`, ...opcoes })
  await cheio(p)
  return p
}
async function olhar(p, { x, z, alt, giro, camada = 5 }) {
  await p.evaluate(([x, z, alt, giro, camada]) => { mundo.mostrar(camada); mundo.ver(x ?? mundo.alvo.x, z ?? mundo.alvo.z, alt, giro) }, [x, z, alt, giro, camada])
  await quadros(p, 8)
  await cheio(p)
  await quadros(p, 8)
}
// The square of the village the page opens on, with its tavern, once its people and building sites have arrived.
const PRACA = { x: -307, z: -168 }
async function povoado(p) {
  await p.waitForFunction(() => mundo.moradores.vilas.size > 0 && [...mundo.moradores.vilas.values()].every(Boolean) && mundo.canteiros.sitios.size > 0, null, { timeout: 120000 })
  for (let k = 0; k < 10; k++) await andar(p, 0.2)
  await cheio(p)
}
const andar = (p, dt) => p.evaluate((dt) => { mundo.uni.uTempo.value += dt; mundo.relogio.andar(dt) }, dt).then(() => quadros(p, 2))

const CENAS = {
  // Keep the camera fixed for the interactive sequence on /how-it-works.
  async guia() {
    const p = await mundo({ limpo: true })
    await p.evaluate(() => { mundo.nuvens.desligadas = mundo.nuvens.semSombra = true })
    for (let camada = 0; camada < 6; camada++) {
      await olhar(p, { alt: 38, camada })
      await foto(p, `layer-${camada}.webp`)
    }
    await p.context().close()
  },
  // The six causes, one added to the other, over the same piece of land.
  async camadas() {
    const p = await mundo({ limpo: true })
    // Without the clouds, so nothing hides what each step adds.
    await p.evaluate(() => { mundo.nuvens.desligadas = mundo.nuvens.semSombra = true })
    await olhar(p, { alt: 52, camada: 0 })
    const fotos = []
    for (let k = 0; k < 6; k++) {
      await olhar(p, { alt: 52, camada: k })
      fotos.push(join(rascunho, `camada-${k}.png`))
      await p.screenshot({ path: fotos[k] })
    }
    // Each one holds, then gives way to the next.
    const dura = 1.5, troca = 0.4, entradas = fotos.flatMap((f) => ['-loop', '1', '-t', String(dura + troca), '-i', f])
    let filtro = '', de = '0'
    for (let k = 1; k < 6; k++) { filtro += `[${de}][${k}]xfade=transition=fade:duration=${troca}:offset=${k * dura}[x${k}];`; de = `x${k}` }
    ffmpeg([...entradas, '-filter_complex', `${filtro}[${de}]fps=8,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, saida + 'layers.gif'])
    guardar('layers.gif')
    await p.context().close()
  },
  async mundo() {
    let p = await mundo({ limpo: true, escala: 1.5 })
    await olhar(p, { alt: 26 })
    await foto(p, 'world-village.webp')
    await olhar(p, { alt: 115 })
    await foto(p, 'world-far.webp')
    await p.context().close()
    p = await mundo({ largura: 1200, altura: 630, limpo: true })
    await olhar(p, { alt: 34 })
    await foto(p, 'social.jpg')
    await p.context().close()
  },
  // One place at dawn, at eleven, in the late afternoon and at ten in the evening, in reading order.
  async horas() {
    const fotos = []
    for (const hora of [6.5, 11, 18.25, 22]) {
      const p = await mundo({ hora, largura: 800, altura: 500, limpo: true })
      await olhar(p, { ...PRACA, alt: 17 })
      await povoado(p)
      fotos.push(join(rascunho, `hora-${hora}.png`))
      await p.screenshot({ path: fotos.at(-1) })
      await p.context().close()
    }
    ffmpeg([...fotos.flatMap((f) => ['-i', f]), '-filter_complex', '[0][1][2][3]xstack=inputs=4:layout=0_0|w0+8_0|0_h0+8|w0+8_h0+8:fill=white', '-c:v', 'libwebp', '-quality', '80', saida + 'world-hours.webp'])
    guardar('world-hours.webp')
  },
  // Lit windows, and the innkeeper out with a lantern.
  async noite() {
    const p = await mundo({ hora: 22, largura: 960, altura: 600, escala: 1.5, limpo: true })
    await olhar(p, { x: PRACA.x - 5, z: PRACA.z - 5, alt: 8 })
    await povoado(p)
    await foto(p, 'village-night.webp')
    await p.context().close()
  },
  // People at work, moving.
  async vida() {
    const p = await mundo({ largura: 960, altura: 600, limpo: true })
    await olhar(p, { alt: 16 })
    // Close on the house that is going up, between it and the square.
    await p.waitForFunction(() => mundo.canteiros.sitios.size > 0, null, { timeout: 120000 })
    const perto = await p.evaluate(() => { const o = [...mundo.canteiros.sitios.values()][0].obra.lote; return { x: (o.x * 2 + mundo.vista.x) / 3, z: (o.z * 2 + mundo.vista.z) / 3 } })
    await olhar(p, { ...perto, alt: 7.5 })
    await filme(p, 'village-life.gif', 48, () => andar(p, 0.2), { fps: 8, largura: 600, cores: 112 })
    await p.context().close()
  },
  // A touch and its answer.
  async porque() {
    const p = await mundo({ escala: 1.5 })
    await olhar(p, { alt: 24 })
    await p.evaluate(() => {
      const o = [...mundo.obras.values()].filter((o) => o.tipo === 'casa' && o.malha?.grupo.visible).filter((o) => Math.hypot(o.x - mundo.vista.x, o.z - mundo.vista.z) < 14).sort((a, b) => b.x + b.z - a.x - a.z)[0]
      const v = mundo.camera.position.clone().set(o.x, o.y + o.alto * 0.55, o.z).project(mundo.camera)
      mundo.perguntar(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight)
    })
    await p.waitForFunction(() => !cartao.hidden, null, { timeout: 120000 })
    await quadros(p, 6)
    await foto(p, 'world-why.webp')
    await p.context().close()
  },
  // The rule the docs teach the engine, touched in the village where it put its hives.
  async colmeias() {
    const copia = ensinar(), { criarEngine } = await import(copia + 'engine/engine.js'), motor = criarEngine({ semente: 7, lingua: 'en' })
    const vilas = motor.vilas(0, 0, 900).map((v) => ({ v, colmeias: motor.planta(v).lotes.find((t) => t.tipo === 'colmeias') }))
    console.log(`${vilas.filter((o) => o.colmeias).length} of ${vilas.length} villages within 900 m keep hives`)
    const { v, colmeias: t } = vilas.find((o) => o.v.nome === 'Vila do Moinho' && o.colmeias)
    const p = await abrir(copia + 'mundo.html', '', { largura: 940, altura: 670, hash: '#m=7' })
    await cheio(p)
    await olhar(p, { x: t.x, z: t.z, alt: 11 })
    await p.evaluate(([x, y, z]) => {
      const v = mundo.camera.position.clone().set(x, y + 0.3, z).project(mundo.camera)
      mundo.perguntar(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight)
    }, [t.x, motor.solo(t.x, t.z), t.z])
    await p.waitForFunction(() => !cartao.hidden, null, { timeout: 120000 })
    await quadros(p, 6)
    console.log((await p.evaluate(() => cartao.innerText)).replaceAll('\n', ' | '), `(${v.nome})`)
    await foto(p, 'teach-hives.webp')
    await p.context().close()
  },
  async telefone() {
    const p = await mundo({ largura: 390, altura: 740, escala: 2, celular: true })
    await olhar(p, { alt: 34 })
    await foto(p, 'phone-world.webp')
    await p.context().close()
  },

  // --- the builder game ---
  async jogo() {
    const p = await abrir('construtor.html', 'vila=1', { largura: 1100, altura: 690 })
    // The robot plays; a step is a thirtieth of a second of the game.
    const jogar = (n) => p.evaluate((n) => { jogo.estado.andou = true; dica.hidden = true; for (let i = 0; i < n; i++) { if (i % 4 === 0) jogo.robo(true); jogo.andar(1 / 30) } jogo.desenhar(1 / 30) }, n)
    await jogar(150)
    await filme(p, 'builder.gif', 40, () => jogar(36), { fps: 8, largura: 520, cores: 80, pausa: 1 })
    await p.setViewportSize({ width: 1200, height: 750 })
    await jogar(2)
    // Coins in flight move by the real clock: let them land.
    await p.waitForTimeout(2500)
    await p.evaluate(() => jogo.desenhar(1 / 30))
    await foto(p, 'builder.webp')
    await p.context().close()
    const c = await abrir('construtor.html', 'vila=2', { largura: 390, altura: 740, escala: 2, celular: true })
    await c.evaluate(() => { jogo.estado.andou = true; dica.hidden = true; alavanca.classList.remove('mostra'); for (let i = 0; i < 1500; i++) { if (i % 4 === 0) jogo.robo(true); jogo.andar(1 / 30) } jogo.desenhar(1 / 30) })
    // Coins in flight move by the real clock: let them land.
    await c.waitForTimeout(2500)
    await c.evaluate(() => jogo.desenhar(1 / 30))
    await foto(c, 'phone-builder.webp')
    await c.context().close()
  },

  // --- the single village, the towers and the plant bench ---
  async vila() {
    const p = await abrir('vila.html', 'torre=1', { escala: 1.5 })
    await p.evaluate(() => ruina.quadro(899, 4))
    await foto(p, 'village.webp')
    await p.context().close()
  },
  async torres() {
    const p = await abrir('torres-em-ruinas.html', 'torre=3', { escala: 1.5 })
    await p.evaluate(() => ruina.quadro(329, 4))
    await foto(p, 'tower.webp')
    await p.context().close()
  },
  async bancada() {
    const p = await abrir('bancada.html', '', { escala: 1.5 })
    await quadros(p, 120)
    await foto(p, 'plants.webp')
    await p.context().close()
  },
}

const pedidas = process.argv.slice(2)
for (const nome of pedidas.length ? pedidas : Object.keys(CENAS)) {
  console.log(`--- ${nome}`)
  await CENAS[nome]()
}
await navegador.close()
rmSync(rascunho, { recursive: true })
if (erros.length) { console.log(erros.join('\n')); process.exitCode = 1 }
const soma = readdirSync(saida).reduce((s, f) => s + statSync(saida + f).size, 0)
console.log(`docs/media: ${(soma / 1e6).toFixed(1)} MB`)
if (soma > TOTAL) process.exitCode = 1
