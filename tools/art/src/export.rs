//! Everything the game loads, group by group.
use crate::image::{Bitmap, Sprite};
use crate::math::*;
use crate::render::{render, View};
use crate::scene::Model;
use crate::{beasts, decor, foes, icon_view, life, people, props, relics, sprite_view, table, ui, SCALE};
use std::path::Path;

fn shoot(name: String, model: &Model, view: View) -> Sprite {
    let view = View { samples: 3, ..view };
    let whole = Bitmap::from(&render(model, view));
    let at = whole.content().unwrap_or([0, 0, 1, 1]);
    let image = whole.crop(at);
    Sprite { name, image, ox: view.frame[0] + at[0] as f32 / view.scale, oy: view.frame[1] + at[1] as f32 / view.scale }
}

fn stand(name: impl Into<String>, model: &Model, reach: f32) -> Sprite {
    shoot(name.into(), model, sprite_view(SCALE, reach))
}

/// Things that must lie exactly where the ball meets them are seen at the slant of the table.
fn lie(name: impl Into<String>, model: &Model, reach: f32) -> Sprite {
    shoot(name.into(), model, View { tilt: table::TILT, ..sprite_view(SCALE, reach) })
}

const STEPS: usize = 6;

pub fn group(name: &str) -> Vec<Sprite> {
    let mut out = Vec::new();
    let place = ["moss", "forge", "frost", "library", "garden"].iter().position(|id| *id == name);
    if let Some(n) = place {
        let theme = table::theme(name);
        for kind in &foes::ALL[n * 4..n * 4 + 4] {
            for i in 0..STEPS {
                out.push(stand(format!("{}-{i}", kind.name), &(kind.build)(i as f32 / STEPS as f32, 0.), 66.));
            }
            out.push(stand(format!("{}-strike", kind.name), &(kind.build)(0.25, 1.), 66.));
        }
        if name == "library" {
            for i in 0..STEPS {
                out.push(stand(format!("blot-{i}"), &people::blot(i as f32 / STEPS as f32, 0.), 50.));
            }
            out.push(stand("blot-strike", &people::blot(0.25, 1.), 50.));
            out.push(stand("pagewing-shut", &people::shut_book(), 66.));
        }
        for i in 0..2 {
            out.push(stand(format!("critter-{i}"), &life::critter(name, i as f32), 34.));
        }
        let guard = &foes::GUARDIANS[n];
        for i in 0..STEPS {
            out.push(stand(format!("{}-{i}", guard.name), &(guard.build)(i as f32 / STEPS as f32, 0.), 150.));
        }
        for (i, s) in [0.5, 1.].iter().enumerate() {
            out.push(stand(format!("{}-strike-{i}", guard.name), &(guard.build)(0.25, *s), 150.));
        }
        out.push(lie("bumper", &props::bumper(name, 0.), 52.));
        out.push(lie("bumper-hit", &props::bumper(name, 1.), 52.));
        out.push(lie("door", &props::door(name), 46.));
        out.push(lie("crack", &props::crack(name), 52.));
        out.push(lie("shot", &props::shot(name), 20.));
        out.push(lie("arrow", &props::arrow(&theme, false), 22.));
        out.push(lie("arrow-lit", &props::arrow(&theme, true), 22.));
        return out;
    }
    match name {
        "things" => {
            for i in 0..3 {
                for sign in 0..4 {
                    if i < 2 || sign == 0 {
                        out.push(lie(format!("rune-{i}-{sign}"), &props::rune(i as u8, sign), 44.));
                    }
                }
            }
            for lit in [false, true] {
                out.push(lie(if lit { "torch-lit" } else { "torch" }, &props::torch(lit), 44.));
            }
            for (rich, word) in [(false, "chest"), (true, "coffer")] {
                for i in 0..3 {
                    out.push(lie(format!("{word}-{i}"), &props::chest(i as f32 / 2., rich), 54.));
                }
            }
            for i in 0..5 {
                let view = View { frame: [-16., -30., 16., 50.], tilt: table::TILT, ..sprite_view(SCALE, 40.) };
                out.push(shoot(format!("plunger-{i}"), &props::plunger(i as f32 / 4.), view));
            }
            for i in 0..6 {
                out.push(lie(format!("spinner-{i}"), &props::spinner(i as f32 * 30.), 30.));
            }
            for i in 0..6 {
                out.push(lie(format!("coin-{i}"), &props::coin(i as f32 * 30.), 14.));
            }
            out.push(lie("heart", &props::heart_model(), 18.));
            out.push(lie("mote", &props::mote(), 14.));
            for i in 0..3 {
                out.push(lie(format!("fly-{i}"), &life::lanternfly(i as f32 / 2.), 34.));
            }
            // Flippers: nine steps from rest to raised, for both sides and both lengths.
            for (word, length, rest, up) in [("bat", 82., 27., -30.), ("small", 58., 32., -24.)] {
                for i in 0..9 {
                    let a = rest + (up - rest) * i as f32 / 8.;
                    out.push(lie(format!("{word}-l-{i}"), &props::flipper(length, a), 100.));
                    out.push(lie(format!("{word}-r-{i}"), &props::flipper(length, 180. - a), 100.));
                }
            }
        }
        "icons" => {
            let mut icon = |name: String, m: &Model| out.push(shoot(name, m, icon_view(SCALE, 31., 74.)));
            for p in relics::PLACES {
                icon(format!("place-{p}"), &relics::place(p));
            }
            for r in relics::RELICS {
                icon(format!("relic-{r}"), &relics::relic(r));
            }
            for (b, beast) in relics::BEASTS.iter().enumerate() {
                for slot in relics::SLOTS {
                    icon(format!("{beast}-{slot}"), &relics::boon(b, slot));
                }
                for (c, other) in relics::BEASTS.iter().enumerate().skip(b + 1) {
                    icon(format!("{beast}-{other}"), &relics::duo(b, c));
                }
            }
            for i in 0..4 {
                out.push(shoot(format!("life-{i}"), &ui::life(i), icon_view(SCALE, 15., 80.)));
            }
            out.push(shoot("purse".into(), &props::coin(28.), icon_view(SCALE * 1.4, 14., 74.)));
            out.push(shoot("spark".into(), &props::mote(), icon_view(SCALE * 1.4, 18., 74.)));
        }
        _ => panic!("no such group: {name}"),
    }
    out
}

pub fn sign(out: &Path) {
    let view = View { frame: [-51.2, -51.2, 51.2, 51.2], samples: 2, ..icon_view(10., 0., 18.) };
    Bitmap::from(&render(&ui::sign(), view)).save(&out.join("sign.png"));
}

pub fn title(out: &Path) {
    let (title, half) = ui::title();
    let view = View { frame: [-half - 14., -64., half + 30., 50.], samples: 3, ground: true, ..icon_view(3., 0., 28.) };
    // Standing on the page, so that it throws a shadow on it.
    Bitmap::from(&render(&title.map(|s| s.at(v(0., 0., 5.))), view)).save(&out.join("title.png"));
}

pub fn interface(out: &Path) {
    let flat = |m: &Model, rx: f32, ry: f32, tilt: f32, scale: f32| {
        let view = View { frame: [-rx, -ry, rx, ry], samples: 3, ..icon_view(scale, 0., tilt) };
        Bitmap::from(&render(m, view))
    };
    for (name, m) in [("ram", beasts::ram()), ("vixen", beasts::vixen()), ("owl", beasts::owl()), ("toad", beasts::toad()), ("hare", beasts::hare()), ("magpie", beasts::magpie())] {
        flat(&m, 72., 76., 80., 2.5).save(&out.join(format!("beast-{name}.png")));
    }
    flat(&ui::panel(), 60., 60., 0., 2.).save(&out.join("panel.png"));
    flat(&ui::socket(), 32., 32., 0., 2.).save(&out.join("socket.png"));
    flat(&ui::hoop(), 47., 47., 0., 2.5).save(&out.join("hoop.png"));
    for i in 0..3 {
        flat(&ui::button(i), 61., 19., 0., 2.).save(&out.join(format!("button-{i}.png")));
    }
    // Skins of the heroes' balls, unrolled.
    let (w, h) = (192, 96);
    let mut skins = Bitmap::new(w, h * 4);
    for (row, hero) in [0, 1, 4, 3].into_iter().enumerate() {
        for y in 0..h {
            for x in 0..w {
                let (s, c) = ((x as f32 + 0.5) / w as f32 * 6.2832).sin_cos();
                let (sb, cb) = ((y as f32 + 0.5) / h as f32 * 3.1416).sin_cos();
                let c = ui::ball_skin(hero, v(c * sb, s * sb, cb));
                let byte = |f: f32| (f.clamp(0., 1.).powf(1. / 2.2) * 255.) as u8;
                skins.px[(row * h + y) * w + x] = [byte(c.x), byte(c.y), byte(c.z), 255];
            }
        }
    }
    skins.save(&out.join("balls.png"));
    // Banner for the title screen: the lantern and its mushrooms.
    let mut still = Model::new();
    still.put(&decor::lantern(&table::theme("moss")), V3::default());
    flat(&still, 20., 44., 60., 2.).save(&out.join("lantern.png"));
}

/// Scenery for both sides of the page.
pub fn flank(id: &str, out: &Path) {
    let mood = crate::render::Mood { key: v(0.62, 0.56, 0.5), sky: v(0.12, 0.15, 0.24), bounce: v(0.1, 0.08, 0.08) };
    let view = View { tilt: 86., scale: 1.6, frame: [-80., -520., 80., 6.], samples: 2, ground: false, outline: 0.8, mood, only_lamp: None };
    Bitmap::from(&render(&life::flank(id), view)).save(&out.join(format!("flank-{id}.png")));
}
