import { chromium } from 'playwright-core'
export const raiz = new URL('..', import.meta.url).pathname
export async function abrir({ largura = 1920, altura = 1200, busca = "captura", escala = 1, arquivo = "torres-em-ruinas.html" } = {}) {
  const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const novaPagina = async (b = busca) => {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala })
    pagina.erros = []
    pagina.on('console', (m) => ['error', 'warning'].includes(m.type()) && pagina.erros.push(m.text()))
    pagina.on('pageerror', (e) => pagina.erros.push(String(e)))
    await pagina.goto(`file://${raiz}${arquivo}?${b}`)
    await pagina.waitForSelector('html[data-pronto]', { timeout: 30000 })
    return pagina
  }
  return { navegador, novaPagina }
}
