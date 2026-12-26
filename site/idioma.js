// Shared by the home page and the guide. Keep the seed, layer and section as the reader switches languages.
const pt = new URLSearchParams(location.search).get('lang')?.toLowerCase().startsWith('pt')
const troca = document.getElementById('lingua')
function destino() {
  const url = new URL(location.href)
  url.searchParams.set('lang', pt ? 'en' : 'pt')
  troca.href = url.href
}
destino()
addEventListener('hashchange', destino)
if (pt) {
  document.documentElement.lang = 'pt-BR'
  for (const e of document.querySelectorAll('[data-pt]')) e.textContent = e.dataset.pt
  for (const e of document.querySelectorAll('[data-pt-alt]')) e.alt = e.dataset.ptAlt
  for (const e of document.querySelectorAll('[data-pt-label]')) e.setAttribute('aria-label', e.dataset.ptLabel)
  for (const a of document.querySelectorAll('a[href^="/"]')) {
    const u = new URL(a.href)
    u.searchParams.set('lang', 'pt')
    a.setAttribute('href', u.pathname + u.search + u.hash)
  }
  Object.assign(troca, { hreflang: 'en', lang: 'en', textContent: 'EN', ariaLabel: 'Read in English' })
}
