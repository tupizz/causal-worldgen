// Which language the page speaks. The address is worth most (`?lang=pt`, `?lang=en`), then what was chosen before on
// any page, then English. The home page, the guide and the pages of the world all share this file.
import { falar } from '../engine/lingua.js'

const CHAVE = 'causal-worldgen:lang'
const conhecida = (v) => v?.toLowerCase().match(/^(pt|en)/)?.[0] ?? null
// A browser may refuse to keep anything, and then the address alone carries the choice.
const lembrada = () => { try { return conhecida(localStorage.getItem(CHAVE)) } catch { return null } }
const lembrar = (v) => { try { localStorage.setItem(CHAVE, v) } catch { /* as above */ } }
const escolher = () => PEDIDA ?? lembrada() ?? 'en'

// What the address asks for, or null.
export const PEDIDA = conhecida(new URLSearchParams(location.search).get('lang'))
export const LINGUA = escolher()
export const diz = falar(LINGUA)

// The markup is in English and carries the Portuguese beside each text: data-pt for the words, data-pt-label for an
// aria-label and data-pt-alt for a picture.
document.documentElement.lang = diz('pt-BR', 'en')
if (!diz.en) {
  for (const e of document.querySelectorAll('[data-pt]')) e.textContent = e.dataset.pt
  for (const e of document.querySelectorAll('[data-pt-label]')) e.setAttribute('aria-label', e.dataset.ptLabel)
  for (const e of document.querySelectorAll('[data-pt-alt]')) e.alt = e.dataset.ptAlt
}

// --- the switch ---
// The page opens again in the other language. What was on it travels in the entry of the browser's history, which
// needs no storage: `aoTrocar` says what to take along, and `trazido` is what arrived, once.
let levar = () => null
export const aoTrocar = (f) => { levar = f }
export const trazido = history.state?.troca ?? null
if (trazido) history.replaceState(null, '')

const outra = diz('en', 'pt'), botao = document.getElementById('lingua')
export function naOutra() {
  const url = new URL(location.href)
  url.searchParams.set('lang', outra)
  return url.href
}
if (!diz.en) { botao.textContent = 'EN'; botao.lang = 'en'; botao.setAttribute('aria-label', 'Read in English') }
botao.addEventListener('click', (e) => {
  // On a link, these open the other language beside this one.
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  lembrar(outra)
  const url = naOutra()
  try { history.replaceState({ troca: levar() }, '', url) } catch { location.href = url; return }
  location.reload()
})
// Going back may bring a page as it was left, from before the choice.
addEventListener('pageshow', (e) => { if (e.persisted && escolher() !== LINGUA) location.reload() })
