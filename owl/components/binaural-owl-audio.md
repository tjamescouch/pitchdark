# binaural-owl-audio

procedural web audio synthesizer and `3500 hz` split-band barn-owl / human hrtf spatializer (`audio.mjs`).

## state

- Web Audio graph state: `2 s` white-noise buffer, dynamics-compressor output limiter (`-6 dB` threshold, `12:1` ratio) followed by a curve that leaves samples up to `0.8` of full scale alone and bends louder ones to stay under `1`, distance gain (`9 / dist`, so `1` at `9 m`, never above `3`), rear-shadow low-pass filter, dual-cascaded `3500 Hz` low-pass and high-pass crossover filters (`SPLIT_HZ = 3500`), per-ear sub-band gains and interaural delay lines (`owl` mode), and parallel Web Audio `HRTF` panner (`human` comparison mode)
- continuous ambient noise generators: `260 Hz` low-pass night-air drone and `900 Hz` airspeed-squared glide rush

## capabilities

- synthesize broadband dry-grass prey rustles (`4..8` short `18..68 ms` high-passed crackles above `350 Hz` carrying energy on both sides of `3500 Hz`, because each ear cue needs its own band)
- synthesize the owl's own sounds, equal in both ears and never spatialized (`420 Hz` bandpass launch and wingflap whooshes, `140 Hz` ground-strike thud, night-air ambience, and speed-dependent glide wind rush)
- spatialize prey sounds smoothly (`12 ms` time constant, or instant `0 ms` jump for calibration previews) through either asymmetric barn-owl split-band delay/level cues or the browser's standard human `HRTF` panner
- inspect `AudioContext.sampleRate` against `MIN_SAMPLE_RATE` (`32000 Hz`) to detect Bluetooth hands-free call mode (`16000 Hz`, which cannot carry anything above `8000 Hz` and so loses most of the band that height is heard in)
- model speed-of-sound (`343 m/s`) radial Doppler shift: a rustle arrives as late as its distance makes it, so closing at `10 m/s` raises its pitch by `2.9%`, within `0.1%`
- model ground-plane acoustic reflection comb filtering: a second copy, half as strong (proposed strength, kept in review; real grass partly cancels a sound at shallow angles, where this adds to it), arrives as if from a mouse `4 cm` under the ground, up to `233` microseconds late from straight above and together with the first in a shallow glide. in a steep stoop this nearly cancels sound around `2100 Hz` and `6400 Hz`. it changes the loudness of a rustle `15 m` away by less than `0.8 dB` from `3 m` up or higher, and makes it `1.9 dB` louder from `0.5 m` up

## interfaces

exposes:
- `makeOutput`, the way out to the headphones
- constants `SPLIT_HZ` (`3500`) and `MIN_SAMPLE_RATE` (`32000`)
- audio graph constructors and triggers `makeSource`, `noiseBuffer`, `rustle`, `whoosh`, and `drone`

depends on:
- `earCues` and `airPath` from [hunt-simulation](hunt-simulation.md)
- browser Web Audio API (`AudioContext`)

## perceptions

- the ground reflection sounds natural. [not-implemented: nobody has listened yet]
  - judges: 5 listeners with headphones, each hearing 4 different hunts
  - asked: "which sounds more natural?", after each hunt is played with and without the reflection, in random order, without being told which is which. they must choose one: "the same" is not an answer
  - passes: the one with the reflection is chosen at least 15 times out of 20. coin tosses would do that about 2% of the time, but one listener's 4 choices are not fully independent, so the real chance of passing by luck may be higher (judges, question and pass mark decided in review)

## invariants

- no output sample passes full scale, however close the mouse, so nothing clips. rustles from `9 m` or more straight ahead are not changed by this
- a wingbeat is louder than any glide: its peak gain is `0.9`, against `0.0012 * speed^2` for the glide rush, which stays below `0.3` at any speed the owl can reach
- in `owl` mode a sound more than about `136` degrees from the gaze is low-passed below `3500 Hz`, down to `1920 Hz` directly behind, so height is heard by facing the sound
- in `human` mode none of the owl cues apply: no split-band levels, no added delay, no rear shadow. distance gain is the same in both, and so are travel time and the ground reflection, which happen in the air before the ears
- travel time and the ground reflection reach both ears alike, so they leave every `owl` ear cue unchanged. the ear test plays without the reflection
- all game audio is synthesized procedurally in memory with zero external audio asset fetches
- whenever `AudioContext.sampleRate < 32000`, `wakeAudio` returns `false` so the UI warns the listener before starting a hunt
