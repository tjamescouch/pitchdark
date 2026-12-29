# hunt-simulation

deterministic meadow hunt physics, head-relative coordinate projection, asymmetric barn-owl binaural cue mathematics, and vr wingbeat detection (`sim.mjs`).

## state

- hunt state: seeded PRNG, phase (`perched`, `flying`, `down`), elapsed seconds `t`, recorded `3`D flight path, take-off aim error (`right` and `high` in degrees), and terminal strike verdict (`dist`, `caught`, `aim`)
- owl state: `3`D position (starting `9 m` above ground at `(0, groundY(0, 0) + 9, 0)`), unit flight direction, airspeed (`4 m/s` launch, `>= 1 m/s` floor, gravity-pitch coupling, quadratic drag, low-speed sink below `4 m/s`), and `0.28 s` wingbeat cooldown
- mouse state: `3`D meadow position (`9..22 m` radial spawn, `4 cm` above undulating `groundY(x, z)` terrain within a `60 m` field radius), heading, freeze countdown (`2.2 s` when a wingflap occurs within `13 m`), and stochastic `0.35..0.90 s` rustle interval timer

## capabilities

- project any world sound source into the listener's head frame (`right`, `up`, `ahead`, `dist`) accounting for yaw, pitch, and head roll (positive roll tipping the right ear downward, matching VR headset quaternion orientation `headAngles`)
- compute constant-power asymmetric barn-owl binaural cues (`earCues`): Woodworth spherical-head interaural time difference (`EAR_RADIUS = 0.0875 m`, `SOUND_SPEED = 343 m/s`), low-band horizontal level difference (`10 * sin(side)` dB), exaggerated high-band vertical level difference (`20 * tanh(height_deg / 20)` dB, louder in the right ear when above and left ear when below), and rear-hemisphere low-pass shadow (`behindHz` dropping below `16000 Hz` when `ahead < 0`)
- detect VR wingbeats (`makeFlapper`) strictly when both hands sweep downward faster than `1.1 m/s` simultaneously, re-arming only after both hands slow above `-0.2 m/s` so single-arm motion or slow arm lowering never triggers a false flap
- advance perched launch, gaze-steered glide, wingflap speed boosts (`+1.6 m/s`, freezing the mouse for `2.2 s` if within `13 m`), mouse grass-rustle steps (`8 cm` hops), and ground impact (`<= 0.75 m` horizontal distance scores a catch)
- model wind-rustled grass ambience and multi-prey distraction decoys (crickets, distant voles, wind gusts across the meadow) so hunters separate target rustles from background acoustic clutter [not-implemented: multi-source meadow acoustic clutter with wind-rustled grass and decoy crickets]
- adapt vertical asymmetric ear exaggeration progressively toward biological barn-owl sensitivity (`~0.3 dB/deg`) across a multi-hunt human perceptual learning staircase [not-implemented: adaptive vertical-cue staircase measuring human elevation localization learning curves]

## interfaces

exposes:
- constants `CATCH_RADIUS` (`0.75`), `PERCH_HEIGHT` (`9`), `HEARS_FLAP_WITHIN` (`13`), `FIELD_RADIUS` (`60`)
- pure functions `makeRng`, `groundY`, `gazeVector`, `headAngles`, `makeFlapper`, `toHead`, `earCues`, `newHunt`, `aimError`, `aimText`, and `step`

## invariants

- a sound source straight ahead (`right = 0, up = 0, ahead = 1`) produces identical left and right delays, low-band gains, and high-band gains
- pure elevation changes (`right = 0`) leave interaural time delay and low-band gains unchanged while shifting high-band balance (`> +10 dB` at `up = +0.5`, `< -10 dB` at `up = -0.5`)
- constant binaural power holds across every direction: `lowL^2 + lowR^2 == 2` and `highL^2 + highR^2 == 2` within `1e-9`
- an ear-only feedback controller reading solely `earCues` catches at least `54 / 60` seeded mice, whereas removing the vertical high-band cue drops catches to at most `12 / 60`
