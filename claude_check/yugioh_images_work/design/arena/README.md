# The Verdant Sanctum — 3D Duel Arena (provenance & notes)

Imported from the author's Google Drive archive
`3d-trading-card-arena.zip` (last modified **2026-12-20 23:41 UTC**).

This is **art production tooling + rendered layers**, not a game module. It is the
source of the in-app arena backdrop.

## What shipped into the app

| File | In app at | Role |
|---|---|---|
| `forest.webp` (3840×2160, 2.6 MB) | `public/arena/forest.uhd.webp` | opaque background layer |
| `stones.webp` (3840×2160, 0.88 MB, alpha) | `public/arena/stones.uhd.webp` | octagonal duel tiles, floats above |
| generated 1080p variants | `public/arena/forest.hd.webp` (527 KB), `public/arena/stones.hd.webp` (119 KB) | **default on Android** |

The mobile default is `hd`: 648 KB for both layers instead of 3.5 MB. For an
offline APK that is a ~2.9 MB saving per install, and at phone scale the 4K
layers are not visually distinguishable. `uhd` is opt-in via the arena button
in the duel top bar (remembered per device).

Rendered by `src/yugioh/components/ArenaBackdrop.tsx` using CSS perspective
(2 stacked layers + `translateZ`), not WebGL — no `three`/`react-three-fiber`
dependency was added, so the APK keeps its GPU-independent offline behaviour.

## Bugs found in the source prototype (NOT carried over)

1. **Broken download link.** `src/App.tsx` renders
   `<a href="/duel-arena.png" download=…>` but `duel-arena.png` was **not included
   in the archive** — only `forest.webp` and `stones.webp` were under `public/`.
   The promised "4K duel arena" download pointed at a missing file.
2. **Non-reproducible build.** `courtyard.py` opens `grove.png` as its base image;
   `grove.png` is **absent** from the archive, so `public/forest.webp` cannot be
   regenerated from what was provided.
3. **Output collision.** Both `render.py` and `courtyard.py` write
   `public/duel-arena.png`. They are two different arena designs (procedural
   stone zones vs. composited tile/well placement) overwriting the same filename,
   so it is not clear which produced the shipped layers. Evidence points to
   `courtyard.py` (it is the only one that emits `forest.webp` + `stones.webp`,
   and its tile layout matches `stones.webp`).
4. **Pointer capture conflict.** `App.tsx` attaches `setPointerCapture` on the root
   element. Copied verbatim into the duel it would have intercepted every tap on
   cards, buttons and panels. `ArenaBackdrop.tsx` instead only steers the arena
   when a gesture begins on empty floor (`data-arena-bg`), and ignores gestures
   that start on UI.

## Requirements to re-run the generators

`render.py` and `courtyard.py` need **Python + Pillow + NumPy** plus source
renders that are not all present here:

- `render.py` needs `sanctum.png` (available in the Drive archive, 9.1 MB / 2720×1530)
- `courtyard.py` needs `grove.png` (**missing**), `tile.png`, `well.png` (available)

Neither `Pillow` nor `numpy` is installed in this workspace and PyPI access does
not currently include a headless Blender, so these scripts are archived as
documentation, not as a runnable build step.

## Unused source renders still only in Drive

`tile.png` (10.1 MB), `stone.png` (8.9 MB), `sanctum.png` (9.1 MB),
`well.png` (4.0 MB) are raw inputs. They are intentionally **not** bundled into
the app — they would add ~32 MB to the APK for zero runtime benefit.
