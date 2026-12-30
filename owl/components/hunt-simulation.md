# hunt-simulation

deterministic meadow hunt physics, head-relative coordinate projection, asymmetric barn-owl binaural cue mathematics, and vr wingbeat detection (`sim.mjs`).

## state

- hunt state: seeded PRNG, phase (`perched`, `flying`, `down`), elapsed seconds `t`, recorded `3`D flight path, take-off aim error (`right` and `high` in degrees), and terminal strike verdict (`dist`, `caught`, `aim`)
- owl state: `3`D position (starting `9 m` above ground at `(0, groundY(0, 0) + 9, 0)`), unit flight direction, airspeed (`4 m/s` at launch, never below `1 m/s`, gained by diving, lost by climbing and to drag, settling at `10.4 m/s` in an endless vertical dive without flapping), sink that grows as airspeed falls below `4 m/s`, and `0.28 s` wingbeat cooldown
- mouse state: `3`D meadow position (`9..22 m` radial spawn, `4 cm` above undulating `groundY(x, z)` terrain within a `60 m` field radius, where it turns back toward the perch), heading, freeze countdown (`2.2 s` when a wingflap occurs within `13 m`), and stochastic `0.35..0.90 s` rustle interval timer

## capabilities

- project any world sound source into the listener's head frame (`right`, `up`, `ahead`, `dist`) accounting for yaw, pitch, and head roll (positive roll tipping the right ear downward, matching VR headset quaternion orientation `headAngles`)
- keep the owl within `60 m` of the perch, measured level, by sliding it along the edge
- compute constant-power asymmetric barn-owl binaural cues (`earCues`): Woodworth spherical-head interaural time difference (`EAR_RADIUS = 0.0875 m`, `SOUND_SPEED = 343 m/s`, at most `656` microseconds), low-band horizontal level difference (`10 * sin(side)` dB), exaggerated high-band vertical level difference (`20 * tanh(height_deg / 20)` dB, louder in the right ear when above and left ear when below: `1 dB` per degree at the center, `9.2 dB` at `10` degrees, `18.1 dB` at `30`, never more than `20`), and rear-hemisphere low-pass shadow (`behindHz` falling from `16000 Hz` at the side to `1920 Hz` directly behind), the only cue that tells front from back
- detect VR wingbeats (`makeFlapper`) strictly when both hands sweep downward faster than `1.1 m/s` simultaneously, re-arming only after both hands slow above `-0.2 m/s` so single-arm motion or slow arm lowering never triggers a false flap
- advance perched launch, gaze-steered glide, wingflap speed boosts (`+1.6 m/s`, freezing the mouse for `2.2 s` if within `13 m`), mouse grass-rustle steps (`8 cm` hops, none while frozen, the first `0.6 s` into the hunt), and ground impact (`<= 0.75 m` between owl and mouse, measured level, scores a catch)
- model wind-rustled grass ambience and multi-prey distraction decoys (crickets, distant voles, wind gusts across the meadow) so hunters separate target rustles from background acoustic clutter [not-implemented: decided in review to wait until the [height test](../constraints.md#height-test) has real results, and to be off by default when built]
- adapt vertical asymmetric ear exaggeration progressively toward biological barn-owl sensitivity (`~0.3 dB/deg`) (unsourced: nothing in this repository supports the figure) across a multi-hunt human perceptual learning staircase [not-implemented: decided in review to keep the fixed cue, and to revisit this only if the [height test](../constraints.md#height-test) shows that people cannot hear height]

## interfaces

exposes:
- [height test](../constraints.md#height-test) rules `newHeightTest`, `heightHead`, `heightScore`, and `heightText`
- constants `CATCH_RADIUS` (`0.75`), `PERCH_HEIGHT` (`9`), `HEARS_FLAP_WITHIN` (`13`), `FIELD_RADIUS` (`60`)
- pure functions `makeRng`, `groundY`, `gazeVector`, `headAngles`, `makeFlapper`, `toHead`, `airPath`, `earCues`, `newHunt`, `aimError`, `aimText`, `strikeText`, and `step`

## invariants

- the same seed, inputs and time steps give the same path and the same result
- a glide on a fixed gaze always ends: without flapping the owl is down within `18 s`, whichever way it looks
- wingbeats never tire the owl: flapping without pause while looking level or up keeps it up for as long as it lasts
- the owl never rises more than `30 m` above the ground under it (decided in review); there it stops climbing and can still fly level or dive
- a sound source straight ahead (`right = 0, up = 0, ahead = 1`) produces identical left and right delays, low-band gains, and high-band gains
- pure elevation changes (`right = 0`) leave interaural time delay and low-band gains unchanged while shifting high-band balance (`> +10 dB` at `up = +0.5`, `< -10 dB` at `up = -0.5`)
- constant binaural power holds across every direction: `lowL^2 + lowR^2 == 2` and `highL^2 + highR^2 == 2` within `1e-9`
- an ear-only feedback controller reading solely `earCues` catches at least `54 / 60` seeded mice, and at most `12 / 60` with the high-band cue ignored. over seeds `1..2000` it catches `2000` and `23`, and on all `60` it is unchanged at time steps from `1/90 s` to `1/20 s`
