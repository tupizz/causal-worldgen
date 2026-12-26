import { criarOficina } from './oficina.js'
// The same script also runs in the page, which only wants its modules.
const o = typeof document === 'undefined' ? criarOficina() : null
if (o) self.onmessage = ({ data }) => { try { const r = o.fazer(data); self.postMessage({ n: data.n, r }, data.faz === 'comecar' ? [] : o.oferecer(r)) } catch (e) { self.postMessage({ n: data.n, erro: String(e?.stack ?? e) }) } }
