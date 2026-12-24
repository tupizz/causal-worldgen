// Uses the endless world the way a person does and prints expected vs. actual for each step.
//   node ferramentas/testar-mundo.mjs [obra] [semGuardar] [uso] [passeio] [telefone] [deitado] [faixa] [longe] [sozinho] [chao] [fluidez] [desempenho]
import { mkdirSync } from 'node:fs'
import { abrir, raiz } from './navegador.mjs'
import { CENAS as VISTAS, abrirMedida, quantil } from './medidor.mjs'
import { ORCAMENTO, TETO_GPU } from './orcamento.mjs'
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador } = await abrir({ arquivo: 'mundo.html' })
let falhas = 0
const feitas = {}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
async function abrirPagina(quem, busca = '', opcoes = {}) {
  const linhas = (feitas[quem] = []), ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes }), p = await ctx.newPage(), erros = []
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text())); p.on('pageerror', (e) => erros.push(String(e)))
  const pronta = () => p.waitForFunction(() => window.mundo?.cheio(), null, { timeout: 60000 }), t0 = Date.now()
  await p.goto(`file://${raiz}mundo.html${busca}`); await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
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
    const gente = await p.waitForFunction(() => { const f = [Math.sin(mundo.vista.giro), Math.cos(mundo.vista.giro)], b = mundo.gente().find((g) => g.andando && ![...mundo.obras.values()].some((o) => { const x = o.x - g.x, z = o.z - g.z, frente = x * f[0] + z * f[1]; return frente > -1 && frente < 16 && Math.abs(x * f[1] - z * f[0]) < o.raio })); return b && [b.x, b.y + 0.8, b.z, b.faz] }, null, { timeout: 40000 }).then((h) => h.jsonValue())
    const [gx, gy] = await naTela(p, ...gente.slice(0, 3)); await p.mouse.click(gx, gy); await espera(500)
    const g = (await ler()).cartao
    conferir('tocar num morador diz o que ele faz agora e por quê', 'nome e uma frase', JSON.stringify(g), !!g && g.length === 2 && g[1].split(' ').length > 2)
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
    const { p, conferir, ler, pronta, parada, fim } = await abrirPagina('obra', '#m=1')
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
      await p.evaluate((t) => mundo.relogio.por(t), e.t0 + (e.t1 - e.t0) * 0.7); await espera(1200)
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
    conferir('a casa pronta entra para a vila, com morador e por quê', 'Obra terminada e motivos', JSON.stringify(pronto), !!pronto?.some((t) => t.startsWith('Obra terminada')) && pronto.length > 3)
    await p.keyboard.press('Escape')
    // Nobody inside anybody.
    let colados = 0, olhados = 0
    for (let q = 0; q < 8; q++) { await p.evaluate((t) => mundo.relogio.por(t), 260 + q * 97); await p.evaluate(([x, z]) => mundo.ver(x - 10, z - 10, 30), [o.x, o.z]); await espera(900); const r = await p.evaluate(() => { const g = mundo.gente(); let n = 0; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (Math.abs(g[i].y - g[j].y) < 0.6 && Math.hypot(g[i].x - g[j].x, g[i].z - g[j].z) < 0.25) n++; return [n, g.length] }); colados += r[0]; olhados += r[1] }
    conferir('duas pessoas não ocupam o mesmo lugar', 'quase nunca (até 2%)', `${colados} pares colados em ${olhados} pessoas vistas`, olhados > 40 && colados <= olhados * 0.02)
    // Away and back, then a reload: the work goes on from where the clock is.
    await p.evaluate((t) => mundo.relogio.por(t), 420); await espera(800); const meio = await pecas()
    await p.evaluate(([x, z]) => mundo.ver(x + 700, z + 500, 40), [o.x, o.z]); await espera(2500); await pronta(); await p.evaluate(([x, z]) => mundo.ver(x, z, 12), [o.x, o.z]); await espera(2000)
    const volta = await pecas(), relogio = await p.evaluate(() => mundo.relogio.agora)
    conferir('sair de perto e voltar não recomeça a obra', `pelo menos ${meio.dePe} peças`, `${volta.dePe} peças, relógio ${relogio.toFixed(0)} s`, volta.dePe >= meio.dePe && relogio > 424)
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
    conferir('outro mundo começa a própria obra do começo', 'menos de 260 s', `${outroMundo.toFixed(0)} s`, outroMundo < 260)
    await fim()
  },
  // Some viewers refuse storage: the page has to live without it.
  async semGuardar() {
    const { p, conferir, fim } = await abrirPagina('semGuardar', '#m=1')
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
      const t = await m.medir({ quadros: 90, partes: [] }), gpu = quantil(t.tempos[0].map((x) => x[0]), 0.1)
      conferir(`${VISTAS[cena].nome}, tempo da placa`, `até ${TETO_GPU[cena]} ms`, `${gpu.toFixed(2)} ms`, gpu <= TETO_GPU[cena])
    }
    conferir('sem erros no console', 0, m.erros.length, !m.erros.length)
    await m.fechar(); console.log(linhas.join('\n'))
  },
  async fluidez() {
    const { p, conferir, pronta, fim } = await abrirPagina('fluidez', '#m=2', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
    const medir = (anda) => p.evaluate((anda) => new Promise((r) => { const t = []; let a = performance.now(); const f = (b) => { t.push(b - a); a = b; if (anda) { mundo.alvo.x += 0.25; mundo.alvo.z += 0.12 } t.length < 240 ? requestAnimationFrame(f) : r(t.slice(5).sort((x, y) => x - y)) }; requestAnimationFrame(f) }), anda)
    for (const [nome, alt, anda] of [['parado na vila', 24, false], ['andando', 40, true], ['de longe', 100, true]]) { await p.evaluate((a) => mundo.ver(mundo.alvo.x, mundo.alvo.z, a), alt); await espera(300); await pronta(); await espera(1500); const t = await medir(anda), meio = t[t.length >> 1], ruim = t[Math.floor(t.length * 0.95)]; conferir(nome, 'quadro comum em até 20 ms', `${meio.toFixed(1)} ms, os 5% piores acima de ${ruim.toFixed(1)} ms, escala ${await p.evaluate(() => mundo.escala)}`, meio <= 20) }
    const gira = medir(false); await espera(400); await p.click('#direita'); const t = await gira, ruim = t[Math.floor(t.length * 0.95)]; conferir('girando de longe', '95% dos quadros em até 34 ms', `${ruim.toFixed(1)} ms`, ruim <= 34)
    await fim()
  },
}
const quais = process.argv.slice(2).length ? process.argv.slice(2) : ['uso', 'passeio', 'telefone', 'deitado', 'faixa', 'longe', 'sozinho', 'chao', 'obra', 'semGuardar']
await Promise.all(quais.map((q) => CENAS[q]().catch((e) => { falhas++; console.log([...(feitas[q] ?? []), `FALHA ${q} parou: ${e.message.slice(0, 400)}`].join('\n')) })))
await navegador.close()
console.log(falhas ? `${falhas} falhas` : 'tudo certo')
process.exit(falhas ? 1 : 0)
