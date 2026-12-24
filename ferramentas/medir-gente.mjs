// What the people cost per frame in the real page: CPU of posing them and GPU of drawing them and their shadows.
//   node ferramentas/medir-gente.mjs [repetições] [pagina.html]
import { abrir, raiz } from './navegador.mjs'
const { navegador } = await abrir({ arquivo: 'mundo.html' })
const p = await (await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage()
const pagina = process.argv[3] ?? 'mundo.html'
await p.goto(`file://${raiz}${pagina}?m=1&captura`)
await p.waitForFunction(() => window.mundo?.cheio() && mundo.gente().length > 0, null, { timeout: 120000 })
const reps = +(process.argv[2] ?? 60)
for (const [quantos, alt] of [[20, 6], [20, 24], [48, 14], [48, 40]]) {
  const r = await p.evaluate(async ([quantos, alt, reps]) => {
    const { bonecos, renderer, vista, alvo, cena, moradores } = mundo, espera = () => new Promise((r) => setTimeout(r, 150))
    const fontes = [...moradores.vilas.values()].filter(Boolean).flatMap((v) => v.gente)
    const lado = Math.ceil(Math.sqrt(quantos * 1.6)), passo = Math.min(1.6, (alt * 1.5) / lado), ofs = ['martelar', 'cavar', null, 'conversar', null, 'serrar']
    const gente = Array.from({ length: quantos }, (_, i) => ({ ...fontes[i % fontes.length].vivo, id: 1 + i * 37, roupa: undefined, x: vista.x + (i % lado - lado / 2) * passo, z: vista.z + (Math.floor(i / lado) - 2) * passo, y: vista.y, ang: i, andando: i % 3 === 0, gesto: ofs[i % ofs.length], carga: null, andou: 0, nasceu: -10, some: null }))
    moradores.andar = () => gente
    vista.alt = alvo.alt = alt
    await espera(); await espera()
    const gl = renderer.getContext(), um = new Uint8Array(4), camera = mundo.camera
    const fim = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, um)
    let t = 20
    const posar = () => { t += 1 / 60; for (const b of gente) if (b.andando) b.andou += 0.02; bonecos.posar(gente, t, () => 0, false) }
    for (let i = 0; i < 30; i++) posar()
    const cpu = []
    for (let i = 0; i < reps; i++) { const a = performance.now(); for (let k = 0; k < 5; k++) posar(); cpu.push((performance.now() - a) / 5) }
    // GPU: the same frame with and without the people, alternated, each waited for to the last pixel.
    const com = [], sem = [], manda = []
    // Draw submission alone, before the wait: what the people add to the CPU inside the renderer.
    const enviar = (ve) => { bonecos.grupo.visible = ve; const a = performance.now(); for (let k = 0; k < 8; k++) { renderer.shadowMap.needsUpdate = true; renderer.render(cena, camera) } const d = (performance.now() - a) / 8; fim(); return d }
    const quadro = (ve) => { bonecos.grupo.visible = ve; renderer.shadowMap.needsUpdate = true; const a = performance.now(); for (let k = 0; k < 3; k++) { renderer.shadowMap.needsUpdate = true; renderer.render(cena, camera) } fim(); return (performance.now() - a) / 3 }
    let chamadas = 0, tris = 0
    for (let i = 0; i < reps; i++) {
      posar(); com.push(quadro(true)); const c = renderer.info.render; const cc = c.calls, ct = c.triangles
      sem.push(quadro(false)); chamadas = cc - c.calls; tris = ct - c.triangles
      posar(); manda.push(enviar(true) - enviar(false))
    }
    const meio = (l) => l.sort((a, b) => a - b)[l.length >> 1]
    return { manda: meio(manda), cpu: meio(cpu), gpu: meio(com.map((v, i) => v - sem[i])), chamadas, tris }
  }, [quantos, alt, reps])
  console.log(`${quantos} pessoas, vista ${alt} m: CPU ${r.cpu.toFixed(2)} ms de pose + ${r.manda.toFixed(2)} ms de desenho, GPU ${r.gpu.toFixed(2)} ms, ${r.chamadas} chamadas, ${(r.tris / 1000).toFixed(0)} mil triângulos`)
  await p.reload(); await p.waitForFunction(() => window.mundo?.cheio() && mundo.gente().length > 0, null, { timeout: 120000 })
}
await navegador.close()
