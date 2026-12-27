# 2D Crowd Animation Lab

[日本語](README.md) | **English**

### ▶ [Play in your browser (GitHub Pages)](https://kumi0708.github.io/2d-crowd-animation-lab/)

![Left: everyone on the same frame. Right: random start.](docs/images/hero-en.gif)

Both halves use **the same art, the same speed and the same frames**. The only difference is where each loop starts.
The left half looks like one machine; the right half looks like a living flock.

This is a from-scratch **vanilla JavaScript + Canvas 2D** implementation of the techniques in SpriteCook's article [Random start frame: crowd animation out of sync](https://www.spritecook.ai/blog/random-start-frame-crowd-animation-out-of-sync) (written for Godot 4), built so you can check the effect both by eye and by number.

- **No image files.** Hens, audience, jellyfish and backgrounds are all drawn pixel by pixel in code
- Switch live between random start, speed spread and wave, and turn on the classic mistakes to see what breaks
- Measures how synchronized the crowd is (**sync R**) and graphs it in real time
- No build step and no runtime dependencies

| Sunset farm | Night concert | Sunken temple |
|:-:|:-:|:-:|
| ![](docs/images/scene-farm.png) | ![](docs/images/scene-live.png) | ![](docs/images/scene-reef.png) |
| 34 hens + 12 chicks | 140 fans | 24 jellyfish + 26 kelp + 34 fish |

## Contents

1. [Controls](#controls)
2. [The problem](#the-problem)
3. [Technique 1: random start frame](#technique-1-random-start-frame)
4. [Technique 2: speed spread](#technique-2-speed-spread)
5. [Technique 3: wave](#technique-3-wave)
6. [Measuring sync: the R value](#measuring-sync-the-r-value)
7. [Pitfalls and fixes](#pitfalls-and-fixes)
8. [How the art is made](#how-the-art-is-made)
9. [Architecture](#architecture)
10. [Using it in other engines](#using-it-in-other-engines)
11. [Tests](#tests)
12. [Differences from the article](#differences-from-the-article)
13. [Running locally](#running-locally)

---

## Controls

![Screen](docs/images/ui-en.png)

| Input | Action |
|---|---|
| Click / tap | Startle nearby characters |
| `Space` | Startle everyone at once |
| `1` `2` `3` `4` | Compare / same frame / random / wave |
| `Q` `W` `E` | Farm / concert / reef |
| `D` | Show each character's current frame number |
| `S` / `P` | Speed ×1 → ×0.5 → ×0.25 / pause |

Turn off a switch under "Break it on purpose" to see exactly how things go wrong without that fix.

---

## The problem

In every engine, `play()` starts an animation **at its first frame**.
Spawn 20 sprites together and all 20 start at frame 0, advance at the same rate, and stay in lockstep forever.

![The 20-frame loop](docs/images/en/loop-frames.png)

The idle loop here matches the article's example: **20 frames at 10 fps (2 seconds)**.

| Same frame | Random start | Wave |
|:-:|:-:|:-:|
| ![](docs/images/mode-same.gif) | ![](docs/images/mode-random.gif) | ![](docs/images/mode-wave.gif) |
| A military drill | Fans enjoying themselves | A wave rolling through the hall |

---

## Technique 1: random start frame

Pick a random position each time a loop starts. It takes one line after `play()`.

![Start frames](docs/images/en/start-frames.png)

```js
play(name);              // 1. play first (this rewinds to the start)
seekPhase(rng());        // 2. then choose a random position 0-1 in the loop
```

Everyone runs at the same speed, so the offsets **never change**, and there is no extra per-frame work.

### Randomize the progress inside the frame too

If only the frame number is random, the pictures differ but they all **change at the same instant**, and the whole crowd ticks like a clock.
At 10 fps on 60 ticks per second, one frame lasts 6 ticks. Randomizing the progress inside the frame (0-1) spreads the changes across those 6 ticks.

![Frame changes per tick](docs/images/en/progress.png)

`seekPhase()` picks one moment in the loop and derives both the frame and the progress from it.
This also gives the right distribution when **frames have different durations**: longer frames are chosen more often ([src/loop-sprite.js](src/loop-sprite.js)).

---

## Technique 2: speed spread

Give each character a speed such as 0.9-1.1×, chosen **once, when it is created**. The offsets then keep shifting, so the crowd stays interesting for longer.

It is **not a replacement for a random start**. If everyone begins at frame 0, the first few seconds still look synchronized.

![Speed spread alone](docs/images/en/spread.png)

### Do not use it on walks

A walk cycle is built so that the foot moves backward exactly as fast as the body moves forward.
This hen's planted foot travels 12px over 4 frames (1/3 second at 12 fps), so it must walk at exactly **12 ÷ 1/3 = 36px/s**. Change only the animation speed and the feet slide.

![Foot sliding](docs/images/en/foot-slip.png)

If you want walkers with different speeds, apply **the same multiplier to their movement**. The demo's "Motion" row lets you compare all three.

---

## Technique 3: wave

![A wave of light sticks](docs/images/live-wave.gif)

Compute the start position from **x** instead of a random number and a wave travels through the crowd.

```js
const loops = (clock.time * fps) / frameCount;   // loops completed on the shared clock
seekPhase(loops - x / wavePx);                   // wrapped to 0-1
```

![How the wave moves](docs/images/en/wave.png)

- The wave moves **one wavelength to the right** per loop (2 seconds). Each ▼ marks the same frame
- A good wavelength is 5-6 sprite widths. The default is 216px, as in the article
- Everyone shares one clock, so **late arrivals and characters returning from a startle land exactly on the wave**
- Speed spread would break the wave, so it is ignored in this mode
- Best for things that stand still: audiences, grass, flags, kelp

With frame numbers on, you can see that characters at the same x share the same frame.

![Frame numbers](docs/images/debug-wave-en.png)

In the reef, the jellyfish pulse and the kelp sway ride the same wave.

![Wave in the reef](docs/images/reef-wave.gif)

---

## Measuring sync: the R value

To turn "looks scattered" into a number, the lab uses the **Kuramoto order parameter** from the study of synchronization.

Treat each character's position in the loop as the direction of a clock hand, then average all the hands.

$$R = \left| \frac{1}{N} \sum_{k=1}^{N} e^{2\pi i \phi_k} \right|$$

If all hands point the same way, **R = 1**. If they are scattered they cancel out and R **approaches 0**.
With a finite crowd it never quite reaches 0; a remainder of roughly 1/√N is left (about 0.2 for 17 hens, about 0.1 for 140 fans).

| | Meter panel (night concert, 140 fans) |
|---|---|
| Same | ![](docs/images/meters-same-en.png) |
| Random | ![](docs/images/meters-random-en.png) |
| Wave | ![](docs/images/meters-wave-en.png) |

R alone cannot tell random from wave. The second graph, "x position → phase", can: random is a **cloud**, wave is **diagonal stripes**.

---

## Pitfalls and fixes

### 1. Randomizing only once lets the crowd lock together again

![With the fix](docs/images/startle-en.gif)

If everyone is startled together and returns to idle together, their start positions line up again at that moment. The fix is to **re-roll every time the loop starts**. Above, with the fix, the right half is still scattered afterwards.

Below, the fix is off. Even the random half ends up at R = 1.00.

![Without the fix](docs/images/noreroll-en.gif)

![With and without re-rolling](docs/images/en/reroll.png)

### 2. The rest

| Pitfall | What happens | What this lab does |
|---|---|---|
| Setting the position **before** `play()` | `play()` rewinds, so it has no effect | The order is fixed inside `loop()` |
| Calling `play("idle")` every tick | It restarts each time: flicker or a frozen sprite | Do nothing if that loop is already playing |
| Randomizing attacks or jumps | The wind-up is skipped and hit timing changes | `once()` always starts at frame 0, normal speed |
| Using `Math.random()` | Replays and online play cannot reproduce the crowd | Random streams come from seed + character ID |
| The wave clock runs while paused | Characters that appear after resuming miss the wave | An in-game clock that stops on pause |
| Events on frames before the start position | Footsteps etc. are missing from the first lap | Keep important logic off loop frames |

### 3. Leave things in sync when they should be

- **Water tiles** must line up with their neighbors, so every tile in the farm's pond runs on the same clock
- **Choreography**: the three dancers read as a routine precisely because they are perfectly in sync

---

## How the art is made

### Sprites

![Steps](docs/images/en/raster.png)

Characters are built from ellipses, capsules and polygons. [src/raster.js](src/raster.js) tests every pixel and finishes it in this order:

1. **Parts**: find the front-most shape at each pixel
2. **Shading + dither**: estimate the surface direction from the shape's roundness and map the light to 3-5 colors, blending the borders with a 4×4 Bayer matrix
3. **Inner lines**: darken pixels that touch a part in front of them
4. **Rim light**: tint edge pixels facing the light. Sunset on the farm, stage lights at the concert, surface light in the reef
5. **Outline**: not pure black, but mixed with the dark color of the neighboring part

Left-facing sprites are redrawn **with the light direction preserved** instead of simply flipped, so every hen catches the sunset from the same side.

### Motion

![More frames](docs/images/en/sprites.png)

- **Hen idle**: head position, neck angle and body tilt set by 11 keyframes with smooth interpolation
- **Hen walk**: planted feet move back at constant speed while the head holds, then thrusts
- **Jellyfish**: contract fast (thrust), open slowly. The up-and-down drift is computed from the frame position, so it always matches the pulse
- **Audience**: the hand's phase lags behind the body, which makes the arm whip

### Backgrounds and compositing

| Background (drawn per pixel) | Shadows |
|:-:|:-:|
| ![](docs/images/layer-back.png) | ![](docs/images/layer-shadow.png) |
| **Composited so far** | **Glow layer** |
| ![](docs/images/layer-low.png) | ![](docs/images/layer-glow.png) |

- Everything is drawn at 480×270 and scaled up by a whole number
- **Shadows** are the current frame's silhouette, flipped and skewed. They are gathered on one canvas first, so overlapping shadows do not get darker
- **Glow** is drawn additively on a separate canvas and screen-blended last. Only this layer is scaled smoothly, putting soft light over crisp pixels
- Clouds, mountains, grass and sand ripples use fBm value noise with Bayer dithering

---

## Architecture

```mermaid
flowchart LR
  A["Actor<br>idle, startle, run"] -->|"loop() / once()"| B["CrowdSprite<br>picks start position and speed"]
  C["Shared clock"] --> B
  D["Seed + character ID"] -->|random stream| B
  B -->|frame| E["Scene rendering"]
  F["raster.js<br>parts → sprites"] --> E
  B -->|phase| G["Meter panel<br>sync R"]
```

| File | Role |
|---|---|
| [src/loop-sprite.js](src/loop-sprite.js) | **The core technique.** Independent of rendering, so you can lift it as is |
| [src/actor.js](src/actor.js) | Per-character states and movement |
| [src/rng.js](src/rng.js) | Seeded random numbers |
| [src/raster.js](src/raster.js) / [src/paint.js](src/paint.js) | Sprite generation / background painting tools |
| [src/sprites/](src/sprites) / [src/scenes/](src/scenes) | Character definitions / the three scenes |
| [src/meters.js](src/meters.js) | Meter panel |
| [src/main.js](src/main.js) | Fixed 60-tick loop, compositing, UI |

---

## Using it in other engines

These are the equivalents given in the article. Only the JavaScript version has been run in this repository, so check your engine's documentation too.

| Engine | After `play` |
|---|---|
| Godot 4 (AnimatedSprite2D) | `set_frame_and_progress(randi() % count, randf())` |
| Godot 4 (AnimationPlayer) | `seek(randf() * current_animation_length, true)` |
| Unity | `animator.Play(0, 0, Random.value)` |
| GameMaker | `image_index = irandom(image_number - 1)` |
| Phaser | `randomFrame: true` in the play config |

---

## Tests

The article's checks are implemented in [tools/logic.test.mjs](tools/logic.test.mjs).

| Check | Result |
|---|---|
| Same frame: 25 sprites for 10 seconds | Same frame on all 600 ticks |
| Random: 2,000 sprites | Each of the 20 frames holds 3-7%. Offsets unchanged after 10 seconds |
| Frame-change peak: 600 sprites | Frame only → up to 600 / with progress → under 160 |
| Calling `loop()` every tick | Never restarts |
| Speed spread 0.1 | Stays within 0.9-1.1; attacks, walks and waves stay at 1.0 |
| Wave: two sprites 216px apart | Less than 0.02 frames apart. Late arrivals match too |

---

## Differences from the article

- Vanilla JavaScript instead of Godot, with all art generated by original code
- Adds sync R and five live graphs
- Supports loops whose frames have different durations
- The wave uses an in-game clock that stops on pause
- Random numbers come from seed + character ID, so any crowd can be reproduced
- Each fix can be switched off to experience the pitfall

---

## Running locally

The demo uses ES Modules, so serve it instead of opening `index.html` directly.

```bash
node tools/serve.mjs
```

Then open http://localhost:8791/. To run the tests:

```bash
node --test tools/logic.test.mjs
```

Every image in this README is exported from the real code, and the graphs are measurements of the same logic (requires Google Chrome).

```bash
cd tools && npm install && node capture.mjs
```

## License

[MIT](LICENSE). The techniques come from [SpriteCook's article](https://www.spritecook.ai/blog/random-start-frame-crowd-animation-out-of-sync). None of the article's code or images are used.
