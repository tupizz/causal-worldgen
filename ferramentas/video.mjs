// Records the six towers frame by frame: node ferramentas/video.mjs <original|calmo>
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { abrir, raiz } from './navegador.mjs'
const ritmo = process.argv[2] ?? 'original'
const { montar, total } = { original: { montar: 40, total: 75 }, calmo: { montar: 110, total: 190 } }[ritmo]
const pasta = mkdtempSync(join(tmpdir(), 'torres-'))
const { navegador, novaPagina } = await abrir()
await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
  const p = await novaPagina(`captura&ritmo=original&torre=${k + 1}`)
  for (let q = 0; q < total; q++) {
    // The page builds in 40 frames in this pace, so slower takes just stretch the same timeline.
    await p.evaluate(([quadro, t]) => ruina.quadro(quadro, t), [(q / montar) * 40, (k * total + q) / 60])
    await p.screenshot({ path: join(pasta, String(k * total + q).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 96 })
  }
}))
await navegador.close()
const saida = `${raiz}torres-ritmo-${ritmo}.mp4`
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '60', '-i', join(pasta, '%05d.jpg'), '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: 'inherit' })
rmSync(pasta, { recursive: true })
console.log(r.status === 0 ? saida : 'ffmpeg falhou')
