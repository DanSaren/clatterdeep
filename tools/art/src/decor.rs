//! What grows, lies and hangs about. Few things, all of them off the ball's way.
use crate::math::*;
use crate::paint::*;
use crate::scene::Model;
use crate::sdf::*;
use crate::table::Theme;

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

pub fn dress(m: &mut Model, id: &str, theme: &Theme) {
    match id {
        "moss" => moss(m, theme),
        "forge" => forge(m, theme),
        _ => frost(m, theme),
    }
}
