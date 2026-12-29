<p align="center"><img src="docs/title.png" alt="Clatterdeep" width="720"></p>

<p align="center">
  A pinball roguelike. The bell at the summit has stopped, and somebody small and round will have to climb.
</p>

![Rosamund, the rose who was promised a visit](docs/garden.webp)

Gravity wants you back at the bottom. Every table is a chamber of the mountain, every way on is a door you have to
_shoot_, and every creature on the way down is a bumper with opinions.

- **Real pinball underneath.** Flippers you can trap, aim and pass on, slingshots, orbits, a mine track, nudging, and a
  tilt if you overdo it.
- **Your hands count.** Every shot from a flipper throws light at the lowest foe. A guardian's blow rolls down the table
  as a wave: raise a flipper at the right moment and it flies back.
- **The mountain has a rhythm.** Guardians chant, and your flippers answer, left and right, beat for beat. A drumming
  hare teaches you to do the same to them.
- **The table fights with you.** Bumpers, spinners and the track loose shards at whatever walks. Runes, torches and
  cracked walls hide things for those who aim.
- **Builds made of pinball.** Five old beasts bless your _strike_, your _flippers_, your _bumpers_ and your _nudge_. Two
  beasts who both like you make a pact. 37 relics stack on top.
- **Five places, ten tables, 21 creatures, five guardians**, and a choice of the way. Now and then you meet somebody
  with a name, and a rule of their own.
- **Long combos** make the mountain itself ring, and mend you when you are hurt.
- **Four heroes, nine secrets, a hearth that remembers, and five tolls** for those who have rung the bell.

## Play

|              |                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Browser**  | [Play it here](https://dansaren.github.io/clatterdeep/). Nothing to install. Progress stays in that browser.                                         |
| **Windows**  | Run `Clatterdeep-windows-setup.exe` from the [releases](https://github.com/DanSaren/clatterdeep/releases/latest). No administrator needed.           |
| **Linux**    | `curl -fsSL https://raw.githubusercontent.com/DanSaren/clatterdeep/main/install.sh \| sh`, or take the AppImage, `.deb` or `.rpm` from the releases. |
| **Docker**   | `docker compose up -d`, then open <http://localhost:8080>.                                                                                           |
| **Anywhere** | `clatterdeep.html` from the releases is the whole game in one file. Open it in a browser.                                                            |

To update, run the same installer or command again. Your progress stays.

## Controls

|                                 | Keys                                                                          | Gamepad      |
| ------------------------------- | ----------------------------------------------------------------------------- | ------------ |
| Flippers                        | <kbd>A</kbd> <kbd>D</kbd>, <kbd>←</kbd> <kbd>→</kbd> or both <kbd>Shift</kbd> | Shoulders    |
| Launch, then the hero's ability | <kbd>Space</kbd>                                                              | <kbd>A</kbd> |
| Nudge                           | <kbd>W</kbd>, or <kbd>Q</kbd> <kbd>E</kbd> to one side                        | <kbd>X</kbd> |
| Pause                           | <kbd>Esc</kbd>                                                                | Start        |

Mouse buttons and touch work the flippers as well. All keys can be changed in the settings.

![The Bookwyrm chants, and the flippers answer](docs/chant.webp)

![A new level: three old beasts offer a blessing](docs/blessing.webp)

## Build it yourself

You need [Node](https://nodejs.org) 22.18 or newer, and [Rust](https://rustup.rs) for the desktop app.

```sh
npm install
npm run dev             # play in the browser, with changes shown at once
npm run build           # the site, in dist/
npm run desktop:build   # installers for the system you are on
```

How it is put together, and how to add creatures, relics or places: [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). The fonts are [Grenze](licenses/OFL-Grenze.txt) and [Grenze Gotisch](licenses/OFL-GrenzeGotisch.txt),
under the SIL Open Font License. Everything else, pictures, tunes and sounds, is made by the code in this repository.
