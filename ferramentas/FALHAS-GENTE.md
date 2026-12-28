# How people can fail

This list was written before the code.
The scenarios in `testar-gente.mjs` come from it, and the expected results come from the request, not from the program.
The list is not complete: what only the eye catches, such as a person who looks like a doll, is checked in photos and videos from `palco.mjs`.

## Looks

1. Two people from the same village look too much alike (same silhouette, colours, head and hat).
2. The same person's face changes after leaving the screen and coming back, after a reload or when the level of detail changes.
3. A trade has only one way to dress, or only men, or only women.
4. A trade can no longer be recognised because the piece that identifies it is missing.
5. Everyone has the same body: height, width, shoulders and hips almost equal.
6. A child with a beard, an old person with no sign of age, a skirt that cuts through the leg.
7. A piece floating in the air or a hole in the body in some combination of clothes, hair and hat.
8. The figure seen from afar has a different colour or size from the one seen up close.
9. Shimmering stripes (moiré) on cloth from its own shadow, at any distance.

## Movement

1. The planted foot slides while walking, stopping, turning or being pushed by someone else.
2. A joint jumps between two frames: when starting to walk, stopping, changing gesture, when the clock jumps, or on coming back into view.
3. A straight leg that does not reach the ground, or a knee that bends backwards or snaps.
4. The foot sinks into sloping ground or floats above it.
5. The stride does not match the speed: the person skates when slow or takes tiny steps when running.
6. Everyone walks in step, at the same pace.
7. The body turns all at once at a corner of the path.
8. An arm, hand or load goes through the torso, the head or the skirt, or one foot goes through the other.
9. The hand does not hold what it carries: a loose tool, a second hand in the air.
10. On a stroke, the tool stops in mid-air or passes through what it is working on.
11. Eyes and head point at nothing, or the head turns further than a neck can.
12. Standing as still as a statue.
13. Skirt, apron, hair and load are rigid, or keep swinging after the person has stopped.
14. Two people in the same spot at the building site.

## Cost

1. Building the body of someone who enters the screen holds up a frame.
2. The CPU or GPU time spent on people goes above what it was.
3. Memory grows with every village visited.

## Scenarios and limits

| scenario | measure | limit |
| --- | --- | --- |
| walking in a line, from children to old people, with and without a load | how far the foot moves while planted | up to 1 cm |
| walking, stopping, turning 90 and 180 degrees, running | the same, and the largest jump of a joint in 1/60 s | 1 cm; 12 cm |
| every gesture, and every change gesture -> walk -> gesture | largest jump of a joint in 1/60 s | 12 cm |
| going up and down a slope | sole against the ground while planted | up to 3 cm |
| every gesture with a target | tool to target at the moment of the stroke | up to 6 cm |
| every gesture and every load | hand to the grip of the object | up to 4 cm |
| all of the above | hand or forearm inside the torso or head; one foot inside the other | up to 3 cm |
| 12 villages from different seeds | pairs in the same village with fewer than 3 visible differences | none |
| 20 and 48 people on screen | CPU and GPU per frame | no more than before |
