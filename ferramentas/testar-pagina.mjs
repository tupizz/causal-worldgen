// Uses the page the way a person does and prints expected vs. actual for each step.
import { mkdirSync } from 'node:fs'
import { abrir, raiz } from './navegador.mjs'
mkdirSync(raiz + 'fotos', { recursive: true })
const { navegador, novaPagina } = await abrir({ largura: 1440, altura: 900, escala: 2 })
let falhas = 0
const conferir = (o, esperado, obtido, ok = esperado === obtido) => { if (!ok) falhas++; console.log(ok ? 'ok   ' : 'FALHA', o, '| esperado:', esperado, '| obtido:', obtido) }
const ler = (p) => p.evaluate(() => ({ nome: nome.textContent, contador: contador.textContent, n: ruina.estado.mostradas, total: ruina.estado.torre.pecas.length, q: ruina.estado.quadro, giro: ruina.estado.giro, pausa: pausa.textContent, soma: [...document.querySelectorAll('#pecas li:not([hidden]) b')].reduce((t, b) => t + Number(b.textContent.slice(1)), 0) }))
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

const uso = async () => {
  const p = await novaPagina('')
  await espera(700)
  const a = await ler(p)
  conferir('montando logo ao abrir', '0 < n < total', `${a.n}/${a.total}`, a.n > 0 && a.n < a.total)
  conferir('lista soma o total de peças', a.total, a.soma)
  const pisca = new Set()
  for (let i = 0; i < 25; i++) { for (const t of await p.evaluate(() => [...document.querySelectorAll('.pisca')].map((l) => l.dataset.tipo))) pisca.add(t); await espera(60) }
  conferir('ícones piscam ao montar', '>= 3 tipos', [...pisca].join(), pisca.size >= 3)
  await espera(700)
  const b = await ler(p)
  conferir('torre completa', b.total, b.n)
  await p.click('#pausa')
  const c = await ler(p); await espera(400); const d = await ler(p)
  conferir('pausar congela a montagem', c.q, d.q); conferir('botão vira Continuar', 'Continuar', d.pausa)
  await p.mouse.move(700, 450); await p.mouse.down(); await p.mouse.move(950, 450, { steps: 6 }); await p.mouse.up()
  const e = await ler(p)
  conferir('arrastar gira a torre', 'giro muda', (e.giro - d.giro).toFixed(2), Math.abs(e.giro - d.giro) > 1)
  await p.screenshot({ path: raiz + 'fotos/girada.png' })
  await p.click('#nova'); await espera(300)
  const f = await ler(p)
  conferir('Nova torre gera outra e volta a montar', 'nome novo, montando', `${f.nome} ${f.n}/${f.total}`, f.nome !== e.nome && f.n < f.total && f.pausa === 'Pausar')
  const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const passo = () => { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(passo) : ok(Math.round(n / ((performance.now() - t0) / 1000))) }; requestAnimationFrame(passo) }))
  conferir('fluidez em 2880x1800', '>= 50 fps', fps, fps >= 50)
  conferir('sem erros no console (uso)', 0, p.erros.length); if (p.erros.length) console.log(p.erros.slice(0, 4))
}
const ritmo = async () => {
  const p = await novaPagina('ritmo=original')
  const t0 = Date.now()
  await p.waitForFunction(() => contador.textContent === '2/6'); const t1 = Date.now()
  await p.waitForFunction(() => contador.textContent === '4/6'); const s = (Date.now() - t1) / 2000
  conferir('ritmo do vídeo: segundos por torre', '1.25 (+-0.2)', s.toFixed(2), Math.abs(s - 1.25) < 0.2)
  conferir('sem erros no console (ritmo)', 0, p.erros.length)
}
const semente = async () => {
  const [p, q] = await Promise.all([novaPagina('semente=777&captura'), novaPagina('semente=777&captura')])
  const foto = async (x) => { await x.evaluate(() => ruina.quadro(320, 3)); return (await x.screenshot()).toString('base64') }
  const [x, y] = await Promise.all([foto(p), foto(q)])
  conferir('mesma semente, mesma imagem', true, x === y)
}
const celular = async () => {
  const p = await novaPagina('torre=1')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForFunction(() => ruina.estado.mostradas === ruina.estado.torre.pecas.length)
  const fora = await p.evaluate(() => [...document.querySelectorAll('#pecas li:not([hidden]), button, #nome')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight }).length)
  conferir('celular: nada passa das bordas', 0, fora)
  await p.screenshot({ path: raiz + 'fotos/celular.png' })
}
await Promise.all([uso(), ritmo(), semente(), celular()])
await navegador.close()
process.exitCode = falhas ? 1 : 0
