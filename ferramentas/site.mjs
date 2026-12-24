// Builds the website into dist/: the home page of site/, the four pages at clean addresses and their pictures.
// The website speaks English and `?lang=pt` gives Portuguese.
// Run `node ferramentas/site.mjs`. SITE_URL changes the address written into the sharing tags.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const raiz = new URL('..', import.meta.url).pathname, dist = raiz + 'dist/'
const BASE = (process.env.SITE_URL || 'https://causal-worldgen.vercel.app').replace(/\/$/, '')
const paginas = [
  { de: 'mundo.html', para: 'world', titulo: 'Endless world', pt: 'Mundo sem fim', texto: 'Pan, zoom and turn over land with no edge, and touch anything to read why it is there.' },
  { de: 'construtor.html', para: 'builder', titulo: 'Builder game', pt: 'Construtor de vilas', texto: 'Raise a village piece by piece, with neighbours and hired builders.' },
  { de: 'vila.html', para: 'village', titulo: 'Village', pt: 'Vila', texto: 'A whole village assembling itself piece by piece.' },
  { de: 'bancada.html', para: 'plants', titulo: 'Plant bench', pt: 'Bancada de plantas', texto: 'Each plant of the world, up close.' },
]
const PICTURES = ['world-village.webp', 'phone-world.webp', 'builder.webp', 'village.webp', 'plants.webp', 'social.jpg']

const ICON = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M4 15 16 5l12 10v13H4z' fill='%23f2a81d'/%3E%3C/svg%3E">`

const atributo = (t) => t.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
function etiquetas(titulo, texto, caminho) {
  const meta = { description: texto }, og = { type: 'website', site_name: 'causal-worldgen', title: titulo, description: texto, url: BASE + caminho, image: BASE + '/media/social.jpg', 'image:width': '1200', 'image:height': '630' }
  return [
    `<title>${atributo(titulo)}</title>`,
    ...Object.entries(meta).map(([n, v]) => `<meta name="${n}" content="${atributo(v)}">`),
    ...Object.entries(og).map(([n, v]) => `<meta property="og:${n}" content="${atributo(v)}">`),
    '<meta name="twitter:card" content="summary_large_image">',
    ICON,
  ].join('\n')
}
// Puts the tags where `marca` is found, and stops if the page no longer has it.
function trocar(arquivo, marca, por) {
  const html = readFileSync(arquivo, 'utf8')
  if (!marca.test(html)) throw new Error(`${arquivo}: ${marca} not found`)
  return html.replace(marca, () => por)
}

execFileSync(process.execPath, [raiz + 'ferramentas/build.mjs', ...paginas.map((p) => p.de)], { stdio: 'inherit' })
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist + 'media', { recursive: true })
for (const f of PICTURES) copyFileSync(raiz + 'docs/media/' + f, dist + 'media/' + f)
writeFileSync(dist + 'index.html', trocar(raiz + 'site/index.html', /<!--meta-->/, etiquetas('causal-worldgen', 'A from-scratch procedural world where every river, road, house and person is there for a reason the engine can state.', '/')))
// A built page is published in Portuguese; on the website it is published in English, with the Portuguese title beside it.
for (const p of paginas) {
  const arquivo = `${dist}${p.para}.html`, titulo = `${p.titulo} - causal-worldgen`
  writeFileSync(arquivo, trocar(raiz + p.de, /<title[^>]*>[^<]*<\/title>/, etiquetas(titulo, p.texto, '/' + p.para).replace('<title>', `<title data-pt="${atributo(p.pt)} - causal-worldgen">`)))
  writeFileSync(arquivo, trocar(arquivo, /<html lang="pt-BR">/, '<html lang="en">'))
}
console.log('dist/', paginas.map((p) => '/' + p.para).join(' '))
