# binaural-owl-audio

procedural web audio synthesizer and `3500 hz` split-band barn-owl / human hrtf spatializer (`audio.mjs`).

## state

- Web Audio graph state: `2 s` white-noise buffer, dynamics-compressor output limiter (`-6 dB` threshold, `12:1` ratio), distance attenuation gain (`min(3, 9 / max(1, dist))`), rear-shadow low-pass filter, dual-cascaded `3500 Hz` low-pass and high-pass crossover filters (`SPLIT_HZ = 3500`), per-ear sub-band gains and interaural delay lines (`owl` mode), and parallel Web Audio `HRTF` panner (`human` comparison mode)
- continuous ambient noise generators: `260 Hz` low-pass night-air drone and `900 Hz` airspeed-squared glide rush

## capabilities

- synthesize broadband dry-grass prey rustles (`4..8` short `18..68 ms` high-passed crackles above `350 Hz` carrying energy across both `< 3500 Hz` azimuth and `> 3500 Hz` elevation bands)
- synthesize centered owl self-sounds (`420 Hz` bandpass launch and wingflap whooshes, `140 Hz` ground-strike thud, night-air ambience, and speed-dependent glide wind rush)
- spatialize prey sounds smoothly (`12 ms` time constant, or instant `0 ms` jump for calibration previews) through either asymmetric barn-owl split-band delay/level cues or the browser's standard human `HRTF` panner
- inspect `AudioContext.sampleRate` against `MIN_SAMPLE_RATE` (`32000 Hz`) to detect Bluetooth hands-free call mode (`16000 Hz`, which strips frequencies above `3500 Hz` needed for elevation hearing)
- model speed-of-sound (`343 m/s`) radial Doppler shift and ground-plane acoustic reflection comb filtering during steep high-speed stoops [not-implemented: stoop Doppler pitch shift and ground-reflection acoustic comb filtering]

## interfaces

exposes:
- constants `SPLIT_HZ` (`3500`) and `MIN_SAMPLE_RATE` (`32000`)
- audio graph constructors and triggers `makeSource`, `noiseBuffer`, `rustle`, `whoosh`, and `drone`

depends on:
- `earCues` from [hunt-simulation](hunt-simulation.md)
- browser Web Audio API (`AudioContext`)

## invariants

- all game audio is synthesized procedurally in memory with zero external audio asset fetches
- whenever `AudioContext.sampleRate < 32000`, `wakeAudio` returns `false` so the UI warns the listener before starting a hunt
