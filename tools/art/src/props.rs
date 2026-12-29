//! Things that stand on the tables: bumpers, stones, chests, doors, flippers.
use crate::math::*;
use crate::paint::*;
use crate::scene::Model;
use crate::sdf::*;
use crate::table::{theme, Theme};

const O: V3 = v(0., 0., 0.);

pub fn brass() -> Mat {
    metal(0x3b2814, 0xa07434, 0xf6d88c)
}
pub fn iron() -> Mat {
    metal(0x1b1c24, 0x525864, 0xb0b8c4)
}
pub fn oak() -> Mat {
    wood(0x331d10, 0x7a4c2a, 0xbe8850)
}

/// A bumper. `hit` runs from 0 at rest to 1 squashed and shining.
pub fn bumper(id: &str, hit: f32) -> Model {
    let mut m = Model::new();
    let sink = 1. - hit * 0.22;
    let wide = 1. + hit * 0.1;
    match id {
        "moss" => {
            m.add(post(O, 20. * sink, 14., 11., 3.).rough(0.6, 5.), skin(0x7a6248, 0xc9b28c, 0xf4e6c0));
            m.add(ring(v(0., 0., 3.), 17., 3.2).rough(0.6, 4.), brass());
            let at = v(0., 0., 17. * sink);
            let cap = egg(at, v(22. * wide, 22. * wide, 17. * sink)).keep(block(at + v(0., 0., 15.), v(40., 40., 16.), 0.)).rough(0.5, 8.);
            m.add(cap, skin(0x5a1420, 0xb0302a, 0xf08048).gloss(0.6).lit(hit * 0.9));
            for (a, r, s) in [(20f32, 0.45, 4.6), (85., 0.72, 3.4), (150., 0.42, 3.8), (205., 0.78, 3.6), (268., 0.5, 5.), (325., 0.8, 3.)] {
                let (sn, c) = a.to_radians().sin_cos();
                let z = (1. - r * r as f32).sqrt() * 17. * sink;
                m.add(egg(at + v(c * r * 22. * wide, sn * r * 22. * wide, z), v(s, s, s * 0.7)), skin(0xb89a74, 0xf2dfb4, 0xfff6dc).lit(0.1 + hit * 1.2));
            }
        }
        "forge" => {
            m.add(post(O, 9., 20., 19., 2.), iron());
            m.add(ring(v(0., 0., 9.), 18.5, 2.6), brass());
            m.add(egg(v(0., 0., 11.), v(15.5, 15.5, 15. * sink)), glow(0xff7a26, 0.75 + hit * 1.9));
            for i in 0..6 {
                let a = (i as f32 * 60.).to_radians();
                let (s, c) = a.sin_cos();
                m.add(chain(&[(v(c * 18., s * 18., 9.), 2.6), (v(c * 14.5 * wide, s * 14.5 * wide, 9. + 12. * sink), 2.3), (v(c * 3., s * 3., 9. + 19. * sink), 2.1)], 2.), iron());
                m.add(ball(v(c * 20., s * 20., 6.), 2.), brass());
            }
            m.add(post(v(0., 0., 7. + 19. * sink), 5., 6., 4., 1.5), brass());
        }
        "library" => {
            // A globe of somewhere else.
            m.add(post(O, 6., 18., 16., 2.), oak());
            m.add(ring(v(0., 0., 6.), 16., 2.2), brass());
            let at = v(0., 0., 8. + 11. * sink);
            let (sea, land) = (skin(0x103048, 0x2c7c98, 0xa8ecf4).gloss(1.3).lit(hit * 0.8), skin(0x5a3c10, 0xd8a840, 0xfff0a8).gloss(0.8).lit(hit));
            m.picked(egg(at, v(15.4 * wide, 15.4 * wide, 14.4 * sink)), sea, move |p, _| if fbm(p / 9. + v(3., 7., 1.), 3) > 0.52 { land } else { sea });
            m.add(ring(O, 16.6 * wide, 1.7).rx(64.).at(at), brass());
            m.add(ball(at + v(0., 0., 14.6 * sink), 2.6), brass());
        }
        "garden" => {
            // A bud on a cushion of leaves, with the moon inside.
            let leaf = moss(0x143a34, 0x34806c, 0xa8ecc0);
            for i in 0..7 {
                m.add(egg(v(0., 13., 0.), v(6.6, 9.4, 2.)).rx(-10.).rz(i as f32 * 51.4).at(v(0., 0., 4.)), leaf);
            }
            m.add(egg(v(0., 0., 7. + 7. * sink), v(11., 11., 11. * sink)), glow(0xffe6a0, 0.9 + hit * 1.8));
            for i in 0..6 {
                let petal = cloth(0x5a1448, 0xd04c98, 0xffc0e0).lit(0.12 + hit * 0.9);
                m.add(egg(v(0., 9.6 * wide, 3.), v(7.6, 4.2, 12.6 * sink)).rx(-(6. + hit * 16.)).rz(i as f32 * 60.).at(v(0., 0., 9.)), petal);
            }
        }
        _ => {
            m.add(post(O, 8., 19., 17., 2.5).rough(0.7, 6.), stone(0x3c4864, 0x7c8eaa, 0xd4e0ea));
            m.add(ring(v(0., 0., 8.), 15.5, 2.4), metal(0x3a4660, 0x90a2bc, 0xf0f8ff));
            let gem = custom(v(0., 0., 20.), 21., move |p| {
                let q = v(p.x / wide, p.y / wide, (p.z - 8.) / sink);
                let a = q.y.atan2(q.x);
                let r = (q.x * q.x + q.y * q.y).sqrt();
                let k = (((a / 0.7854).fract() + 1.).fract() - 0.5) * 0.7854;
                let side = r * k.cos();
                let girdle = side - 15.;
                let crown = (side * 0.62 + q.z * 0.78) - 18.4;
                girdle.max(crown).max(q.z - 18.).max(-q.z) * 0.8 - 0.8
            });
            m.add(gem, ice(0x1c5a9a, 0x54acec, 0xe4faff).lit(0.12 + hit * 1.1));
            for i in 0..4 {
                let (s, c) = (45. + i as f32 * 90_f32).to_radians().sin_cos();
                m.add(chain(&[(v(c * 17., s * 17., 6.), 2.6), (v(c * 17.5, s * 17.5, 16.), 2.1), (v(c * 13.5, s * 13.5, 23.), 1.)], 2.), metal(0x3a4660, 0x90a2bc, 0xf0f8ff));
            }
        }
    }
    m
}

/// A standing stone that sinks when struck. `state`: 0 up, 1 up and shining, 2 sunk.
pub fn rune(state: u8, sign: usize) -> Model {
    let mut m = Model::new();
    let grey = stone(0x33363e, 0x737880, 0xbcbcae);
    let light = glow(0x7cf0ff, if state == 1 { 2. } else { 0.4 });
    m.add(post(O, 3., 14., 13., 1.2).rough(0.6, 4.), stone(0x2a2c32, 0x565a60, 0x909088));
    if state == 2 {
        m.add(block(v(0., 0., 3.), v(9., 5.5, 1.8), 1.).rough(0.5, 4.), grey);
        return m;
    }
    m.add(block(v(0., 0., 15.), v(9.5, 5.5, 15.), 2.6).ry(2.).rough(1.1, 7.), grey);
    m.add(egg(v(0., 0., 29.), v(8.5, 5., 5.)).rough(0.9, 5.), grey);
    let strokes: &[(f32, f32, f32, f32)] = match sign % 4 {
        0 => &[(-3., 8., -3., 24.), (-3., 24., 4., 18.), (4., 18., -3., 14.)],
        1 => &[(0., 7., 0., 25.), (-4.5, 20., 0., 15.), (4.5, 20., 0., 15.)],
        2 => &[(-4., 8., 4., 16.), (4., 16., -4., 24.), (-4., 16., 4., 24.)],
        _ => &[(-3.5, 8., -3.5, 24.), (3.5, 8., 3.5, 24.), (-3.5, 18., 3.5, 14.)],
    };
    for &(x0, z0, x1, z1) in strokes {
        m.add(limb(v(x0, 5.6, z0), v(x1, 5.6, z1), 1.15, 1.15), light);
    }
    m
}

pub fn torch(lit: bool) -> Model {
    let mut m = Model::new();
    m.add(post(O, 3., 9., 7., 1.), iron());
    m.add(limb(v(0., 0., 2.), v(0., 0., 17.), 2.8, 2.2), iron());
    let bowl = egg(v(0., 0., 24.), v(9.5, 9.5, 8.)).cut(egg(v(0., 0., 27.), v(7.6, 7.6, 7.))).cut(block(v(0., 0., 36.), v(20., 20., 9.), 0.));
    m.add(bowl, brass());
    m.add(ring(v(0., 0., 26.6), 9., 1.3), brass());
    if lit {
        m.add(egg(v(0., 0., 24.), v(7., 7., 4.)).rough(1.6, 3.), glow(0xffa030, 2.4));
    } else {
        m.add(egg(v(0., 0., 23.), v(7., 7., 3.5)).rough(2., 3.), stone(0x121014, 0x2a2628, 0x4a4444));
    }
    m
}

pub fn chest(open: f32, rich: bool) -> Model {
    let mut m = Model::new();
    let wood = if rich { crate::paint::wood(0x2a1236, 0x5c2c74, 0x9a5cb0) } else { oak() };
    let band = if rich { brass() } else { iron() };
    let (w, d) = (15., 10.);
    let mut tub = block(v(0., 0., 7.), v(w, d, 7.), 1.5);
    if open > 0. {
        tub = tub.cut(block(v(0., 0., 12.), v(w - 2.5, d - 2.5, 7.), 1.));
        m.add(egg(v(0., 0., 9.), v(w - 3., d - 3., 4.)).rough(1.6, 2.5), metal(0x5a3a10, 0xd09a30, 0xffe890).lit(0.5));
    }
    m.add(tub.rough(0.3, 4.), wood);
    let half = |r: f32, w: f32| {
        custom(v(0., 0., 0.), 20., move |p| {
            let r2 = (p.y * p.y + (p.z * 1.15).powi(2)).sqrt() - r;
            r2.max(p.x.abs() - w).max(-p.z) * 0.85
        })
    };
    let lid = |s: Shape| s.at(v(0., d, 0.)).rx(open * 105.).at(v(0., -d, 14.2));
    m.add(lid(half(d, w).rough(0.3, 4.)), wood);
    for x in [-10., 10.] {
        m.add(block(v(x, 0., 7.), v(2., d + 1., 7.2), 0.6), band);
        m.add(lid(half(d + 1., 2.).at(v(x, 0., 0.))), band);
    }
    m.add(block(v(0., d + 0.6, 12.), v(3.4, 1.3, 4.), 0.8), brass());
    m.add(ball(v(0., d + 2., 12.), 1.2), plain(0x100c10));
    m
}

pub fn crack(id: &str) -> Model {
    let mut m = Model::new();
    let t = theme(id);
    for (x, y, z, r, k) in [(-10., -3., 9., 12., 1), (9., -5., 10., 13., 2), (0., 6., 7., 10., 3), (15., 7., 4., 6.5, 4), (-14., 8., 4., 6., 5)] {
        m.add(block(O, v(r, r * 0.8, r * 0.85), r * 0.35).rx(k as f32 * 21.).rz(k as f32 * 47.).at(v(x, y, z)).rough(1.6, 8.), t.rock.shade(1.15));
    }
    for (a, b) in [((-7., 14., 12.), (2., 13., 19.)), ((2., 13., 19.), (9., 9., 13.)), ((2., 13., 19.), (0., 6., 24.))] {
        let f = |p: (f32, f32, f32)| v(p.0, p.1, p.2);
        m.add(limb(f(a), f(b), 0.8, 0.8), glow(0xffd070, 1.1));
    }
    m
}

/// A flipper, turned to `degrees` in the plane of the table, with the pivot at the origin.
pub fn flipper(length: f32, degrees: f32) -> Model {
    let mut m = Model::new();
    let bat = |r0: f32, r1: f32, z0: f32, z1: f32, round: f32| {
        custom(v(length / 2., 0., (z0 + z1) / 2.), length / 2. + r0 + 2., move |p| {
            let t = (p.x / length).clamp(0., 1.);
            let side = ((p.x - t * length).powi(2) + p.y * p.y).sqrt() - (r0 + (r1 - r0) * t) + round;
            let ends = (p.z - (z0 + z1) / 2.).abs() - (z1 - z0) / 2. + round;
            (side.max(ends).min(0.) + v(side.max(0.), ends.max(0.), 0.).len() - round) * 0.95
        })
    };
    let mut put = |s: Shape, mat: Mat| {
        m.add(s.rz(degrees), mat);
    };
    put(bat(11., 7., 2., 13., 2.), cloth(0x4a1216, 0xa42c28, 0xe87050));
    put(bat(9.6, 5.8, 0., 17., 2.), wood(0x3a2012, 0x8a5830, 0xd8a468));
    put(bat(4.6, 2.2, 14., 18.4, 1.), brass());
    put(post(O, 21., 7.4, 6.4, 1.6), brass());
    put(egg(v(0., 0., 20.6), v(4., 4., 2.4)), iron());
    put(ball(v(length, 0., 16.6), 2.4), brass());
    m
}

/// A door in one of the archways, seen from inside the wall's own frame.
pub fn door(id: &str) -> Model {
    let mut m = Model::new();
    let half = 23.;
    let slab = block(v(0., 0., 16.), v(half, 2.4, 19.), 0.8)
        .join(egg(v(0., 0., 34.), v(half, 4., 26.)).keep(block(v(0., 0., 60.), v(40., 2.4, 27.), 0.)));
    match id {
        "forge" => {
            m.add(slab, iron());
            for z in [10., 34.] {
                m.add(block(v(0., 2.6, z), v(half - 1., 1.4, 3.), 0.6), metal(0x3a2014, 0x8c5430, 0xe0a068));
                for x in [-16., -5.5, 5.5, 16.] {
                    m.add(ball(v(x, 4., z), 1.6), brass());
                }
            }
            m.add(ring(O, 5., 1.4).rx(90.).at(v(0., 4.6, 21.)), brass());
        }
        _ => {
            let planks = match id {
                "moss" | "library" => oak(),
                "garden" => wood(0x3c3854, 0x8c84a8, 0xe0d8f0),
                _ => wood(0x2c2430, 0x6a5660, 0xb0a09c),
            };
            let grooves = custom(v(0., 0., 30.), 45., |p| (((p.x / 9.).fract() + 1.).fract() - 0.5).abs() * 9. - 0.7);
            m.add(slab.cut(grooves.keep(block(v(0., 4., 30.), v(40., 3., 40.), 0.))), planks);
            let band = if id == "moss" || id == "library" { iron() } else { metal(0x3a4660, 0x90a2bc, 0xf0f8ff) };
            for z in [9., 35.] {
                m.add(limb(v(-half + 2., 3., z), v(half - 10., 3.2, z), 1.9, 1.2), band);
            }
            m.add(ring(O, 4., 1.2).rx(90.).at(v(13., 4.2, 22.)), brass());
        }
    }
    m
}

/// The plunger: a brass bell-pull on a spring, `drawn` from 0 to 1.
pub fn plunger(drawn: f32) -> Model {
    let mut m = Model::new();
    let back = drawn * 34.;
    m.add(limb(v(0., back, 11.), v(0., 74., 11.), 2.4, 2.4), iron());
    let turns = 8;
    let gap = (64. - back) / turns as f32;
    for i in 0..turns {
        m.add(ring(O, 7., 1.5).rx(84.).at(v(0., back + 6. + gap * i as f32, 11.)), metal(0x2a2c34, 0x848c98, 0xf0f4f8));
    }
    m.add(post(O, 7., 10.5, 9., 2.).rx(-90.).at(v(0., back, 11.)), brass());
    m
}

/// The little gate that whirls in an orbit. `turn` in degrees.
pub fn spinner(turn: f32) -> Model {
    let mut m = Model::new();
    let plate = block(O, v(13., 1.2, 9.), 0.8);
    m.add(plate.rx(turn).at(v(0., 0., 17.)), brass());
    m.add(egg(O, v(4., 1.8, 4.)).rx(turn).at(v(0., 0., 17.)), glow(0xffb050, 0.9));
    m.add(limb(v(-19., 0., 17.), v(19., 0., 17.), 1.3, 1.3), iron());
    m
}

pub fn coin(turn: f32) -> Model {
    let mut m = Model::new();
    let gold = metal(0x6a4210, 0xdca030, 0xfff0a0);
    m.add(post(v(0., 0., -1.2), 2.4, 6., 6., 0.7).rx(90.).rz(turn).at(v(0., 0., 7.)), gold);
    m.add(ring(O, 4.4, 0.7).rx(90.).rz(turn).at(v(0., 0., 7.)).grow(0.6), gold);
    m
}

pub fn heart(full: f32) -> Shape {
    let lobe = limb(v(3.7, 0., 3.4), v(0., 0., -6.2), 5.1, 1.5);
    lobe.both().blend(ball(O, 2.), 2.).stretch(v(1., 0.72, 1.)).scale(full)
}

pub fn heart_model() -> Model {
    let mut m = Model::new();
    m.add(heart(0.9).at(v(0., 0., 9.)), skin(0x6a0c1c, 0xd8283a, 0xff8a7c).gloss(1.2).lit(0.25));
    m
}

/// A spark of a freed creature: what the lantern feeds on.
pub fn mote() -> Model {
    let mut m = Model::new();
    let gem = custom(v(0., 0., 7.), 8., |p| {
        let q = v(p.x.abs(), p.y.abs(), (p.z - 7.).abs());
        ((q.x + q.y) * 0.75 + q.z * 0.6 - 4.2) * 0.7
    });
    m.add(gem, ice(0x1a7a5a, 0x58e8a8, 0xeafff0).lit(0.7));
    m
}

pub fn shot(id: &str) -> Model {
    let mut m = Model::new();
    let at = v(0., 0., 10.);
    match id {
        "moss" => {
            m.add(ball(at, 5.2).rough(0.8, 3.), skin(0x2c4a14, 0x7ab030, 0xe8f890).lit(0.5));
            for i in 0..6 {
                let (s, c) = (i as f32 * 1.047).sin_cos();
                m.add(limb(at, at + v(c * 7.6, s * 7.6, 1.5), 1.8, 0.4), moss(0x1c3a14, 0x4a7a28, 0xa8c850));
            }
        }
        "forge" => {
            m.add(ball(at, 5.4).rough(1.3, 3.), glow(0xff8a2c, 2.));
        }
        "library" => {
            m.add(ball(at, 5.4).rough(1.2, 3.), skin(0x140c3c, 0x5c48d0, 0xd0c4ff).gloss(1.6).lit(0.4));
        }
        "garden" => {
            for i in 0..5 {
                m.add(egg(v(0., 4.4, 0.), v(3., 4.6, 2.)).rz(i as f32 * 72.).at(at), cloth(0x5a1448, 0xe060a8, 0xffd0e8).lit(0.6));
            }
            m.add(ball(at, 2.8), glow(0xfff0a0, 1.6));
        }
        _ => {
            m.put(&crate::decor::shards(9., ice(0x2464a8, 0x74c4f8, 0xf0fcff).lit(0.5), 3), v(0., 0., 5.));
            m.add(ball(at, 4.4).rough(0.8, 2.), ice(0x2464a8, 0x74c4f8, 0xf0fcff).lit(0.6));
        }
    }
    m
}

/// The arrows set into the floor, dark or shining.
pub fn arrow(theme: &Theme, lit: bool) -> Model {
    let mut m = Model::new();
    let tip = vec![(0., -13.), (9., 1.), (4., 0.), (3., 12.), (-3., 12.), (-4., 0.), (-9., 1.)];
    m.add(slab(tip.clone(), -1., 0.6, 1.6), theme.inlay);
    m.add(slab(tip, 0., 1.2, 0.2), if lit { glow(0xffc860, 1.7) } else { ice(0x3a2a1c, 0x6a5230, 0x9a8050).gloss(0.4) });
    m
}
