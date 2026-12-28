// The home page and the guide. ferramentas/site.mjs puts this in both, together with what it imports.
import { LINGUA, PEDIDA, naOutra } from '../cena/idioma.js'

// The switch is a link here, so it can also be opened in a new tab. It keeps the seed, layer and section.
const troca = document.getElementById('lingua'), apontar = () => { troca.href = naOutra() }
troca.hreflang = troca.lang
apontar()
addEventListener('hashchange', apontar)
// A language asked for in the address goes on to the pages it leads to.
if (PEDIDA) for (const a of document.querySelectorAll('a[href^="/"]')) {
  const u = new URL(a.href)
  u.searchParams.set('lang', LINGUA)
  a.setAttribute('href', u.pathname + u.search + u.hash)
}
