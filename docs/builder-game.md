# The builder game

You walk around a marked out village, and building sites rise as you come near.
Finished buildings pay coins.
Neighbours help for 20 seconds when asked, and hired builders stay for good.

![Pieces arriving as the builder moves from site to site](media/builder.gif)

```mermaid
stateDiagram-v2
  [*] --> Walking
  Walking --> Building: a site is in reach
  Building --> Paid: last piece placed
  Paid --> Walking
  Paid --> Finished: every site done
  Finished --> Walking: another village
```

## Controls

| | Computer | Phone |
| --- | --- | --- |
| Move | W A S D, or click the ground | Drag your thumb anywhere, or tap a place |
| Ask neighbours for help | F | button |
| Hire a builder | C | button |
| Zoom | mouse wheel | two fingers |

<img src="media/phone-builder.webp" width="320" alt="The game on a phone: coins and crew at the top, a water mill going up beside a stone bridge, two buttons at the bottom">

On a phone the stick is born where the finger lands, so it serves either hand, upright or sideways.
Tap the arrow with a site’s name to walk there.
On WebKit a quick tap can end on the arrow even after the canvas captured the pointer.
[`jogo/toque.js`](../jogo/toque.js) listens for release on both surfaces and consumes each pointer once.
The [WebKit check](../ferramentas/testar-marcador-webkit.mjs) follows that tap until the named site shows progress.
Grey, sound and new village sit behind the menu button, and dropping a village you have started asks for a second tap.

Cloud shadows pass over the village.
The game camera sits below the clouds, so the clouds themselves are not seen.

## Code

| File | What it does |
| --- | --- |
| `jogo/simulacao.js`, `jogo/mapa.js` | Rules: pace, coins, paths. No Three.js. The numbers to tune are in `REGRAS`. |
| `jogo/jogo.js` | Draws and connects everything. |
| `jogo/toque.js` | What fingers do. |
| `jogo/tela.js` | The marker, the flying coins, the ring and the vibration. |
| `jogo/bonecos.js` | Residents and builders, with the clothes, tool and load of each trade. |
| `jogo/canteiro.js`, `jogo/estacas.js` | Heaps of material and the stakes of each site. |

Because the rules need no screen, `ferramentas/conferir-jogo.mjs` plays whole games with a robot and checks them at every step.

The game is saved on your device where the browser allows it, on a computer too; otherwise it lives in memory only.
How touch can go wrong is listed in [`ferramentas/FALHAS-TOQUE.md`](../ferramentas/FALHAS-TOQUE.md).
