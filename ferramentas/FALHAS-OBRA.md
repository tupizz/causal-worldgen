# How the growth of a village can fail

This list was made before the code.
Each item names the scenario that looks for it, in `conferir-mundo.mjs` (C) or `testar-mundo.mjs obra` (T).

1. A piece appears with nothing below or beside it (a wall that skips a course, a tile before its rafter, scaffold in the air). C: each piece, in the order it is laid, touches the ground or a piece already laid.
2. Stages out of order, or a stage that never happens. C and T: the whole job, from the empty lot to the finished house.
3. The finished house differs from the one the village rule would make. C: at the end every final piece is standing, with no scaffold or raw infill left.
4. Material disappears or comes from nowhere. C and T: brought = on the heap + in hand + in the building, at any moment, and the heap never goes negative.
5. A piece appears with nobody there. C: whoever lays it is within a long arm's reach of the piece when it appears.
6. A worker teleports from one task to the next. C: each person's position is continuous over time.
7. A resident goes through a wall, water, a fence or a tree. C: samples of every path, with the new houses standing too.
8. Two people occupy the same place. T: minimum distance between the people in view.
9. A new lot on top of a house, street, water, bridge, tower or neighbouring village. C: the same tests as the old lots, applied to the future ones.
10. A future lot changes with the order of the questions or with the session. C: two engines, reversed order, same lots and same work.
11. The future lot alters the village that already existed. C: the old lots are the same.
12. A village with no free lot: it breaks, or a site appears somewhere impossible. C: a world with a small village and no lot; nobody builds and everyone keeps their routine.
13. Moving away and coming back restarts or freezes the work. T: go 500 m away, wait, come back.
14. Reloading the page loses the progress, or a refused `localStorage` breaks the page. T.
15. Two villages in view: one site interferes with the other, or one does not advance. T.
16. Another world or another setting inherits the progress of the one before. T.
17. A finished house with no resident, with no "why?" or invisible from afar. T.
18. No building site can be seen when the page opens. T: a site inside the screen without touching anything.
19. The page becomes heavy. T: `fluidez`.

Not covered: every combination of seed and settings, and real phones.
