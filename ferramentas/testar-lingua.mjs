// Opens every page of the website in English, uses it, and looks for Portuguese among all the words that ever reach
// the screen. Then checks that Portuguese is still there where it belongs. Run `npm run build:site` first.
//   node ferramentas/testar-lingua.mjs [world] [builder] [village] [plants] [towers] [home] [guide] [markup] [portuguese]
// What it saw is written to fotos/lingua.json.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { criarEngine } from '../engine/engine.js'
import { portugues } from './portugues.mjs'

const raiz = new URL('..', import.meta.url).pathname, PORTA = 4179, SITE = `http://127.0.0.1:${PORTA}`
const servidor = spawn(process.execPath, [raiz + 'ferramentas/servir.mjs', String(PORTA)], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((r) => servidor.stdout.once('data', r))
const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const relatorio = { commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: raiz }).toString().trim(), navegador: navegador.version(), paginas: {} }
let falhas = 0
const conferir = (onde, o, obtido, ok) => { if (!ok) falhas++; console.log(ok ? 'ok   ' : 'FALHA', `${onde}: ${o} | obtido: ${obtido}`) }

// Every text of the page: what is in it now, and everything written into it from here on.
function vigiar() {
  const vistos = (window.__textos = new Set())
  const guardar = (t) => { t = t?.trim(); if (t) vistos.add(t) }
  const ler = (n) => {
    if (n.nodeType === 3) return guardar(n.textContent)
    if (n.nodeType !== 1 || ['SCRIPT', 'STYLE'].includes(n.tagName)) return
    for (const a of ['aria-label', 'title', 'alt', 'placeholder']) guardar(n.getAttribute(a))
    for (const f of n.childNodes) ler(f)
  }
  ler(document.documentElement)
  guardar(document.title)
  new MutationObserver((l) => { for (const m of l) { if (m.type === 'childList') m.addedNodes.forEach(ler); else if (m.type === 'characterData') guardar(m.target.textContent); else guardar(m.target.getAttribute(m.attributeName)) } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'alt', 'placeholder'] })
}
async function abrir(endereco, { pronto = 'html[data-pronto]', ...opcoes } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes }), p = await ctx.newPage(), erros = []
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/debug_renderer|GPU stall|GL Driver Message/.test(m.text()) && erros.push(m.text()))
  p.on('pageerror', (e) => erros.push(String(e)))
  await p.goto(endereco.startsWith('file:') ? endereco : SITE + endereco)
  await p.waitForSelector(pronto, { state: 'attached', timeout: 60000 })
  return { p, ctx, erros }
}
// Reads what the page showed and reports the Portuguese in it. River and lake names are Portuguese on purpose.
async function emIngles(onde, { p, ctx, erros }, nomes = []) {
  const textos = await p.evaluate(() => [...window.__textos]), achados = []
  for (const t of textos) {
    const achou = portugues(t.replace(/\b(Rio|Ribeiro|Lagoa) (d[aeo]s? )?\p{Lu}\p{Ll}+( d[ao]s? \p{Lu}\p{Ll}+)?/gu, 'X'), nomes)
    if (achou) achados.push({ achou, em: t })
  }
  relatorio.paginas[onde] = { textos, achados }
  conferir(onde, `nada em português em ${textos.length} textos`, achados.slice(0, 5).map((a) => `"${a.achou}" em: ${a.em}`).join(' / ') || 'nada', !achados.length)
  conferir(onde, 'sem erros no console', erros.slice(0, 3).join(' / ') || 'nenhum', !erros.length)
  await ctx.close()
}

const CENAS = {
  async world() {
    const pagina = await abrir('/world#m=1'), { p } = pagina
    await p.waitForFunction(() => window.mundo?.cheio() && mundo.canteiros.sitios.size > 0 && mundo.gente().length > 0, null, { timeout: 90000 })
    await p.evaluate(vigiar)
    const cartao = () => p.evaluate(() => (cartao.hidden ? null : [cartao.querySelector('h2').textContent, ...[...cartao.querySelectorAll('li')].map((l) => l.textContent)]))
    const naTela = (x, y, z) => p.evaluate(([x, y, z]) => { const { vista: v } = mundo, e = Math.asin(Math.min(1, Math.max(-1, mundo.elevacao))), u = (x - v.x) * Math.cos(v.giro) - (z - v.z) * Math.sin(v.giro), w = -((x - v.x) * Math.sin(v.giro) + (z - v.z) * Math.cos(v.giro)) * Math.sin(e) + (y - v.y) * Math.cos(e); return [innerWidth / 2 + (u / v.alt) * innerHeight / 2, innerHeight / 2 - (w / v.alt) * innerHeight / 2] }, [x, y, z])
    const perguntar = async (ponto) => { await p.keyboard.press('Escape'); await p.evaluate(([x, y]) => mundo.perguntar(x, y), ponto); await p.waitForFunction(() => !cartao.hidden, null, { timeout: 15000 }).catch(() => {}); return cartao() }
    const parada = () => p.waitForFunction(() => mundo.cheio() && Math.abs(mundo.vista.x - mundo.alvo.x) + Math.abs(mundo.vista.z - mundo.alvo.z) + Math.abs(mundo.vista.alt - mundo.alvo.alt) < 0.02, null, { timeout: 60000 })
    for (const b of await p.$$('#camadas button')) { await b.click(); await espera(300) }
    await p.click('#abrir'); await p.click('#abrir')
    // A building site, at each stage of the work and finished.
    const o = await p.evaluate(() => { const s = [...mundo.canteiros.sitios.values()][0].obra; return { t1: s.t1, x: s.lote.x, y: s.lote.y, z: s.lote.z, etapas: s.etapas.map((e) => ({ t0: e.t0, t1: e.t1 })) } })
    await p.evaluate(([x, z]) => mundo.ver(x, z, 9), [o.x, o.z]); await parada()
    let canteiros = 0, pessoas = 0
    for (const t of [...o.etapas.map((e) => e.t0 + (e.t1 - e.t0) * 0.7), o.t1 + 5]) {
      await p.evaluate((t) => mundo.relogio.por(t), t); await espera(900)
      for (const [dx, dy, dz] of [[0, 0.3, 0], [1.6, 0.1, 1.2], [-1.6, 0.1, 1.2], [1.6, 0.1, -1.2], [-1.6, 0.1, -1.2]]) { const c = await perguntar(await naTela(o.x + dx, o.y + dy, o.z + dz)); if (c?.[0].startsWith('Building site') || t > o.t1) { canteiros++; break } }
      // And whoever is about.
      for (const g of await p.evaluate(() => mundo.gente().slice(0, 12).map((g) => [g.x, g.y + 0.8, g.z]))) if (await perguntar(await naTela(...g))) pessoas++
    }
    conferir('world', 'tocou o canteiro em cada etapa e pronto', `${canteiros} de ${o.etapas.length + 1}`, canteiros === o.etapas.length + 1)
    conferir('world', 'tocou moradores', pessoas, pessoas > 20)
    // Houses and land: a grid of touches, close by and from higher up, here and further off.
    const titulos = new Set()
    for (const [dx, dz, alt] of [[0, 0, 22], [0, 0, 70], [160, 40, 45], [-220, 180, 70], [90, -260, 45]]) {
      await p.evaluate(([x, z, alt]) => mundo.ver(x, z, alt), [o.x + dx, o.z + dz, alt]); await parada()
      for (let i = 1; i <= 7; i++) for (let k = 1; k <= 5; k++) { const c = await perguntar([i * 160, k * 130]); if (c) titulos.add(c[0]) }
    }
    conferir('world', 'tocou coisas diferentes do mundo', [...titulos].join(', '), titulos.size > 10)
    await p.click('#outro'); await espera(500); await parada()
    await emIngles('world', pagina, [1, await p.evaluate(() => mundo.mundo.semente)].flatMap((semente) => criarEngine({ semente }).vilas(0, 0, 1500).map((v) => v.nome)))
  },
  async builder() {
    for (const [onde, opcoes] of [['builder', {}], ['builder on a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
      const pagina = await abrir('/builder?captura', opcoes), { p } = pagina
      await p.evaluate(vigiar)
      const nomes = new Set([await p.evaluate(() => jogo.estado.vila.receita.nome)])
      // Plays to the end: walks to the nearest open site, hires and asks for help whenever it can.
      const pronta = await p.evaluate(async () => { for (let k = 0; k < 4000 && !jogo.estado.sim.pronta; k++) { jogo.robo(k % 5 === 0); jogo.avancar(1); if (k % 3 === 0) jogo.desenhar(0.1); if (k % 50 === 0) await new Promise((r) => setTimeout(r)) } jogo.avancar(4); jogo.desenhar(0.1); jogo.desenhar(0.1); return jogo.estado.sim.pronta })
      conferir(onde, 'jogou até a vila ficar pronta', pronta, pronta)
      await p.click('#proxima', { timeout: 20000 }); await p.evaluate(() => jogo.desenhar(0.1))
      nomes.add(await p.evaluate(() => jogo.estado.vila.receita.nome))
      await p.evaluate(() => { jogo.avancar(1); for (let k = 0; k < 40; k++) { jogo.robo(true); jogo.avancar(1); jogo.desenhar(0.1) } })
      for (const botao of ['#cor', '#cor', '#som', '#som', '#outra']) { if (opcoes.hasTouch && !(await p.isVisible(botao))) await p.click('#menu'); await p.click(botao) }
      await emIngles(onde, pagina, [...nomes])
    }
  },
  async village() {
    const pagina = await abrir('/village'), { p } = pagina, nomes = []
    await p.evaluate(vigiar)
    for (const botao of ['#pausa', '#pausa', '#repetir', '#cor', '#cor', '#nova']) { await p.click(botao); await espera(300); nomes.push(await p.textContent('#nome')) }
    for (let k = 0; k < 4; k++) { await p.keyboard.press('ArrowRight'); await espera(500); nomes.push(await p.textContent('#nome')) }
    await emIngles('village', pagina, nomes)
  },
  async plants() {
    const pagina = await abrir('/plants', { pronto: '#lista button' }), { p } = pagina
    await p.evaluate(vigiar)
    const botoes = await p.$$('#lista button')
    for (const b of botoes) { await b.click(); await espera(100) }
    conferir('plants', 'todas as plantas', botoes.length, botoes.length > 20)
    await emIngles('plants', pagina)
  },
  // The tower page is not on the website, so the built file is used.
  async towers() {
    const pagina = await abrir(`file://${raiz}torres-em-ruinas.html`), { p } = pagina
    await p.evaluate(vigiar)
    for (let k = 0; k < 7; k++) { await p.keyboard.press('ArrowRight'); await espera(300) }
    for (const botao of ['#pausa', '#pausa', '#ritmo', '#nova']) { await p.click(botao); await espera(300) }
    await emIngles('towers', pagina)
  },
  async home() {
    const pagina = await abrir('/', { pronto: 'footer' })
    await pagina.p.evaluate(vigiar)
    // The one Portuguese thing on the English home page is the button that offers Portuguese.
    await emIngles('home', pagina, ['Ler em português'])
  },
  async guide() {
    for (const pt of [false, true]) {
      const nome = pt ? 'guia' : 'guide'
      const pagina = await abrir(pt ? '/?lang=pt' : '/', { pronto: 'footer', viewport: pt ? { width: 360, height: 740 } : { width: 1280, height: 800 } })
      const { p, ctx, erros } = pagina
      await p.click('a[href^="/how-it-works"]')
      await p.waitForSelector('#camadas')
      await p.evaluate(vigiar)
      const titulo = await p.textContent('h1')
      conferir(nome, 'título no idioma da capa', titulo, titulo.includes(pt ? 'moinho' : 'mill'))
      const legendas = new Set()
      for (let k = 0; k < 6; k++) {
        await p.locator('#camadas button').nth(k).click()
        const [url, foto, legenda, cabe] = await p.evaluate(async () => {
          const img = document.querySelector('#mapa')
          await img.decode()
          return [document.querySelector('#explorar').href, img.src, document.querySelector('#motivo').innerText, document.documentElement.scrollWidth <= innerWidth]
        })
        legendas.add(legenda)
        const parametros = new URL(url).searchParams
        conferir(nome, 'foto, mundo e camada de acordo', url, cabe && foto.endsWith('/layer-' + k + '.webp') && new URL(url).pathname === '/world' && parametros.get('m') === '7' && parametros.get('camada') === String(k) && (parametros.get('lang') === 'pt') === pt)
      }
      conferir(nome, 'cada camada explica sua causa', legendas.size, legendas.size === 6 && [...legendas].some((l) => l.includes(pt ? 'correnteza' : 'current')))
      // Two villages in this seed have mills. Read the actual card at the opening camera.
      const vila = await p.innerText('.linha span:last-child'), entrada = await p.innerText('.titulo p')
      const jogo = await ctx.newPage()
      try {
        await jogo.setViewportSize({ width: 1280, height: 800 })
        await jogo.goto(await p.locator('#explorar').evaluate(a => a.href))
        await jogo.waitForSelector('#nomes .nome.on', { timeout: 60000 })
        const nomes = await jogo.locator('#nomes .nome.on').allTextContents()
        conferir(nome, 'vila da abertura no guia', nomes, nomes.includes(vila) && entrada.includes(vila))
        const ponto = await jogo.waitForFunction(() => {
          const o = [...mundo.obras.values()].find(o => o.tipo === 'moinho d’água' && o.malha?.grupo.visible)
          if (!o) return false
          const v = mundo.camera.position.clone().set(o.x, o.y + o.alto * 0.55, o.z).project(mundo.camera)
          return [(1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2]
        }, null, { timeout: 60000 })
        await jogo.mouse.click(...await ponto.jsonValue())
        const cartao = await jogo.innerText('#cartao:not([hidden])')
        const area = cartao.match(/(\d+) hectares/)?.[1], distancia = cartao.match(/(\d+) m /)?.[1]
        conferir(nome, 'chuva e distância no cartão do moinho', cartao, cartao.includes(vila) && !!area && !!distancia && entrada.includes(area + ' hectares') && entrada.includes(distancia + (pt ? ' metros' : ' metres')))
      } finally { await jogo.close() }
      const horarios = new Set()
      for (const b of await p.$$('#horas button')) {
        await b.click()
        horarios.add(await p.evaluate(() => {
          const img = document.querySelector('#praca')
          return [img.style.left, img.style.top].join(' ')
        }))
      }
      const noite = await p.innerText('#rotina')
      conferir(nome, 'quatro vistas da praça, a última de noite', noite, horarios.size === 4 && noite.includes(pt ? 'dorme' : 'sleep'))
      await p.click('a[href="#startup"]')
      if (!pt) await emIngles(nome, pagina, ['Ler em português', vila, 'Fonte das Hortas', 'Rio das Pedras'])
      else {
        await p.click('#lingua')
        await p.waitForSelector('html[lang="en"]')
        conferir(nome, 'troca de idioma mantém a seção', p.url(), p.url().endsWith('?lang=en#startup') && !erros.length)
        await ctx.close()
      }
    }
  },
  // What a page says before its code runs: a slow connection shows this, and so does a browser without scripts.
  async markup() {
    const SITE_EN = ['/', '/how-it-works', '/world', '/builder', '/village', '/plants'], ARQUIVOS = ['mundo.html', 'construtor.html', 'vila.html', 'bancada.html', 'torres-em-ruinas.html']
    for (const endereco of [...SITE_EN, ...ARQUIVOS.map((a) => `file://${raiz}${a}`)]) {
      const pagina = await abrir(endereco, { pronto: 'body', javaScriptEnabled: false }), onde = 'markup ' + endereco.replace(`file://${raiz}`, '')
      await pagina.p.evaluate(vigiar)
      conferir(onde, 'publicada em inglês', await pagina.p.evaluate(() => document.documentElement.lang), (await pagina.p.evaluate(() => document.documentElement.lang)) === 'en')
      await emIngles(onde, pagina, ['Ler em português', 'Ribeira do Lobo', 'Rio das Pedras', 'Fonte das Hortas'])
    }
  },
  async portuguese() {
    const ARQUIVOS = [['mundo.html', 'Outro mundo'], ['construtor.html', 'Outra vila'], ['vila.html', 'Montar de novo'], ['bancada.html', 'Carvalho'], ['torres-em-ruinas.html', 'Nova torre']]
    const SITE_PT = [['/?lang=pt', 'Construtor de vilas', 'footer'], ['/world?lang=pt', 'Outro mundo'], ['/builder?lang=pt', 'Outra vila'], ['/village?lang=pt', 'Montar de novo'], ['/plants?lang=pt', 'Carvalho', '#lista button']]
    for (const [endereco, frase, pronto] of [...ARQUIVOS.map(([a, f]) => [`file://${raiz}${a}?lang=pt`, f, a === 'bancada.html' ? '#lista button' : undefined]), ...SITE_PT]) {
      const { p, ctx, erros } = await abrir(endereco, pronto ? { pronto } : {}), onde = endereco.replace(`file://${raiz}`, '')
      const [lingua, texto] = await p.evaluate(() => [document.documentElement.lang, document.body.textContent])
      conferir(onde, `em português, com "${frase}"`, lingua, lingua === 'pt-BR' && texto.includes(frase) && !erros.length)
      await ctx.close()
    }
    // The home page keeps the choice on its links.
    const { p, ctx } = await abrir('/?lang=pt', { pronto: 'footer' })
    await p.click('a[href*="/builder"]'); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
    conferir('home', 'um cartão leva à página em português', p.url(), p.url().endsWith('/builder?lang=pt') && (await p.textContent('#outra')) === 'Outra vila')
    await ctx.close()
  },
}

const pedidas = process.argv.slice(2)
for (const [nome, cena] of Object.entries(CENAS)) if (!pedidas.length || pedidas.includes(nome)) await cena().catch((e) => conferir(nome, 'a cena roda até o fim', String(e).slice(0, 400), false))
await navegador.close()
servidor.kill()
mkdirSync(raiz + 'fotos', { recursive: true })
writeFileSync(raiz + 'fotos/lingua.json', JSON.stringify(relatorio, null, 1))
console.log(falhas ? `${falhas} falhas` : 'tudo certo')
process.exit(falhas ? 1 : 0)
