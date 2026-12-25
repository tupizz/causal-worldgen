# Rendering

Everything is drawn with Three.js through an orthographic camera looking down at a fixed angle.
No image or model file is loaded; textures are computed when the page opens.

## Light

One daylight serves the world, the village, the builder game, the plant bench and the pictures taken of far houses and plants, so nothing changes colour when a picture gives way to a model.
`cena/sol.js` says where the sun stands and how steep the camera looks, without Three.js, because the workers read it too.
`cena/dia.js` holds the lamps, the edges of the shadows and the grade of the colours.
Only the grey towers keep a sun of their own.

- **Shadows** are sharp where a thing touches the ground and softer further away.
  The graphics card compares the shadow map by itself, four neighbours in one reading, and every filter weighs all the texels under it.
  Most points are all in the sun or all in the shade and are settled at once; only the edges are read again.
- **Shade** is blue from the sky, and closes under eaves and in corners.
  Near the ground, walls get back some of the warm light of the earth.
- **Leaves** let part of the light through, warmer than what they reflect.
- **The grade** makes colours a little richer and leaves white and black where they were.
  It is worked out as each thing is painted on the screen, so it needs no pass of its own.

Call `amaciar(sun)` after changing the shadow camera or the size of the map, and pass a plain background colour through `revelada()`, because Three.js does not grade backgrounds.

### The hour of the day

Only the endless world changes with the hour; every other page stays at eleven in the morning.
A day lasts six minutes of the world's clock, and the hours from first to last light pass slower than those of the dark.
The page always opens by day: a clock left in the dark goes on to the next morning, and never back.
Add `?hora=18.5` to the address to hold the light at one hour, so that a picture can be taken twice.
The residents start at that hour too, and then go on with their day.

![The same village at dawn, at eleven in the morning, in the late afternoon and at ten in the evening](media/world-hours.webp)

- **Colours** are uniforms (`LUZES` in `cena/dia.js`) that every shader shares, so a new hour needs no new shader.
- **The sun** moves in steps of about half a degree, and the shadow map is painted again only on a step.
  The moon stands where the sun was at eleven.
  One takes the place of the other while neither throws a shadow.
- **Pictures** of plants are taken again a few per frame, and those of far houses three at a time, so they follow the light without stopping the page.
- **Lamps** go out house by house, as the people of each go to bed (`mundo/lampadas.js`).
  The panes carry the hours of their lamp, and so do the light on the ground and the glow seen from afar (`mundo/lumes.js`).
  Lanterns are drawn with that same glow.
- **Walls** are lit more softly while nothing throws a shadow.
  Without that, a wall the sun only grazes shows the ends of single stones brightly lit next to almost black ones.
- **Banks** of earth show no more relief under a low sun than at eleven.
  Without that limit, a bank a hand high near a house became a long dark stain on the grass.

## Matter

The same few functions roughen, stain and shade everything that is built or walked on.
How each can go wrong is listed in [`ferramentas/FALHAS-MATERIA.md`](../ferramentas/FALHAS-MATERIA.md), and `ferramentas/testar-materia.mjs` counts the ones a picture can tell.

- **Noise** lives in `cena/ruido.js`, for JavaScript and for the shaders.
  Wear, damp and moss read the same three sizes of noise (`escalas`), so they gather in the same places on a wall and the table is read once for all three.
  A detail smaller than a point of the screen fades out (`nit`), so it never flickers.
- **Normal maps** are drawn when the page opens (`cena/pintar-pele.js`, in a worker on the world page): broken stone, chiselled stone, plaster, fired clay, wood, thatch and cloth.
  The slant of the surface is worked out from the drawing, in metres, so the relief is the same at any zoom and follows the sun at every hour.
  The graphics card blurs the map with distance, so the relief lies down flat before it can sparkle.
  Trunks of near plants and the ground of the village use the same maps; the ground of the endless world has its own, in `cena/solo.js`.
- **Contact shade** darkens the light of the sky where things meet, and never the light of the sun.
  Houses and work sites carry a small map of the ground around their feet, worked out in the worker that builds them (`mundo/rente.js`).
  The page gathers those maps into one picture of the view, and stamps the feet of plants, barrels and people on it (`cena/contato.js`).
  Walls darken towards the ground by a formula, and what lies between stones, under eaves and inside bushes comes from the models themselves.
- **Light that goes in** is in `cena/luz-que-entra.js`.
  Skin gets a narrow red band where light turns into shade, and ears and hands let some of the sun through.
  Hung cloth shows the sun from its dark side, and grass, leaves and petals glow when they stand between the sun and the eye.
  All of it is the sun's light, already dimmed by any shadow and multiplied by the colour of the thing, so every skin keeps its tone and nothing glows at night.
  No candle or lamp shade is modelled: a lantern is only a glow, so there is no wax to light.

Contact shade is a map of the ground and not a pass over the screen because the map cost less.
On the graphics card, repainting it took 0.015 ms on the desktop view and 0.011 ms on the phone view, and only when something moved.
A screen pass at half size needs the depth of buildings, plants and people drawn again and then eight readings per point: 0.197 ms and 0.228 ms in every frame, besides a second trip through all the draw calls.
The map also knows what is hidden behind a house, so it leaves no halo around it.

## Ground

The land is one shared grid per square, coloured from what the engine knows about each point: climate, rock, road, field, shore.
`cena/pintar-solo.js` computes seven materials (grass, clover, earth, sand, mud, stone and fallen leaves), and `mundo/terreno.js` picks the strongest ones at each point and lets them meet by their own relief, so stones stick out of the earth and grass creeps between them.
The ground is painted after whatever stands on it, so hidden pixels are never shaded.

## Water

`mundo/aguas.js` colours water by depth, moves it the way the engine says the current goes, and draws foam only where something causes it: a mill wheel, a bridge pillar, a pier, a rock, a beach.
`mundo/reflexo.js` draws houses and trees upside down into a small picture, only from near and only when the view has changed.

![The world from high up: clouds, their shadows, forest, the shore and three villages](media/world-far.webp)

## Mist and dust

**Mist** has a rule before it has a picture.
`engine/neblina.js` says where the cold air of the night gathers (over water, in hollows, among trees), how high it lies there and how much of it is left at each hour.
It starts at half past ten in the evening, is whole before dawn and is gone by half past nine, so midday stays clear.
Dry country and high ground have little of it.
Touch a misty place in those hours and the answer ends with the cause.

- Each square of land brings the top and the thickness of its mist, one point every eight metres, then drawn every four with the distance to water added (`mundo/nevoa.js`), and the page gathers them into one small map.
- Every material already passed its colour through `comAr` in `mundo/ar.js`.
  There the layer is added up from the point to its top along the line of sight.
  A wall therefore comes out of the mist as it rises, and what stands behind a bank is seen through all of it.
- Over water the mist is thin and light blue, so rivers stay blue at any hour, and it thickens and whitens over the first five metres of the banks.
  This is written in the map, never in one material: the bed, the water, a mill wheel, a bridge and the reeds of one place must read the same mist, or they look like paper cut-outs on the river.
- Moving noise thins the layer between banks, which drift with the wind.
- It takes the colour of the hour and shines a little when the sun stands behind it.
  Lit windows are added over it, so their light comes through.

No pass was added and no render target is switched: the mist is a few more lines in shaders that already ran, and with none in the air they are skipped.
Pictures of plants and houses work out the height of each of their points, or a tree would fade as one flat card.

**Dust** starts from what somebody does.
`engine/poeira.js` says how dry and bare the ground is and which strokes raise dust: sawing, splitting wood, breaking stone, digging, hoeing and sweeping.
Grass, paving, mud, the water's edge and the dew of a misty morning give none, so a village in damp country raises almost nothing.
`cena/poeira.js` lets go a puff when a foot lands or a tool strikes.
The puff rises, leans with the wind and settles in under three seconds, and the graphics card moves it from the moment it was raised.
While the sun is low, a few specks hang near the camera and show only where the sun reaches them.
They stay out when the system asks for reduced motion, and so does the dust.
In the village builder dust comes from the same strokes and from the worn earth of the streets.
No cart moves in this world; the ones in the villages are parked, so they raise nothing.

## Clouds

`mundo/ar.js` decides where there is cloud, so the volume in the sky and the shadow on the ground are the same cloud.
`mundo/nuvens.js` walks through that layer into a small picture, which is laid over the world as the last object of the scene.
With the camera still that picture is painted every other frame, because the clouds drift less than half a point between two.
Near the middle of the view the clouds shrink into small puffs, to keep the village in sight.
**Keep that order**: switching render target after the main picture cost several times more on the graphics card we measured.

## Buildings seen from afar

The camera has no perspective, so a picture of a finished building taken from the camera's angle looks like the building, for two triangles.
`mundo/retratos.js` takes those pictures and stores a second one with the depth of each point, so trees still pass in front of and behind them.

```mermaid
stateDiagram-v2
  [*] --> Sketch: square arrives
  Sketch --> Model: workers finish the building
  Model --> Portrait: camera goes up
  Portrait --> Model: camera comes down or turns
```

Near the village the camera only turns around a building, at one height, so the inside of its walls and most of what is under its roof never show.
Once the view is complete, a worker looks at each building from 16 sides and from ten places of the sun (`mundo/avista.js`) and sends back a shorter list of triangles.
The shadows have one list for each stretch between two of those places, and a face needed in two stretches that follow each other is stored once.

## Plants

Each species is modelled once by `gerador/flora.js` (29 species).
In the endless world they are pictures of those models, redrawn when the camera turns (`mundo/figuras.js`).

![A willow on the plant bench](media/plants.webp)

## People

`jogo/bonecos.js` draws residents and builders as skinned bodies.
Body, age, skin, face, hair, beard, clothes and accessories come from the seed, and `jogo/gente/aparencia.js` tries again when two neighbours would look too much alike.
The planted foot stays on the ground, the body leans when speeding up and on slopes, and each trade has its own gesture with a tool that reaches the work.

![Residents walking and a house going up](media/village-life.gif)

## The single village and the towers

`vila.html` and `torres-em-ruinas.html` share `cena/palco.js`.
The village is planned by `gerador/vila.js`, with buildings from `gerador/obras.js`, the work of each house from `gerador/oficios.js` and colours from `gerador/materiais.js`.
It is drawn by `cena/mundo.js`, which joins `chao.js` (earth, grass and pebbles), `materia.js` (stone, tile, wood, thatch, glass), `plantas-vivas.js`, `agua.js` and `fumaca.js`, plus `nuvem.js` where cloud shadows are wanted.
Each frame is drawn three times: the shadow map, the reflection in the river and the picture.
`recorte.js` says which squares of ground and which plants each of the three can see, and `empe.js` keeps the standing pieces as one mesh with a list of triangles for each.
The `Grey` button takes the colour away and `Colour` brings it back.

On the tower page you drag to turn, space pauses, `n` makes another tower, the arrows move between six ready ones, and `?semente=777` in the address always opens the same tower.
The recipe (`gerador/`) has no Three.js; `cena/` is light, shadow, water, camera and screen.
Pieces appear one by one in the order a builder would place them, so nothing floats before its support.

![A tower of grey blocks above a pond](media/tower.webp)
