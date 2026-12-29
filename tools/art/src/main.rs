mod beasts;
mod decor;
mod export;
mod foes;
mod image;
mod life;
mod math;
mod paint;
mod people;
mod props;
mod relics;
mod render;
mod scene;
mod sdf;
mod table;
mod ui;

use image::Bitmap;
use render::{render, View};
use std::path::PathBuf;

fn tables() -> table::Tables {
    serde_json::from_str(&std::fs::read_to_string("tables.json").expect("run `npm run art` from the project")).unwrap()
}

fn table_view(theme: &table::Theme, shell: &table::Shell, scale: f32, samples: u32) -> View {
    View { tilt: table::TILT, scale, frame: shell.frame(), samples, ground: false, outline: 0.75, mood: theme.mood, only_lamp: None }
}

/// Pixels to a unit in everything that ends up in the game.
const SCALE: f32 = 2.;

type Item = (String, scene::Model, f32);

/// Things to look at together, each with the reach it needs around its foot.
fn group(name: &str) -> Vec<Item> {
    let mut out: Vec<Item> = Vec::new();
    match name {
        "foes" => {
            for k in foes::ALL.into_iter().skip(12) {
                out.push((k.name.into(), (k.build)(0.1, 0.), 42.));
                out.push((k.name.into(), (k.build)(0.6, 1.), 42.));
            }
        }
        "guardians" => {
            for k in foes::GUARDIANS.into_iter().skip(3) {
                out.push((k.name.into(), (k.build)(0.1, 0.), 100.));
                out.push((k.name.into(), (k.build)(0.6, 1.), 100.));
            }
        }
        "relics" => {
            for name in relics::PLACES {
                out.push((name.into(), relics::place(name), 32.));
            }
            for name in relics::RELICS.into_iter().skip(22) {
                out.push((name.into(), relics::relic(name), 32.));
            }
            for slot in relics::SLOTS {
                out.push((slot.into(), relics::boon(4, slot), 32.));
            }
            out.push(("duo".into(), relics::duo(0, 1), 32.));
            out.push(("duo".into(), relics::duo(2, 3), 32.));
        }
        "beasts" => {
            for (n, m) in [("ram", beasts::ram()), ("vixen", beasts::vixen()), ("owl", beasts::owl()), ("toad", beasts::toad()), ("hare", beasts::hare())] {
                out.push((n.into(), m, 74.));
            }
        }
        _ => {
            for id in ["moss", "library", "garden", "forge", "frost"] {
                out.push(("critter".into(), life::critter(id, 0.), 42.));
                out.push(("critter".into(), life::critter(id, 1.), 42.));
                out.push(("bumper".into(), props::bumper(id, 0.), 42.));
                out.push(("bumper".into(), props::bumper(id, 1.), 42.));
                out.push(("door".into(), props::door(id), 42.));
                out.push(("crack".into(), props::crack(id), 42.));
                out.push(("shot".into(), props::shot(id), 42.));
            }
            for i in 0..3 {
                out.push(("rune".into(), props::rune(i as u8, i), 42.));
            }
            for m in [props::torch(false), props::torch(true), props::chest(0., false), props::chest(1., true), props::plunger(0.), props::spinner(30.), props::coin(20.), props::heart_model(), props::mote(), props::flipper(78., 27.), props::flipper(78., 150.), props::arrow(&table::theme("moss"), false), props::arrow(&table::theme("moss"), true)] {
                out.push(("thing".into(), m, 42.));
            }
        }
    }
    out
}

fn show(list: &[Item], scale: f32, path: &std::path::Path) {
    let columns = 8.min(list.len());
    let cell = (list[0].2 * 2. * scale) as usize;
    let rows = list.len().div_ceil(columns);
    let mut page = Bitmap::new(cell * columns, cell * rows);
    page.px.fill([84, 96, 86, 255]);
    for (i, (_, model, reach)) in list.iter().enumerate() {
        let view = match *reach as i32 {
            32 => icon_view(scale, *reach, 74.),
            74 => icon_view(scale, *reach, 80.),
            _ => sprite_view(scale, *reach),
        };
        page.over(&Bitmap::from(&render(model, view)), ((i % columns) * cell) as i32, ((i / columns) * cell) as i32);
    }
    page.save(path);
}

/// Creatures and things are seen a little more from the front than the table, as in the old games.
/// The frame is generous: whatever stays empty is cut away, but a shadow must never be.
pub fn sprite_view(scale: f32, reach: f32) -> View {
    let frame = [-reach, -reach * 1.45, reach, reach * 0.55];
    View { tilt: 46., scale, frame, samples: 1, ground: true, outline: 0.9, mood: render::studio(), only_lamp: None }
}

/// Things in frames: no ground, seen from the front.
pub fn icon_view(scale: f32, reach: f32, tilt: f32) -> View {
    let frame = [-reach, -reach, reach, reach];
    View { tilt, scale, frame, samples: 1, ground: false, outline: 0.9, mood: render::studio(), only_lamp: None }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let word = |i: usize| args.get(i).map(String::as_str).unwrap_or("");
    match word(0) {
        "look" => {
            // look table <id> <out.png> [scale]
            let tables = tables();
            let shell = tables.shells.iter().find(|s| s.id == word(1)).expect("no such table");
            let (model, theme) = table::build(shell, &tables);
            let view = table_view(&theme, shell, word(3).parse().unwrap_or(1.), 1);
            let mut base = Bitmap::from(&render(&model, view));
            let rail = render(&table::track(shell, &theme), View { ..view });
            base.over(&Bitmap::from(&rail), 0, 0);
            base.save(&PathBuf::from(word(2)));
        }
        "sheet" => {
            // sheet <out.png> <group> [scale]: pictures of a group side by side on a grey floor
            let list = group(word(2));
            let scale = word(3).parse().unwrap_or(2.);
            show(&list, scale, &PathBuf::from(word(1)));
        }
        "ui" => {
            let (m, half) = ui::title();
            let view = View { tilt: 28., scale: 2., frame: [-half - 8., -70., half + 8., 45.], samples: 2, ground: false, outline: 0.9, mood: render::studio(), only_lamp: None };
            Bitmap::from(&render(&m, view)).save(&PathBuf::from(word(1)));
            let flat = |r: f32, rx: f32| View { tilt: 0., scale: 2., frame: [-rx, -r, rx, r], ..view };
            let mut page = Bitmap::new(900, 420);
            page.px.fill([84, 96, 86, 255]);
            for (m, r, rx, x, y) in [(ui::panel(), 60., 60., 0, 0), (ui::button(0), 19., 61., 250, 0), (ui::button(1), 19., 61., 250, 80), (ui::button(2), 19., 61., 250, 160), (ui::hoop(), 47., 47., 510, 0), (ui::socket(), 32., 32., 710, 0)] {
                page.over(&Bitmap::from(&render(&m, flat(r, rx))), x, y);
            }
            for i in 0..4 {
                page.over(&Bitmap::from(&render(&ui::life(i), View { tilt: 80., scale: 3., frame: [-15., -15., 15., 15.], ..view })), 10 + i as i32 * 100, 260);
            }
            page.save(&PathBuf::from(word(2)));
        }
        "table" => {
            // table <id> <folder>: floor and walls, how near they are, and the track above them
            let tables = tables();
            let shell = tables.shells.iter().find(|s| s.id == word(1)).expect("no such table");
            let out = PathBuf::from(word(2));
            let (model, theme) = table::build(shell, &tables);
            let view = table_view(&theme, shell, SCALE, 2);
            let base = render(&model, view);
            Bitmap::from(&base).save(&out.join(format!("table-{}.png", shell.id)));
            // Half size is plenty for deciding what hides behind what.
            let (w, h) = (base.w / 2, base.h / 2);
            let mut near = Bitmap::new(w, h);
            for y in 0..h {
                for x in 0..w {
                    let d = [(0, 0), (1, 0), (0, 1), (1, 1)].iter().map(|(i, j)| base.near[(y * 2 + j) * base.w + x * 2 + i]).fold(-1e9, f32::max);
                    // Two bytes: whole units and the rest. A quarter of a unit is close enough, and packs twice as well.
                    let d = (d.clamp(0., 1000.) * 64.) as u32 & !15;
                    near.px[y * w + x] = [(d >> 8) as u8, (d & 255) as u8, 0, 255];
                }
            }
            near.save(&out.join(format!("near-{}.png", shell.id)));
            Bitmap::from(&render(&table::track(shell, &theme), view)).save(&out.join(format!("rail-{}.png", shell.id)));
        }
        "atlas" => {
            // atlas <group> <folder>
            let out = PathBuf::from(word(2));
            let sprites = export::group(word(1));
            image::write_sheet(sprites, SCALE, 2048, &out.join(format!("{}.png", word(1))), &out.join(format!("{}.json", word(1))));
        }
        "flank" => export::flank(word(1), &PathBuf::from(word(2))),
        "sign" => export::sign(&PathBuf::from(word(1))),
        "title" => export::title(&PathBuf::from(word(1))),
        "interface" => export::interface(&PathBuf::from(word(1))),
        _ => eprintln!("usage: look <table> <out.png> [scale]"),
    }
}
