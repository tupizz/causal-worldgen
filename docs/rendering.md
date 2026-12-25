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

## Ground

The land is one shared grid per square, coloured from what the engine knows about each point: climate, rock, road, field, shore.
`cena/solo.js` computes seven materials (grass, clover, earth, sand, mud, stone and fallen leaves), and `mundo/terreno.js` picks the strongest ones at each point and lets them meet by their own relief, so stones stick out of the earth and grass creeps between them.
The ground is painted after whatever stands on it, so hidden pixels are never shaded.

## Water

`mundo/aguas.js` colours water by depth, moves it the way the engine says the current goes, and draws foam only where something causes it: a mill wheel, a bridge pillar, a pier, a rock, a beach.
`mundo/reflexo.js` draws houses and trees upside down into a small picture, only from near and only when the view has changed.

![The world from high up: clouds, their shadows, forest, the shore and three villages](media/world-far.webp)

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
