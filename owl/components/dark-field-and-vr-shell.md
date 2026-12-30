# dark-field-and-vr-shell

browser game shell (`index.html`) uniting the pre-hunt ear-calibration menu, unlit hunting state, gradual moonlight 3d post-strike reveal, and optional webxr headset and two-arm wingflap controls.

## state

- listener orientation and input state: `yaw`, `pitch`, `roll`, pointer-lock or fallback pointer-drag state, active ear model (`owl` default vs. `human` `HRTF`), low-sample-rate warning flag, and in-memory session strike history
- `3`D reveal scene state: undulating meadow `144 m` across, `26,000` grass blades within `34 m` of the perch (`12,000` in VR), procedural barn-owl and mouse meshes, golden flight-path polyline, red miss line, moonlight level, and VR world-space floating status card

## capabilities

- play three rustles, `0.4 s` apart and as loud as at `9 m`, from any of five directions before a hunt: `Left` and `Right` (`64` degrees to the side), `Above` and `Below` (`44` degrees), and `Ahead`, and switch live between `Owl` ears and `Human` `HRTF` ears (`aria-pressed` toggles)
- warn the player via an accessible alert (`role="alert"`) and pause behind a `"Hunt anyway"` or `"Hunt in VR anyway"` confirmation whenever headphones run below `32 kHz` (such as Bluetooth headsets with an active microphone). one confirmation covers both buttons, and in a headset the card repeats the warning at the start of every such hunt
- run the [height test](../constraints.md#height-test) from the menu, showing the score and what it does and does not prove
- turn the owl's head via pointer lock (or pointer drag when pointer lock is unavailable), click to launch, steer mid-air by looking, and press `Space` to flap, or hold it to flap at every [cooldown](hunt-simulation.md#state). the arrow keys also turn the head, slowly at first for aiming, up to `92` degrees a second while held, and `Enter` also launches and starts the next hunt, so a whole hunt needs no mouse. mouse and keyboard gaze stops at `86` degrees down and `52` degrees up; headset gaze has no limit
- run full `immersive-vr` WebXR sessions (`local` reference space, optional `hand-tracking`) where real physical head turn, nod, and tilt orient the owl's asymmetric ears, controller trigger or hand pinch launches, sweeping both arms downward together flaps once, and holding a controller's grip flaps like holding `Space`
- after impact, [light the field](../constraints.md#total-darkness-and-honest-post-strike-reveal) and show the owl where it landed, the mouse, the whole flight path, a line between owl and mouse on a miss, the distance between owl and mouse to `0.1 m`, on a catch as on a miss, and the take-off aim error to `1` degree, with anything under half a degree called dead on. on a screen the owl and the mouse are both in the picture however far the miss, in any window from `0.3` to `3` times as wide as it is tall; a hill can still hide the mouse. a marker reading "mouse" points at it, the same size at any distance, and it and the line are drawn over grass and hills, in a headset too. the view moves slowly around them, or holds still for a player who asks for reduced motion
- summarize in-memory session catch counts and mean size of the sideways and height take-off aim errors, to `1` degree, separately for `Owl` vs. `Human` ears on the `Esc` menu

## interfaces

exposes:
- static zero-build browser game at `index.html` playable on desktop headphones or WebXR headsets (`https://tjamescouch.github.io/pitchdark/` or `npm start` on port `5391`)

depends on:
- [hunt-simulation](hunt-simulation.md)
- [binaural-owl-audio](binaural-owl-audio.md)
- Three.js `0.160.0` for the reveal and the headset only, and optional browser WebXR Device API

## invariants

- `renderer.domElement.style.visibility` becomes `"visible"` solely inside the post-strike `reveal()` handler and nowhere else
- in WebXR headsets, the game never overrides camera rotation; after impact it moves and turns only the ground the player stands on, to face the strike
- session history lives until the page is closed or reloaded, and [goes nowhere else](../constraints.md#zero-storage-zero-telemetry-and-zero-build-step)
