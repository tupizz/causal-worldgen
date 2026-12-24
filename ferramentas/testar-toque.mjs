// Plays the game with real touch events (several fingers, drags, cancels) on phone and tablet sizes.
// The scenarios come from FALHAS-TOQUE.md. `PAGINA=/path/old.html` measures another build with the same steps.
// Simulated: `jogo.avancar`/`jogo.andar` run the rules faster than the clock, and the sizes stand in for real devices.
import { writeFileSync } from 'node:fs'
import { raiz } from './navegador.mjs'

export const TAMANHOS = [[360, 640], [390, 664], [430, 780], [844, 340], [820, 1180]]
const arquivo = process.env.PAGINA ?? raiz + 'construtor.html'
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export async function testarToque(navegador, conferir, limpos) {
  const medidas = { pagina: arquivo.split('/').at(-1), enganos: 0, amostras: 0, coberto: 0, obraCoberta: 0, primeiraObra: null, menorAlvo: 999, menorVao: 999 }

  async function aparelho([w, h], busca = 'vila=1', { antes, endereco } = {}) {
    const c = await navegador.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    if (antes) await c.addInitScript(antes)
    const p = await c.newPage(), erros = (p.erros = [])
    p.on('pageerror', (e) => erros.push(String(e)))
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text()))
    await p.goto(endereco ?? `file://${encodeURI(arquivo)}?${busca}`)
    await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
    const cdp = await c.newCDPSession(p), dedos = new Map()
    const manda = async (type, pontos) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([id, [x, y]]) => ({ id, x, y })) }); await quadros(p, 2) }
    p.toque = {
      baixo: (id, x, y) => { dedos.set(id, [x, y]); return manda('touchStart', [...dedos]) },
      mexe: (id, x, y) => { dedos.set(id, [x, y]); return manda('touchMove', [...dedos]) },
      async arrasta(id, x, y, n = 6) { const [a, b] = dedos.get(id); for (let i = 1; i <= n; i++) await this.mexe(id, a + ((x - a) * i) / n, b + ((y - b) * i) / n) },
      solta: (id) => { const de = dedos.get(id); dedos.delete(id); return manda('touchEnd', [[id, de]]) },
      cancela: async () => { if (!dedos.size) return; dedos.clear(); await manda('touchCancel', []) },
      // A tap lasts what a finger takes, not what the page takes to draw: waiting for frames held it for seconds on a busy machine.
      async toca(x, y, { id = 9, treme = [0, 0] } = {}) {
        const envia = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q }), idas = [envia('touchStart', [...dedos, [id, [x, y]]].map(([id, [x, y]]) => ({ id, x, y })))]
        await espera(45)
        if (treme[0] || treme[1]) idas.push(envia('touchMove', [...dedos, [id, [x + treme[0], y + treme[1]]]].map(([id, [x, y]]) => ({ id, x, y }))))
        await espera(45)
        idas.push(envia('touchEnd', [{ id, x: x + treme[0], y: y + treme[1] }])); await Promise.all(idas); await quadros(p, 2)
      },
    }
    await quadros(p, 3)
    return p
  }
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))
  const quadros = (p, n) => p.evaluate((n) => new Promise((ok) => { const f = () => (n-- ? requestAnimationFrame(f) : ok()); f() }), n)
  // Waits for game time, not wall time: a loaded machine draws fewer frames.
  const passar = (p, seg) => p.evaluate(() => jogo.tempo.value).then((t) => p.waitForFunction((t) => jogo.tempo.value >= t, t + seg, { timeout: 90000 }))
  const ler = (p) => p.evaluate(() => { const s = jogo.estado.sim; return { x: s.voce.x, z: s.voce.z, moedas: s.moedas, postas: s.colocadas, contratados: s.contratados(), gente: s.bonecos.length, nome: document.querySelector('#vila b').textContent, semente: jogo.estado.vila.receita.semente, vista: jogo.estado.vistaAlvo, andando: s.voce.andando, obra: s.obraPerto?.nome ?? null } })
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  // Where a ground point shows on screen, and the other way round for the builder's box.
  const tela = (p, x, y, z) => p.evaluate(([x, y, z]) => { const v = jogo.estado.foco.clone().set(x, y, z).project(jogo.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] }, [x, y, z])
  const noTela = (p) => p.evaluate(() => { const v = jogo.estado.sim.voce, q = jogo.estado.foco.clone().set(v.x, jogo.estado.sim.mapa.altura(v.x, v.z) + 0.6, v.z).project(jogo.camera); return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight] })
  // Is the builder, or the site he works on, under a panel or a button?
  const coberto = (p) => p.evaluate(() => {
    const s = jogo.estado.sim, v = s.voce, a = s.mapa.altura(v.x, v.z)
    const ponto = (x, y, z) => { const q = jogo.estado.foco.clone().set(x, y, z).project(jogo.camera); return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight] }
    const pe = ponto(v.x, a, v.z), topo = ponto(v.x, a + 1.15, v.z), meia = Math.max(7, (pe[1] - topo[1]) * 0.35)
    const eu = { left: pe[0] - meia, right: pe[0] + meia, top: topo[1], bottom: pe[1] }
    const paineis = [...document.querySelectorAll('button, .placa')].filter((e) => !e.closest('#dica')).map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.3)
    const cruza = (r, q) => r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom
    const quem = paineis.filter(([, r]) => cruza(r, eu)).map(([e]) => e.id || e.className)
    const o = s.obraPerto, c = o && ponto(o.lote.x, 0.8, o.lote.z)
    return { quem, fora: eu.left < 0 || eu.right > innerWidth || eu.top < 0 || eu.bottom > innerHeight, obra: !!c && paineis.some(([, r]) => c[0] > r.left && c[0] < r.right && c[1] > r.top && c[1] < r.bottom) }
  })
  const amostrar = async (p, lista) => { const c = await coberto(p); medidas.amostras++; if (c.quem.length || c.fora) { medidas.coberto++; lista?.push(c.quem.join() || 'fora da tela') } if (c.obra) medidas.obraCoberta++ }
  const alvos = (p) => p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => [e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width)
    let vao = 999
    b.forEach(([, a], i) => b.forEach(([, c], k) => { if (k > i) vao = Math.min(vao, Math.max(c.left - a.right, a.left - c.right, c.top - a.bottom, a.top - c.bottom)) }))
    const paineis = [...document.querySelectorAll('button, .placa')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.3).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width)
    const sobre = paineis.filter(([a, r], i) => paineis.some(([c, q], k) => k > i && !a.contains(c) && !c.contains(a) && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom)).map(([e]) => e.id || e.className)
    return { menor: Math.min(...b.map(([, r]) => Math.min(r.width, r.height))), nomes: b.map(([i]) => i), vao, sobre, fora: paineis.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight).map(([e]) => e.id || e.className) }
  })

  async function tamanho(t) {
    const nome = t.join('x'), p = await aparelho(t), [w, h] = t
    // A free spot for the thumb on each side, low on the screen and away from the buttons.
    const esq = [w * 0.22, h * 0.68], dir = [w * 0.78, h * 0.68]
    await passar(p, 0.5)
    await p.screenshot({ path: `${raiz}fotos/toque-${nome}-inicio.png` })
    conferir(`${nome} começo: sem texto de ajuda`, '', await p.evaluate(() => (dica.checkVisibility() ? dica.innerText.trim() : '')))

    const botoes = await alvos(p)
    medidas.menorAlvo = Math.min(medidas.menorAlvo, botoes.menor); medidas.menorVao = Math.min(medidas.menorVao, botoes.vao)
    conferir(`${nome} alvos de 48 px ou mais`, '>= 48', Math.floor(botoes.menor), botoes.menor >= 47.5)
    conferir(`${nome} folga entre alvos`, '>= 8 px', Math.floor(botoes.vao), botoes.vao >= 7.5)
    conferir(`${nome} nada se cobre nem passa da borda`, '', [...botoes.sobre, ...botoes.fora].join())

    for (const [lado, ini] of [['canhoto', esq], ['destro', dir]]) {
      const a = await ler(p), ea = await noTela(p)
      // Push towards the middle of the screen, a comfortable 50 px.
      const sentido = lado === 'canhoto' ? 1 : -1
      await p.toque.baixo(1, ...ini); await p.toque.arrasta(1, ini[0] + 55 * sentido, ini[1])
      await passar(p, 0.7)
      const b = await ler(p)
      const foi = await tela(p, b.x, 0, b.z), era = await tela(p, a.x, 0, a.z)
      conferir(`${nome} ${lado}: arrastar o polegar leva o boneco para o lado arrastado`, 'andou', dist(a, b).toFixed(1), dist(a, b) > 0.8 && (foi[0] - era[0]) * sentido > Math.abs(foi[1] - era[1]))
      await amostrar(p)
      await p.toque.solta(1); await passar(p, 0.5)
      const c = await ler(p)
      await passar(p, 0.6)
      const d = await ler(p), solto = dist(c, d)
      if (solto > 0.15) medidas.enganos++
      conferir(`${nome} ${lado}: soltar o polegar para o boneco`, '< 0.1', solto.toFixed(2), solto < 0.1)
      void ea
    }

    // Pinch: two fingers, then one of them stays and wanders.
    const antes = await ler(p)
    await p.toque.baixo(1, w * 0.4, h * 0.55); await p.toque.baixo(2, w * 0.6, h * 0.55)
    await p.toque.arrasta(1, w * 0.25, h * 0.5, 4); await p.toque.arrasta(2, w * 0.75, h * 0.6, 4)
    const meio = await ler(p)
    await p.toque.solta(2); await p.toque.arrasta(1, w * 0.45, h * 0.4, 4); await passar(p, 0.5); await p.toque.solta(1); await passar(p, 0.5)
    const depois = await ler(p)
    if (dist(antes, depois) > 0.15) medidas.enganos++
    conferir(`${nome} pinça aproxima`, `< ${antes.vista.toFixed(1)}`, meio.vista.toFixed(1), meio.vista < antes.vista - 1)
    conferir(`${nome} pinça (e o dedo que sobra) não vira passo`, '< 0.15', dist(antes, depois).toFixed(2), dist(antes, depois) < 0.15)
    await p.evaluate((v) => (jogo.estado.zoom !== undefined ? (jogo.estado.zoom = 1, dispatchEvent(new Event('resize'))) : (jogo.estado.vistaAlvo = v)), antes.vista)

    // The finger leaves the screen; the touch is cancelled; the app goes to the background.
    for (const [o, fim] of [
      ['dedo sai da tela', async () => { await p.toque.arrasta(1, w + 80, h * 0.68, 4); await p.toque.solta(1) }],
      ['toque cancelado', () => p.toque.cancela()],
      ['troca de aplicativo', () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('blur')) })],
      ['girar o aparelho', async () => { await p.setViewportSize({ width: h, height: w }); await quadros(p, 3) }],
    ]) {
      await p.toque.baixo(1, ...esq); await p.toque.arrasta(1, esq[0] + 55, esq[1], 3); await passar(p, 0.3)
      await fim(); await passar(p, 0.4)
      const a = await ler(p)
      await passar(p, 0.7)
      const b = await ler(p)
      if (dist(a, b) > 0.15) medidas.enganos++
      conferir(`${nome} ${o}: o boneco não fica andando sozinho`, '< 0.15', dist(a, b).toFixed(2), dist(a, b) < 0.15)
      await p.toque.cancela()
      await p.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')) })
      await p.setViewportSize({ width: w, height: h }); await quadros(p, 3)
    }

    // Taps: a shaky one counts, one on a panel does not, one on the ground walks there.
    let a = await ler(p)
    const painel = await p.evaluate(() => { const r = conta.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
    await p.toque.toca(...painel); await passar(p, 0.5)
    let b = await ler(p)
    if (dist(a, b) > 0.15) medidas.enganos++
    conferir(`${nome} tocar em cima de um painel não anda`, '< 0.15', dist(a, b).toFixed(2), dist(a, b) < 0.15)
    await passar(p, 1.5)
    // A spot of open ground a few steps away, clear of every lot, where a finger can reach it.
    const chao = await p.evaluate(() => {
      const s = jogo.estado.sim, v = s.voce
      for (const d of [2.5, 3.2, 2, 1.6, 4, 5]) for (let k = 0; k < 48; k++) {
        const x = v.x + Math.cos(k) * d, z = v.z + Math.sin(k) * d, q = jogo.estado.foco.clone().set(x, 0, z).project(jogo.camera), tx = ((q.x + 1) / 2) * innerWidth, ty = ((1 - q.y) / 2) * innerHeight
        // Nothing on the line of sight either: a building there would be what the finger points at.
        // An untouched lot is flat; one with work on it may stand several metres in front of the spot.
        const vista = (o) => Array.from({ length: o.feito ? 12 : 2 }, (_, h) => s.mapa.distancia(o.lote, x + Math.sin(jogo.estado.giro) * h, z + Math.cos(jogo.estado.giro) * h)).every((e) => e > 0.3)
        if (s.mapa.livre(x, z) && [...s.obras.values()].every(vista) && tx > 20 && tx < innerWidth - 20 && document.elementFromPoint(tx, ty)?.id === 'cena') return { x, z, tx, ty }
      }
    })
    conferir(`${nome} há chão livre para tocar`, true, !!chao)
    await p.toque.toca(chao.tx, chao.ty, { treme: [4, 3] }); await passar(p, 2.5)
    b = await ler(p)
    conferir(`${nome} toque trêmulo num lugar anda até lá`, '< 0.8 do lugar', dist(b, chao).toFixed(1), dist(b, chao) < 0.8)

    // Play on by tapping, and look at what covers the builder and the site.
    const cobriu = []
    await jogarTocando(p, 45, { medir: () => amostrar(p, cobriu) })
    conferir(`${nome} construtor nunca fica coberto`, '0', `${cobriu.length} ${[...new Set(cobriu)].join(' ')}`, !cobriu.length)
    await p.screenshot({ path: `${raiz}fotos/toque-${nome}-jogando.png` })
    const depoisDeJogar = await alvos(p)
    medidas.menorAlvo = Math.min(medidas.menorAlvo, depoisDeJogar.menor); medidas.menorVao = Math.min(medidas.menorVao, depoisDeJogar.vao)
    conferir(`${nome} jogando: alvos >= 48, sem sobreposição`, '>= 48 e nada', `${Math.floor(depoisDeJogar.menor)} ${[...depoisDeJogar.sobre, ...depoisDeJogar.fora]}`, depoisDeJogar.menor >= 47.5 && !depoisDeJogar.sobre.length && !depoisDeJogar.fora.length)
    limpos(p, `toque ${nome}`)
    await p.context().close()
  }

  // One person with a thumb: taps the next site (or towards it), taps the buttons when they light up.
  async function jogarTocando(p, seg, { medir, ateAcabar } = {}) {
    let toques = 0
    for (let t = 0; t < seg; t += 1.5) {
      const d = await p.evaluate(() => {
        const s = jogo.estado.sim, v = s.voce
        if (s.pronta) return { fim: true }
        const liga = ['contratar', 'ajuda'].map((i) => document.getElementById(i)).find((e) => !e.disabled && e.checkVisibility() && (e.id === 'contratar' || s.obraPerto))
        if (liga) { const r = liga.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
        if (s.obraPerto || v.caminho.length) return {}
        const casa = s.mapa.areaDe(v.x, v.z)
        const o = [...s.obras.values()].filter((o) => !o.pronta && s.mapa.postos(o.lote, casa).length).sort((a, b) => s.mapa.distancia(a.lote, v.x, v.z) - s.mapa.distancia(b.lote, v.x, v.z))[0]
        if (!o) return {}
        const q = jogo.estado.foco.clone().set(o.lote.x, 0, o.lote.z).project(jogo.camera)
        const alvo = [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight], meio = [innerWidth / 2, innerHeight / 2]
        // Off screen or under a panel: tap on open ground in that direction.
        for (let k = 1; k > 0.15; k -= 0.07) {
          const x = meio[0] + (alvo[0] - meio[0]) * k, y = meio[1] + (alvo[1] - meio[1]) * k
          if (x > 8 && x < innerWidth - 8 && y > 8 && y < innerHeight - 8 && document.elementFromPoint(x, y)?.id === 'cena') return { x, y }
        }
        return {}
      })
      if (d.fim) break
      if (d.x !== undefined) { await p.toque.toca(d.x, d.y); toques++ }
      await p.evaluate(() => { for (let i = 0; i < 45; i++) jogo.andar(1 / 30) })
      await quadros(p, 2)
      if (medir) await medir()
      if (medidas.primeiraObra === null) {
        const q = await p.evaluate(() => ([...jogo.estado.sim.obras.values()].some((o) => o.pronta && o.fila.length > 100) ? jogo.tempo.value : null))
        if (q !== null) medidas.primeiraObra = Math.round(q)
      }
    }
    return toques
  }

  for (const t of TAMANHOS) await tamanho(t)

  // A second finger uses a button while the thumb keeps walking.
  {
    const p = await aparelho([390, 664])
    await p.toque.baixo(1, 80, 450); await p.toque.arrasta(1, 135, 450, 3); await passar(p, 0.6)
    const b = await p.evaluate(() => { const r = ajuda.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
    const a = await ler(p)
    await p.toque.baixo(2, ...b); await p.toque.solta(2); await passar(p, 0.5)
    const c = await ler(p)
    conferir('segundo dedo pede ajuda sem parar quem anda', 'vizinhos e passos', `${c.gente - a.gente} a mais, andou ${dist(a, c).toFixed(1)}`, c.gente > a.gente && dist(a, c) > 0.3)
    await p.toque.cancela()
    await p.context().close()
  }
  // The next site is off screen: something on screen says where, and a tap on it goes there.
  {
    const p = await aparelho([390, 664])
    const tem = await p.evaluate(() => !!document.getElementById('rumo') && rumo.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    conferir('longe das obras há um marcador da próxima', true, tem)
    if (tem) {
      await p.tap('#rumo'); await p.evaluate(() => { for (let i = 0; i < 30 * 12; i++) jogo.andar(1 / 30) })
      const a = await ler(p)
      conferir('tocar no marcador leva até a obra', 'numa obra ou obra pronta', a.obra ?? `${a.postas} peças`, !!a.obra || a.postas > 80)
    }
    await p.context().close()
  }
  // The marker floats over the village, so gestures that start on it are still gestures.
  {
    const p = await aparelho([430, 780])
    await passar(p, 1)
      // It floats over the village, so gestures that start on it are still gestures.
      const meio = () => p.evaluate(() => { const r = rumo.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
      const antes = await ler(p)
      let [x, y] = await meio()
      await p.toque.baixo(1, 80, 500); await p.toque.baixo(2, x, y)
      await p.toque.arrasta(1, 30, 520, 4); await p.toque.arrasta(2, x + 60, y - 20, 4)
      await p.toque.solta(2); await p.toque.solta(1); await passar(p, 0.8)
      const depois = await ler(p)
      if (dist(antes, depois) > 0.15) medidas.enganos++
      conferir('pinça com um dedo no marcador aproxima e não anda', 'vista menor, < 0.15', `${antes.vista.toFixed(1)} -> ${depois.vista.toFixed(1)}, ${dist(antes, depois).toFixed(2)}`, depois.vista < antes.vista - 1 && dist(antes, depois) < 0.15)
      ;[x, y] = await meio()
      await p.toque.baixo(1, x, y); await p.toque.arrasta(1, x - 60, y, 4); await passar(p, 0.6); await p.toque.solta(1); await passar(p, 0.4)
      const solto = await ler(p)
      await passar(p, 0.6)
      conferir('arrasto que começa no marcador é direcional, e soltar para', 'andou e parou', `${dist(depois, solto).toFixed(1)}, ${dist(solto, await ler(p)).toFixed(2)}`, dist(depois, solto) > 0.5 && dist(solto, await ler(p)) < 0.15)
    await p.context().close()
  }
  // "Outra vila" asks first; rotating keeps the game; reloading brings it back.
  {
    const p = await aparelho([390, 664], '')
    await jogarTocando(p, 20)
    const a = await ler(p)
    const abrirMenu = async () => { if (await p.evaluate(() => !!document.getElementById('menu') && !outra.checkVisibility())) await p.tap('#menu') }
    await abrirMenu(); await p.tap('#outra'); await quadros(p, 4)
    const b = await ler(p)
    conferir('um toque em "Outra vila" não apaga a partida', a.nome, b.nome, b.semente === a.semente && b.postas >= a.postas)
    await p.setViewportSize({ width: 664, height: 390 }); await quadros(p, 4)
    await p.setViewportSize({ width: 390, height: 664 }); await quadros(p, 4)
    const c = await ler(p)
    conferir('girar o aparelho mantém a partida', `${b.semente} ${b.postas}`, `${c.semente} ${c.postas}`, c.semente === b.semente && c.postas >= b.postas)
    await p.reload(); await p.waitForSelector('html[data-pronto]', { timeout: 60000 }); await quadros(p, 4)
    const d = await ler(p)
    conferir('recarregar traz a mesma vila, peças, moedas e equipe', `${c.semente} >=${c.postas} ${c.contratados}`, `${d.semente} ${d.postas} ${d.contratados}`, d.semente === c.semente && d.postas >= c.postas * 0.95 && d.contratados === c.contratados)
    await p.screenshot({ path: `${raiz}fotos/toque-retomada.png` })
    await abrirMenu(); await p.tap('#outra'); await espera(700); await p.tap('#outra'); await quadros(p, 4)
    const e = await ler(p)
    conferir('confirmar troca de vila', 'outra, do começo', `${e.semente} ${e.postas}`, e.semente !== d.semente && e.postas < d.postas)
    limpos(p, 'voltar')
    await p.context().close()
  }
  // A call or another app freezes the page for a while: nothing jumps when it comes back.
  {
    const p = await aparelho([390, 664])
    await passar(p, 0.5)
    // No frame for four seconds, then one arrives: what a phone does to a page in the background.
    const salto = await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
      const antes = jogo.tempo.value, t = performance.now()
      while (performance.now() - t < 4000);
      requestAnimationFrame(() => requestAnimationFrame(() => ok(jogo.tempo.value - antes)))
    })))
    conferir('voltar do segundo plano não dá salto no jogo', '< 0.5 s de jogo', salto.toFixed(2), salto < 0.5)
    await p.context().close()
  }
  // A slow phone stalls between the finger going down and coming up: a short tap is still a tap.
  {
    const p = await aparelho([390, 664])
    await passar(p, 0.5)
    const eu = await noTela(p), a = await ler(p)
    await p.toque.baixo(1, eu[0] - 90, eu[1] + 90)
    // The page is busy when the finger lifts, so the event waits its turn.
    await p.evaluate(() => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 900); }, 0))
    await p.toque.solta(1); await passar(p, 1.6)
    const b = await ler(p)
    conferir('toque curto com a página engasgada anda até lá', 'andou', dist(a, b).toFixed(1), dist(a, b) > 0.8)
    await p.context().close()
  }
  // The published viewer refuses storage: the game must live without it.
  {
    const p = await aparelho([390, 664], 'vila=1', { antes: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('recusado', 'SecurityError') } }) })
    await jogarTocando(p, 12)
    await p.evaluate(() => { dispatchEvent(new Event('pagehide')) })
    const a = await ler(p)
    conferir('sem poder guardar, o jogo segue', '> 50 peças', a.postas, a.postas > 50)
    limpos(p, 'sem guardar')
    await p.context().close()
  }
  // Inside a frame with a black bar on top, like the published link.
  {
    const c = await navegador.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })
    const p = await c.newPage(), moldura = raiz + 'fotos/moldura.html'
    writeFileSync(moldura, `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#000"><iframe src="file://${encodeURI(arquivo)}?vila=1" style="position:fixed;left:0;top:56px;width:100%;height:calc(100% - 56px);border:0"></iframe>`)
    await p.goto(`file://${moldura}`); await espera(500)
    const q = p.frames()[1]; await q.waitForSelector('html[data-pronto]', { timeout: 60000 }); await espera(600)
    const fora = await q.evaluate(() => [...document.querySelectorAll('button, .placa')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.bottom > innerHeight || r.right > innerWidth || r.top < 0 || r.left < 0) }).map((e) => e.id))
    conferir('dentro de um quadro: tudo cabe', '', fora.join())
    await p.screenshot({ path: `${raiz}fotos/toque-quadro.png` })
    await c.close()
  }
  // A whole village with touch only.
  {
    const p = await aparelho([390, 664], 'vila=2')
    const toques = await jogarTocando(p, 700)
    await p.evaluate(() => { for (let i = 0; i < 30 * 8; i++) jogo.andar(1 / 30) }); await quadros(p, 5)
    const a = await p.evaluate(() => ({ pronta: jogo.estado.sim.pronta, seg: Math.round(jogo.estado.sim.duracao), contratados: jogo.estado.sim.contratados(), fim: !fim.hidden && fim.innerText, feitas: [...jogo.estado.sim.obras.values()].filter((o) => o.pronta).length, obras: jogo.estado.sim.obras.size }))
    conferir('uma vila inteira só com toque', 'pronta', `${a.pronta ? 'pronta' : `${a.feitas}/${a.obras}`} em ${a.seg} s, ${toques} toques, ${a.contratados} contratados`, a.pronta && !!a.fim)
    medidas.vila = { segundos: a.seg, toques, contratados: a.contratados }
    await p.screenshot({ path: `${raiz}fotos/toque-fim.png` })
    limpos(p, 'vila inteira')
    await p.context().close()
  }
  console.log('medidas', JSON.stringify(medidas))
  return medidas
}

// Frame rate on a phone screen with the processor slowed four times, a stand-in for an ordinary phone.
export async function fluidezNoCelular(navegador, conferir) {
  const c = await navegador.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  const p = await c.newPage()
  await p.goto(`file://${encodeURI(arquivo)}?vila=1`)
  await p.waitForSelector('html[data-pronto]', { timeout: 60000 })
  await p.evaluate(() => { for (let t = 0; t < 80; t += 0.5) { jogo.robo(true); jogo.avancar(0.5) } })
  await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // Frames that reach the screen, counted where the renderer draws them.
  const qps = (andando) => p.evaluate((andando) => new Promise((ok) => {
    const r = jogo.renderer, desenha = r.render.bind(r)
    let n = 0
    r.render = (s, cam) => { desenha(s, cam); if (r.getRenderTarget() === null) n++ }
    const tecla = (t) => andando && dispatchEvent(new KeyboardEvent(t, { key: 'd' })), t0 = performance.now()
    tecla('keydown')
    setTimeout(() => { tecla('keyup'); r.render = desenha; ok(Math.round(n / ((performance.now() - t0) / 1000))) }, 4000)
  }), andando)
  await espera(1500)
  const andando = await qps(true)
  conferir('celular, CPU 4x mais lenta, andando', '>= 30 quadros/s', andando, andando >= 30)
  await p.evaluate(() => { const s = jogo.estado.sim; s.voce.caminho = []; for (const o of s.obras.values()) o.pronta = true })
  await espera(3500)
  const parado = await qps(false)
  conferir('celular parado desenha no máximo 30 vezes por segundo', '<= 31', parado, parado <= 31)
  await c.close()
}
