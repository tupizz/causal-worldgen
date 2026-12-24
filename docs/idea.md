# The idea

## The story

It started with a ruined tower that puts itself together, stone by stone.
We built it from zero, in code, to find out how such a thing can be made.

![A ruined tower putting itself together: rock and steps first, then the walls, the floors, the scaffold and the jars](media/assets/tower-building.gif)

After the tower came a whole village: houses, a church, mills, a bridge over a river, plants.
Then a game where you are the builder, carrying pieces to the sites and hiring help.
Then we wanted the village to sit somewhere, and the last step was a world with no edge that makes sense: rivers that run downhill, villages where people would settle, roads that go around hills.

![A village beside its river, with stone bridges, a water mill, a church on the square and fields around](media/world-village.webp)

## The principles

### An object is a recipe

Nothing here is a model made in a 3D program.
A house is a function that returns an ordered list of pieces, in the order somebody would lay them: footing, walls course by course, floor beams, timber frame, rafters, tiles.

![A house in six steps, from the stone footing to the finished bakery](media/assets/house-stages.webp)

That one choice pays for four things:

- **The building animation.** Showing the first N pieces of the list is a house half built.
- **Building sites.** A house under construction in the world is the finished house's own pieces, put in the order of a real site, with scaffold.
- **The game.** The builder picks up the next pieces of the list and places them.
- **The "nothing floats" check.** A script walks the list and asks whether each piece rests on one that came before it.

### Cause before detail

The land comes first, and everything else follows from it: relief, then water, climate, villages, roads, houses, plants and people.

![The same piece of land as each cause is added: relief, water, climate, roads, houses, plants](media/layers.gif)

A river is where rain collects, a village is where water is near and the ground is flat, and a mill is where the current can turn a wheel.
The big things are placed for a reason, and the world can tell you the reason when you touch them.
For the lots of a village, the reason is written down when the lot is placed.
For rivers, roads and forest, it is worked out again from the same numbers that put them there.

![A house outlined in a village, and a card saying why it is there: it faces the road to Lapa da Cruz, its walls are the stone of that ground and its roof is slate](media/world-why.webp)

Small things are different.
Which jar stands by a door or which stone has a chip is a draw from the seed, with no reason behind it.

### Same seed, same world, in any order

The engine never runs one random generator across the whole world.
Every draw comes from a hash of the seed and the place, so the village to the north is the same whether you visit it first or last.
The world is not stored anywhere: it is worked out when somebody looks, can be forgotten, and comes out the same again.
The browser keeps only what happened: your village in the builder game, and how far a village in the world has grown.

### Deciding and drawing are apart

`engine/` and `gerador/` decide what exists and give plain numbers: heights, lists of pieces, corners of solids.
They do not use Three.js or any other drawing library.
We had Unity in mind from the start, so that another game could keep the deciding half and write its own drawing.
Nobody has done that port yet.

### No asset files

No texture, model or sound file is loaded.
Every shape, material, person and sound comes from code: stones are boxes cut by planes, moss is a formula in the shader, and the click of a piece landing is an oscillator.

![The same list of pieces drawn twice, as grey geometry and with its materials](media/assets/bare-and-finished.webp)

## What it costs

This way of working is not free, and for many games a set of ready-made models is the better choice.

- **A new kind of thing is programming.** Adding a well or a windmill means writing its recipe, a rough version for far away and, in the world, the rule that places it and the sentence that explains it. There is no file to drop into a folder.
- **An artist cannot just sculpt it.** To change the shape of a chimney you edit numbers and run the page again.
- **Shapes are limited to what the recipes can say.** A stone is convex, because it is a box with corners cut off. Faces, cloth and foliage each needed their own technique.
- **The browser does the work the download would have done.** Geometry is computed on the player's machine, which is why the world page does it in background workers and builds simpler versions for what is far.
- **Detail drawn by formula takes graphics time on every frame.** The shaders fade out detail smaller than a pixel, but they still run for every pixel on screen.
- **Looking right has to be checked by eye.** The scripts can prove that nothing floats, not that a house looks like a house.

## Where to go next

- [How the assets are made](assets.md)
- [The engine and its rules](engine.md)
- [How it was built](history.md)
