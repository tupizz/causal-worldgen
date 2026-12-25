// Measures what a page really costs: GPU time of each frame and of each part of the world, CPU time with a slowed processor,
// time until ready, memory, triangles and draw calls. Used by `medir-mundo.mjs` (before and after) and by the `desempenho` scenario.
import { chromium } from 'playwright-core'

export const PARTES = ['terreno', 'agua', 'plantas', 'predios', 'pessoas', 'nuvens', 'sombras']
export const CENAS = {
  vila: { nome: 'parado na vila', alt: 24 },
  andando: { nome: 'andando', alt: 40, anda: true },
  longe: { nome: 'de longe', alt: 100 },
  girando: { nome: 'girando de longe', alt: 100, gira: true },
  celular: { nome: 'celular, parado na vila', alt: 24, celular: true },
}
const TELA = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, CELULAR = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }

// Runs inside the page before anything else: holds the page's own frame loop, so it can be stopped, timed and fed.
function espiar() {
  const nativo = window.requestAnimationFrame.bind(window), M = (window.__m = { nativo, parado: false, antes: null, depois: null, gpu: 0 })
  window.requestAnimationFrame = (cb) => nativo(function quadro(t) {
    if (M.parado) { nativo(quadro); return }
    M.antes?.(); const t0 = performance.now(); cb(t); M.depois?.(performance.now() - t0)
  })
  // Bytes handed to the graphics card, so memory there is a number too.
  const bytes = (M.bytes = new Map()), P = WebGL2RenderingContext.prototype, ligado = new Map()
  const somar = (objeto, n) => objeto && bytes.set(objeto, (bytes.get(objeto) ?? 0) + n), tam = (f) => ({ 0x8c43: 4, 0x8058: 4, 0x8229: 1, 0x822b: 2, 0x8814: 16, 0x881a: 8, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x81a5: 2, 0x8051: 4 })[f] ?? 4
  const envolver = (nome, f) => { const antes = P[nome]; P[nome] = function (...a) { f.call(this, ...a); return antes.apply(this, a) } }
  envolver('bindBuffer', function (alvo, b) { ligado.set(alvo, b) })
  envolver('bufferData', function (alvo, d) { const b = ligado.get(alvo); if (b) bytes.set(b, typeof d === 'number' ? d : d.byteLength) })
  envolver('bindTexture', function (alvo, t) { ligado.set(alvo, t) })
  envolver('bindRenderbuffer', function (alvo, r) { ligado.set(alvo, r) })
  envolver('deleteBuffer', (b) => bytes.delete(b)); envolver('deleteTexture', (t) => bytes.delete(t)); envolver('deleteRenderbuffer', (r) => bytes.delete(r))
  envolver('texStorage2D', function (alvo, n, f, w, h) { somar(ligado.get(alvo), w * h * tam(f) * (n > 1 ? 4 / 3 : 1) * (alvo === 0x8513 ? 6 : 1)) })
  // What the page draws into itself: shadows, reflection, portraits.
  envolver('texImage2D', function (alvo, n, f, w, h, ...x) { const t = ligado.get(alvo); if (t && n === 0 && x.length >= 4) bytes.set(t, w * h * tam(f)) })
  envolver('texStorage3D', function (alvo, n, f, w, h, d) { somar(ligado.get(alvo), w * h * d * tam(f) * (n > 1 ? 4 / 3 : 1)) })
  envolver('renderbufferStorage', function (alvo, f, w, h) { somar(ligado.get(alvo), w * h * tam(f)) })
  envolver('renderbufferStorageMultisample', function (alvo, s, f, w, h) { somar(ligado.get(alvo), w * h * tam(f) * Math.max(1, s)) })
}

// Runs inside the page once it is ready: a timer around every render, and a way to leave one part out of one frame.
function instrumentar() {
  const M = window.__m, R = mundo.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), render = R.render, info = R.info
  info.autoReset = false
  const parteDe = (o) => {
    const k = [o.material].flat()[0]?.customProgramCacheKey?.() ?? ''
    return k === 'mundo-chao' ? 'terreno' : k === 'mundo-agua' ? 'agua' : k === 'mundo-figuras' || k === 'flora' ? 'plantas' : /^mundo-(predio|retratos|obra)/.test(k) ? 'predios' : k.startsWith('ar-') ? 'pessoas' : k.startsWith('mundo-nuvem') ? 'nuvens' : null
  }
  M.repete = 1
  M.fila = []; M.sem = null; M.medindo = false
  // A frame is the picture of the world from the eye plus the other passes around it (clouds before, the mirrored view of the water after).
  const nuvensDesligadas = !!mundo.nuvens?.desligadas
  R.render = function (cena, camera) {
    const principal = cena === mundo.cena && !camera.userData.espelho
    if (principal) M.camera = camera
    if (!M.medindo) return render.call(this, cena, camera)
    const escondidos = []
    if (M.sem === 'sombras') R.shadowMap.needsUpdate = false
    else if (M.sem && cena === mundo.cena) cena.traverse((o) => { if (o.visible && (o.isMesh || o.isPoints) && parteDe(o) === M.sem) { o.visible = false; escondidos.push(o) } })
    // The same frame several times over: the graphics card is kept at its full speed and the timer has something to hold.
    const q = gl.createQuery(), vezes = M.repete, sombra = R.shadowMap.needsUpdate
    const antes = [info.render.triangles, info.render.calls]
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
    for (let v = 0; v < vezes; v++) { R.shadowMap.needsUpdate = sombra; render.call(this, cena, camera) }
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    // The counts of each pass are those of one time through it.
    info.render.triangles = antes[0] + (info.render.triangles - antes[0]) / vezes; info.render.calls = antes[1] + (info.render.calls - antes[1]) / vezes
    M.fila.push({ q, vezes, quadro: M.quadro })
    for (const o of escondidos) o.visible = true
  }
  // A fixed load drawn by the same context between the frames: times are also given in units of it, which move with the machine
  // the same way the frames do. Its program and target are its own, and the renderer is told to forget what it had bound.
  // Each pass adds onto the last one: opaque passes over the same pixels are shaded only once by this kind of card.
  const prog = gl.createProgram(), tex = gl.createTexture(), fbo = gl.createFramebuffer()
  for (const [tipo, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 c; void main(){ vec2 p = gl_FragCoord.xy * 0.013; float s = 0.0; for (int i = 0; i < 48; i++) { p = vec2(sin(p.y * 1.7 + s), cos(p.x * 1.3)) + p * 0.97; s += p.x * 0.01; } c = vec4(fract(s), p * 0.1, 1.0); }']]) { const sh = gl.createShader(tipo); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh) }
  gl.linkProgram(prog)
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  R.resetState()
  const desenharCarga = (vezes) => {
    R.resetState(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, 1024, 1024); gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    for (let v = 0; v < vezes; v++) gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disable(gl.BLEND); R.resetState()
  }
  const regua = () => {
    const q = gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
    desenharCarga(M.repete)
    gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush()
    return q
  }
  // Triangles and draw calls of each part, the same on every machine: one frame drawn several times with nothing moving in between.
  M.contar = () => {
    const passo = (sem, sombra) => { const s = M.sem, r = M.repete; M.sem = sem; M.repete = 1; M.medindo = true; R.shadowMap.needsUpdate = sombra; info.reset(); if (mundo.nuvens) mundo.nuvens.desligadas = nuvensDesligadas || sem === 'nuvens'; mundo.nuvens?.preparar(M.camera, mundo.vista); R.render(mundo.cena, M.camera); if (mundo.nuvens) mundo.nuvens.desligadas = nuvensDesligadas; M.medindo = false; M.sem = s; M.repete = r; return [info.render.triangles, info.render.calls] }
    const tudo = passo(null, false), comSombra = passo(null, true), partes = { sombras: { tri: comSombra[0] - tudo[0], chamadas: comSombra[1] - tudo[1] } }
    for (const p of ['terreno', 'agua', 'plantas', 'predios', 'pessoas', 'nuvens']) { const sem = passo(p, false); partes[p] = { tri: tudo[0] - sem[0], chamadas: tudo[1] - sem[1] } }
    M.fila.forEach(({ q }) => gl.deleteQuery(q)); M.fila = []; R.shadowMap.needsUpdate = true
    return { tri: comSombra[0], chamadas: comSombra[1], partes }
  }
  // A fixed scene made like a frame of the world (many calls, about a million small triangles, a screenful of shading), so
  // that whatever else the machine is doing weighs on both alike.
  const miudos = gl.createProgram()
  for (const [tipo, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ int t = gl_VertexID / 3, c = gl_VertexID % 3; vec2 p = vec2(float(t % 100), float(t / 100 % 80)) / vec2(50.0, 40.0) - 1.0; gl_Position = vec4(p + vec2(c == 1, c == 2) * 0.02, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 c; void main(){ c = vec4(0.01); }']]) { const sh = gl.createShader(tipo); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(miudos, sh) }
  gl.linkProgram(miudos)
  const desenharCena = () => {
    desenharCarga(1)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, 1024, 1024); gl.useProgram(miudos)
    for (let v = 0; v < 150; v++) gl.drawArrays(gl.TRIANGLES, 0, 24000)
    R.resetState()
  }
  // A whole frame counted in draws of that scene, without the timer: each is drawn several times over and then one pixel is read
  // back, which waits for the card. Many short rounds of one after the other, and the least disturbed run of each is the one
  // that counts: someone else's work only ever adds time.
  M.emCargas = (rodadas = 31, vezes = 6) => {
    // The canvas is multisampled, so its pixel is copied out to the load's own target before being read.
    const um = new Uint8Array(4), esperar = (daTela) => { R.resetState(); if (daTela) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo); const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight]; gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST) } gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, um); R.resetState() }
    const quadro = () => { const t0 = performance.now(); for (let v = 0; v < vezes; v++) { R.shadowMap.needsUpdate = v % 2 === 0; mundo.nuvens?.preparar(M.camera, mundo.vista); R.render(mundo.cena, M.camera) } esperar(true); return (performance.now() - t0) / vezes }
    const carga = () => { const t0 = performance.now(); for (let v = 0; v < vezes; v++) desenharCena(); esperar(false); return (performance.now() - t0) / vezes }
    const l = []; quadro(); carga()
    for (let k = 0; k < rodadas; k++) l.push([quadro(), carga()])
    const menor = (i) => Math.min(...l.map((x) => x[i]))
    return { cargas: menor(0) / menor(1), ms: menor(0) }
  }
  M.medir = async ({ quadros, partes, anda, gira, repete = 6 }) => {
    M.repete = repete
    const nativo = () => new Promise((r) => M.nativo(r)), configs = partes.length % 2 ? [null, null, ...partes] : [null, ...partes], tempos = configs.map(() => []), cpu = [], contas = configs.map(() => null), padrao = []
    let k = 0
    M.medindo = true; M.fila = []
    await new Promise((fim) => {
      M.antes = () => {
        M.quadro = k; M.sem = configs[k % configs.length]; info.reset()
        if (mundo.nuvens) mundo.nuvens.desligadas = nuvensDesligadas || M.sem === 'nuvens'
        if (anda) { mundo.alvo.x += 0.25 * (Math.floor(k / 120) % 2 ? -1 : 1); mundo.alvo.z += 0.12 * (Math.floor(k / 120) % 2 ? -1 : 1) }
        if (gira) mundo.alvo.giro += 0.012
      }
      M.depois = (ms) => {
        const i = k % configs.length
        if (configs[i] === null) cpu.push([ms, k % 2])
        contas[i] = [info.render.triangles, info.render.calls, ...(contas[i]?.slice(0, 2) ?? [])]
        if (k % configs.length === 0) padrao.push(regua())
        if (++k >= quadros * configs.length) { M.antes = M.depois = null; M.parado = true; fim() }
      }
    })
    M.medindo = false; M.sem = null
    if (mundo.nuvens) mundo.nuvens.desligadas = nuvensDesligadas
    const esperar = async (g, q) => { for (let n = 0; n < 600 && !g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE); n++) await nativo(); return g.getQueryParameter(q, g.QUERY_RESULT) / 1e6 }
    const porQuadro = new Map()
    for (const { q, vezes, quadro } of M.fila) { porQuadro.set(quadro, (porQuadro.get(quadro) ?? 0) + (await esperar(gl, q)) / vezes); gl.deleteQuery(q) }
    for (const [quadro, ms] of porQuadro) tempos[quadro % configs.length].push([ms, quadro % 2])
    const base = []; for (const q of padrao) base.push((await esperar(gl, q)) / repete)
    M.parado = false
    return { configs, tempos, cpu, contas, base, escala: mundo.escala }
  }
}

export const quantil = (l, q) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0 }
export const abrirNavegador = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] })
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Opens `arquivo` for measuring. `freio` slows the processor of the page that many times.
export async function abrirMedida(navegador, arquivo, { celular = false, freio = 1, mundo = '?hora=11#m=2' } = {}) {
  const ctx = await navegador.newContext(celular ? CELULAR : TELA), p = await ctx.newPage(), erros = []
  p.on('pageerror', (e) => erros.push(String(e)))
  await p.addInitScript(espiar)
  const cdp = await ctx.newCDPSession(p)
  if (freio > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: freio })
  const t0 = Date.now()
  await p.goto(`file://${arquivo}${mundo}`); await p.waitForSelector('html[data-pronto]', { timeout: 180000 })
  const pronta = (Date.now() - t0) / 1000
  await p.evaluate(instrumentar)
  const casa = await p.evaluate(() => ({ x: window.mundo.alvo.x, z: window.mundo.alvo.z }))
  return {
    p, erros, pronta,
    async ir({ alt }) {
      await p.evaluate(([x, z, alt]) => { __m.parado = false; window.mundo.ver(x, z, alt, Math.PI / 4) }, [casa.x, casa.z, alt])
      await dormir(400); await p.waitForFunction(() => window.mundo.cheio(), null, { timeout: 120000 }); await dormir(1500)
      // The buildings in sight are gone over once more when all has arrived; what they cost is what is left after that.
      await p.waitForFunction(() => !window.mundo.apurando, null, { timeout: 120000 })
    },
    medir: (o) => p.evaluate((o) => __m.medir(o), o),
    contar: () => p.evaluate(() => __m.contar()),
    emCargas: () => p.evaluate(() => { __m.parado = true; const r = __m.emCargas(); __m.parado = false; return r }),
    parar: () => p.evaluate(() => { __m.parado = true }),
    memoria: () => p.evaluate(() => ({ js: performance.memory.usedJSHeapSize / 1048576, gpu: [...__m.bytes.values()].reduce((a, b) => a + b, 0) / 1048576 })),
    fechar: () => ctx.close(),
  }
}

// One scene measured: whole frame, and what each part adds to it.
// Shadows are redrawn every other frame at most, so odd and even frames are told apart and then averaged; every list of
// scenes has an odd length, so each one meets both.
const alternado = (l, q) => { const meios = [0, 1].map((p) => l.filter((x) => x[1] === p).map((x) => x[0])).filter((m) => m.length); return meios.reduce((a, m) => a + quantil(m, q), 0) / Math.max(1, meios.length) }
export function resumir({ configs, tempos, cpu, contas, base }) {
  const gpu = alternado(tempos[0], 0.25), padrao = quantil(base, 0.25), partes = {}
  // Counts are the mean of the last frame and the one before it of the same scene.
  const conta = (i, k) => (contas[i][k] + (contas[i][k + 2] ?? contas[i][k])) / 2
  configs.forEach((c, i) => { if (c) partes[c] = { gpu: Math.max(0, gpu - alternado(tempos[i], 0.25)), tri: Math.max(0, conta(0, 0) - conta(i, 0)), chamadas: Math.max(0, conta(0, 1) - conta(i, 1)) } })
  return { gpu, cpu: alternado(cpu, 0.5), cpuRuim: quantil(cpu.map((x) => x[0]), 0.95), tri: conta(0, 0), chamadas: conta(0, 1), padrao, partes }
}
