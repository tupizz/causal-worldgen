// Close photos of the people of one build of the sources, always the same people in the same poses, to lay two versions side by side.
//   node ferramentas/fotos-gente.mjs scenes.json folder [root of the sources] [names of scenes]
// Each scene: { nome, gente: [{ ...person, pose }], vistas: [{ nome, giro, eleva, alt, x, y, z }], ate, quadros: [seconds], anda, corte: [width, height] }
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [cenas, pasta, fonte = new URL('..', import.meta.url).pathname, ...so] = process.argv.slice(2)
const { abrirPalco, PRONTOS } = await import(pathToFileURL(resolve(fonte, 'ferramentas/palco.mjs')).href)
mkdirSync(pasta, { recursive: true })
const { navegador, pagina, erros } = await abrirPalco()
try {
  await pagina.evaluate(PRONTOS)
  for (const c of JSON.parse(readFileSync(cenas, 'utf8')).filter((c) => !so.length || so.includes(c.nome))) {
    await pagina.evaluate((c) => {
      const passo = c.passo ?? 1
      window.cena = c; window.agora = 10
      palco.por(c.gente.map((o, i) => fazer({ ang: 0, ...o, x: (i - (c.gente.length - 1) / 2) * passo, z: 0 }))); palco.ladeira(0)
      // Up to second `ate` of the pose, at 30 frames a second, walking if the scene walks.
      window.ir = (ate) => { for (; agora < 10 + ate; agora += 1 / 30) { for (const b of palco.gente()) { b.andando = !!c.anda; if (c.anda) { b.z += c.anda / 30; b.andou += c.anda / 30 } } palco.quadro(agora) } }
    }, c)
    for (const q of c.quadros ?? [c.ate ?? 2]) for (const v of c.vistas) {
      await pagina.evaluate(([q, v]) => { palco.olhar({ alt: 1, ...v }); ir(q); const z = palco.gente()[0].z; palco.olhar({ alt: 1, ...v, z: z + (v.z ?? 0) }); palco.quadro(agora) }, [q, v])
      const [w, h] = v.corte ?? c.corte ?? [1600, 1000]
      await pagina.screenshot({ path: `${pasta}/${c.nome}-${v.nome}${c.quadros ? '-' + q.toFixed(2) : ''}.png`, clip: { x: (1600 - w) / 2, y: (1000 - h) / 2, width: w, height: h } })
    }
  }
} finally { await navegador.close() }
console.log(erros.join('\n') || 'no errors')
