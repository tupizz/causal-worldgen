// node ferramentas/build.mjs construtor.html && node ferramentas/testar-marcador-webkit.mjs
// Standalone check with Playwright WebKit or an existing binary in WEBKIT_EXECUTABLE_PATH.
// WebKit can deliver pointerup to the marker even after the canvas captured the pointer.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { webkit } from 'playwright-core'

const fotos = new URL('../fotos/', import.meta.url)
mkdirSync(fotos, { recursive: true })
const navegador = await webkit.launch({ executablePath: process.env.WEBKIT_EXECUTABLE_PATH })
try {
  const p = await navegador.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await p.goto(new URL('../construtor.html?vila=1&lang=pt', import.meta.url).href)
  const placa = p.locator('#rumo')
  await placa.waitFor()
  const nome = (await placa.innerText()).trim()
  await placa.tap()
  // The named site must start progressing. A count of all pieces would include unrelated work.
  const chegou = await p.waitForFunction((nome) => {
    const vila = document.querySelector('#vila')
    return vila.querySelector('b').textContent === nome && parseInt(vila.querySelector('span').textContent, 10) > 0
  }, nome, { timeout: 10000 }).then(() => true, (e) => {
    if (e.name !== 'TimeoutError') throw e
    return false
  })
  await p.screenshot({ path: fileURLToPath(new URL('marcador-webkit.png', fotos)) })
  const painel = (await p.locator('#vila').innerText()).replaceAll('\n', ' ')
  console.log(chegou ? 'ok   ' : 'FALHA', 'WebKit', navegador.version(), '| esperado:', nome, 'em construção | obtido:', painel)
  if (!chegou) process.exitCode = 1
} finally {
  await navegador.close()
}
