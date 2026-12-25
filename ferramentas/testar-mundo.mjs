// Uses the endless world the way a person does and prints expected vs. actual for each step.
//   node ferramentas/testar-mundo.mjs [obra] [semGuardar] [dia] [uso] [passeio] [telefone] [deitado] [faixa] [longe] [sozinho] [chao] [agua] [nuvens] [construtor] [fluidez] [desempenho]
import { RUMO_DO_SOL } from '../cena/sol.js'
import { mkdirSync } from 'node:fs'
import { criarEngine } from '../engine/engine.js'
import { DIA, horaDe, segundoDe } from '../engine/hora.js'
import { abrir, raiz } from './navegador.mjs'
import { CENAS as VISTAS, abrirMedida, quantil } from './medidor.mjs'
import { ORCAMENTO, ORCAMENTO_JOGO, TETO_GPU } from './orcamento.mjs'
import { MOMENTOS, abrirJogo } from './medir-jogo.mjs'
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador } = await abrir({ arquivo: 'mundo.html' })
let falhas = 0
const feitas = {}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
// The light is held at eleven in the morning, or a picture would depend on how long the machine took. `passa` lets the day go by.
async function abrirPagina(quem, busca = '', { passa = false, ...opcoes } = {}) {
  const linhas = (feitas[quem] = []), ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes }), p = await ctx.newPage(), erros = []
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text())); p.on('pageerror', (e) => erros.push(String(e)))
  const pronta = () => p.waitForFunction(() => window.mundo?.cheio(), null, { timeout: 60000 }), t0 = Date.now()
  await p.goto(`file://${raiz}mundo.html${passa ? '' : busca.startsWith('?') ? '?hora=11&' : '?hora=11'}${passa ? busca : busca.replace('?', '')}`); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
  const conferir = (o, esperado, obtido, ok = esperado === obtido) => { if (!ok) falhas++; linhas.push(`${ok ? 'ok   ' : 'FALHA'} ${quem}: ${o} | esperado: ${esperado} | obtido: ${obtido}`) }
  const ler = () => p.evaluate(() => ({ x: mundo.vista.x, z: mundo.vista.z, alt: mundo.vista.alt, giro: mundo.vista.giro, semente: mundo.mundo.semente, ajustes: { ...mundo.mundo.ajustes }, ped: mundo.pedacos.size, geo: mundo.renderer.info.memory.geometries, cartao: cartao.hidden ? null : [cartao.querySelector('h2').textContent, ...[...cartao.querySelectorAll('li')].map((l) => l.textContent)], hash: location.hash, nomes: [...document.querySelectorAll('.nome.on')].map((n) => n.textContent) }))
  // Share of the screen still showing the empty background.
  const buracos = async () => { const b = (await p.screenshot()).toString('base64'); return p.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let k = 0; k < d.length; k += 4) if (d[k] === 228 && d[k + 1] === 236 && d[k + 2] === 236) s++; return s / (d.length / 4) }, b) }
  const parada = () => p.waitForFunction(() => Math.abs(mundo.vista.x - mundo.alvo.x) + Math.abs(mundo.vista.z - mundo.alvo.z) + Math.abs(mundo.vista.alt - mundo.alvo.alt) + Math.abs(mundo.vista.giro - mundo.alvo.giro) * 20 < 0.02, null, { timeout: 20000 })
  const fim = async () => { const e = erros.filter((x) => !/debug_renderer|GPU stall|GL Driver Message/.test(x)); conferir('sem erros no console', 0, e.length); if (e.length) linhas.push(...e.slice(0, 3)); await ctx.close(); console.log(linhas.join('\n')) }
  return { p, conferir, ler, buracos, pronta, parada, fim, abriu: Date.now() - t0 }
}
// Where on the screen a thing of the world is.
const naTela = (p, x, y, z) => p.evaluate(([x, y, z]) => { const { vista: v } = mundo, e = Math.asin(Math.min(1, Math.max(-1, mundo.elevacao))), c = Math.cos(e), s = Math.sin(e), dx = Math.cos(v.giro), dz = -Math.sin(v.giro), fx = Math.sin(v.giro), fz = Math.cos(v.giro), u = (x - v.x) * dx + (z - v.z) * dz, w = -((x - v.x) * fx + (z - v.z) * fz) * s + (y - v.y) * c; return [innerWidth / 2 + (u / v.alt) * innerHeight / 2, innerHeight / 2 - (w / v.alt) * innerHeight / 2] }, [x, y, z])

const CENAS = {
  async uso() {
    const { p, conferir, ler, buracos, pronta, parada, fim, abriu } = await abrirPagina('uso')
    conferir('abre com o mundo pronto', 'menos de 15 s', `${(abriu / 1000).toFixed(1)} s`, abriu < 15000)
    const a = await ler()
    conferir('mostra o nome de uma vila', 'um nome ou mais', a.nomes.join(', '), a.nomes.length > 0)
    // Every kind of building near the start answers, and with its own name.
    const casa = await p.evaluate(() => { const o = [...mundo.obras.values()].filter((o) => o.tipo === 'casa' && o.malha?.grupo.visible).sort((a, b) => Math.hypot(a.x - mundo.vista.x, a.z - mundo.vista.z) - Math.hypot(b.x - mundo.vista.x, b.z - mundo.vista.z))[0]; return [o.x, o.y + o.alto * 0.7, o.z] })
    const [cx, cy] = await naTela(p, ...casa)
    await p.mouse.click(cx, cy); await p.waitForFunction(() => !cartao.hidden, null, { timeout: 15000 }).catch(() => {})
    const b = (await ler()).cartao
    conferir('tocar numa casa diz por que ela está ali', 'nome e 3 motivos, um deles a pedra das paredes', JSON.stringify(b), b?.length === 4 && b.some((t) => t.startsWith('As paredes são de')))
    await p.screenshot({ path: raiz + 'fotos/mundo-resposta.png' })
    await p.click('#fechar'); conferir('o X fecha a resposta', null, (await ler()).cartao)
    // Somebody walking in sight: the page also moves those just past the edge of the screen, or under a button, where no finger reaches.
    const gente = await p.waitForFunction(() => { const naTela = (g) => { const q = mundo.camera.position.clone().set(g.x, g.y + 0.8, g.z).project(mundo.camera); return document.elementFromPoint((q.x * 0.5 + 0.5) * innerWidth, (0.5 - q.y * 0.5) * innerHeight)?.id === 'cena' }, f = [Math.sin(mundo.vista.giro), Math.cos(mundo.vista.giro)], b = mundo.gente().find((g) => g.andando && naTela(g) && ![...mundo.obras.values()].some((o) => { const x = o.x - g.x, z = o.z - g.z, frente = x * f[0] + z * f[1]; return frente > -1 && frente < 16 && Math.abs(x * f[1] - z * f[0]) < o.raio })); return b && [b.x, b.y + 0.8, b.z, b.faz] }, null, { timeout: 40000 }).then((h) => h.jsonValue())
    const [gx, gy] = await naTela(p, ...gente.slice(0, 3)); await p.mouse.click(gx, gy); await espera(500)
    const g = (await ler()).cartao
    conferir('tocar num morador diz o que ele faz agora e por quê', 'nome e uma frase', JSON.stringify(g), !!g && g.length === 2 && g[1].split(' ').length > 2)
    await p.screenshot({ path: raiz + 'fotos/mundo-morador.png' })
    await p.keyboard.press('Escape'); conferir('Esc fecha a resposta', null, (await ler()).cartao)
    // The layers tell the story from bare land to plants.
    const vistos = []
    for (const nome of ['Relevo', 'Água', 'Clima', 'Estradas', 'Casas', 'Plantas']) { await p.click(`#camadas button:has-text("${nome}")`); await espera(1500); vistos.push(await p.evaluate(() => ['uRelevo', 'uAguas', 'uClima', 'uVias', 'uCasas', 'uMata'].map((k) => Math.round(mundo.uni[k].value)).join(''))) }
    conferir('cada camada soma uma causa', '100000 110000 011000 010100 010110 010111', vistos.join(' '))
    // Another world, by the dials and by the button.
    const m1 = await ler()
    await p.click('#outro'); await espera(200); await pronta(); const m2 = await ler()
    conferir('Outro mundo troca o número e o mundo', 'número novo, também no endereço', `${m1.semente} -> ${m2.semente} ${m2.hash}`, m2.semente !== m1.semente && m2.hash === `#m=${m2.semente}`)
    conferir('o mundo novo enche a tela', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001)
    await p.click('#abrir'); await p.focus('#agua'); await p.keyboard.press('End'); await espera(300); await pronta(); const m3 = await ler()
    conferir('o ajuste de água vale', '1, no endereço também', `${m3.ajustes.agua} ${m3.hash}`, m3.ajustes.agua === 1 && m3.hash.includes('agua=100'))
    const antes = await p.evaluate(() => [...mundo.pedacos.values()].filter((q) => q.r).map((q) => [q.k, q.r.altura[777]]))
    await p.reload(); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
    const depois = await p.evaluate(() => Object.fromEntries([...mundo.pedacos.values()].filter((q) => q.r).map((q) => [q.k, q.r.altura[777]]))), iguais = antes.filter(([k]) => k in depois)
    conferir('o mesmo endereço abre o mesmo mundo', 'mesmas alturas', `${iguais.filter(([k, v]) => depois[k] === v).length} de ${iguais.length}`, iguais.length > 3 && iguais.every(([k, v]) => depois[k] === v))
    await parada(); await fim()
  },
  async passeio() {
    const { p, conferir, ler, buracos, pronta, parada, fim } = await abrirPagina('passeio', '#m=3')
    const a = await ler()
    await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(400, 300, { steps: 8 }); await p.mouse.up(); await parada()
    const b = await ler()
    conferir('arrastar 316 px anda o que o dedo andou', '30 a 36 m', `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m`, Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - Math.hypot(300, 100 / 0.62) * 0.1) < 4)
    conferir('arrastar não abre resposta', null, b.cartao)
    // The point under the pointer stays there while zooming.
    const sob = () => p.evaluate(() => { const r = mundo.raio(900, 300); return [r.para, r.de] }), noChao = ([q, w]) => { const t = (0 - q[1]) / (w[1] - q[1]); return [q[0] + (w[0] - q[0]) * t, q[2] + (w[2] - q[2]) * t] }
    await p.mouse.move(900, 300); const s1 = noChao(await sob()); for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, -100); await espera(60) } await parada(); await espera(900); const s2 = noChao(await sob()), c = await ler()
    conferir('a roda aproxima', 'menos que a metade', `${b.alt.toFixed(0)} -> ${c.alt.toFixed(0)}`, c.alt < b.alt * 0.55)
    conferir('o ponto sob o mouse quase não sai do lugar', 'menos de 3 m', `${Math.hypot(s1[0] - s2[0], s1[1] - s2[1]).toFixed(1)} m`, Math.hypot(s1[0] - s2[0], s1[1] - s2[1]) < 3)
    await pronta(); await p.screenshot({ path: raiz + 'fotos/mundo-perto.png' })
    await p.click('#direita'); await parada(); const d = await ler()
    conferir('o botão gira 45 graus', 0.785, Math.abs(d.giro - c.giro).toFixed(3), Math.abs(Math.abs(d.giro - c.giro) - 0.785) < 0.01)
    await p.keyboard.down('d'); await espera(900); await p.keyboard.up('d'); await parada(); const e = await ler()
    conferir('as teclas andam', 'mais de 5 m', `${Math.hypot(e.x - d.x, e.z - d.z).toFixed(1)} m`, Math.hypot(e.x - d.x, e.z - d.z) > 5)
    // Kilometres of walking: always land ahead, and what is left behind is forgotten.
    const geo = []; let vazio = 0
    for (let k = 1; k <= 12; k++) { await p.evaluate((k) => { mundo.ver(mundo.alvo.x + 260, mundo.alvo.z + 90 * Math.sin(k), k % 3 ? 45 : 110) }, k); await espera(250); await pronta(); await parada(); vazio = Math.max(vazio, await buracos()); geo.push((await ler()).geo) }
    const f = await ler()
    conferir('3 km depois ainda há mundo em toda a tela', 'menos de 0,1% vazio', vazio, vazio < 0.001)
    conferir('a memória para de crescer', 'no máximo 130 pedaços e 1.500 malhas', `${f.ped} pedaços, malhas ${geo.join(' ')}`, f.ped <= 135 && Math.max(...geo) < 1500)
    // Coming back finds everything where it was.
    const alturas = await p.evaluate(async ([x, z]) => { mundo.ver(x, z, 40); return 1 }, [a.x, a.z]); await espera(300); await pronta(); await parada(); await espera(600)
    conferir('voltar encontra a mesma vila', a.nomes[0], (await ler()).nomes.find((n) => n === a.nomes[0]))
    await p.evaluate(() => mundo.ver(4e5, -3e5, 40)); await espera(300); await pronta(); await parada()
    conferir('a 500 km dali o mundo continua', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001)
    await p.screenshot({ path: raiz + 'fotos/mundo-longe.png' }); await fim()
  },
  async telefone() {
    const { p, conferir, ler, buracos, pronta, parada, fim, abriu } = await abrirPagina('telefone', '#m=2', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    conferir('abre no tamanho de celular', 'menos de 15 s', `${(abriu / 1000).toFixed(1)} s`, abriu < 15000)
    const fora = await p.evaluate(() => [...document.querySelectorAll('#topo button, #giro button, #camadas button')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 40 || b.scrollWidth > b.clientWidth + 1 }).map((b) => b.textContent))
    conferir('todos os botões cabem e dá para tocar', '', fora.join())
    const a = await ler(), cdp = await p.context().newCDPSession(p), dedo = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
    await dedo('touchStart', [[200, 500]]); for (let k = 1; k <= 6; k++) await dedo('touchMove', [[200 - k * 20, 500]]); await dedo('touchEnd', []); await parada(); const b = await ler()
    conferir('um dedo arrasta o mundo', 'mais de 5 m', `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m`, Math.hypot(b.x - a.x, b.z - a.z) > 5)
    await dedo('touchStart', [[150, 400], [240, 400]]); for (let k = 1; k <= 8; k++) { await dedo('touchMove', [[150 - k * 9, 400], [240 + k * 9, 400]]); await espera(16) } await dedo('touchEnd', []); await parada(); const c = await ler()
    conferir('dois dedos aproximam', 'menos que 0,6 do que era', `${b.alt.toFixed(0)} -> ${c.alt.toFixed(0)}`, c.alt < b.alt * 0.6)
    conferir('dois dedos não abrem resposta', null, c.cartao)
    await pronta(); await p.touchscreen.tap(195, 420); await p.waitForFunction(() => !cartao.hidden, null, { timeout: 15000 }).catch(() => {}); await espera(300); const d = await ler()
    conferir('um toque responde', 'nome e motivos', JSON.stringify(d.cartao), d.cartao?.length > 1)
    const bate = await p.evaluate(() => { const a = cartao.getBoundingClientRect(), b = camadas.getBoundingClientRect(); return a.bottom > b.top || a.left < 0 || a.right > innerWidth })
    conferir('a resposta não cobre as camadas', false, bate); conferir('tela cheia', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001)
    await p.screenshot({ path: raiz + 'fotos/mundo-celular.png' }); await fim()
  },
  async deitado() {
    const { p, conferir, buracos, pronta, parada, fim } = await abrirPagina('deitado', '#m=1', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    for (const alt of [150, 45, 150]) { await p.evaluate((a) => mundo.ver(mundo.alvo.x + 90, mundo.alvo.z, a), alt); await espera(300); const t0 = Date.now(), ok = await p.waitForFunction(() => mundo.cheio(), null, { timeout: 15000 }).then(() => true, () => false); conferir(`a ${alt} m a vista fica pronta`, 'menos de 15 s', ok ? `${((Date.now() - t0) / 1000).toFixed(1)} s` : 'nunca', ok) }
    await parada(); conferir('tela cheia', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001); await p.screenshot({ path: raiz + 'fotos/mundo-celular-deitado.png' }); await fim()
  },
  // A strip of a window sees more land to both sides than the page may keep, in two sizes at once.
  async faixa() {
    const { p, conferir, buracos, parada, fim } = await abrirPagina('faixa', '#m=1', { viewport: { width: 500, height: 77 }, deviceScaleFactor: 2 })
    await p.evaluate(() => mundo.ver(mundo.alvo.x, mundo.alvo.z, 120)); await espera(300); const t0 = Date.now(), ok = await p.waitForFunction(() => mundo.cheio(), null, { timeout: 15000 }).then(() => true, () => false)
    conferir('numa janela muito baixa a vista de longe fica pronta', 'menos de 15 s', ok ? `${((Date.now() - t0) / 1000).toFixed(1)} s` : 'nunca', ok); await parada(); conferir('tela cheia', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001); await fim()
  },
  // Going up must not show: the same place at the same height, drawn with the nearer and with the farther detail, is the same picture.
  async longe() {
    const { p, conferir, ler, buracos, pronta, parada, fim } = await abrirPagina('longe', '#m=2', { viewport: { width: 1280, height: 800 } })
    const casas = () => p.evaluate(() => { const l = [...mundo.obras.values()].filter((o) => o.vista && o.malha); return { vistas: l.length, inteiras: l.filter((o) => o.malha.grupo.visible && !o.com).length, retratos: l.filter((o) => o.com).length } })
    const nitida = async () => { await espera(250); await parada(); await espera(250); await pronta(); await espera(650) }
    const foto = async () => (await p.screenshot({ clip: { x: 0, y: 70, width: 1280, height: 640 } })).toString('base64')
    const muda = async (a, b) => p.evaluate(async (fs) => { const d = []; for (const f of fs) { const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); d.push(g.getImageData(0, 0, c.width, c.height).data) } let n = 0; for (let i = 0; i < d[0].length; i += 4) if (Math.abs(d[0][i] - d[1][i]) + Math.abs(d[0][i + 1] - d[1][i + 1]) + Math.abs(d[0][i + 2] - d[1][i + 2]) > 72) n++; return +((n * 400) / d[0].length).toFixed(2) }, [a, b])
    const salto = async (nome) => {
      const f = []
      for (const t of [90, 40]) { await p.evaluate((t) => { mundo.troca[1] = t; mundo.ver(mundo.alvo.x + 0.01, mundo.alvo.z, 62) }, t); await p.waitForFunction((n) => mundo.nivel === n, t > 62 ? 1 : 2, { timeout: 30000 }); await nitida(); f.push(await foto()) }
      const m = await muda(...f); conferir(nome, 'menos de 1,5% da imagem', `${m}%`, m < 1.5)
    }
    await p.evaluate(() => Object.defineProperty(mundo.uni.uTempo, 'value', { get: () => 30, set() {} })) // clouds and water hold still while pictures are compared
    await salto('trocar o detalhe não se nota'); await p.evaluate(() => { mundo.troca[1] = 62 })
    await p.mouse.move(640, 400); for (let k = 0; k < 6; k++) { await p.mouse.wheel(0, 100); await espera(50) } await nitida()
    const a = await ler(), b = await casas()
    conferir('a roda afasta até a vista de longe', 'mais de 100 m', a.alt.toFixed(0), a.alt > 100)
    conferir('de longe cada construção tem o seu retrato', `${b.vistas} de ${b.vistas}`, `${b.retratos} de ${b.vistas}`, b.vistas > 20 && b.retratos === b.vistas && b.inteiras === 0)
    // While the camera turns the portraits are of the wrong side, so the buildings themselves have to be there.
    // Every frame of the turn is looked at: one moment picked by the clock can miss it on a busy machine.
    await p.evaluate(() => { const de = mundo.vista.giro, q = (window.quadros = []), olhar = () => { const g = mundo.vista.giro, l = [...mundo.obras.values()].filter((o) => o.vista && o.malha); if (Math.abs(g - de) > 0.1 && Math.abs(g - mundo.alvo.giro) > 0.1) q.push([l.length, l.filter((o) => o.malha.grupo.visible && !o.com).length]); window.quadros === q && requestAnimationFrame(olhar) }; requestAnimationFrame(olhar) })
    await p.click('#direita'); await nitida(); const d = await casas(), c = await p.evaluate(() => { const q = window.quadros; window.quadros = null; return q }), certos = c.filter(([v, i]) => v > 0 && i === v).length
    conferir('ao girar, aparecem as construções de verdade', 'em todos os quadros do giro', `${certos} de ${c.length} quadros`, c.length > 0 && certos === c.length); conferir('e depois os retratos do novo lado', d.vistas, d.retratos, d.retratos === d.vistas)
    await p.click('#camadas button:has-text("Estradas")'); await espera(1800); const e = await casas(); await p.click('#camadas button:has-text("Plantas")'); await espera(2600); await nitida(); const g = await casas()
    conferir('a camada das estradas não mostra casas, a das plantas sim', '0 e todas', `${e.retratos + e.inteiras} e ${g.retratos} de ${g.vistas}`, e.retratos + e.inteiras === 0 && g.retratos === g.vistas && g.vistas > 0)
    // Many villages one after the other fill the album more than once.
    let faltou = 0, vistas = 0
    for (let k = 1; k <= 9; k++) { await p.evaluate(() => mundo.ver(mundo.alvo.x + 420, mundo.alvo.z + 60, 140)); await nitida(); const q = await casas(); faltou += q.vistas - q.retratos; vistas += q.vistas }
    conferir('4 km de vilas depois, nenhuma ficou sem retrato', 0, faltou, faltou === 0 && vistas > 100); conferir('tela cheia', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001)
    await p.evaluate(() => { mundo.alvo.giro += 0.3 }); await nitida(); await salto('nem com a câmera noutro ângulo'); await p.screenshot({ path: raiz + 'fotos/mundo-vista-de-longe.png' }); await fim()
  },
  // A whole house, from the empty lot to the family inside, as someone watching it would see it.
  async obra() {
    const { p, conferir, ler, pronta, parada, fim } = await abrirPagina('obra', '#m=1', { passa: true })
    const espiar = () => p.waitForFunction(() => mundo.canteiros.sitios.size > 0 && mundo.gente().length > 0, null, { timeout: 60000 })
    await espiar(); await espera(1000)
    const primeira = () => p.evaluate(() => { const s = [...mundo.canteiros.sitios.values()][0].obra; return { t0: s.t0, t1: s.t1, x: s.lote.x, y: s.lote.y, z: s.lote.z, etapas: s.etapas } })
    const o = await primeira(), [tx, ty] = await naTela(p, o.x, o.y + 1, o.z)
    conferir('ao abrir, a obra está na tela sem procurar', 'dentro da tela', `${tx.toFixed(0)}, ${ty.toFixed(0)}`, tx > 60 && tx < 1220 && ty > 80 && ty < 700)
    await p.screenshot({ path: raiz + 'fotos/obra-ao-abrir.png' })
    const pecas = () => p.evaluate(() => { const s = [...mundo.canteiros.sitios.values()][0]; return { dePe: s.camadas.reduce((n, c) => { if (!c.janela) return n; const [a, b] = c.janela.split(':').map(Number); return n + (c.nome === 'mato' ? 0 : b - a) }, 0), monte: s.montes.map((m) => m.tem) } })
    const antes = await pecas(); await espera(60000); const depois = await pecas()
    conferir('um minuto olhando, a obra andou', 'peças ou material mudaram', `${antes.dePe} -> ${depois.dePe} peças`, JSON.stringify(antes) !== JSON.stringify(depois))
    // Touching the site, stage by stage, from the empty lot to the finished house.
    await p.evaluate(([x, z]) => mundo.ver(x, z, 9), [o.x, o.z]); await parada()
    const tocar = async () => { await p.click('#cena', { position: { x: 0, y: 0 }, trial: true }).catch(() => {}); const [x, y] = await naTela(p, o.x, o.y + 0.4, o.z); await p.evaluate(([x, y]) => mundo.perguntar(x, y), [x, y]); await espera(300); return (await ler()).cartao }
    const ler1 = []; let k = 0
    for (const e of o.etapas) {
      // Some way into the stage, at an hour when people work: a stage may run over a night.
      const quando = [0.7, 0.5, 0.85, 0.3, 0.6, 0.4, 0.95, 0.15, 0.05].map((f) => e.t0 + (e.t1 - e.t0) * f), cabe = (t) => horaDe(t) > 8 && horaDe(t) < 17.5, dia = quando.find((t) => cabe(t) && e.t1 - t > 5) ?? quando.find(cabe) ?? quando[0]
      await p.evaluate((t) => mundo.relogio.por(t), dia); await espera(1200)
      await p.screenshot({ path: raiz + `fotos/obra-${String(++k).padStart(2, '0')}-${e.id}.png` })
      // Someone standing in front answers first; a step to the side reaches the site.
      let c = null
      for (const [dx, dy, dz] of [[0, 0.3, 0], [1.6, 0.1, 1.2], [-1.6, 0.1, 1.2], [1.6, 0.1, -1.2], [-1.6, 0.1, -1.2]]) { await p.evaluate((l) => mundo.perguntar(...l), await naTela(p, o.x + dx, o.y + dy, o.z + dz)); await espera(200); c = (await ler()).cartao; if (c?.[0].startsWith('Obra')) break }
      ler1.push(c)
    }
    const agora = ler1.map((c) => c?.find((t) => t.startsWith('Agora: '))?.match(/etapa (\d+) de/)?.[1])
    conferir('o cartão acompanha cada etapa, na ordem', o.etapas.map((_, i) => i + 1).join(), agora.join(), agora.join() === o.etapas.map((_, i) => i + 1).join())
    conferir('o cartão diz o que falta, quem trabalha e o que há no monte', 'em todas menos o fim', `${ler1.filter((c) => c?.some((t) => t.startsWith('Trabalham aqui'))).length} com gente, ${ler1.filter((c) => c?.some((t) => t.startsWith('Falta: '))).length} com o que falta de ${ler1.length}`, ler1.slice(0, -1).every((c) => c?.some((t) => t.startsWith('Falta: '))) && ler1.filter((c) => c?.some((t) => t.startsWith('Trabalham aqui'))).length > ler1.length * 0.7 && ler1.some((c) => c?.some((t) => /No canteiro: \S+ \d+/.test(t))))
    await p.keyboard.press('Escape')
    await p.evaluate((t) => mundo.relogio.por(t), o.t1 + 5); await espera(1500); await p.screenshot({ path: raiz + 'fotos/obra-pronta.png' })
    await p.evaluate((l) => mundo.perguntar(...l), await naTela(p, o.x, o.y + 1.5, o.z)); await espera(300); const pronto = (await ler()).cartao
    // The same site at midnight: the pieces wait, and the card says why nobody is there.
    const meiaNoite = Math.floor(o.t0 / DIA) * DIA + segundoDe(24)
    if (meiaNoite < o.t1) {
      await p.keyboard.press('Escape'); await p.evaluate((t) => mundo.relogio.por(t), meiaNoite); await espera(1200); const [q0, c] = [await pecas(), await tocar()]; await espera(6000); const q1 = await pecas()
      conferir('à noite a obra espera, e o cartão diz por quê', 'mesmas peças e uma frase', `${q0.dePe} -> ${q1.dePe}: ${c?.at(-2)}`, q0.dePe === q1.dePe && !!c?.some((t) => t.startsWith('Ninguém trabalha aqui no escuro')))
      await p.screenshot({ path: raiz + 'fotos/obra-de-noite.png' })
    }
    conferir('a casa pronta entra para a vila, com morador e por quê', 'Obra terminada e motivos', JSON.stringify(pronto), !!pronto?.some((t) => t.startsWith('Obra terminada')) && pronto.length > 3)
    await p.keyboard.press('Escape')
    // Nobody inside anybody.
    let colados = 0, olhados = 0
    for (const h of [7, 8.5, 10, 11.5, 13, 14.5, 16, 17.5]) { await p.evaluate((t) => mundo.relogio.por(t), DIA + segundoDe(h)); await p.evaluate(([x, z]) => mundo.ver(x - 10, z - 10, 30), [o.x, o.z]); await espera(900); const r = await p.evaluate(() => { const g = mundo.gente(); let n = 0; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (Math.abs(g[i].y - g[j].y) < 0.6 && Math.hypot(g[i].x - g[j].x, g[i].z - g[j].z) < 0.25) n++; return [n, g.length] }); colados += r[0]; olhados += r[1] }
    conferir('duas pessoas não ocupam o mesmo lugar', 'quase nunca (até 2%)', `${colados} pares colados em ${olhados} pessoas vistas`, olhados > 40 && colados <= olhados * 0.02)
    // Away and back, then a reload: the work goes on from where the clock is.
    await p.evaluate((t) => mundo.relogio.por(t), DIA + segundoDe(13)); await espera(800); const meio = await pecas()
    await p.evaluate(([x, z]) => mundo.ver(x + 700, z + 500, 40), [o.x, o.z]); await espera(2500); await pronta(); await p.evaluate(([x, z]) => mundo.ver(x, z, 12), [o.x, o.z]); await espera(2000)
    const volta = await pecas(), relogio = await p.evaluate(() => mundo.relogio.agora)
    conferir('sair de perto e voltar não recomeça a obra', `pelo menos ${meio.dePe} peças`, `${volta.dePe} peças, relógio ${relogio.toFixed(0)} s`, volta.dePe >= meio.dePe && relogio > DIA + segundoDe(13) + 4)
    await p.reload(); await p.waitForSelector('html[data-pronto]', { timeout: 60000 }); await espiar(); await espera(1500)
    const depoisDeRecarregar = await p.evaluate(() => mundo.relogio.agora)
    conferir('recarregar a página guarda o andamento', `mais de ${relogio.toFixed(0)} s`, `${depoisDeRecarregar.toFixed(0)} s`, depoisDeRecarregar >= relogio - 4)
    // Two villages at work at once.
    const outra = await p.evaluate(() => { const v = [...document.querySelectorAll('.nome')].length; return v })
    await p.evaluate(() => mundo.ver(mundo.alvo.x - 90, mundo.alvo.z - 70, 85)); await espera(1500); await pronta()
    const duas = await p.waitForFunction(() => [...mundo.moradores.vilas.values()].filter((v) => v && [...mundo.canteiros.sitios.keys()].some((k) => k.startsWith(`v${v.v.i},${v.v.j}/`))).length >= 2, null, { timeout: 45000 }).then(() => true, () => false)
    conferir('duas vilas perto constroem ao mesmo tempo', 'duas com canteiro', await p.evaluate(() => [...mundo.canteiros.sitios.keys()].join(' ')), duas)
    await p.evaluate(() => { mundo.mundo.semente = 7; mundo.criar(true) }); await espera(800); await pronta()
    const outroMundo = await p.evaluate(() => mundo.relogio.agora)
    conferir('outro mundo começa a própria obra do começo', 'a segunda manhã', `${outroMundo.toFixed(0)} s`, outroMundo < DIA + segundoDe(13))
    await fim()
  },
  // The day goes by on its own: it opens by day, turns without a jump, and at night the water is blue and some windows are lit.
  async dia() {
    const { p, conferir, pronta, parada, fim } = await abrirPagina('dia', '#m=7', { passa: true, viewport: { width: 1000, height: 700 } })
    const hora = () => p.evaluate(() => mundo.hora), agora = () => p.evaluate(() => mundo.relogio.agora)
    conferir('a primeira visita abre de dia', 'entre 10h e 12h', (await hora()).toFixed(1), (await hora()) > 10 && (await hora()) < 12)
    const h0 = await hora(); await espera(7000); conferir('o dia passa sozinho', 'a hora andou', `${h0.toFixed(2)} -> ${(await hora()).toFixed(2)}`, (await hora()) > h0)
    for (const t of [DIA + 280, DIA + 350, DIA * 2 + 290]) {
      await p.evaluate((t) => mundo.relogio.por(t), t); await espera(200); const noite = await hora(); await p.reload(); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
      const h = await hora(), a = await agora(); conferir(`deixada às ${noite.toFixed(1)}h, volta a abrir de dia sem desfazer nada`, 'entre 7h30 e 17h30, relógio não volta', `${h.toFixed(1)}h, ${t} -> ${a.toFixed(0)} s`, h >= 7.5 && h <= 17.5 && a >= t)
    }
    // One whole day on the same view. The seconds of each hour come from asking the page itself.
    await p.evaluate(() => mundo.ver(-307, -168, 24)); await parada(); await pronta(); await espera(1500)
    const v = criarEngine({ semente: 7 }).vilas(-307, -168, 60)[0].agua, rio = await naTela(p, v.x, v.nivel, v.z)
    const ponto = async (t) => { await p.evaluate((t) => { mundo.relogio.por(t) }, t); await espera(230); const b = (await p.screenshot({ clip: { x: 0, y: 60, width: 1000, height: 570 } })).toString('base64'); return p.evaluate(async ([b, rx, ry]) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 1000; c.height = 570; g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, 1000, 570).data
      let luz = 0, acesa = 0; for (let k = 0; k < d.length; k += 4) { luz += d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; if (d[k] > 215 && d[k + 1] > 150 && d[k + 2] < d[k] * 0.62) acesa++ }
      const q = g.getImageData(rx - 6, ry - 66, 13, 13).data, rio = [0, 1, 2].map((k) => q.reduce((s, v, i) => s + (i % 4 === k ? v : 0), 0) / 169)
      return { hora: mundo.hora, luz: luz / (d.length / 4), acesa, rio }
    }, [b, ...rio]) }
    // Close together while the light turns, further apart when it stands still.
    const dia = []; for (let t = 4 * DIA, h = 0; t < 5 * DIA; t += (h > 4 && h < 7) || (h > 17.8 && h < 21.2) ? 1.5 : 9) { dia.push(await ponto(t)); h = dia.at(-1).hora }
    const perto = (h) => dia.toSorted((a, b) => Math.abs(a.hora - h) - Math.abs(b.hora - h))[0], saltos = dia.slice(1).map((v, i) => Math.abs(v.luz - dia[i].luz)), maior = Math.max(...saltos), onde = dia[saltos.indexOf(maior) + 1].hora
    conferir('a luz muda sem salto', 'menos de 6% da claridade do dia de uma foto a outra', `${((100 * maior) / perto(11).luz).toFixed(1)}%, às ${onde.toFixed(1)}h`, maior < perto(11).luz * 0.06)
    conferir('a noite é mais escura que o dia', 'entre 25% e 70% da claridade', `${((100 * perto(23).luz) / perto(11).luz).toFixed(0)}%`, perto(23).luz > perto(11).luz * 0.25 && perto(23).luz < perto(11).luz * 0.7)
    // Panes are asked of the picture itself, on the pictures of the night only: by day the straw is as yellow.
    const [cedo, tarde, fundo] = [20.4, 22.8, 2].map((h) => perto(h).acesa)
    conferir('as janelas acendem e vão apagando', 'muitas às 20h, menos às 23h, quase nenhuma às 2h', [cedo, tarde, fundo].join(' > '), cedo > 150 && tarde < cedo * 0.8 && fundo < cedo * 0.3)
    // The people of the same village, counted by the page: nearly all out by day, few in the dark, each with a lantern and a sentence of the night.
    const na = async (dia, h) => { await p.evaluate((t) => mundo.relogio.por(t), dia * DIA + segundoDe(h)); await espera(350); return p.evaluate(() => mundo.gente().map((g) => ({ nome: g.nome, faz: g.faz, x: g.x, y: g.y, z: g.z }))) }
    await p.evaluate(() => mundo.ver(-307, -168, 44)); await parada(); await pronta()
    const conta = {}; for (const h of [5.6, 6.2, 6.8, 7.4, 8, 12, 14, 17, 18, 19, 20, 22, 23, 25, 27]) conta[h] = await na(3, h)
    const n = (h) => conta[h].length, muitos = Math.max(n(12), n(14))
    conferir('de dia a vila está na rua, de noite quase ninguém', 'mais de 10 de dia, até um quarto disso às 22h, 1h e 3h', Object.entries(conta).map(([h, l]) => `${h % 24}h ${l.length}`).join(', '), muitos > 10 && [22, 23, 25, 27].every((h) => n(h) <= muitos / 4))
    conferir('saem e voltam aos poucos', 'entre o nada e o cheio, passos no meio', `${n(5.6)} ${n(6.2)} ${n(6.8)} ${n(7.4)} ${n(8)} / ${n(17)} ${n(18)} ${n(19)} ${n(20)}`, n(6.8) < muitos * 0.8 && n(18) < muitos && n(18) > n(20) && n(19) <= n(18))
    const acordado = conta[22][0]
    if (acordado) {
      await na(3, 22); await p.evaluate(([x, z]) => mundo.ver(x, z, 9), [acordado.x, acordado.z]); await parada(); await pronta(); await espera(500)
      const g = await p.evaluate((nome) => mundo.gente().find((q) => q.nome === nome), acordado.nome); await p.evaluate((l) => mundo.perguntar(...l), await naTela(p, g.x, g.y + 0.8, g.z)); await espera(300)
      const c = (await p.evaluate(() => [...document.querySelectorAll('#cartao li')].map((l) => l.textContent))); conferir('quem está acordado às 22h diz por quê', 'uma frase da noite', c.join(), c.length === 1 && !conta[12].some((q) => q.faz === c[0]) && !conta[14].some((q) => q.faz === c[0]))
      await p.screenshot({ path: raiz + 'fotos/mundo-lanterna.png' }); await p.keyboard.press('Escape')
    } else conferir('quem está acordado às 22h diz por quê', 'alguém acordado', 'ninguém', false)
    // A house, asked at one in the morning and again at noon.
    const casa = (await p.evaluate(() => [...mundo.obras.values()].filter((o) => o.tipo === 'casa' && o.lampada).map((o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, L: o.L })))).sort((a, b) => Math.hypot(a.x + 307, a.z + 168) - Math.hypot(b.x + 307, b.z + 168))[0]
    const pedir = async (h) => { await na(3, h); await p.evaluate(([x, z]) => mundo.ver(x, z, 12), [casa.x, casa.z]); await parada(); await pronta(); await p.evaluate((l) => mundo.perguntar(...l), await naTela(p, casa.x, casa.y + 2.2, casa.z)); await espera(500); const c = await p.evaluate(() => [...document.querySelectorAll('#cartao li')].map((l) => l.textContent)); await p.keyboard.press('Escape'); return c }
    const [de1h, do12h] = [await pedir(25), await pedir(12)]
    conferir('uma casa tocada à 1h fala da noite, e ao meio-dia não', 'dormem primeiro, depois os mesmos motivos', `${de1h[0]} / ${do12h[0]}`, /dorme|acesa|apagada/.test(de1h[0]) && de1h.length > do12h.length && do12h.every((t) => de1h.includes(t)))
    // The river, whose middle the engine knows: blue leads the other two colours at every hour.
    const cores = [6.5, 11, 18, 20, 23].map((h) => perto(h).rio.map(Math.round))
    conferir('a água é azul a qualquer hora', 'azul acima do vermelho em 15% ou mais, e do verde', cores.map((c) => c.join(',')).join(' | '), cores.every(([r, g, b]) => b > r * 1.15 && b > g))
    await fim()
  },
  // Some viewers refuse storage: the page has to live without it.
  async semGuardar() {
    const { p, conferir, fim } = await abrirPagina('semGuardar', '#m=1', { passa: true })
    await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('recusado') } })); await p.reload(); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
    await p.waitForFunction(() => mundo.gente().length > 0, null, { timeout: 60000 }); const a = await p.evaluate(() => mundo.relogio.agora); await espera(2000)
    conferir('sem poder guardar, o tempo corre do mesmo jeito', 'relógio anda', (await p.evaluate(() => mundo.relogio.agora) - a).toFixed(1), await p.evaluate(() => mundo.relogio.agora) > a + 1)
    await fim()
  },
  async sozinho() {
    const { p, conferir, buracos, ler, fim, abriu } = await abrirPagina('sozinho', '?sozinho&m=5')
    conferir('sem ajudantes, a página faz tudo sozinha', 'menos de 40 s', `${(abriu / 1000).toFixed(1)} s, local ${await p.evaluate(() => mundo.oficiais.local)}`, abriu < 40000 && await p.evaluate(() => mundo.oficiais.local))
    await p.mouse.click(640, 420); await p.waitForFunction(() => !cartao.hidden, null, { timeout: 15000 }).catch(() => {}); conferir('e responde', 'nome e motivos', JSON.stringify((await ler()).cartao), (await ler()).cartao?.length > 1); conferir('tela cheia', 'menos de 0,1% vazio', await buracos(), (await buracos()) < 0.001); await fim()
  },
  // The ground by itself: it must not sparkle when the camera moves, nor show the same tile again and again.
  async chao() {
    const { p, conferir, pronta, parada, fim } = await abrirPagina('chao', '#m=2')
    await p.evaluate(() => { Object.defineProperty(mundo.uni.uTempo, 'value', { get: () => 30, set() {} }) })
    const vista = async (x, z, alt) => { await p.evaluate(([x, z, alt]) => { mundo.mostrar(3); mundo.ver(x, z, alt, 0) }, [x, z, alt]); await espera(400); await pronta(); await parada(); await espera(900) }
    const foto = async () => (await p.screenshot({ clip: { x: 140, y: 100, width: 1000, height: 560 } })).toString('base64')
    // Luminance of two pictures, the second read `dx` pixels to the side; `fino` keeps only what changes within a few pixels.
    const comparar = (a, b, dx) => p.evaluate(async ([fs, dx]) => {
      const d = []
      for (const f of fs) { const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); const q = g.getImageData(0, 0, c.width, c.height).data, l = new Float32Array(c.width * c.height); for (let k = 0; k < l.length; k++) l[k] = q[k * 4] * 0.3 + q[k * 4 + 1] * 0.6 + q[k * 4 + 2] * 0.1; d.push({ l, w: c.width, h: c.height }) }
      const [A, B] = d, { w, h } = A, fino = (l) => { const o = new Float32Array(l.length); for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) { let s = 0; for (let v = -4; v <= 4; v += 2) for (let u = -4; u <= 4; u += 2) s += l[(y + v) * w + x + u]; o[y * w + x] = l[y * w + x] - s / 25 } return o }, fa = fino(A.l), fb = fino(B.l)
      let mudou = 0, n = 0, ab = 0, aa = 0, bb = 0
      for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4 - dx; x++) { const i = y * w + x, j = i + dx; n++; if (B.l[i] < Math.min(A.l[j], A.l[j + 1]) - 24 || B.l[i] > Math.max(A.l[j], A.l[j + 1]) + 24) mudou++; ab += fa[i] * fb[j]; aa += fa[i] ** 2; bb += fb[j] ** 2 }
      return { mudou: (100 * mudou) / n, igual: ab / Math.sqrt(aa * bb) }
    }, [[a, b], dx])
    // A meadow away from the village, near and from the middle distance.
    const c = await p.evaluate(() => ({ x: mundo.vista.x + 34, z: mundo.vista.z - 30 }))
    for (const alt of [9, 30]) {
      const metro = 800 / (2 * alt)
      await vista(c.x, c.z, alt); const a = await foto()
      // Half a pixel past three: every point of the new picture has to lie between the two it came from, or the ground is sparkling.
      await vista(c.x + 3.5 / metro, c.z, alt); const b = await foto(), m = await comparar(a, b, 3)
      conferir(`a ${alt} m, andar três pontos e meio da tela não faz o chão cintilar`, 'menos de 1,5% muda', `${m.mudou.toFixed(2)}%`, m.mudou < 1.5)
      // The same picture against itself one tile of grass to the side: a repeated tile would match.
      await vista(c.x, c.z, alt); const r = await comparar(a, a, Math.round(2.56 * metro))
      conferir(`a ${alt} m, o chão não se repete de um ladrilho ao outro`, 'semelhança menor que 0,3', r.igual.toFixed(2), r.igual < 0.3)
    }
    // The bed of the pond, water taken away: broad changes of colour are welcome, a hard line round a patch is not.
    await vista(370, -130, 22)
    await p.evaluate(() => { mundo.cena.traverse((o) => { if (o.material?.customProgramCacheKey?.() === 'mundo-agua') o.material.visible = false }) }); await espera(500)
    const degraus = await p.evaluate(async (f) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const w = 500, h = 280, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.drawImage(i, 640, 440, w, h, 0, 0, w, h)
      const q = g.getImageData(0, 0, w, h).data, s = new Float64Array((w + 1) * (h + 1))
      for (let y = 0; y < h; y++) for (let x = 0, r = 0; x < w; x++) { const k = (y * w + x) * 4; r += q[k] * 0.3 + q[k + 1] * 0.6 + q[k + 2] * 0.1; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + r }
      // Mean light of a small box, and the jump between the boxes on the two sides of each point.
      const m = (a, b, c2, d) => (s[d * (w + 1) + c2] - s[b * (w + 1) + c2] - s[d * (w + 1) + a] + s[b * (w + 1) + a]) / ((c2 - a) * (d - b))
      let n = 0, duros = 0
      for (let y = 8; y < h - 8; y++) for (let x = 8; x < w - 8; x++) { n++; if (Math.max(Math.abs(m(x - 7, y - 4, x, y + 5) - m(x + 1, y - 4, x + 8, y + 5)), Math.abs(m(x - 4, y - 7, x + 5, y) - m(x - 4, y + 1, x + 5, y + 8))) > 14) duros++ }
      return (100 * duros) / n
    }, (await p.screenshot()).toString('base64'))
    conferir('o fundo do lago não tem manchas de borda dura', 'menos de 5% dos pontos com degrau', `${degraus.toFixed(2)}%`, degraus < 5)
    await fim()
  },
  // What was asked of the water, at places the engine itself points to in world 2: the river by the mill, the pond below it and the sea.
  async agua() {
    const { p, conferir, pronta, parada, fim } = await abrirPagina('agua', '#m=2')
    const eng = criarEngine({ semente: 2, ajustes: { mata: 0.5, agua: 0.5, serra: 0.5, gente: 0.5 } })
    await p.evaluate(() => { window.mostrarAgua = (v) => mundo.cena.traverse((o) => { if (o.material?.customProgramCacheKey?.() === 'mundo-agua') o.material.visible = v }); window.T = 30; Object.defineProperty(mundo.uni.uTempo, 'value', { get: () => window.T, set() {} }) })
    const vista = async (x, z, alt) => { await p.evaluate(([x, z, alt]) => { mundo.ver(x, z, alt, 0) }, [x, z, alt]); await espera(400); await pronta(); await parada(); await espera(900) }
    const tirar = async (t = 30) => { await p.evaluate((t) => { window.T = t }, t); await espera(350); return 'data:image/png;base64,' + (await p.screenshot()).toString('base64') }
    // Square patches of a picture, `r` pixels to each side: brightness, colour and how much of it is white.
    const ler = (img, pontos, r) => p.evaluate(async ([img, pontos, r]) => { const i = new Image(); i.src = img; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); return pontos.map(([x, y]) => { const d = g.getImageData(x - r, y - r, r * 2, r * 2).data, n = d.length / 4, cor = [0, 0, 0], px = []; let branco = 0; for (let k = 0; k < d.length; k += 4) { cor[0] += d[k] / n; cor[1] += d[k + 1] / n; cor[2] += d[k + 2] / n; px.push(d[k], d[k + 1], d[k + 2]); if (Math.min(d[k], d[k + 1], d[k + 2]) > 200) branco += 100 / n } return { cor, branco, px } }) }, [img, pontos, r])
    const difere = (a, b) => a.px.reduce((s, v, k) => s + Math.abs(v - b.px[k]), 0) / a.px.length, mudados = (a, b) => { let n = 0; for (let k = 0; k < a.px.length; k += 3) if (Math.abs(a.px[k] - b.px[k]) + Math.abs(a.px[k + 1] - b.px[k + 1]) + Math.abs(a.px[k + 2] - b.px[k + 2]) > 18) n++; return (300 * n) / a.px.length }
    // How far the pattern inside a patch travelled between two pictures, in pixels.
    const andou = (a, b, [cx, cy], r) => p.evaluate(async ([fs, cx, cy, r]) => {
      const M = 24, ls = []
      for (const f of fs) { const i = new Image(); i.src = f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); const q = g.getImageData(cx - r - M, cy - r - M, 2 * (r + M), 2 * (r + M)).data, w = 2 * (r + M), l = new Float32Array(w * w), o = new Float32Array(w * w); for (let k = 0; k < l.length; k++) l[k] = q[k * 4] * 0.3 + q[k * 4 + 1] * 0.6 + q[k * 4 + 2] * 0.1; for (let y = 5; y < w - 5; y++) for (let x = 5; x < w - 5; x++) { let s = 0; for (let v = -5; v <= 5; v += 5) for (let u = -5; u <= 5; u += 5) s += l[(y + v) * w + x + u]; o[y * w + x] = l[y * w + x] - s / 9 } ls.push(o) }
      const [A, B] = ls, w = 2 * (r + M); let melhor = [0, 0], nota = -Infinity
      for (let dy = -M + 5; dy <= M - 5; dy++) for (let dx = -M + 5; dx <= M - 5; dx++) { let s = 0; for (let y = M; y < w - M; y += 1) for (let x = M; x < w - M; x += 1) s += A[y * w + x] * B[(y + dy) * w + x + dx]; if (s > nota) { nota = s; melhor = [dx, dy] } }
      return melhor
    }, [[a, b], cx, cy, r])
    const ponto = async (x, y, z) => (await naTela(p, x, y, z)).map(Math.round)

    // --- the river: open water above the bridge, where nothing stands in it or shades it ---
    const moinho = eng.terra.aguaPerto(362, -122, 25), acima = eng.terra.aguaPerto(350 - moinho.dir[0] * 11, -134 - moinho.dir[1] * 11, 25)
    let rio = acima, lado = [-rio.dir[1], rio.dir[0]]
    await vista(rio.x, rio.z, 8)
    const meio = await ponto(rio.x, rio.nivel, rio.z), adiante = await ponto(rio.x + rio.dir[0], rio.nivel, rio.z + rio.dir[1])
    const beiras = await Promise.all([-1, 1].map((k) => ponto(rio.x + lado[0] * k * (rio.meia - 0.3), rio.nivel, rio.z + lado[1] * k * (rio.meia - 0.3))))
    // The mirrored bank stands still, as it should: the current is measured on the water itself, reflection aside (it has its own check below).
    await p.evaluate(() => { mundo.uni.uReflete.value = 0 })
    const a = await tirar(30), b = await tirar(30.25), d = await andou(a, b, meio, 40), rumo = [adiante[0] - meio[0], adiante[1] - meio[1]], ao = (d[0] * rumo[0] + d[1] * rumo[1]) / Math.hypot(...rumo)
    conferir('a água do rio desce a corrente', 'o desenho anda 2 pontos ou mais rio abaixo', `${ao.toFixed(1)} pontos`, ao >= 2)
    await p.evaluate(() => mostrarAgua(false)); const seco = await tirar(30); await p.evaluate(() => mostrarAgua(true))
    const com = await ler(a, [meio, ...beiras], 8), sem = await ler(seco, [meio, ...beiras], 8), esconde = com.map((q, k) => difere(q, sem[k]))
    conferir('no raso se vê o fundo', 'a água cobre a beira bem menos que o meio do rio', `beiras ${esconde[1].toFixed(0)} e ${esconde[2].toFixed(0)}, meio ${esconde[0].toFixed(0)}`, (esconde[1] + esconde[2]) / 2 < esconde[0] * 0.65)
    await p.evaluate(() => { mundo.uni.uReflete.value = 1 })
    // --- the pond ---
    const lago = eng.terra.aguaPerto(383, -106, 5)
    await vista(383, -106, 8)
    const centro = await ponto(383, lago.nivel, -106), l1 = await tirar(30), l2 = await tirar(30.25), [c1] = await ler(l1, [centro], 40), [c2] = await ler(l2, [centro], 40)
    await vista(rio.x, rio.z, 8); const [r1] = await ler(a, [meio], 40), [r2] = await ler(b, [meio], 40)
    conferir('a água continua azul clara', 'mais azul que verde, mais verde que vermelho, clara', c1.cor.map(Math.round).join(' '), c1.cor[2] > c1.cor[1] && c1.cor[1] > c1.cor[0] && c1.cor[2] > 170)
    conferir('o lago é mais calmo que o rio', 'muda menos de 0,7 do que o rio muda', `lago ${difere(c1, c2).toFixed(1)}, rio ${difere(r1, r2).toFixed(1)}`, difere(c1, c2) < difere(r1, r2) * 0.7)
    // --- foam only where something makes it: the mill wheel and the pillar of the bridge against open water ---
    rio = moinho; lado = [-rio.dir[1], rio.dir[0]]
    const casa = eng.povo.lotesPerto.no(362, -134).lotes.find((t) => t.tipo === 'moinho d’água'), ponte = eng.povo.pontesPerto(350, -134, 4)[0]
    const roda = [casa.x + Math.cos(casa.giro) * 3 + Math.sin(casa.giro) * 0.1, casa.z - Math.sin(casa.giro) * 3 + Math.cos(casa.giro) * 0.1]
    await vista(rio.x, rio.z - 6, 8)
    let f = await tirar(30)
    const naRoda = await ponto(roda[0] + rio.dir[0] * 0.9, rio.nivel, roda[1] + rio.dir[1] * 0.9), noPilar = await ponto(ponte.x + rio.dir[0] * 1.9, ponte.nivel, ponte.z + rio.dir[1] * 1.9)
    const [e1, e2] = await ler(f, [naRoda, noPilar], 22)
    await vista(383, -106, 8); const [calma] = await ler(await tirar(30), [centro], 40)
    conferir('espuma na roda do moinho e no pilar da ponte', 'branco em 3% ou mais dos pontos logo abaixo de cada um', `roda ${e1.branco.toFixed(1)}%, pilar ${e2.branco.toFixed(1)}%`, e1.branco >= 3 && e2.branco >= 3)
    conferir('sem causa não há espuma: no meio do lago', 'menos de 1% branco', `${calma.branco.toFixed(2)}%`, calma.branco < 1)
    // --- reflections: the willows and the mill show in the water at their feet ---
    await vista(rio.x, rio.z, 11)
    const amostras = await Promise.all([-4, -2, 0, 2, 4].flatMap((t) => [-0.6, 0, 0.6].map((k) => ponto(rio.x + rio.dir[0] * t + lado[0] * rio.meia * k, rio.nivel, rio.z + rio.dir[1] * t + lado[1] * rio.meia * k))))
    const ligado = await ler(await tirar(30), amostras, 12)
    await p.evaluate(() => { mundo.uni.uReflete.value = 0 }); const desligado = await ler(await tirar(30), amostras, 12); await p.evaluate(() => { mundo.uni.uReflete.value = 1 })
    const refl = ligado.reduce((s, q, k) => s + mudados(q, desligado[k]), 0) / ligado.length
    conferir('a água reflete o que está na beira', '4% ou mais dos pontos do rio mudam sem o reflexo', `${refl.toFixed(1)}%`, refl >= 4)
    // --- the sea: waves arrive on the beach ---
    let praia = 1729; while (eng.solo(-463, praia) < -0.35) praia -= 0.5; while (eng.solo(-463, praia) > -0.35) praia += 0.5
    const marZ = Math.sign(eng.solo(-463, praia + 8) - eng.solo(-463, praia - 8)) || 1 // towards the land
    await vista(-463, praia, 9)
    const na = await ponto(-463, 0, praia), terra = await ponto(-463, 0, praia + marZ), m1 = await tirar(30), m2 = await tirar(30.5), dm = await andou(m1, m2, na, 45), t = [terra[0] - na[0], terra[1] - na[1]], chega = (dm[0] * t[0] + dm[1] * t[1]) / Math.hypot(...t)
    conferir('as ondas chegam na praia', 'o desenho anda 2 pontos ou mais para a terra', `${chega.toFixed(1)} pontos`, chega >= 2)
    await fim()
  },
  // Clouds: nothing in the way from near, depth from far, carried by the wind, and each shadow where the sun would throw it.
  async nuvens() {
    const { p, conferir, pronta, parada, fim } = await abrirPagina('nuvens', '#m=2')
    await p.evaluate(() => { window.T = 30; Object.defineProperty(mundo.uni.uTempo, 'value', { get: () => window.T, set() {} }) })
    const base = await p.evaluate(() => ({ x: mundo.vista.x, z: mundo.vista.z }))
    const vista = async (x, z, alt) => { await p.evaluate(([x, z, alt]) => { mundo.mostrar(3); mundo.ver(x, z, alt, 0) }, [x, z, alt]); await espera(400); await pronta(); await parada(); await espera(900) }
    const tirar = async (o = {}) => { await p.evaluate((o) => { window.T = o.t ?? 30; mundo.nuvens.desligadas = !!o.sem; mundo.nuvens.semSombra = !!o.lisa }, o); await espera(400); return 'data:image/png;base64,' + (await p.screenshot({ clip: { x: 0, y: 70, width: 1280, height: 640 } })).toString('base64') }
    // Where two pictures differ, at a quarter of the size: `escuro` asks only for what the first has darker.
    const mascara = (a, b, escuro) => p.evaluate(async ([fs, escuro]) => {
      const d = []
      for (const f of fs) { const i = new Image(); i.src = f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 320; c.height = 160; g.drawImage(i, 0, 0, 320, 160); d.push(g.getImageData(0, 0, 320, 160).data) }
      const [A, B] = d, m = []
      for (let k = 0; k < A.length; k += 4) { const da = A[k] + A[k + 1] + A[k + 2], db = B[k] + B[k + 1] + B[k + 2]; m.push((escuro ? db - da : Math.abs(da - db)) > (escuro ? 24 : 30) ? 1 : 0) }
      return m
    }, [[a, b], escuro])
    const parte = (m) => (100 * m.reduce((s, v) => s + v, 0)) / m.length
    // The shift, in quarter pixels, that lays mask `a` best over mask `b`.
    const deslizar = (a, b, [cx, cy], raio) => { let melhor = [0, 0], nota = -1; for (let dy = cy - raio; dy <= cy + raio; dy++) for (let dx = cx - raio; dx <= cx + raio; dx++) { let ambos = 0, um = 0; for (let y = 0; y < 160; y += 2) for (let x = 0; x < 320; x += 2) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= 320 || v >= 160) continue; const i = a[y * 320 + x], j = b[v * 320 + u]; ambos += i & j; um += i | j } const q = ambos / (um || 1); if (q > nota) { nota = q; melhor = [dx, dy] } } return { d: melhor, nota } }

    await vista(base.x, base.z, 14)
    const perto = parte(await mascara(await tirar(), await tirar({ sem: true })))
    conferir('de perto nenhuma nuvem tapa a vila', 'menos de 0,3% da imagem muda sem elas', `${perto.toFixed(2)}%`, perto < 0.3)
    await vista(base.x, base.z, 58)
    const meia = await mascara(await tirar(), await tirar({ sem: true })), miolo = parte(meia.filter((_, k) => Math.abs((k % 320) - 160) < 60 && Math.abs(Math.floor(k / 320) - 80) < 40))
    conferir('de meia altura a vila continua à vista', 'menos de 5% do meio da imagem muda sem as nuvens', `${miolo.toFixed(2)}%`, miolo < 5)
    await vista(base.x, base.z, 110)
    const com = await tirar(), sem = await tirar({ sem: true }), nuvem = await mascara(com, sem), cobre = parte(nuvem)
    conferir('de longe há nuvens, sem esconder o mundo', 'de 6% a 55% da imagem', `${cobre.toFixed(1)}%`, cobre > 6 && cobre < 55)
    const lisa = await tirar({ sem: true, lisa: true }), sombra = await mascara(sem, lisa, true)
    // Looked at point by point: how much of each cloud hides the ground, how dark its shadow.
    const miudo = await p.evaluate(async (fs) => {
      const d = []
      for (const f of fs) { const i = new Image(); i.src = f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); d.push(g.getImageData(0, 0, c.width, c.height).data) }
      const [C, S, L] = d, W = 1280, luz = (A, k) => A[k] * 0.3 + A[k + 1] * 0.59 + A[k + 2] * 0.11, muda = (k) => Math.abs(C[k] - S[k]) + Math.abs(C[k + 1] - S[k + 1]) + Math.abs(C[k + 2] - S[k + 2])
      let tocadas = 0, cheias = 0; const escuro = []
      for (let y = 2; y < 638; y++) for (let x = 2; x < W - 2; x++) {
        const k = (y * W + x) * 4, m = muda(k)
        if (m > 30) tocadas++
        if (m > 100) cheias++
        const q = 1 - luz(S, k) / Math.max(1, luz(L, k)); if (q > 0.05) escuro.push(q)
      }
      escuro.sort((a, b) => a - b)
      return { cheias: (100 * cheias) / Math.max(1, tocadas), sombra: 100 * (escuro[Math.floor(escuro.length * 0.75)] ?? 0) }
    }, [com, sem, lisa])
    conferir('a nuvem que se vê é cheia, não um véu de vapor', 'mais de 65% do que ela toca fica bem escondido', `${miudo.cheias.toFixed(0)}%`, miudo.cheias > 65)
    conferir('a sombra de cada nuvem se vê no chão', 'o quarto mais sombreado perde 14% da luz ou mais', `${miudo.sombra.toFixed(1)}%`, miudo.sombra > 14)
    // A cloud at its height and its shadow on the ground, seen on the screen: apart by what the sun and the camera say.
    const sol = RUMO_DO_SOL, alto = await p.evaluate(() => mundo.nuvens.altura), de = await naTela(p, base.x, alto, base.z), ate = await naTela(p, base.x - (sol[0] / sol[1]) * alto, 0, base.z - (sol[2] / sol[1]) * alto), esperado = [(ate[0] - de[0]) / 4, (ate[1] - de[1]) / 4].map(Math.round)
    const casa = deslizar(nuvem, sombra, esperado, 24), erro = Math.hypot(casa.d[0] - esperado[0], casa.d[1] - esperado[1])
    conferir('a sombra no chão é a das mesmas nuvens, onde o sol a joga', `deslocada ${esperado} (um quarto de ponto), erro até 8`, `${casa.d}, erro ${erro.toFixed(1)}, sobreposição ${casa.nota.toFixed(2)}`, erro <= 8 && casa.nota > 0.25)
    const depois = await mascara(await tirar({ t: 36 }), await tirar({ t: 36, sem: true })), vento = deslizar(nuvem, depois, [0, 0], 20)
    conferir('o vento leva as nuvens', 'elas andam 2 ou mais em 6 s', `${vento.d}`, Math.hypot(...vento.d) >= 2 && vento.nota > 0.4)
    await p.evaluate(() => { mundo.nuvens.desligadas = mundo.nuvens.semSombra = false })
    await fim()
  },
  // Each part of the world keeps within its share (see orcamento.mjs); going past it fails here.
  async desempenho() {
    const linhas = (feitas.desempenho = []), conferir = (o, esperado, obtido, ok) => { if (!ok) falhas++; linhas.push(`${ok ? 'ok   ' : 'FALHA'} desempenho: ${o} | esperado: ${esperado} | obtido: ${obtido}`) }
    const m = await abrirMedida(navegador, raiz + 'mundo.html')
    for (const [cena, partes] of Object.entries(ORCAMENTO)) {
      await m.ir(VISTAS[cena])
      const c = await m.contar()
      for (const [parte, [tri, chamadas]] of Object.entries(partes)) {
        const q = parte === 'total' ? c : c.partes[parte], mil = Math.round(q.tri / 1000)
        conferir(`${VISTAS[cena].nome}, ${parte}`, `até ${tri} mil triângulos e ${chamadas} chamadas`, `${mil} mil e ${q.chamadas}`, mil <= tri && q.chamadas <= chamadas)
      }
      const { cargas: gpu, ms } = await m.emCargas()
      conferir(`${VISTAS[cena].nome}, tempo da placa`, `quadro de até ${TETO_GPU[cena]} cargas fixas`, `${gpu.toFixed(2)} (${ms.toFixed(1)} ms)`, gpu <= TETO_GPU[cena])
    }
    conferir('sem erros no console', 0, m.erros.length, !m.erros.length)
    await m.fechar()
    // The builder's game, as a weak phone runs it.
    for (const [momento, o] of Object.entries(ORCAMENTO_JOGO)) {
      const j = await abrirJogo(navegador, raiz + 'construtor.html', momento), q = await j.medir(), mil = Math.round(q.tri / 1000)
      conferir(`construtor, ${MOMENTOS[momento]}, desenho`, `até ${o.tri} mil triângulos e ${o.chamadas} chamadas`, `${mil} mil e ${q.chamadas}`, mil <= o.tri && q.chamadas <= o.chamadas)
      conferir(`construtor, ${MOMENTOS[momento]}, processador 4x mais lento`, `quadro de até ${o.cargas} cargas fixas`, `${q.cargas.toFixed(3)} (${q.ms.toFixed(1)} ms)`, q.cargas <= o.cargas)
      conferir(`construtor, ${MOMENTOS[momento]}, sem erros`, 0, j.erros.length, !j.erros.length)
      await j.fechar()
    }
    console.log(linhas.join('\n'))
  },
  async fluidez() {
    const { p, conferir, pronta, fim } = await abrirPagina('fluidez', '#m=2', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
    const medir = (anda) => p.evaluate((anda) => new Promise((r) => { const t = []; let a = performance.now(); const f = (b) => { t.push(b - a); a = b; if (anda) { mundo.alvo.x += 0.25; mundo.alvo.z += 0.12 } t.length < 240 ? requestAnimationFrame(f) : r(t.slice(5).sort((x, y) => x - y)) }; requestAnimationFrame(f) }), anda)
    for (const [nome, alt, anda] of [['parado na vila', 24, false], ['andando', 40, true], ['de longe', 100, true]]) { await p.evaluate((a) => mundo.ver(mundo.alvo.x, mundo.alvo.z, a), alt); await espera(300); await pronta(); await espera(1500); const t = await medir(anda), meio = t[t.length >> 1], ruim = t[Math.floor(t.length * 0.95)]; conferir(nome, 'quadro comum em até 20 ms', `${meio.toFixed(1)} ms, os 5% piores acima de ${ruim.toFixed(1)} ms, escala ${await p.evaluate(() => mundo.escala)}`, meio <= 20) }
    const gira = medir(false); await espera(400); await p.click('#direita'); const t = await gira, ruim = t[Math.floor(t.length * 0.95)]; conferir('girando de longe', '95% dos quadros em até 34 ms', `${ruim.toFixed(1)} ms`, ruim <= 34)
    await fim()
  },
  // The builder's game, where the camera never climbs to the clouds: what reaches it is their shadow drifting over the village.
  async construtor() {
    const linhas = (feitas.construtor = []), erros = [], ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage()
    const conferir = (o, esperado, obtido, ok) => { if (!ok) falhas++; linhas.push(`${ok ? 'ok   ' : 'FALHA'} construtor: ${o} | esperado: ${esperado} | obtido: ${obtido}`) }
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text())); p.on('pageerror', (e) => erros.push(String(e)))
    await p.goto(`file://${raiz}construtor.html`); await p.waitForFunction(() => window.jogo?.sombraDeNuvem, null, { timeout: 60000 }).catch(() => {}); await espera(4000)
    await p.evaluate(() => { window.T = 0; Object.defineProperty(window.jogo.tempo, 'value', { get: () => window.T, set() {} }) })
    const tirar = async (t, sem) => { await p.evaluate(([t, sem]) => { window.T = t; window.jogo.sombraDeNuvem.visible = !sem }, [t, sem]); await espera(350); return (await p.screenshot()).toString('base64') }
    // Which points got darker with the shadow on, which lighter, and whether the bare paper around the village moved.
    const olhar = (a, b) => p.evaluate(async (fs) => {
      const d = []
      for (const f of fs) { const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 320; c.height = 200; g.drawImage(i, 0, 0, 320, 200); d.push(g.getImageData(0, 0, 320, 200).data) }
      const [S, C] = d, m = []; let claros = 0, papel = 0
      for (let k = 0; k < S.length; k += 4) { const q = S[k] + S[k + 1] + S[k + 2] - C[k] - C[k + 1] - C[k + 2]; m.push(q > 24 ? 1 : 0); if (q < -24) claros++; const x = (k / 4) % 320, y = Math.floor(k / 1280); if ((x < 30 || x >= 290) && y >= 150 && Math.abs(q) > 6) papel++ }
      return { m, escuro: (100 * m.reduce((x, v) => x + v, 0)) / m.length, claro: (100 * claros) / m.length, papel: (100 * papel) / 3000 }
    }, [a, b])
    const vistas = []
    for (const t of [0, 8, 16, 24, 32, 40]) vistas.push(await olhar(await tirar(t, true), await tirar(t, false)))
    const maior = Math.max(...vistas.map((v) => v.escuro)), outro = vistas.reduce((n, v, i) => Math.max(n, i ? (100 * v.m.filter((x, k) => x !== vistas[i - 1].m[k]).length) / v.m.length : 0), 0)
    conferir('a sombra de uma nuvem passa pela vila', 'em algum momento escurece 2% da imagem ou mais', `${vistas.map((v) => v.escuro.toFixed(1)).join(' ')}%`, maior >= 2)
    conferir('a sombra anda com o vento', 'muda de lugar entre um momento e outro', `${outro.toFixed(1)}% da imagem`, outro >= 1)
    conferir('nada fica mais claro por causa dela', 'menos de 0,3% da imagem', `${Math.max(...vistas.map((v) => v.claro)).toFixed(2)}%`, vistas.every((v) => v.claro < 0.3))
    // Drawn all the way out, the two lower corners of the screen are bare paper.
    await p.mouse.move(640, 400); for (let k = 0; k < 8; k++) { await p.mouse.wheel(0, 100); await espera(60) } await espera(2500)
    const longe = []
    for (const t of [0, 16, 32]) longe.push(await olhar(await tirar(t, true), await tirar(t, false)))
    await p.screenshot({ path: raiz + 'fotos/construtor-nuvem.png' })
    conferir('o fundo liso em volta não muda', 'menos de 1% dos cantos', `${Math.max(...longe.map((v) => v.papel)).toFixed(2)}%`, longe.every((v) => v.papel < 1))
    const e = erros.filter((x) => !/debug_renderer|GPU stall|GL Driver Message/.test(x)); conferir('sem erros no console', 0, e.length, !e.length)
    await ctx.close(); console.log([...linhas, ...e.slice(0, 3)].join('\n'))
  },
}
const quais = process.argv.slice(2).length ? process.argv.slice(2) : ['uso', 'passeio', 'telefone', 'deitado', 'faixa', 'longe', 'sozinho', 'chao', 'agua', 'nuvens', 'construtor', 'obra', 'semGuardar']
const rodar = (q) => CENAS[q]().catch((e) => { falhas++; console.log([...(feitas[q] ?? []), `FALHA ${q} parou: ${e.message.slice(0, 400)}`].join('\n')) })
// The others run together; the one that times frames waits for them and has the card to itself.
await Promise.all(quais.filter((q) => q !== 'desempenho').map(rodar))
if (quais.includes('desempenho')) await rodar('desempenho')
await navegador.close()
console.log(falhas ? `${falhas} falhas` : 'tudo certo')
process.exit(falhas ? 1 : 0)
