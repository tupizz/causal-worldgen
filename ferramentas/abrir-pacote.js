// Runs first in a packed page: unpacks the code that travels compressed inside the page and starts it.
import { gunzipSync, strFromU8 } from 'three/examples/jsm/libs/fflate.module.js'
const bytes = Uint8Array.from(atob(document.getElementById('pacote').textContent), (c) => c.charCodeAt(0))
for (const [id, type, textContent] of JSON.parse(strFromU8(gunzipSync(bytes)))) document.body.append(Object.assign(document.createElement('script'), { id, type, textContent }))
