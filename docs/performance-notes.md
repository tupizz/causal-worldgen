# Performance notes

What `docs/performance.md` should gain from the work on the cost of each frame.

## Each pass draws only what it can see

A frame of the village and of the builder game has three passes: the shadow map, the reflection in the river and the picture.
`cena/recorte.js` says which squares of ground and which plants each pass can see.
`cena/empe.js` keeps the standing pieces as one mesh with a stretch of the index for each pass, leaving out the faces of closed solids turned away from it.
Plants have a light model, from the same random numbers as the full one, for shadows, the reflection and views from far.

## New builder game ceilings

| Moment | Draw calls | Triangles | Before |
| --- | --- | --- | --- |
| Start | 130 | 600 k | 370 calls, 6600 k |
| Halfway | 300 | 2000 k | 370 calls, 6900 k |
| Finished | 300 | 2000 k | 360 calls, 5700 k |

Processor time ceilings did not change.

## Traps already paid for

- Anything that changes what exists (a piece, a plant) has to mark its pass list as changed, or it only shows once the view moves.
  `testar-vila.mjs` compares the same frame before and after turning the view away and back.
- The village is framed by a sample of its points, so sharing corners between triangles moves the camera unless the sample is taken through the index.
- Random numbers must be consumed the same way by the full and the light model of a plant, whatever the number of faces.
- Shader compile checks (`renderer.debug.checkShaderErrors`) stall the main thread for hundreds of milliseconds on a slow phone; only `?captura` keeps them on.
- Ordering the faces of the world's buildings belongs in the workers (`mundo/montar.js`), not in the page.
