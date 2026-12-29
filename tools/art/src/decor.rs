//! What grows, lies and hangs about. Few things, all of them off the ball's way.
use crate::math::*;
use crate::paint::*;
use crate::scene::Model;
use crate::sdf::*;
use crate::table::{Shell, Theme};

const O: V3 = v(0., 0., 0.);

pub fn mushroom(h: f32, r: f32, cap: Mat, seed: i32) -> Model {
    let mut m = Model::new();
    let lean = (hash(seed, 1, 1) - 0.5) * h * 0.3;
    let top = v(lean, 0., h);
    m.add(limb(v(0., 0., 0.), top, r * 0.32, r * 0.24), skin(0x6f6250, 0xc8b896, 0xf6ecce));
    m.add(egg(top, v(r, r, r * 0.72)).keep(block(top + v(0., 0., r * 0.5), v(r * 1.2, r * 1.2, r * 0.56), 0.)), cap);
    for i in 0..4 {
        let a = i as f32 * 1.7 + seed as f32;
        let q = v(a.cos() * r * 0.58, a.sin() * r * 0.5, r * 0.53);
        m.add(egg(top + q, v(r * 0.15, r * 0.15, r * 0.1)), skin(0xb09a78, 0xeedcb4, 0xfff8e0));
    }
    m
}

pub fn fern(size: f32, green: Mat, seed: i32) -> Model {
    let mut m = Model::new();
    for i in 0..9 {
        let a = i as f32 / 9. * 6.283 + hash(seed, i, 2) * 0.6;
        let reach = size * (0.85 + 0.4 * hash(seed, i, 3));
        // One frond: a flat leaf bent over its length, with a rib.
        let leaf = custom(v(reach * 0.5, 0., size * 0.4), reach * 0.75, move |p| {
            let t = (p.x / reach).clamp(0., 1.);
            let bend = size * 0.72 * (t * 3.1).sin() * (1. - t * 0.3);
            let teeth = 0.8 + 0.2 * (p.x * 1.7).cos();
            let half = reach * 0.17 * (t * 3.1).sin().max(0.) * teeth + 0.3;
            let q = v((p.x - t * reach).abs(), p.y.abs() - half, (p.z - bend - p.y.abs() * 0.3).abs() - 0.7);
            q.x.max(q.y).max(q.z) * 0.45
        });
        m.add(leaf.rz(a.to_degrees()), green);
    }
    m
}

pub fn shards(size: f32, mat: Mat, seed: i32) -> Model {
    let mut m = Model::new();
    for i in 0..5 {
        let a = hash(seed, i, 1) * 6.283;
        let lean = if i == 0 { 6. } else { 22. + hash(seed, i, 2) * 20. };
        let h = size * if i == 0 { 1. } else { 0.4 + hash(seed, i, 3) * 0.35 };
        let w = h * 0.2 + 1.;
        let shape = custom(v(0., 0., h / 2.), h * 0.62, move |p| {
            let r = w * smoothstep(-0.2 * h, 0.2 * h, p.z).min((h - p.z) / (h * 0.32)).clamp(0., 1.);
            let hexa = (p.x.abs() * 0.866 + p.y.abs() * 0.5).max(p.y.abs());
            (hexa - r).max(p.z - h).max(-p.z) * 0.55
        });
        m.add(shape.ry(lean).rz(a.to_degrees()), mat);
    }
    m
}

pub fn root(points: &[(f32, f32, f32)], thick: f32) -> Shape {
    let n = points.len();
    let list: Vec<(V3, f32)> =
        points.iter().enumerate().map(|(i, p)| (v(p.0, p.1, p.2), thick * (1. - 0.75 * i as f32 / (n - 1) as f32))).collect();
    chain(&list, 3.).rough(0.7, 5.)
}

pub fn lantern(theme: &Theme) -> Model {
    let mut m = Model::new();
    m.add(limb(v(0., 0., 0.), v(0., 0., 34.), 2.6, 2.), theme.timber);
    m.add(limb(v(0., 0., 33.), v(9., 3., 37.), 1.8, 1.4), theme.timber);
    m.add(egg(v(9., 4., 26.), v(4.4, 4.4, 5.6)), glow(theme.lamp, 1.7));
    m.add(post(v(9., 4., 30.), 4., 5.2, 1.6, 0.8), theme.iron);
    m.add(post(v(9., 4., 19.5), 2., 4., 4., 0.8), theme.iron);
    m.lamp(v(9., 9., 27.), theme.lamp, 1.7, 110.);
    m
}

fn moss(m: &mut Model, theme: &Theme) {
    let bark = wood(0x33251a, 0x6d5438, 0xae9464);
    let red = skin(0x5a1420, 0xb03a2c, 0xf08850).gloss(0.45);
    let teal = skin(0x0e3c48, 0x1f8a8c, 0x9af4d8).lit(0.35);
    let green = Mat { grain: Grain::Moss, ..moss_leaf() };
    // Roots of the tree above, hanging over the corners.
    m.add(root(&[(-20., 40., 78.), (22., 92., 74.), (44., 128., 56.), (40., 168., 44.), (14., 214., 46.)], 13.), bark);
    m.add(root(&[(30., 30., 84.), (88., 58., 80.), (126., 76., 62.), (136., 92., 30.)], 9.), bark);
    m.add(root(&[(660., 60., 80.), (604., 84., 74.), (560., 86., 62.), (522., 74., 74.)], 11.), bark);
    m.add(root(&[(650., 150., 64.), (630., 220., 52.), (640., 330., 46.), (628., 400., 42.)], 9.), bark);
    for (x, y, z, h, r, seed) in [(2., 262., 46., 20., 12., 1), (-12., 286., 44., 13., 8., 2), (70., 1088., 38., 26., 17., 3), (104., 1120., 38., 16., 10., 4), (640., 520., 40., 18., 11., 5)] {
        m.put(&mushroom(h, r, red, seed), v(x, y, z));
    }
    for (x, y, z, h, r, seed) in [(496., 1092., 38., 24., 14., 6), (524., 1120., 38., 15., 9., 7), (470., 1132., 38., 12., 7., 8), (-8., 640., 42., 18., 10., 9), (6., 662., 40., 11., 6.5, 10)] {
        m.put(&mushroom(h, r, teal, seed), v(x, y, z));
        m.lamp(v(x, y + 10., z + h), 0x50f0c8, 0.55, 58.);
    }
    for (x, y, z, s, seed) in [(48., 1130., 38., 20., 1), (556., 1090., 40., 18., 2), (4., 880., 42., 14., 3), (642., 740., 42., 15., 4), (560., 62., 80., 18., 5), (4., 440., 44., 15., 6)] {
        m.put(&fern(s, green, seed), v(x, y, z));
    }
    m.put(&lantern(theme), v(138., 74., 92.));
    m.put(&lantern(theme), v(464., 74., 92.));
}

pub fn moss_leaf() -> Mat {
    crate::paint::moss(0x1d3a1e, 0x4c7a30, 0xb6c85a)
}

fn forge(m: &mut Model, theme: &Theme) {
    let hot = glow(0xff7a22, 1.7);
    let copper = metal(0x40200f, 0x9c5a30, 0xf0b078);
    // Pipes round the corners, a cog in the wall, molten metal in a gutter along the bottom.
    let pipe = |points: &[(f32, f32, f32)], r: f32| {
        let list: Vec<(V3, f32)> = points.iter().map(|p| (v(p.0, p.1, p.2), r)).collect();
        chain(&list, 2.)
    };
    m.add(pipe(&[(-20., 480., 52.), (0., 380., 52.), (0., 200., 58.), (30., 110., 78.), (96., 56., 88.), (140., 50., 92.)], 8.), copper);
    m.add(pipe(&[(660., 300., 54.), (640., 200., 60.), (606., 110., 78.), (540., 56., 90.), (486., 50., 92.)], 8.), copper);
    for (x, y, z, a) in [(0., 300., 54., 90.), (0., 220., 56., 90.), (64., 80., 84., 150.), (640., 240., 57., 90.), (572., 80., 86., 30.)] {
        m.add(ring(v(0., 0., 0.), 8.6, 2.2).ry(90.).rz(a).at(v(x, y, z)), theme.iron);
    }
    let cog = |r: f32| {
        let teeth = block(v(r + 2., 0., 0.), v(4.5, 4., 4.), 1.).around_z(12);
        post(v(0., 0., -4.), 8., r, r, 1.).join(teeth).cut(post(v(0., 0., -9.), 18., r * 0.62, r * 0.62, 0.5))
            .join(block(v(0., 0., 0.), v(r * 0.75, 3., 3.), 1.).around_z(3)).join(post(v(0., 0., -6.), 12., r * 0.25, r * 0.22, 1.))
    };
    m.add(cog(34.).at(v(76., 1096., 46.)), metal(0x2a1f1c, 0x74584a, 0xd0a888));
    m.add(cog(20.).rz(14.).at(v(132., 1136., 46.)), copper);
    m.add(cog(26.).rz(9.).at(v(522., 1104., 46.)), metal(0x2a1f1c, 0x74584a, 0xd0a888));
    // An anvil nobody carried away.
    let anvil = block(v(0., 0., 20.), v(15., 7., 5.), 1.5).join(limb(v(14., 0., 21.), v(25., 0., 23.), 4.6, 1.)).blend(block(v(0., 0., 9.), v(7., 5., 8.), 1.), 4.).join(block(v(0., 0., 2.), v(11., 7., 3.), 1.));
    m.add(anvil.rz(-18.).at(v(466., 1136., 42.)), theme.iron);
    for (x, y, z, r) in [(-6., 700., 44., 11.), (642., 640., 44., 12.), (-10., 860., 42., 9.), (640., 880., 42., 10.)] {
        m.add(post(v(x, y, z), 6., r + 3., r + 4., 1.5), theme.iron);
        m.add(egg(v(x, y, z + 6.), v(r, r, 4.)).rough(1.6, 3.), hot);
        m.lamp(v(x, y, z + 22.), 0xff7a2a, 1.3, 92.);
    }
    for (x, y, seed) in [(196., 1108., 1), (400., 1108., 2)] {
        m.put(&shards(9., stone(0x1a161a, 0x3a3032, 0x705c54), seed), v(x, y, 0.));
    }
    m.put(&lantern(theme), v(138., 74., 92.));
    m.put(&lantern(theme), v(464., 74., 92.));
}

fn frost(m: &mut Model, theme: &Theme) {
    let blue = ice(0x1c4a86, 0x5aa4dc, 0xd8f6ff);
    for (x, y, z, s, seed) in [(-4., 180., 46., 34., 1), (76., 1100., 36., 40., 2), (118., 1138., 34., 22., 3), (520., 1100., 36., 32., 4), (646., 560., 42., 26., 5), (-10., 700., 40., 24., 6), (590., 70., 80., 30., 7)] {
        m.put(&shards(s, blue, seed), v(x, y, z));
        m.lamp(v(x, y + 16., z + s * 0.5), 0x6cc0ff, 0.5, 64.);
    }
    // Icicles under the coping.
    for i in 0..22 {
        let x = 146. + i as f32 * 14.3 + hash(i, 1, 1) * 6.;
        if [190., 298., 406.].iter().any(|g: &f32| (g - x).abs() < 7.) {
            continue;
        }
        let l = 7. + hash(i, 2, 1) * 13.;
        m.add(limb(v(x, 83., 90.), v(x, 83., 90. - l), 2.6, 0.3), blue);
    }
    m.put(&lantern(theme), v(138., 74., 92.));
    m.put(&lantern(theme), v(464., 74., 92.));
}

/// Bookcases against the rock, stacks nobody returned, and candles that never burn down.
fn library(m: &mut Model, theme: &Theme) {
    let case = wood(0x2e1a16, 0x6a4430, 0xb48058);
    let spines = [cloth(0x4a1420, 0xa03440, 0xe88878), cloth(0x16304c, 0x346894, 0x8cc0e0), cloth(0x1c3c24, 0x44805c, 0xa8d8a0), cloth(0x4c3410, 0xa87c30, 0xf0d080), cloth(0x34204c, 0x6c4c9c, 0xc0a0e8)];
    let page = skin(0x8c7c60, 0xe0d0ac, 0xfff8e0);
    let shelf = |m: &mut Model, x: f32, y: f32, z: f32, long: f32, turn: f32, seed: i32| {
        let mut s = Model::new();
        s.add(block(v(0., -5., 20.), v(long, 3., 24.), 1.5), case);
        for h in [0., 21., 42.] {
            s.add(block(v(0., 2., h), v(long + 1., 8., 1.8), 0.8), case);
        }
        for side in [-1., 1.] {
            s.add(block(v(side * long, 2., 21.), v(2., 8.6, 23.), 0.8), case);
        }
        for (row, h) in [2., 23.].iter().enumerate() {
            let mut at = -long + 4.;
            let mut i = 0;
            while at < long - 5. {
                let w = 2. + hash(seed, i, row as i32) * 2.4;
                let tall = 6. + hash(seed, i, 7 + row as i32) * 2.6;
                // Here and there one is missing.
                if hash(seed, i, 21) > 0.12 {
                    s.add(block(v(at + w, 3., h + tall), v(w * 0.92, 5., tall), 0.7), spines[(hash(seed, i, 5) * 4.99) as usize]);
                }
                at += w * 2.;
                i += 1;
            }
        }
        m.put(&s.map(|p| p.rz(turn)), v(x, y, z));
    };
    for (i, (x, y, turn)) in [(-6., 214., 14.), (-10., 372., -8.), (-8., 548., 10.), (-10., 704., -6.), (-6., 960., 12.), (644., 316., -10.), (646., 470., 8.), (644., 640., -12.), (646., 800., 6.)].iter().enumerate() {
        shelf(m, *x, *y, 40., 19., *turn, i as i32 + 1);
    }
    let stack = |m: &mut Model, x: f32, y: f32, z: f32, n: i32, seed: i32| {
        for i in 0..n {
            let r = 11. + hash(seed, i, 1) * 5.;
            let a = hash(seed, i, 2) * 70. - 35.;
            let up = z + i as f32 * 5.6;
            m.add(block(O, v(r, r * 0.72, 2.7), 0.8).rz(a).at(v(x, y, up + 2.7)), spines[(hash(seed, i, 3) * 4.99) as usize]);
            m.add(block(O, v(r * 0.95, r * 0.7, 1.9), 0.3).rz(a).at(v(x, y + 0.9, up + 2.7)), page);
        }
    };
    for (x, y, z, n, seed) in [(74., 1096., 38., 5, 1), (112., 1134., 36., 3, 2), (516., 1096., 38., 4, 3), (478., 1136., 36., 2, 4), (4., 900., 40., 3, 5), (640., 900., 40., 4, 6)] {
        stack(m, x, y, z, n, seed);
    }
    let candle = |m: &mut Model, x: f32, y: f32, z: f32, h: f32| {
        m.add(post(v(x, y, z), h, 3.4, 3., 1.).rough(0.5, 2.), skin(0x9a8a6a, 0xf0e4c4, 0xffffff));
        m.add(egg(v(x, y, z + h + 4.), v(1.8, 1.8, 4.)), glow(0xffd070, 2.4));
        m.lamp(v(x, y + 8., z + h + 6.), theme.lamp, 1.2, 92.);
    };
    for (x, y, z, h) in [(52., 1118., 38., 14.), (92., 1070., 40., 9.), (540., 1112., 38., 13.), (4., 460., 42., 11.), (638., 560., 42., 12.), (640., 230., 46., 10.), (2., 296., 46., 12.)] {
        candle(m, x, y, z, h);
    }
    // Pages that got away.
    for i in 0..9 {
        let (x, y) = (30. + hash(i, 1, 41) * 100. + if i % 2 == 0 { 0. } else { 420. }, 1050. + hash(i, 2, 41) * 90.);
        m.add(block(O, v(6., 4.4, 0.4), 0.2).ry(hash(i, 3, 41) * 30. - 15.).rz(hash(i, 4, 41) * 180.).at(v(x, y, 48. + hash(i, 5, 41) * 6.)), page);
    }
    m.put(&lantern(theme), v(138., 74., 92.));
    m.put(&lantern(theme), v(464., 74., 92.));
}

pub fn bloom(r: f32, petal: Mat, heart: Mat, seed: i32) -> Model {
    let mut m = Model::new();
    for (ring, n) in [(1., 7), (0.62, 5)] {
        for i in 0..n {
            let a = (i as f32 + hash(seed, i, 1) * 0.3 + ring) / n as f32 * 360.;
            let open = 58. * ring + 8.;
            m.add(egg(v(0., 0., r * 0.6), v(r * 0.34, r * 0.1, r * 0.62)).rx(open).rz(a), petal);
        }
    }
    m.add(ball(v(0., 0., r * 0.22), r * 0.26), heart);
    m
}

/// Hedges, roses larger than they should be, and paper moons on strings.
fn garden(m: &mut Model, theme: &Theme) {
    let leaf = crate::paint::moss(0x12302c, 0x2c6450, 0x88c890);
    let rose = cloth(0x5a1038, 0xc03874, 0xffa8c8).lit(0.18);
    let pale = cloth(0x5c5488, 0xb4acdc, 0xf8f4ff).lit(0.25);
    let gold = glow(0xffe08a, 1.3);
    let stem = crate::paint::moss(0x14302a, 0x34684c, 0x80b078);
    for (x, y, z, r, tall, which, seed) in [
        (60., 1096., 38., 25., 20., 0, 1), (108., 1132., 36., 17., 10., 1, 2), (528., 1094., 38., 24., 18., 1, 3), (484., 1134., 36., 16., 9., 0, 4),
        (-4., 300., 44., 19., 12., 0, 5), (2., 420., 42., 14., 8., 1, 6), (-6., 700., 40., 18., 12., 1, 7), (642., 380., 44., 18., 10., 0, 8),
        (640., 620., 42., 20., 14., 1, 9), (636., 880., 40., 15., 8., 0, 10), (586., 76., 84., 17., 8., 1, 11), (16., 86., 80., 18., 8., 0, 12),
    ] {
        m.add(limb(v(x, y, z), v(x, y, z + tall), 2.4, 1.8), stem);
        m.put(&bloom(r, if which == 0 { rose } else { pale }, gold, seed), v(x, y, z + tall));
        m.lamp(v(x, y + 8., z + tall + r), if which == 0 { 0xff7ab8 } else { 0xb8b0ff }, 0.6, 70.);
        for k in 0..3 {
            let a = hash(seed, k, 9) * 360.;
            m.add(egg(v(r * 0.8, 0., 0.), v(r * 0.6, r * 0.26, 1.6)).ry(-14.).rz(a).at(v(x, y, z + 3.)), leaf);
        }
    }
    // Clipped hedges along the rock.
    for (x, y, long, turn) in [(-6., 560., 40., 90.), (646., 500., 44., 90.), (-4., 880., 34., 90.), (648., 760., 38., 90.)] {
        m.add(block(O, v(long, 13., 14.), 7.).rz(turn).at(v(x, y, 50.)).rough(3.4, 5.), leaf);
    }
    for (x, y, z) in [(120., 60., 118.), (476., 60., 118.), (6., 190., 74.), (636., 250., 74.)] {
        m.add(ball(v(x, y, z), 9.5), glow(0xfff0c0, 1.25));
        m.add(ring(v(x, y, z + 9.), 3.4, 1.), theme.inlay);
        m.lamp(v(x, y + 12., z), 0xffe8b0, 1., 120.);
    }
    m.put(&lantern(theme), v(138., 74., 92.));
    m.put(&lantern(theme), v(464., 74., 92.));
}

/// Everything is set out for the smallest table. On a larger one the edges move apart, and what stood
/// along them stands there twice.
pub fn dress(m: &mut Model, shell: &Shell, theme: &Theme) {
    let mut all = Model::new();
    match shell.place.as_str() {
        "moss" => moss(&mut all, theme),
        "forge" => forge(&mut all, theme),
        "library" => library(&mut all, theme),
        "garden" => garden(&mut all, theme),
        _ => frost(&mut all, theme),
    }
    let (dx, dy) = (shell.dx, shell.dy);
    let shift = |c: V3, down: f32| {
        let x = if c.y < 100. && (c.x - 298.).abs() < 190. { dx / 2. } else if c.x > 298. { dx } else { 0. };
        v(x, if c.y > 480. { down } else { 0. }, 0.)
    };
    let again = |c: V3| dy > 100. && c.y > 480. && c.y < 920.;
    for p in &all.parts {
        m.parts.push(crate::scene::Part { shape: p.shape.clone().at(shift(p.shape.c, dy)), ..p.clone() });
        if again(p.shape.c) {
            m.parts.push(crate::scene::Part { shape: p.shape.clone().at(shift(p.shape.c, dy * 0.45 - 60.)), ..p.clone() });
        }
    }
    for l in &all.lamps {
        m.lamps.push(crate::scene::Lamp { at: l.at + shift(l.at, dy), ..*l });
        if again(l.at) {
            m.lamps.push(crate::scene::Lamp { at: l.at + shift(l.at, dy * 0.45 - 60.), ..*l });
        }
    }
}
