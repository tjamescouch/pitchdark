# hunt-by-ear-and-reveal

end-to-end player flow from pre-hunt ear calibration and pitch-black acoustic localization to stooping on the mouse and inspecting the moonlit 3d flight path.

## flow

1. player opens `index.html` wearing headphones, optionally clicks `Left`, `Right`, `Above`, `Below`, and `Ahead` to hear how `Owl` ears encode azimuth by arrival time and elevation by `> 3500 Hz` right-vs-left loudness (or switches to `Human` ears to compare), and clicks `Start hunting` (or `Hunt in VR`).
2. [binaural-owl-audio](../components/binaural-owl-audio.md) wakes the `AudioContext` and verifies `sampleRate >= 32000 Hz`; [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) hides the menu and leaves the screen dark while [hunt-simulation](../components/hunt-simulation.md) perches the owl `9 m` up and spawns a mouse `9..22 m` away in the grass.
3. as the mouse hops every `0.35..0.90 s`, [hunt-simulation](../components/hunt-simulation.md) emits `rustle` events and projects the mouse into the owl's current head frame (`yaw`, `pitch`, `roll`), and [binaural-owl-audio](../components/binaural-owl-audio.md) plays split-band spatialized dry-grass crackles; the player turns their head (mouse or VR headset) until the rustle is centered horizontally and balanced in high-frequency crispness.
4. player clicks (or pulls trigger / pinches in VR) to launch along their gaze at `4 m/s`, recording take-off aim error (`right`, `high`), then steers mid-air by looking and optionally presses `Space` (or sweeps both arms downward in VR) to flap for `+1.6 m/s` speed at the risk of freezing the mouse in silence for `2.2 s`, counted from the latest flap, if it is within `13 m` in a straight line. the mouse starts `12.5..24.3 m` away, so a flap soon after take-off is rarely heard.
5. upon touching the meadow (`owl.y <= groundY + 0.05 m`), [hunt-simulation](../components/hunt-simulation.md) scores a catch or a miss, and [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) lights the field and shows what happened.
6. after `900 ms`, clicking (or trigger/pinch) starts a fresh dark hunt immediately, while pressing `Esc` returns to the menu and displays cumulative catch rates and average sideways/height aim errors for `Owl` vs. `Human` ears.

## failure modes

- Bluetooth headphones are running in `16 kHz` hands-free microphone profile (`sampleRate < 32000 Hz`): [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) blocks the first click on `Start hunting` or `Hunt in VR`, displays an alert explaining that call mode strips the high frequencies needed to hear height, and changes the buttons to `"Hunt anyway"` and `"Hunt in VR anyway"` if the player chooses to proceed.
- pointer lock is rejected or unsupported (touch/embedded browsers): [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) falls back seamlessly to click-and-drag head turning, distinguishing drag looks (more than `6 px` of travel, sideways plus up and down) from launch clicks.
- WebXR session startup fails or is declined: [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) catches the error, surfaces `"VR did not start: ..."` in the alert banner, and keeps desktop hunting intact.
- Three.js or WebGL is missing: [dark-field-and-vr-shell](../components/dark-field-and-vr-shell.md) hunts on and [gives the result in words](../constraints.md#zero-storage-zero-telemetry-and-zero-build-step).
