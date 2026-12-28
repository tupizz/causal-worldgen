// Bundles each page into one HTML file that opens with a double click.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
const raiz = new URL('..', import.meta.url).pathname
const paginas = [
  { entrada: 'cena/torres.js', molde: 'cena/pagina.html', saida: 'torres-em-ruinas.html', titulo: ['Torres em ruínas', 'Towers in ruins'], botoes: [['pausa', 'Pausar', 'Pause'], ['nova', 'Nova torre', 'New tower'], ['ritmo', 'Ritmo do vídeo', 'Video pace']] },
  { entrada: 'cena/vila.js', molde: 'cena/pagina.html', saida: 'vila.html', titulo: ['Vila', 'Village'], botoes: [['pausa', 'Pausar', 'Pause'], ['repetir', 'Montar de novo', 'Build again'], ['nova', 'Nova vila', 'New village'], ['cor', 'Cinza', 'Grey']] },
  { entrada: 'jogo/jogo.js', molde: 'jogo/pagina.html', saida: 'construtor.html', titulo: ['Construtor de vilas', 'Village builder'], botoes: [], comprimir: true },
  { entrada: 'cena/bancada.js', molde: 'cena/bancada.html', saida: 'bancada.html', titulo: ['Bancada da vila', 'Village plant bench'], botoes: [] },
  { entrada: 'mundo/mundo.js', molde: 'mundo/pagina.html', saida: 'mundo.html', titulo: ['Mundo sem fim', 'Endless world'], botoes: [], oficina: 'mundo/oficina-worker.js' },
]
// The page and its workers need many of the same modules. They go into one script that both run, so nothing travels twice.
async function separar(oficina, entrada, comum) {
  const lidos = async (e) => Object.keys((await build({ ...comum, entryPoints: [e], format: 'esm', metafile: true })).metafile.inputs).map((p) => resolve(p)), dela = new Set(await lidos(entrada)), dos2 = (await lidos(oficina)).filter((p) => dela.has(p))
  const contents = `import ${JSON.stringify(oficina)}\n${dos2.map((p, i) => `import * as m${i} from ${JSON.stringify(p)}`).join('\n')}\nglobalThis.MOTOR = [${dos2.map((_, i) => `m${i}`)}]`
  const motor = (await build({ ...comum, stdin: { contents, resolveDir: raiz }, format: 'iife' })).outputFiles[0].text
  const nomes = await Promise.all(dos2.map(async (p) => Object.keys(await import(p))))
  const plugins = [{ name: 'motor', setup(b) { b.onLoad({ filter: /\.js$/ }, ({ path }) => { const i = dos2.indexOf(path); return i < 0 ? null : { contents: `export const { ${nomes[i].join(', ')} } = globalThis.MOTOR[${i}]` } }) } }]
  return { motor, plugins }
}
// A page too big for the publisher takes its code compressed and unpacks itself. `scripts` are [id, type, code], run in order.
async function empacotar(scripts, comum) {
  const pacote = gzipSync(JSON.stringify(scripts), { level: 9 }).toString('base64')
  const abrir = (await build({ ...comum, entryPoints: [raiz + 'ferramentas/abrir-pacote.js'], format: 'iife' })).outputFiles[0].text
  return { pacote, abrir: abrir.replaceAll('</script', '<\\/script') }
}
// Titles and buttons are [Portuguese, English]: the page shows the second and cena/idioma.js swaps in the first for ?lang=pt.
// node ferramentas/build.mjs [page.html ...] builds only those pages
const so = process.argv.slice(2)
await Promise.all(paginas.filter((p) => !so.length || so.includes(p.saida)).map(async ({ entrada, molde, saida, titulo, botoes, oficina, comprimir }) => {
  const comum = { bundle: true, minify: true, charset: 'utf8', target: 'es2022', write: false }, seguro = (t) => t.replaceAll('</script', '<\\/script').replace(/\n\s+/g, '\n') // the only line breaks left are inside shader strings
  const { motor, plugins } = oficina ? await separar(raiz + oficina, raiz + entrada, comum) : { motor: '', plugins: [] }
  const r = await build({ ...comum, entryPoints: [raiz + entrada], format: 'esm', plugins }), codigo = seguro(r.outputFiles[0].text)
  // A published page must not carry where it was built.
  if ((motor + codigo).includes(homedir())) throw new Error(`${saida} carrega o caminho desta máquina`)
  let pagina = readFileSync(raiz + molde, 'utf8').replace('<title>/*TITULO*/', `<title data-pt="${titulo[0]}">${titulo[1]}`).replace('/*BOTOES*/', botoes.map(([id, pt, en]) => `<button id="${id}" data-pt="${pt}">${en}</button>`).join(''))
  if (oficina || comprimir) {
    const { pacote, abrir } = await empacotar([...(oficina ? [['motor', 'text/javascript', seguro(motor)]] : []), ['codigo', 'module', codigo]], comum)
    // A template either marks where the package goes or has the usual code tag, which the package replaces.
    pagina = pagina.replace('<script type="module">/*CODIGO*/</script>', '<script type="text/plain" id="pacote">/*PACOTE*/</script>\n<script>/*ABRIR*/</script>').replace('/*PACOTE*/', pacote).replace('/*ABRIR*/', () => abrir)
  } else pagina = pagina.replace('/*CODIGO*/', () => codigo)
  writeFileSync(raiz + saida, pagina)
  console.log(saida, Math.round(Buffer.byteLength(pagina) / 1024) + ' KB')
}))
