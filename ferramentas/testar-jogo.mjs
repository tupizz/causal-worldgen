// Plays the page with keyboard, mouse and touch, and prints expected vs. actual for each step.
// Simulated: `jogo.avancar` runs the same rules faster than the clock to reach late moments of the game.
import { mkdirSync } from 'node:fs'
import { abrir, raiz } from './navegador.mjs'
import { testarToque, fluidezNoCelular } from './testar-toque.mjs'
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador, novaPagina } = await abrir({ largura: 1440, altura: 900, escala: 2, arquivo: 'construtor.html' })
let falhas = 0
const conferir = (o, esperado, obtido, ok = esperado === obtido) => { if (!ok) falhas++; console.log(ok ? 'ok   ' : 'FALHA', o, '| esperado:', esperado, '| obtido:', obtido) }
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const ler = (p) => p.evaluate(() => { const s = jogo.estado.sim; return { x: s.voce.x, z: s.voce.z, postas: s.colocadas, total: s.total, moedas: s.moedas, gente: s.bonecos.length, contratados: s.contratados(), pronta: s.pronta, tela: { moedas: moedas.textContent, equipe: equipe.textContent, ajuda: ajuda.textContent, ajudaOff: ajuda.disabled, contratarOff: contratar.disabled, fim: !fim.hidden && fim.innerText, nome: document.querySelector('#vila b').textContent } } })
const limpos = (p, onde) => { const e = p.erros.filter((x) => !x.includes('debug_renderer')); conferir(`sem erros no console (${onde})`, 0, e.length); if (e.length) console.log(e.slice(0, 4)) }
// Clicks on the nearest open site, again and again, like somebody in a hurry.
const jogarAte = (p, seg, ajudar) => p.evaluate(([seg, ajudar]) => {
  for (let t = 0; t < seg && !jogo.estado.sim.pronta; t += 0.5) {
    jogo.robo(ajudar)
    jogo.avancar(0.5)
  }
}, [seg, ajudar])

const uso = async () => {
  const p = await novaPagina('vila=1')
  const a = await ler(p)
  await p.keyboard.down('d'); await espera(900); await p.keyboard.up('d')
  const b = await ler(p)
  const tela = await p.evaluate(([a, b]) => { const f = ([x, z]) => { const v = jogo.estado.foco.clone().set(x, 0, z).project(jogo.camera); return [v.x, v.y] }; const p = f(a), q = f(b); return [q[0] - p[0], q[1] - p[1]] }, [[a.x, a.z], [b.x, b.z]])
  conferir('tecla D anda para a direita da tela', 'x > 0', tela.map((v) => v.toFixed(2)).join(), tela[0] > 0.05 && tela[0] > Math.abs(tela[1]))
  conferir('andar faz surgir calçada, plantas e obra', '> antes', `${a.postas} -> ${b.postas}`, b.postas > a.postas + 10)
  conferir('a dica some depois de andar', true, await espera(400).then(() => p.evaluate(() => dica.hidden)))
  await p.mouse.click(500, 640); await espera(1600)
  const c = await ler(p)
  conferir('clicar no chão leva até lá', 'andou', Math.hypot(c.x - b.x, c.z - b.z).toFixed(1), Math.hypot(c.x - b.x, c.z - b.z) > 1.5)
  await p.keyboard.press('f'); await espera(250)
  const d = await ler(p)
  conferir('F chama vizinhos e o botão conta o tempo', '3 a mais, "Ajudando"', `${d.gente - c.gente} a mais, "${d.tela.ajuda}"`, d.gente - c.gente === 3 && d.tela.ajuda.startsWith('Ajudando') && d.tela.ajudaOff)
  await jogarAte(p, 30, false); await espera(150)
  const e = await ler(p)
  conferir('terminar obras rende moedas', '>= 25', e.moedas, e.moedas >= 25)
  conferir('placar mostra os números do jogo', `${e.moedas} e ${e.gente}`, `${e.tela.moedas} e ${e.tela.equipe}`, e.tela.moedas === String(e.moedas) && e.tela.equipe === String(e.gente))
  await p.click('#contratar'); await espera(100)
  const f = await ler(p)
  conferir('Contratar gasta 25 e traz um construtor', '1 contratado, moedas - 25', `${f.contratados} contratado, ${f.moedas - e.moedas}`, f.contratados === 1 && f.moedas - e.moedas >= -25 && f.moedas < e.moedas)
  await p.screenshot({ path: raiz + 'fotos/construtor-jogando.png' })
  const g0 = await p.evaluate(() => jogo.estado.vistaAlvo); await p.mouse.wheel(0, 400); await espera(300)
  conferir('roda do mouse afasta', `> ${g0}`, (await p.evaluate(() => jogo.estado.vistaAlvo)).toFixed(1), (await p.evaluate(() => jogo.estado.vistaAlvo)) > g0)
  await p.keyboard.press('e'); await espera(900)
  conferir('E gira a câmera um quarto de volta', '1.57', (await p.evaluate(() => jogo.estado.giro - Math.PI / 4)).toFixed(2))
  limpos(p, 'uso')
}
const ateOFim = async () => {
  const p = await novaPagina('vila=2')
  await jogarAte(p, 400, true)
  await espera(5200)
  const a = await ler(p)
  conferir('a vila fica pronta', `${a.total} peças`, `${a.postas} peças`, a.pronta && a.postas === a.total)
  conferir('tela final com nome, tempo e equipe', 'nome, min, contratados', JSON.stringify(a.tela.fim), !!a.tela.fim && a.tela.fim.includes(a.tela.nome) && /min/.test(a.tela.fim) && /contratados/.test(a.tela.fim))
  await p.screenshot({ path: raiz + 'fotos/construtor-fim.png' })
  await p.click('#proxima'); await espera(400)
  const b = await ler(p)
  conferir('outra vila mantém a equipe e as moedas', `${a.contratados} e ${a.moedas}`, `${b.contratados} e ${b.moedas}`, b.contratados === a.contratados && b.moedas >= a.moedas && b.postas < b.total / 2)
  await jogarAte(p, 20, false); await espera(200)
  limpos(p, 'até o fim')
}
const memoria = async () => {
  const p = await novaPagina('captura')
  const m = await p.evaluate(() => { const r = []; for (const s of [1, 2, 1, 3, 1]) { jogo.comecar(jogo.vilaAleatoria(s)); jogo.avancar(1); jogo.desenhar(1 / 30); const i = jogo.renderer.info.memory; if (s === 1) r.push(`${i.geometries}/${i.textures}`) } return r })
  conferir('voltar à mesma vila não acumula memória', 'mesmas malhas/texturas', m.join(' '), new Set(m).size === 1)
}
// Starting over gives bare ground: nothing of the houses that stood there before may be left on it.
const recomeco = async () => {
  const p = await novaPagina('captura&vila=1')
  const r = await p.evaluate(() => {
    jogo.sombraDeNuvem.visible = false
    const tela = document.createElement('canvas'), pena = tela.getContext('2d', { willReadFrequently: true }), receita = jogo.estado.vila.receita
    const chao = () => {
      jogo.andar(1 / 30); jogo.desenhar(1 / 30)
      const c = jogo.renderer.domElement; tela.width = c.width; tela.height = c.height; pena.drawImage(c, 0, 0)
      const cores = {}
      for (const o of jogo.estado.sim.obras.values()) {
        const v = jogo.estado.foco.clone().set(o.lote.x, 0, o.lote.z).project(jogo.camera)
        if (Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9) cores[o.id] = [...pena.getImageData(((v.x + 1) / 2) * c.width - 4, ((1 - v.y) / 2) * c.height - 4, 8, 8).data].reduce((a, b) => a + b, 0) / 256
      }
      return cores
    }
    // The village the page opened with, not one started over: that is the one whose marks stayed.
    const antes = chao()
    for (let t = 0; t < 120 && !jogo.estado.sim.pronta; t += 0.5) { jogo.robo(true); jogo.avancar(0.5) }
    jogo.desenhar(1 / 30)
    const erguidas = [...jogo.estado.sim.obras.values()].filter((o) => o.pronta && o.id in antes).map((o) => o.id)
    jogo.comecar(receita)
    const depois = chao()
    return { erguidas: erguidas.length, pior: Math.max(...erguidas.map((id) => Math.abs(depois[id] - antes[id]))) }
  })
  conferir('recomeçar limpa o chão das casas de antes', '3 obras ou mais à vista, cor igual (até 2 de 255)', `${r.erguidas} obras, ${r.pior.toFixed(1)}`, r.erguidas >= 3 && r.pior <= 2)
}
// `uso` runs only the steps, `toque` only the phone scenarios, `fluidez` only the frame rate, so suites can share the machine without spoiling the measurement.
const parte = process.argv[2]
if (!parte || parte === 'uso') await Promise.all([uso(), ateOFim(), memoria(), recomeco()])
if (parte !== 'fluidez') await testarToque(navegador, conferir, limpos)
if (parte === 'uso' || parte === 'toque') { await navegador.close(); process.exit(falhas ? 1 : 0) }
for (const c of navegador.contexts()) await c.close()
// Alone, with a crowd and most of the village up.
const p = await novaPagina('vila=1')
await jogarAte(p, 100, true)
const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const passo = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(passo) : ok(Math.round(n / ((performance.now() - t0) / 1000))) }; requestAnimationFrame(passo) }))
conferir('fluidez em 2880x1800 com a vila cheia', '>= 50 fps', `${fps} (${(await ler(p)).gente} bonecos)`, fps >= 50)
for (const c of navegador.contexts()) await c.close()
await fluidezNoCelular(navegador, conferir)
await navegador.close()
process.exitCode = falhas ? 1 : 0
