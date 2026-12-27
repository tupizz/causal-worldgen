import { chromium } from 'playwright-core'
export const raiz = new URL('..', import.meta.url).pathname
export async function abrir({ largura = 1920, altura = 1200, busca = "captura", escala = 1, arquivo = "torres-em-ruinas.html" } = {}) {
  const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  // The tests read the Portuguese words; testar-lingua.mjs reads the English ones.
  const novaPagina = async (b = busca) => {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala })
    pagina.erros = []
    pagina.on('console', (m) => ['error', 'warning'].includes(m.type()) && pagina.erros.push(m.text()))
    pagina.on('pageerror', (e) => pagina.erros.push(String(e)))
    await pagina.goto(`file://${raiz}${arquivo}?lang=pt&${b}`)
    await pagina.waitForSelector('html[data-pronto]', { timeout: 30000 })
    return pagina
  }
  return { navegador, novaPagina }
}
// The icons of the list of pieces as a person sees them, without the scene behind nor the numbers, which change from one village to the next.
export async function fotoDosIcones(pagina) {
  const foto = await pagina.screenshot({ clip: await pagina.locator('#pecas').boundingBox(), style: '#cena, #pecas b { visibility: hidden }' })
  return foto.toString('base64')
}
