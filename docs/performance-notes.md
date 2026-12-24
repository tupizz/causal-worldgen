# Performance notes

New since `performance.md` and `rendering.md` were written.
Fold what is useful into those pages and delete this one.

## One light for every page

- `cena/sol.js` holds the direction of the sun and the height of the camera, with no Three.js, so the workers can read it.
  Nothing else writes those numbers down, except the grey towers, which keep their own fixed sun.
- `cena/dia.js` holds the lamps, the edge of the shadows and the grade of the colours.
  The world, the village, the game, the plant bench, the pictures of far houses and the pictures of plants all take them from there.
  When a house changes from picture to model, its mean colour moves 0.2 out of 255.
- The grade is applied while each thing is painted on the screen, so it needs no pass of its own.
  Three.js skips it when painting into a render target, so a picture that is shown later is graded once, not twice.
  A plain background colour is not graded by Three.js: pass it through `revelada()`, or the edge of the village shows against the page.

## Shadow edges

- The sun's shadow map is read as a depth texture that the graphics card compares by itself (`sampler2DShadow`), four neighbouring texels in one reading.
  Three.js hands the lights the colour picture next to it, so `amaciar(sun)` makes the map and gives the lights the depth instead.
- Every filter weighs all the texels under it: 9 readings cover 5 by 5, 4 cover 3 by 3 and 16 cover 7 by 7.
  The 9 settle any point that is all in the sun or all in the shade; only the edges ask how far off what covers them is, and read on.
- Do not turn or jitter the readings from one screen point to the next to save some of them.
  Nothing here averages frames, so the noise stays: ropes turned into dots, the shade under trees into grain, and all of it flickered behind somebody walking.
  Photos made smaller hide this. Judge shadows on crops at full size, at 1, 2 and 3 points per pixel.
- `node ferramentas/testar-sombra.mjs [folder]` checks it on the picture: it divides each view by the same view without shadows, and moves the view by whole points.
- Use `textureLod` for these readings.
  With plain `texture` inside a branch the frame by the village cost about 5% more.
- The readings are written out one by one, with their numbers worked out when the page opens.
  The same readings in a loop whose length was chosen in the shader made the whole frame a third slower by the village.
- `light.shadow.radius` carries two numbers: the depth of the map in metres in the whole part, and how much of the wide edge this map can show in the rest.
  Where a texel is 6 cm or more the rest is zero, and 4 readings do for every point.
  Call `amaciar(sun)` after changing the shadow camera or the size of the map, or the edges get the wrong width.

## Drawing hooks

- Keep `onBeforeRender` and `onBeforeShadow` as methods of a class (`Especie`, `Predio`).
  A closure per mesh made V8 give up on the loops of Three.js that walk the scene, and the finished village of the builder cost 18% more processor.
- An instanced mesh with zero instances still pays its whole set-up in each pass.
  `passar(pass)` hides the plants that a pass has none of.

## Faces nobody can see

- The camera of the world only turns around a building, at one height, so the inside of its walls and most of what is under its roof never show.
  `mundo/avista.js` finds those faces in a worker: it paints the building into small pictures of depths, from 16 sides and from the sun.
- That takes as long as making the building, so it is not part of opening the page.
  The order (`enxugar`) goes out once the view is complete, one building at a time, and the shorter list of triangles takes the place of the first one on the graphics card.
- A building that grows again, when the houses are turned off and on, draws all its faces until it is whole.
- Turning through 24 angles, 9 to 158 points in a million change, always alone, in cracks between stones.
- Before counting what the world costs, wait for `mundo.apurando` to reach zero; `ferramentas/medidor.mjs` does.

## Clouds

- With the camera still, the small picture of the clouds is painted every other frame: they drift less than half a point between two frames.

## Measuring

- A graphics card that was idle runs its first second or two much faster than the rest.
  The first page measured looks up to 70% cheaper than an identical copy of itself.
  Discard the first round, change the order of the pages, and measure one page against its own copy to learn the size of the error.
- `emCargas` waits for the whole frame, so it also counts the processor handing it over.
  To compare two pages by the graphics card alone, read its own timer and divide round by round; the error falls to about 2%.
