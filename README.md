# Pitch Dark

You are a barn owl. It is completely dark. Somewhere in the grass below you, a mouse is moving.

Find it by ear, drop on it, and see how close you came. **Wear headphones.** It also plays in a VR headset.

## Play

**[Play in the browser](https://tjamescouch.github.io/pitchdark/)**, on a computer or in a VR headset.

To run it yourself, with nothing to install:

```bash
npm start
```

Then open http://localhost:5391.

| | Screen | VR |
|---|---|---|
| Turn your head | Move the mouse, or arrow keys | Turn your head |
| Take off | Click, or Enter | Trigger or pinch |
| Flap | Space | Sweep both arms down |

## How the ears work

Barn owls tell left from right mostly by which ear a sound reaches first. They tell up from down by loudness, because one ear points up and the other down. That works best on high-pitched sound.

Pitch Dark gives you both cues. The height cue is exaggerated, because human ears never learned it. Whether people can learn it is the question the game exists to answer. You can switch to ordinary human ears to compare.

The menu has a two-minute height test. Take it before your first hunt and again after 20 hunts, without closing the page, to see if you learned.

Bluetooth headphones lose high-pitched sound while their microphone is in use. The game warns you when that happens.

## Spec

The game is built from [product.md](product.md), an [owl](https://github.com/tjamescouch/owl) spec.

## Test

```bash
npm test
```

## License

[MIT](LICENSE)
