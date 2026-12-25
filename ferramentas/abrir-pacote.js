// Runs first in a packed page: unpacks the code that travels compressed inside the page and starts it.
// The browser unpacks it away from the page's own thread where it knows how; older ones do it here.
import { gunzipSync, strFromU8 } from 'three/examples/jsm/libs/fflate.module.js'
const texto = atob(document.getElementById('pacote').textContent.trim()), bytes = new Uint8Array(texto.length)
for (let i = 0; i < bytes.length; i++) bytes[i] = texto.charCodeAt(i)
const correr = (json) => { for (const [id, type, textContent] of JSON.parse(json)) document.body.append(Object.assign(document.createElement('script'), { id, type, textContent })) }
const aqui = () => strFromU8(gunzipSync(bytes))
if (typeof DecompressionStream === 'function') new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text().catch(aqui).then(correr)
else correr(aqui())
