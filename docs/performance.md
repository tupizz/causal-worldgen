# Performance

For first visits and returns, see [opening the world](startup.md).
The budgets here describe the cost of drawing a frame once the scene is running.

## Budgets

`ferramentas/orcamento.mjs` says what each part of the world may cost, seen at 1440x900 at double density on world 2.
Triangles (in thousands) and draw calls are the same on every machine.

| Part | Near the village | From afar |
| --- | --- | --- |
| Terrain | 290 k, 10 calls | 540 k, 20 calls |
| Water | 32 k, 8 | 28 k, 14 |
| Plants | 42 k, 46 | 40 k, 40 |
| Buildings | 530 k, 46 | 75 k, 20 |
| People | 60 k, 70 | 3 k, 6 |
| Clouds | 2 k, 4 | 2 k, 4 |
| Shadows | 380 k, 70 | 80 k, 40 |
| **Total** | **1320 k, 180** | **760 k, 125** |

The builder game has its own budget for a phone-sized screen at three moments of a game, with these ceilings per frame:

| Moment | Draw calls | Triangles |
| --- | --- | --- |
| Start | 130 | 600 k |
| Halfway | 300 | 2000 k |
| Finished | 300 | 2000 k |

## Time is counted against fixed work

The cost of a frame in milliseconds changes with other activity on the machine.
Each frame is counted in units of a fixed piece of work measured in the same page, over several short rounds.

```mermaid
flowchart LR
  a[draw a fixed load] --> b[draw the frame] --> c[frame time / load time] --> d{under the ceiling?}
```

## How to measure

```sh
node ferramentas/build.mjs
node ferramentas/testar-mundo.mjs desempenho
node ferramentas/medir-mundo.mjs before.html mundo.html
node ferramentas/medir-jogo.mjs
```

`before.html` is a copy of `mundo.html` that you kept from before your change.
`medir-mundo.mjs` alternates between the two pages scene by scene, so a busy machine weighs on both alike.
`--rodadas` sets the number of rounds, `--cenas longe` picks scenes, `--hora 6.5` measures in the morning mist and `--partes` splits the time by part.
It measures the graphics card and a processor slowed four times.

`medir-jogo.mjs` measures the game's frame on a weak phone at the start, halfway and with the village finished.
With `--partes` it says where the time goes, and with another page before the name it compares the two.
`testar-mundo.mjs desempenho` fails whatever goes over budget.

A graphics card that was idle runs its first second or two much faster, so the first page measured can look up to 70% cheaper than a copy of itself.
`medidor.mjs` opens the page with `?hora=11`, so that the sun stands still while it counts.
Discard the first round, change the order of the pages, and measure a page against its own copy to learn the size of the error.
Wait for `mundo.apurando` to reach zero before counting triangles, as the shorter lists of the buildings arrive after the view is complete.

For the processor, a frame can also be timed by what its thread really worked, from Chrome's own trace (`tdur` of `FireAnimationFrame`).
Waiting for a free core does not count there, so on a busy machine a page and its copy stay within 1 to 3% of each other.

## What was learned

- Draw the ground after what stands on it, or covered pixels are painted for nothing.
- Draw only the faces of a building that the camera or the sun can see.
- Give each stretch of the day its own list of faces for the shadows. One list for the whole afternoon took the shadows of the village from 325 to 505 thousand triangles; nine lists take them to 355.
- A day that passes costs the graphics card nothing we could measure. In pairs against the page with a fixed sun, the median was 100 to 102% in the village, from afar and on a phone, and a copy of the old page gave 99 to 104%. No frame in which the sun stepped took longer than 17 ms, also with the processor slowed four times. Those pairs are from when a day lasted twelve minutes; now that it lasts six, the sun steps twice as often.
- Redraw shadows only when something moved; people and wheels get theirs every other frame.
- A finished building seen from afar can be a picture: two triangles in place of every tile.
- Switching render target after the main picture was several times more expensive than drawing clouds before it.
- In the game, almost all processor time went into draw calls, so things that repeat are merged into one mesh (see `jogo/estacas.js`).
- When a machine is slow, the world page draws fewer pixels.
- In the village and the game, give the shadow map, the reflection and the picture only what each can see (`cena/recorte.js`). At the start of a game that took a phone frame from 5.9 million triangles to under half a million. Deciding it costs some processor time.
- An instanced mesh with nothing to draw still pays its whole set-up in each pass, so hide it for that pass.
- Keep `onBeforeRender` and `onBeforeShadow` as methods of a class. A new function on every mesh kept the browser from optimising the loops of Three.js, and the finished village cost 18% more processor.
- Shadows, reflections and far views can use a light model of a plant. It takes the same random numbers as the full one, so both have the same shape.
- Whatever adds a piece or a plant has to mark its list as changed. Otherwise it only shows up once the view moves.
- Asking whether a shader compiled (`renderer.debug.checkShaderErrors`) stops the page for hundreds of milliseconds, so only the test pages (`?captura`) ask.
- Do not jitter shadow readings from one point of the screen to the next to save some of them. Nothing here averages frames, so ropes turn into dots, shade under trees into grain, and all of it flickers behind somebody walking. Photos made smaller hide it: judge shadows on crops at full size.
- Write shader readings out one by one, with `textureLod`. The same readings in a loop whose length was chosen in the shader made the frame by the village a third slower.
- Relief from a normal map needs no extra value passed from the corners of each triangle. Under this camera the change of the texture position from one point to the next is the same over a whole triangle, so the slope is turned into the view with that alone (`relevarReta`). Passing the position as well made the phone view 8 to 10% dearer.
- The mist costs nothing while there is none. In the morning the phone view with everything of the section on matter and with mist took 107 to 108% of the version before them, and 105 to 106% without the mist. A phone reads its noise once, a larger screen twice.
- Dust sends the card one line of numbers for each puff and is not drawn at all when nothing is in the air.
- Shade where things meet the ground is a small map of the view, repainted when something moves. It cost a fifteenth of the least that a screen pass could.
- Even a tiny pass costs the processor a whole set-up. Repainting the marks of feet in the builder game on every frame took the frame of a weak phone to 122% halfway through a game.
  They are now looked for and painted on one frame in four, and laid over the still marks in a single draw instead of two.
- When several pages are compared, the one opened last can look up to 14% dearer to the processor than a copy of itself opened first. Measure in both orders, or switch a part on and off inside one page.
- The page draws fewer pixels on a slow machine, so two pages compared on a busy one may not be drawing the same picture. Hold `mundo.escala` while comparing.
- Paint the textures of the ground and of the walls in the workers. On the page they held everything up while it opened; the land now waits for them, so nobody sees it bare.
- Let the browser unpack the page (`DecompressionStream` in `ferramentas/abrir-pacote.js`). It does so off the main thread, and older browsers still use the JavaScript version.
- Three.js works out where every object is on every frame, even hidden ones. Land and buildings never move once placed, so `mundo/firme.js` does it once and only asks again about wheels and sails.
- Small things repeated on every building should share one draw. The flowers of thirteen houses took thirteen draws; `mundo/floreiras.js` makes them one, and the frame of a phone got 4 to 5% cheaper.
- Repainting shadows, reflection and the marks of feet on the same frame made that frame the slowest. Feet and reflection now wait for a frame without shadows.
- A wall turned away from the sun gets nothing from it, so its shadow is not read (`sombraOnde` in `cena/luz-que-entra.js`). The same goes for a second or third ground material too weak to show, and for wear whose weight is zero. Every point keeps its colour, and the graphics card went from 106% to about 101% of the version before matter and air.
- In code that runs for every corner or every step, a small list each time is the main cost. Flat number arrays took the shade at the foot of a building to 56% of its cost, and the ways of the residents to 85%.
- A function that runs for every corner should always receive the same kinds of list. The far sketches gave `cena/gravar.js` plain lists while the buildings gave it number arrays, and from the first sketch on each building took 72 ms to make in place of 43.
  Timing buildings alone hid it, so measure a worker with the orders of a real visit, in their order.
- Checking that a solid is closed by joining numbers into text took a third of the time of making another village (`fechado` in `cena/empe.js`). Whole numbers do the same.
- To know how wide a plant is from any height, only the outline of its corners matters: a thousand points in place of 800 thousand.
- The shadow map keeps a colour picture next to its depth because Three.js asks for one, and nobody reads it. With one byte for each point instead of four, the computer frees 48 MB of the graphics card and a phone 12 MB.
- What did not help: skipping solids already covered in the shade at the foot of a building. Only 18% could be skipped, and finding out which cost as much.
- Order the faces of buildings in the workers (`mundo/montar.js`), where it does not hold up the page.

The measurements were made on an Apple M5 Max.
No real phone was measured: phone figures come from Chrome emulating the screen with the processor slowed four times.
