// What a frame of the builder's game costs the processor of a weak phone, at three moments of a village.
//   node ferramentas/medir-jogo.mjs [--rodadas 3] [--partes] [antes.html ...]     (default: construtor.html)
// Time is that of the page's own frame callbacks, with the processor slowed 4x; `--partes` also splits it with a sampling
// profiler, on an unminified build of the code as it is now.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { raiz } from './navegador.mjs'
import { abrirNavegador, quantil } from './medidor.mjs'

export const MOMENTOS = { comeco: 'começo', meio: 'meio da obra, 10 contratados', pronta: 'vila pronta' }
const CELULAR = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Runs before the page: adds up what each frame's callbacks take and what they ask the card to draw.
function espiar() {
  const nativo = window.requestAnimationFrame.bind(window), M = (window.__m = { quadros: null, parado: false })
  window.requestAnimationFrame = (cb) => nativo((t) => {
    if (M.parado) { window.requestAnimationFrame(cb); return }
    const R = window.jogo?.renderer, info = R?.info
    if (!M.quadros || !info) return cb(t)
    info.autoReset = false; info.reset()
    const t0 = performance.now(); cb(t); const ms = performance.now() - t0
    const q = (M.quadros[t] ??= { ms: 0, chamadas: 0, tri: 0 })
    q.ms += ms; q.chamadas += info.render.calls; q.tri += info.render.triangles
  })
}

export async function abrirJogo(navegador, arquivo, momento, freio = 4) {
  const ctx = await navegador.newContext(CELULAR), p = await ctx.newPage(), erros = [], cdp = await ctx.newCDPSession(p)
  p.on('pageerror', (e) => erros.push(String(e)))
  await p.addInitScript(espiar)
  await p.goto(`file://${arquivo}?vila=1`); await p.waitForFunction(() => window.jogo, null, { timeout: 120000 }); await dormir(1500)
  if (momento !== 'comeco') await p.evaluate((m) => {
    jogo.comecar(jogo.estado.vila.receita, { equipe: 10 })
    const s = jogo.estado.sim, meta = m === 'meio' ? 0.5 : 2
    for (let k = 0; k < 4000 && !s.pronta && s.colocadas / s.total < meta; k++) { jogo.robo(true); jogo.avancar(0.5) }
  }, momento)
  // The finished village opens up to be seen whole; wait for the party to be over.
  await dormir(momento === 'pronta' ? 14000 : 2000)
  await p.evaluate(() => setInterval(() => jogo.robo(false), 400))
  if (freio > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: freio })
  // Time the page's main thread actually ran: waiting for a core or for the card is someone else's work, not this game's.
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
  const rodou = async () => (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'TaskDuration').value * 1000
  // Frames of one second, against a fixed piece of work run right after them with the game held: the two share the
  // processor's speed of that moment, whatever it is.
  const rodada = async () => {
    await p.evaluate(() => { __m.quadros = {} })
    const a = await rodou(); await dormir(1000); const b = await rodou()
    const l = await p.evaluate(() => { const l = Object.values(__m.quadros).filter((q) => q.chamadas > 0); __m.quadros = null; __m.parado = true; return l })
    const c = await rodou()
    await p.evaluate(() => { const v = new Float64Array(64); for (let k = 0; k < 5e5; k++) v[k & 63] = (v[k & 63] + Math.sqrt(k + v[(k + 7) & 63] % 9)) % 1e6; __m.sobra = v[3] })
    const d = await rodou()
    await p.evaluate(() => { __m.parado = false })
    return { l, cargas: (b - a) / Math.max(1, l.length) / (d - c) }
  }
  return {
    p, cdp, erros,
    estado: () => p.evaluate(() => ({ gente: jogo.estado.sim.bonecos.length, feito: Math.round((100 * jogo.estado.sim.colocadas) / jogo.estado.sim.total) })),
    // Median frame of those that drew something. `cargas` is the processor time of a frame counted in pieces of the fixed
    // work, the median of several short rounds, so a burst of someone else's work only spoils the rounds it falls on.
    async medir(rodadas = 9) {
      const r = []; for (let k = 0; k < rodadas; k++) r.push(await rodada())
      const l = r.flatMap((x) => x.l), meio = (k) => quantil(l.map((q) => q[k]), 0.5)
      return { ms: meio('ms'), chamadas: meio('chamadas'), tri: meio('tri'), quadros: l.length, cargas: quantil(r.map((x) => x.cargas), 0.5) }
    },
    fechar: () => ctx.close(),
  }
}

// --- where the time goes ---
const PARTES = ['simulação', 'gente', 'peças', 'sombras', 'reflexo', 'envio de desenho', 'interface', 'resto do quadro']
// The first of these found anywhere in a sample's stack says which part it belongs to.
const DONOS = [['sombras', /^WebGLShadowMap|^shadowMap/], ['gente', /^posar$/], ['simulação', /^passo$/], ['reflexo', /^refletir$/], ['interface', /^(painel|marcar|prender|ganho)$/], ['peças', /^(girar|atualizar|enviar|nascer|espumar)$/], ['envio de desenho', /^(WebGLRenderer\.)?render$/]]

export async function semMinificar() {
  const r = await build({ bundle: true, keepNames: true, charset: 'utf8', target: 'es2022', write: false, entryPoints: [raiz + 'jogo/jogo.js'], format: 'esm' })
  const saida = join(mkdtempSync(join(tmpdir(), 'construtor-')), 'perfil.html')
  writeFileSync(saida, readFileSync(raiz + 'jogo/pagina.html', 'utf8').replace('/*TITULO*/', 'perfil').replace('/*BOTOES*/', '').replace('<script type="module">/*CODIGO*/</script>', () => `<script type="module">${r.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`))
  return saida
}

export async function repartir(jogo, ms = 8000) {
  const { cdp, p } = jogo
  await p.evaluate(() => { __m.quadros = {} })
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start')
  await dormir(ms)
  const { profile } = await cdp.send('Profiler.stop'), quadros = await p.evaluate(() => { const n = Object.values(__m.quadros).filter((q) => q.chamadas > 0).length; __m.quadros = null; return n })
  const nos = new Map(profile.nodes.map((x) => [x.id, x])), pai = new Map(), soma = Object.fromEntries(PARTES.map((k) => [k, 0]))
  for (const x of profile.nodes) for (const c of x.children ?? []) pai.set(c, x.id)
  profile.samples.forEach((id, i) => {
    const pilha = []; for (let k = id; k; k = pai.get(k)) pilha.push(nos.get(k).callFrame.functionName)
    if (/^\((idle|program|garbage collector)\)$/.test(pilha[0])) return
    soma[DONOS.find(([, re]) => pilha.some((f) => re.test(f)))?.[0] ?? 'resto do quadro'] += (profile.timeDeltas[i] ?? 0) / 1000
  })
  return Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, v / Math.max(1, quadros)]))
}

if (resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2), i = args.indexOf('--rodadas'), rodadas = i < 0 ? 3 : +args.splice(i, 2)[1], partes = args.includes('--partes') && args.splice(args.indexOf('--partes'), 1)
  const paginas = (args.length ? args : [raiz + 'construtor.html']).map((a) => resolve(a)), navegador = await abrirNavegador()
  if (partes) {
    const pagina = await semMinificar(), linhas = {}
    for (const m in MOMENTOS) { const j = await abrirJogo(navegador, pagina, m); linhas[m] = await repartir(j); await j.fechar() }
    console.log('ms por quadro desenhado, CPU 4x mais lenta (amostragem, sem contar o coletor de lixo e o navegador)')
    console.log(['parte'.padEnd(18), ...Object.values(MOMENTOS)].join(' | '))
    for (const k of PARTES) console.log([k.padEnd(18), ...Object.keys(MOMENTOS).map((m) => linhas[m][k].toFixed(1).padStart(6))].join(' | '))
  } else {
    for (const m in MOMENTOS) {
      const jogos = []; for (const a of paginas) jogos.push(await abrirJogo(navegador, a, m))
      const r = paginas.map(() => []), no = await jogos[0].estado()
      for (let v = 0; v < rodadas; v++) for (const k of v % 2 ? [...paginas.keys()].reverse() : paginas.keys()) { await jogos[k].p.bringToFront(); r[k].push(await jogos[k].medir()) }
      console.log(`\n${MOMENTOS[m]} ${JSON.stringify(no)}`)
      for (const k of paginas.keys()) {
        const v = (c) => quantil(r[k].map((x) => x[c]), 0.5), contra = k ? ` (${Math.round(100 * quantil(r[k].map((x, n) => x.ms / r[0][n].ms), 0.5))}%)` : ''
        console.log(`  ${paginas[k].split('/').pop().padEnd(22)} ${v('ms').toFixed(1).padStart(6)} ms por quadro${contra} | ${v('chamadas')} chamadas | ${v('cargas').toFixed(3)} cargas | ${Math.round(v('tri') / 1000)} mil triângulos${jogos[k].erros.length ? ` | ERRO ${jogos[k].erros[0]}` : ''}`)
      }
      for (const j of jogos) await j.fechar()
    }
  }
  await navegador.close()
}
