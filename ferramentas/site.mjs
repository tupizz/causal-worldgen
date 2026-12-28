// Builds the home page, guide, four interactive pages and their pictures into dist/.
// The website opens in English; the switch on each page or `?lang=pt` gives Portuguese.
// Run `node ferramentas/site.mjs`. SITE_URL changes the address written into the sharing tags.
import { execFileSync } from 'node:child_process'
import { buildSync } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const raiz = new URL('..', import.meta.url).pathname, dist = raiz + 'dist/'
const BASE = (process.env.SITE_URL || 'https://causal-worldgen.vercel.app').replace(/\/$/, '')
const paginas = [
  { de: 'mundo.html', para: 'world', titulo: 'Endless world', pt: 'Mundo sem fim', texto: 'Pan, zoom and turn over land with no edge, and touch anything to read why it is there.' },
  { de: 'construtor.html', para: 'builder', titulo: 'Builder game', pt: 'Construtor de vilas', texto: 'Raise a village piece by piece, with neighbours and hired builders.' },
  { de: 'vila.html', para: 'village', titulo: 'Village', pt: 'Vila', texto: 'A whole village assembling itself piece by piece.' },
  { de: 'bancada.html', para: 'plants', titulo: 'Plant bench', pt: 'Bancada de plantas', texto: 'Each plant of the world, up close.' },
]
const PICTURES = ['world-village.webp', 'phone-world.webp', 'builder.webp', 'village.webp', 'plants.webp', 'social.jpg',
  'world-hours.webp', ...Array.from({ length: 6 }, (_, i) => `layer-${i}.webp`),
  'assets/stone-steps.webp', 'assets/tree-steps.webp', 'assets/person-layers.webp']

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
mkdirSync(dist + 'media/assets', { recursive: true })
for (const f of PICTURES) copyFileSync(raiz + 'docs/media/' + f, dist + 'media/' + f)
const idioma = buildSync({ entryPoints: [raiz + 'site/idioma.js'], bundle: true, minify: true, charset: 'utf8', format: 'iife', write: false }).outputFiles[0].text
function montar(nome, titulo, texto, pt) {
  const html = trocar(raiz + 'site/' + nome + '.html', /<!--meta-->/, etiquetas(titulo, texto, nome === 'index' ? '/' : '/' + nome))
  if (!html.includes('<!--idioma-->')) throw new Error(nome + ': missing language switch')
  writeFileSync(dist + nome + '.html', html.replace('<!--idioma-->', () => `<script>\n${idioma}</script>`).replace('<title>', `<title data-pt="${atributo(pt)}">`))
}
montar('index', 'causal-worldgen', 'Explore a procedural world and ask why each river, road, building and person is there.', 'causal-worldgen')
montar('how-it-works', 'How we built it | causal-worldgen', 'Follow one village from rainfall to a working mill, watch its day unfold and see how we cut pauses at startup.', 'Como fizemos | causal-worldgen')
// A built page is already in English; here it gets the tags of the website, with the Portuguese title beside the English one.
for (const p of paginas) {
  const arquivo = `${dist}${p.para}.html`, titulo = `${p.titulo} - causal-worldgen`
  writeFileSync(arquivo, trocar(raiz + p.de, /<title[^>]*>[^<]*<\/title>/, etiquetas(titulo, p.texto, '/' + p.para).replace('<title>', `<title data-pt="${atributo(p.pt)} - causal-worldgen">`)))
}
console.log('dist/ /how-it-works', paginas.map((p) => '/' + p.para).join(' '))
