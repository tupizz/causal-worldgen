// Which language the page speaks. `?lang=` asks for one; without it the page speaks the one it was published in,
// which <html lang> states: Portuguese for the built files, English on the website.
import { falar } from '../engine/lingua.js'

const pedida = new URLSearchParams(location.search).get('lang') ?? document.documentElement.lang
export const LINGUA = pedida.toLowerCase().startsWith('en') ? 'en' : 'pt'
export const diz = falar(LINGUA)

// The markup carries the other language beside each text: data-en or data-pt for the words, data-en-label for an aria-label.
document.documentElement.lang = diz('pt-BR', 'en')
for (const e of document.querySelectorAll(`[data-${LINGUA}]`)) e.textContent = e.dataset[LINGUA]
if (diz.en) for (const e of document.querySelectorAll('[data-en-label]')) e.setAttribute('aria-label', e.dataset.enLabel)
