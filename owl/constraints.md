# constraints

acoustic honesty, visual darkness, privacy, stack, and verification rules for pitchdark.

## total darkness and honest post-strike reveal

> the screen and vr headset must display zero visual cues about the meadow, owl, or mouse until the moment of ground impact, and the post-strike moonlight reveal must draw only the exact simulated positions, trajectory, and landing distance.

- do not draw the field at all before impact; after it, raise moonlight evenly from `2%` to full within `900 ms`, so a headset never flashes. words on the page or on the VR card may say what to do, never where the mouse is
- never rotate or translate a WebXR player's camera view during flight; position the post-strike observer rig around the impact site without overriding live headset rotation
- disclose explicitly in the menu UI that the vertical barn-owl loudness cue above `3500 Hz` is exaggerated for human listeners

## zero storage, zero telemetry, and zero build step

- keep all session strike tallies strictly in volatile page memory: zero `localStorage`, `sessionStorage`, `indexedDB`, `fetch()`, or `sendBeacon` calls
- run directly from static ES modules (`index.html`, `sim.mjs`, `audio.mjs`) with zero npm runtime dependencies and zero build step, using Three.js (`0.160.0` via browser import map) strictly for the post-strike `3`D reveal and WebXR stereo session
- the ear test and the hunt still run when Three.js cannot be loaded or WebGL is unavailable, with the result in words only. the menu says so, and `Hunt in VR` is not offered
- keep `sim.mjs` `100%` free of DOM, WebGL, Web Audio, and wall-clock dependencies so the same seed, inputs and time steps give the same hunt, path included

## height test

proposed, not yet tried on anyone:

- one person, wearing headphones with `owl` ears on, hears `40` rustles, each straight ahead but `10` degrees above or below the gaze at random, and says which. no head turning, and no answer is marked right or wrong until the end
- the test is on the menu and works by keyboard alone. each rustle plays once and waits for an answer. `Esc` or `Stop` gives the test up, and it then counts for nothing
- the test does not start while headphones run below `32 kHz`, which cannot carry the whole cue (decided in review)
- guessing gets `20`. `27` or more is a pass, which a guesser reaches about `2%` of the time
- hearing height was learned if the person fails before their first hunt and passes after `20` hunts, with at least `8` more right answers than the first time. a rise of `8` comes by luck alone about `5%` of the time or less. passing the first time shows the cue is heard, not that it was learned
- learning is judged from two tests only: the first one finished before any hunt, and the first one finished after `20` hunts with `owl` ears. repeating the test until it passes would find learning by luck (both the first-test rule and counting only `owl` hunts were decided in review)
- both scores live only in the page, so both tests need the same visit. the page says so, and asks for the first test before the first hunt. after a hunt with no test before it, every score says that this visit cannot show learning, and how to start again

## verification and licensing

- run `npm test` (`node --test test/*.test.mjs`) to verify head-frame coordinates, constant-power binaural ear cues, the [ear-only catch rates](components/hunt-simulation.md#invariants), flap-induced mouse freezing, VR head-roll quaternion extraction, two-arm wingbeat counting, and zero-storage/darkness invariants. where Chrome is installed it also plays the real page, without Three.js, in call mode and in an emulated headset; an emulated headset does not show how it plays in a real one. every pull request runs all of this, Chrome included
- license all source code and specifications under MIT (`LICENSE`)
