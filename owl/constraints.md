# constraints

acoustic honesty, visual darkness, privacy, stack, and verification rules for pitchdark.

## total darkness and honest post-strike reveal

> the screen and vr headset must display zero visual cues about the meadow, owl, or mouse until the moment of ground impact, and the post-strike moonlight reveal must draw only the exact simulated positions, trajectory, and landing distance.

- hide the `3`D canvas completely (`visibility: hidden`, zero moonlight intensity) throughout perching and flight, fading moonlight in smoothly over `900 ms` only after impact so VR headsets never flash
- never rotate or translate a WebXR player's camera view during flight; position the post-strike observer rig around the impact site without overriding live headset rotation
- disclose explicitly in the menu UI that the vertical barn-owl loudness cue above `3500 Hz` is exaggerated (`~1 dB/deg` near center) for human listeners

## zero storage, zero telemetry, and zero build step

- keep all session strike tallies strictly in volatile page memory: zero `localStorage`, `sessionStorage`, `indexedDB`, `fetch()`, or `sendBeacon` calls
- run directly from static ES modules (`index.html`, `sim.mjs`, `audio.mjs`) with zero npm runtime dependencies and zero build step, using Three.js (`0.160.0` via browser import map) strictly for the post-strike `3`D reveal and WebXR stereo session
- keep `sim.mjs` `100%` free of DOM, WebGL, Web Audio, and wall-clock dependencies so headless Node tests drive complete `60 Hz` hunts deterministically

## verification and licensing

- run `npm test` (`node --test test/*.test.mjs`) to verify head-frame coordinates, constant-power binaural ear cues, ear-only catch rate (`>= 54 / 60` with height cue vs. `<= 12 / 60` without height cue), flap-induced mouse freezing, VR head-roll quaternion extraction, two-arm wingbeat counting, and zero-storage/darkness invariants
- license all source code and specifications under MIT (`LICENSE`)
