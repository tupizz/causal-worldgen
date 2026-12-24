// Serves dist/ the way the website does, with clean addresses (/world is world.html): node ferramentas/servir.mjs [port]
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const dist = new URL('../dist/', import.meta.url).pathname, porta = Number(process.argv[2] || 4173)
const TIPOS = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.gif': 'image/gif' }
const eArquivo = (f) => { try { return statSync(f).isFile() } catch { return false } }

createServer((pedido, resposta) => {
  const caminho = normalize(new URL(pedido.url, 'http://x').pathname), base = join(dist, caminho)
  const arquivo = [base, base + '.html', join(base, 'index.html')].find(eArquivo)
  if (!arquivo) return resposta.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
  resposta.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] || 'application/octet-stream' })
  createReadStream(arquivo).pipe(resposta)
}).listen(porta, '127.0.0.1', () => console.log(`http://localhost:${porta}`))
