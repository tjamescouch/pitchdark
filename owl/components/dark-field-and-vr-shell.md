# dark-field-and-vr-shell

browser game shell (`index.html`) uniting the pre-hunt ear-calibration menu, unlit hunting state, gradual moonlight 3d post-strike reveal, and optional webxr headset and two-arm wingflap controls.

## state

- listener orientation and input state: `yaw`, `pitch`, `roll`, pointer-lock or fallback pointer-drag state, active ear model (`owl` default vs. `human` `HRTF`), low-sample-rate warning flag, and in-memory session strike history
- `3`D reveal scene state: `120 x 120` undulating meadow mesh, `26,000` instanced grass blades (automatically reduced to `12,000` in stereo VR), procedural barn-owl and mouse meshes, golden flight-path polyline, red miss-distance vector line, moonlight fade factor (`0..1` over `900 ms`), and VR world-space floating status card

## capabilities

- play pre-hunt spatial calibration rustles from five cardinal directions (`Left`, `Right`, `Above`, `Below`, `Ahead`) and switch live between `Owl` ears and `Human` `HRTF` ears (`aria-pressed` toggles)
- warn the player via an accessible alert (`role="alert"`) and pause behind a `"Hunt anyway"` confirmation whenever headphones run below `32 kHz` (such as Bluetooth headsets with an active microphone)
- turn the owl's head via pointer lock (or pointer drag when pointer lock is unavailable), click to launch from the `9 m` perch, steer mid-air by looking, and press `Space` to flap
- run full `immersive-vr` WebXR sessions (`local` reference space, optional `hand-tracking`) where real physical head turn, nod, and tilt orient the owl's asymmetric ears, controller trigger or hand pinch launches, and sweeping both arms downward together flaps the wings
- keep the `3`D meadow completely hidden and unlit (`visibility: hidden`, zero moonlight) throughout perching and flight, then reveal the exact owl landing pose, mouse pose, `3`D flight trajectory, miss line, catch/miss distance, and take-off aim error under fading-in moonlight (`900 ms` ramp)
- summarize in-memory session catch counts and mean horizontal and vertical take-off aim errors separately for `Owl` vs. `Human` ears on the `Esc` menu

## interfaces

exposes:
- static zero-build browser game at `index.html` playable on desktop headphones or WebXR headsets (`https://tjamescouch.github.io/pitchdark/` or `npm start` on port `5391`)

depends on:
- [hunt-simulation](hunt-simulation.md)
- [binaural-owl-audio](binaural-owl-audio.md)
- Three.js `0.160.0` and optional browser WebXR Device API

## invariants

- `renderer.domElement.style.visibility` becomes `"visible"` solely inside the post-strike `reveal()` handler and nowhere else
- in WebXR headsets, the game never overrides camera rotation during flight and fades moonlight in smoothly rather than flashing
- session history lives strictly in memory and is never persisted to browser storage or transmitted over the network
