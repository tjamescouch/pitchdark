# pitchdark

browser acoustic hunting game where you play a barn owl catching a mouse in total darkness by ear, playable on desktop headphones or in a webxr vr headset.

the question it exists to answer: can a person learn to find a sound's height through ordinary headphones? [unclear: no person has played it yet. how many hunts, and what fall in height aim error, would count as yes?]

## components

- [hunt-simulation](components/hunt-simulation.md) - deterministic meadow hunt rules, head-frame ear geometry, asymmetric barn-owl binaural cue equations, wingbeat kinematics, and catch scoring
- [binaural-owl-audio](components/binaural-owl-audio.md) - procedural web audio rustle, glide, and wingbeat synthesizer with `3500 hz` split-band barn-owl ear routing, human hrtf comparison mode, and bluetooth bandwidth detection
- [dark-field-and-vr-shell](components/dark-field-and-vr-shell.md) - unlit hunting canvas, gradual moonlight post-strike reveal, calibration soundboard, and webxr head-tilt and two-arm wing-flap controls

## behaviors

- [hunt-by-ear-and-reveal](behaviors/hunt-by-ear-and-reveal.md) - calibrating ears, localizing grass rustles in total darkness, gliding or flapping to strike, and revealing the true 3d flight path and miss distance

## constraints

see [constraints.md](constraints.md)

[unclear: the root `product.md` is a second spec of the same game, and `README.md` names it as the source. should it go, leaving `owl/` as the only one?]
