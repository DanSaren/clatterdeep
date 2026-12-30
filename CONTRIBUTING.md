# How Clatterdeep is put together

```
src/core       random numbers and a little geometry
src/physics    balls, flippers, walls: knows nothing of hearts or gold
src/game       the rules: no screen, no sound, no browser
  tables/      the shape of every table, shared by the physics and the painter
  content/     what there is: heroes, foes, blessings, relics, talents, places (plain data)
  systems/     what happens: ascent, balls, blasts, blessings, drops, foes, named, props, rhythm, secrets, waves
  chamber.ts   one table and everything on it
  run.ts       one climb: hearts, gold, offers, doors
  stats.ts     everything that follows from what a hero carries
  bot.ts       plays by itself: behind the title, and for the balance
src/render     the picture: listens to the game and draws it; `atelier.ts` makes pictures ready in a worker
src/audio      sounds and tunes, made on the spot
src/ui         the page: app, HUD, offers, menus, tips
src/platform   saving, input, the desktop window, working offline
src-tauri      the desktop app around the page
tools/art      the painter: every picture in the game, as code (Rust)
tests, e2e     tests of the rules, tests in a real browser
```

Dependencies point one way. `ui`, `render` and `audio` know `game`; `game` knows `physics`; neither knows anything above
it. The game tells the world what happened through events (`src/game/events.ts`), and pictures, sounds and tips each make
of them what they like. The game runs in steps of a sixtieth of a second and the physics in steps of 1/480, whatever the
screen does, and all chance comes from one seed. So a climb can be played a thousand times without a screen.

There are no dependencies at run time apart from the fonts. Please keep it that way.

## Checks

```sh
npm run check                         # style, types and rules: a few seconds
npm run build && npm run e2e          # in a real browser; add part names to run only some
npm run balance -- 16 0.8 warden 0    # 16 climbs with skill 0.8, without talents
```

`balance` lets a bot climb. Skill 0.5 is a beginner and 1 a steady hand; `1` instead of `0` gives it the talents of
somebody who has played for an evening. Aim for: beginners see the fourth chamber, a steady hand without talents wins
about one climb in ten, and with talents gets further, though seldom to the bell more than once in six. Run it after changing any number.

`node tools/shot.ts out.png=7:25 shop.png=6:3:market` photographs any moment of the game.

## Keeping it quick

- What runs in every tick or picture makes no new objects: `cast.ts`, `fx.ts` and `ballview.ts` use theirs again, names
  and colours are looked up, not glued together, and lettering is drawn once (`letters.ts`).
- Slow work belongs in `atelier.ts`, which runs in a worker. What has to happen on the page is cut into slices with
  `breathe` from `src/core/work.ts`.
- What comes out of the worker is copied onto canvases before it is used: drawing straight from bitmaps
  took half as long again in Firefox.
- Measure before and after, with the same scene. Fights differ too much from one to the next to compare them.

## Adding things

**A relic.** One entry in `src/game/content/relics.ts`, one line where it takes effect (mostly `stats.ts`), and a small
sculpture in `tools/art/src/relics.rs`.

**A blessing.** One entry in `src/game/content/boons.ts`. Its effect belongs in `src/game/systems/blessings.ts`, in the
function for the moment it answers to: `strike`, `flipped`, `bumped`, `nudged`, `fell`.

**A creature.** One entry in `src/game/content/foes.ts` and its name in `places.ts`. Most behaviour is data: `guard`,
`spits`, `sways`, `bursts`, `rises`, `mends`, `splits`, `shuts`, `grabs`, `sings`. Sculpt it in `tools/art/src/foes.rs` or
`people.rs` as a function of its walk and its strike.

**A chant.** One line of text at a guardian in `foes.ts`: `L . R . B .`, where a word is half a beat. A test makes sure
that two hands can play it.

**Somebody with a name.** One entry in `src/game/content/named.ts`, and the rule they break in `systems/named.ts`. They
borrow a body and turn its colours, so they need no picture of their own.

**A layout.** One entry in `LAYOUTS` in `places.ts`. A test makes sure that nothing stands in a wall on any table.

**A table.** Tables may be wider or taller than the smallest one: `sized(dx, dy)` moves everything that must move. Its
lines go into `src/game/tables/shells.ts`, its materials into `theme` in `tools/art/src/table.rs`, and
what lies about on it into `decor.rs`. The painter reads the same lines as the physics, so picture and collision cannot
disagree. Its tune is written out in `src/audio/score.ts`.

## Pictures

```sh
npm run art                  # everything: about fifteen minutes on every core
npm run art -- moss icons    # some groups only; their names are at the top of tools/art.ts
cd tools/art && cargo run --release -- sheet look.png foes 2     # a quick look at a group
cd tools/art && cargo run --release -- look forge look.png 0.6   # a quick look at a table
```

This needs Rust and ffmpeg. The results are part of the repository, so nobody needs either just to build the game.

Every picture is sculpted from distance fields (`sdf.rs`), painted with materials (`paint.rs`) and photographed under
one sun (`render.rs`). That is what makes separate pieces belong together, so:

- Never paint a shadow or a highlight. Shape the thing, choose a material, and let the light do it.
- Light comes from the upper left. Tables are seen from 35 degrees, creatures from 46, because faces matter.
- One material has three colours, dark to light. Worn edges and dusty tops come by themselves.
- A few things that belong there, and no more. Nothing may lie in the ball's way without the ball feeling it.

## Releasing

Write the section for the new version in `CHANGELOG.md`, commit, then:

```sh
tools/release.sh 1.2.0
```

GitHub Actions builds the Windows installer, the Linux packages and the web version, starts each of them once, and
publishes the release. Running the _release_ workflow by hand only builds, so packages can be tried first.
