// Records a whole game played by the robot, four times faster than the clock: node ferramentas/video-jogo.mjs [village 1-3]
// The game is deterministic, so each page replays up to its own stretch and films only that.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { abrir, raiz } from './navegador.mjs'
const vila = process.argv[2] ?? '3', PARTES = 6, PASSOS = 4
const pasta = mkdtempSync(join(tmpdir(), 'jogo-'))
const { navegador, novaPagina } = await abrir({ largura: 1600, altura: 1000, arquivo: 'construtor.html' })
const paginas = await Promise.all(Array.from({ length: PARTES }, () => novaPagina(`captura&vila=${vila}`)))
const jogar = (n) => { for (let i = 0; i < n * 4; i++) { if (i % 4 === 0) jogo.robo(true); jogo.andar(1 / 30) } }
const total = await paginas[0].evaluate((s) => { eval('window.jogar=' + s); let n = 0; while (!jogo.estado.sim.pronta) { jogar(1); n++ } return n + 90 }, jogar.toString())
await paginas[0].reload(); await paginas[0].waitForSelector('html[data-pronto]')
await Promise.all(paginas.map(async (p, k) => {
  const de = Math.floor((k * total) / PARTES), ate = Math.floor(((k + 1) * total) / PARTES)
  await p.evaluate(([s, n]) => { eval('window.jogar=' + s); jogo.estado.andou = true; dica.hidden = true; jogar(n) }, [jogar.toString(), de])
  for (let q = de; q < ate; q++) {
    await p.evaluate(() => { jogar(1); jogo.desenhar(1 / 30) })
    await p.screenshot({ path: join(pasta, String(q).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 })
  }
}))
await navegador.close()
const saida = `${raiz}construtor-partida.mp4`
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', join(pasta, '%05d.jpg'), '-c:v', 'libx264', '-crf', '19', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: 'inherit' })
rmSync(pasta, { recursive: true })
console.log(r.status === 0 ? `${saida} (${total} quadros)` : 'ffmpeg falhou')
