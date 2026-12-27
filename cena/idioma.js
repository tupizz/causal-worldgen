// Which language the page speaks: English, or Portuguese when the address asks for it with `?lang=pt`.
import { falar } from '../engine/lingua.js'

export const LINGUA = new URLSearchParams(location.search).get('lang')?.toLowerCase().startsWith('pt') ? 'pt' : 'en'
export const diz = falar(LINGUA)

// The markup is in English and carries the Portuguese beside each text: data-pt for the words, data-pt-label for an aria-label.
document.documentElement.lang = diz('pt-BR', 'en')
if (!diz.en) {
  for (const e of document.querySelectorAll('[data-pt]')) e.textContent = e.dataset.pt
  for (const e of document.querySelectorAll('[data-pt-label]')) e.setAttribute('aria-label', e.dataset.ptLabel)
}
