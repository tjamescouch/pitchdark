# pitch dark

a browser game where you are a barn owl catching a mouse in total darkness, by ear. headphones required.

the question it exists to answer: can a person learn to find a sound's height through ordinary headphones? [unclear: no person has played it yet]

## state

- owl: position, gaze, speed, whether it is perched, flying or down
- mouse: position, whether it is rustling or frozen
- this session's strikes: aim error at take-off, landing distance, which ears were used

## capabilities

- turn the head with the mouse, or by dragging where the pointer cannot be captured
- take off along the gaze, then steer by looking
- flap to gain speed
- play in a vr headset: the real head turns and tilts the ears, trigger or pinch takes off, sweeping both arms down flaps
- light the field after a strike, showing the owl, the mouse, the flight path and the miss distance
- play sample sounds from the left, right, above, below and ahead before a hunt
- warn when the headphones run too low in quality to carry height, which bluetooth does while its microphone is on
- switch between owl ears and the browser's own human-ear model, to compare them

## interfaces

exposes:
- `index.html` - the game. static files, no build step

depends on:
- webxr, for headsets. optional: the game is complete without one
- three.js 0.160.0, from unpkg

## invariants

- the screen shows nothing that gives away the mouse until the strike
- the reveal shows only what happened: real positions, real path, real distance
- left and right are carried by time and loudness between the ears
- up and down are carried by loudness between the ears above 3500 hz: louder on the right means above
- a sound straight ahead is identical in both ears
- flapping is louder than gliding, and a mouse that hears it close by freezes in silence
- a strike within 0.75 m is a catch
- in a headset the field is not drawn before the strike, and the moonlight fades in instead of flashing
- in a headset nothing but the player moves the view
- results stay in the page. nothing is stored or sent.

## constraints

- plain javascript modules, no dependencies to install
- rules in `sim.mjs`, sound in `audio.mjs`, page in `index.html`
- the up and down cue is exaggerated for human listeners, and the page says so
