# pitchdark

browser acoustic hunting game where you play a barn owl catching a mouse in total darkness by ear, playable on desktop headphones or in a webxr vr headset.

the question it exists to answer: can a person learn to find a sound's height through ordinary headphones? [not-implemented: no person has taken the [height test](constraints.md#height-test) that decides it]

## components

- [hunt-simulation](components/hunt-simulation.md) - deterministic meadow hunt rules, head-frame ear geometry, asymmetric barn-owl binaural cue equations, wingbeat kinematics, and catch scoring
- [binaural-owl-audio](components/binaural-owl-audio.md) - procedural web audio rustle, glide, and wingbeat synthesizer with `3500 hz` split-band barn-owl ear routing, human hrtf comparison mode, and bluetooth bandwidth detection
- [dark-field-and-vr-shell](components/dark-field-and-vr-shell.md) - unlit hunting canvas, gradual moonlight post-strike reveal, calibration soundboard, and webxr head-tilt and two-arm wing-flap controls

## behaviors

- [hunt-by-ear-and-reveal](behaviors/hunt-by-ear-and-reveal.md) - calibrating ears, localizing grass rustles in total darkness, gliding or flapping to strike, and revealing the true 3d flight path and miss distance

## constraints

see [constraints.md](constraints.md)

`owl/` is the source of truth for this game. the root `product.md` is one line pointing here, and `README.md` names `owl/` as the spec [not-implemented: the root file is still an older spec, and the readme still names it]
