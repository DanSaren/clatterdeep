//! Frames, buttons and the title: the same clay and the same sun as everything else.
use crate::math::*;
use crate::paint::*;
use crate::props::{brass, heart, iron, oak};
use crate::scene::Model;
use crate::sdf::*;
use serde::Deserialize;

const O: V3 = v(0., 0., 0.);

/// A panel to be cut in nine: dark slate in a heavy wooden frame with brass corners. 120 units square.
pub fn panel() -> Model {
    let mut m = Model::new();
    let h = 60.;
    m.add(block(v(0., 0., -2.), v(h - 4., h - 4., 3.), 0.5), cloth(0x0c0b10, 0x131118, 0x1d1a23).size(26.).wear(0.));
    let bar = |c: V3, half: V3| block(c, half, 1.8).rough(0.35, 7.);
    for s in [-1., 1.] {
        m.add(bar(v(0., s * (h - 5.), 1.), v(h - 1., 4.4, 5.)), wood(0x2a1910, 0x523520, 0x8c6038).size(16.));
        m.add(bar(v(s * (h - 5.), 0., 1.), v(4.4, h - 1., 5.)), wood(0x2a1910, 0x523520, 0x8c6038).size(16.));
        m.add(limb(v(-h + 11., s * (h - 10.4), 2.), v(h - 11., s * (h - 10.4), 2.), 0.8, 0.8), brass());
        m.add(limb(v(s * (h - 10.4), -h + 11., 2.), v(s * (h - 10.4), h - 11., 2.), 0.8, 0.8), brass());
        for t in [-1., 1.] {
            let c = v(s * (h - 6.), t * (h - 6.), 3.);
            m.add(block(c, v(7.6, 7.6, 5.), 2.).cut(ball(c - v(s * 9., t * 9., 0.), 8.)), brass());
            m.add(ball(c + v(s * 1., t * 1., 4.4), 2.2), iron());
        }
    }
    m
}

/// A button, cut in three across: 0 at rest, 1 under the pointer, 2 pressed.
pub fn button(state: u8) -> Model {
    let mut m = Model::new();
    let z = if state == 2 { -2.5 } else { 0. };
    let plank = match state {
        1 => wood(0x4c2c18, 0x7c4e2e, 0xb07c4c),
        _ => wood(0x2e1c12, 0x54341f, 0x84583a),
    }
    .size(22.);
    m.add(block(v(0., 0., -4.), v(60., 18., 4.), 3.), iron());
    m.add(block(v(0., 0., z), v(56., 14.4, 5.), 2.4).rough(0.35, 9.), plank);
    for s in [-1., 1.] {
        m.add(block(v(s * 52., 0., z + 1.), v(6., 15.6, 5.2), 2.).cut(ball(v(s * 41., 0., z + 5.), 8.6)), brass());
        m.add(ball(v(s * 54., 0., z + 5.6), 2.), iron());
    }
    m
}

/// A heart in its setting: 0 empty, 1 half, 2 full, 3 of silver for a shield.
pub fn life(fill: u8) -> Model {
    let mut m = Model::new();
    m.add(heart(1.42), brass());
    let red = skin(0x6a0c1c, 0xd8283a, 0xff9a8c).gloss(1.4).lit(0.3);
    let void = skin(0x100c14, 0x2a2230, 0x483c50).gloss(0.5);
    let silver = metal(0x2c3444, 0x9cacc0, 0xffffff);
    let inner = heart(1.14).at(v(0., 3.4, 0.));
    m.picked(inner, void, move |p, _| match fill {
        3 => silver,
        2 => red,
        1 if p.x < 0. => red,
        _ => void,
    });
    m
}

/// The round frame of the lantern gauge and of portraits: a hole in the middle.
pub fn hoop() -> Model {
    let mut m = Model::new();
    m.add(ring(O, 40., 5.).stretch(v(1., 1., 1.3)), oak());
    m.add(ring(v(0., 0., 3.), 36., 1.6).join(ring(v(0., 0., 3.), 44.6, 1.4)), brass());
    for i in 0..8 {
        let (s, c) = (i as f32 * 0.7854).sin_cos();
        m.add(egg(v(c * 40.4, s * 40.4, 5.), v(3.6, 3.6, 3.)), brass());
    }
    m
}

/// Square frame for relics and blessings.
pub fn socket() -> Model {
    let mut m = Model::new();
    m.add(block(v(0., 0., -3.), v(29., 29., 3.), 1.), cloth(0x08070b, 0x0e0c12, 0x17141c).wear(0.));
    for s in [-1., 1.] {
        m.add(block(v(0., s * 28., 0.), v(30.5, 2.8, 3.8), 1.4), iron());
        m.add(block(v(s * 28., 0., 0.), v(2.8, 30.5, 3.8), 1.4), iron());
        for t in [-1., 1.] {
            m.add(ball(v(s * 28., t * 28., 2.6), 3.6), brass());
        }
    }
    m
}

#[derive(Deserialize)]
struct Title {
    width: f32,
    em: f32,
    letters: Vec<Vec<Vec<(f32, f32)>>>,
}

/// The name of the game, cast in bronze for a gatehouse, with a lamp burning behind it.
pub fn title() -> (Model, f32) {
    let t: Title = serde_json::from_str(&std::fs::read_to_string("title.json").unwrap()).unwrap();
    let mut m = Model::new();
    let k = 100. / t.em;
    let half = t.width * k / 2.;
    for (n, letter) in t.letters.iter().enumerate() {
        let outlines: Vec<Vec<(f32, f32)>> =
            letter.iter().map(|l| l.iter().map(|p| (p.0 * k - half, p.1 * k + 26.)).collect()).collect();
        let all: Vec<(f32, f32)> = outlines.iter().flatten().copied().collect();
        let lo = all.iter().fold((9e9f32, 9e9f32), |a, p| (a.0.min(p.0), a.1.min(p.1)));
        let hi = all.iter().fold((-9e9f32, -9e9f32), |a, p| (a.0.max(p.0), a.1.max(p.1)));
        let c = v((lo.0 + hi.0) / 2., (lo.1 + hi.1) / 2., 5.);
        let r = v(hi.0 - c.x, hi.1 - c.y, 10.).len() + 4.;
        // Inside an odd number of outlines is inside the letter.
        let flat = move |x: f32, y: f32| {
            let mut d = 9e9f32;
            let mut inside = false;
            for l in &outlines {
                let s = polygon(l, x, y);
                d = d.min(s.abs());
                inside ^= s < 0.;
            }
            if inside { -d } else { d }
        };
        // Looked up from a fine grid instead of being worked out for every ray.
        let (gx, gy) = (lo.0 - 5., lo.1 - 5.);
        const FINE: f32 = 0.2;
        let columns = ((hi.0 - gx + 6.) / FINE) as usize;
        let rows = ((hi.1 - gy + 6.) / FINE) as usize;
        let grid: Vec<f32> =
            (0..columns * rows).map(|i| flat(gx + (i % columns) as f32 * FINE, gy + (i / columns) as f32 * FINE)).collect();
        let flat = move |x: f32, y: f32| {
            let u = ((x - gx) / FINE).clamp(0., columns as f32 - 1.01);
            let w = ((y - gy) / FINE).clamp(0., rows as f32 - 1.01);
            let (i, j) = (u as usize, w as usize);
            let (fu, fw) = (u - i as f32, w - j as f32);
            let g = |i: usize, j: usize| grid[j * columns + i];
            let inside = (g(i, j) * (1. - fu) + g(i + 1, j) * fu) * (1. - fw) + (g(i, j + 1) * (1. - fu) + g(i + 1, j + 1) * fu) * fw;
            // Outside the grid, at least the way back to it.
            inside + (x - gx - u * FINE).abs().max((y - gy - w * FINE).abs())
        };
        let flat = std::sync::Arc::new(flat);
        let form = |grow: f32, z0: f32, z1: f32, bevel: f32| {
            let f = flat.clone();
            custom(c, r + grow, move |p| {
                let s = f(p.x, p.y) - grow;
                let top = p.z - z1 - (-s).min(bevel) * 0.8 + bevel * 0.8;
                s.max(top * 0.8).max(z0 - p.z)
            })
        };
        m.add(form(2.6, -4., 4., 1.6), iron());
        m.add(form(0.3, 0., 11., 3.4).rough(0.3, 5. + n as f32 * 0.01), metal(0x4a2c12, 0xb8803a, 0xffe6a4));
    }
    (m, half)
}

/// What each hero's ball is made of, wrapped round a sphere.
pub fn ball_skin(hero: usize, d: V3) -> V3 {
    let p = d * 14.;
    let n = d;
    let band = |a: V3, w: f32| d.dot(a.norm()).abs() < w;
    let near = |a: V3, r: f32| (d - a.norm()).len() < r;
    let line = |a: V3, w: f32, edge: f32| (d.dot(a.norm()).abs() - w).abs() < edge;
    match hero {
        0 => {
            // The Warden: iron, bound in brass, studded.
            let axes = [v(1., 0., 0.), v(0., 1., 0.), v(0., 0., 1.)];
            for a in axes {
                if near(a, 0.2) || near(-a, 0.2) {
                    return iron().colour(p, n, 0.5);
                }
            }
            if axes.iter().any(|a| line(*a, 0.16, 0.03)) {
                return iron().colour(p, n, 0.) * 0.35;
            }
            if axes.iter().any(|a| band(*a, 0.16)) {
                return brass().colour(p, n, 0.2);
            }
            metal(0x30343e, 0x6c7684, 0xc4d0dc).colour(p, n, 0.)
        }
        1 => {
            // The Fletcher: bronze with a green swirl like a fletched arrow.
            let t = d.y.atan2(d.x) / 6.2832 * 3. + d.z * 1.1;
            let f = (t.fract() + 1.).fract();
            if d.z.abs() > 0.93 {
                return brass().colour(p, n, 0.5);
            }
            if (f - 0.5).abs() > 0.46 {
                return hex(0x20140c);
            }
            if f < 0.5 { metal(0x143c2c, 0x2c8058, 0xa8f0b8).colour(p, n, 0.) } else { metal(0x4a2c12, 0xb07838, 0xffe0a0).colour(p, n, 0.) }
        }
        3 => {
            // The Tambour: a small red drum that learnt to roll.
            let round = (1. - d.z * d.z).sqrt();
            let turn = d.y.atan2(d.x);
            if d.z.abs() > 0.74 {
                return if d.z.abs() > 0.97 { hex(0xc02c50) } else { skin(0xa09070, 0xf4e8cc, 0xffffff).colour(p, n, 0.) };
            }
            if d.z.abs() > 0.62 {
                let stud = ((turn * 6.).cos() > 0.82) && (d.z.abs() - 0.68).abs() < 0.035;
                return if stud { hex(0x301008) } else { metal(0x5a3a10, 0xd8a030, 0xfff0a0).colour(p, n, 0.4) };
            }
            let zig = ((turn / 6.2832 * 8.).fract() + 1.).fract();
            let line = (zig - 0.5).abs() * 4. - 1.;
            if (d.z / 0.6 - line).abs() < 0.17 / round {
                return hex(0xffe2a0);
            }
            skin(0x5a0c20, 0xc42848, 0xff8c98).colour(p, n, 0.)
        }
        _ => {
            // The Lampwright: a cage of dark metal, and the light it keeps.
            let turn = d.y.atan2(d.x);
            let rib = ((turn * 3.).sin()).abs() * (1. - d.z * d.z).sqrt();
            if rib < 0.24 || d.z.abs() < 0.12 || d.z.abs() > 0.88 {
                return metal(0x241c30, 0x5c4c74, 0xb8a4d0).colour(p, n, 0.2);
            }
            let warm = fbm(p / 5., 3);
            hex(0xffb040).mix(hex(0xfff4c0), warm * 1.3 - 0.2) * 1.25
        }
    }
}

/// The sign of the game: the Warden's ball, thrown up by two flippers.
pub fn sign() -> Model {
    let mut m = Model::new();
    m.add(post(v(0., 0., -14.), 8., 49., 49., 3.), metal(0x1b1c24, 0x4d525e, 0xaab2be));
    m.add(post(v(0., 0., -9.), 4., 43., 43., 1.), stone(0x14202a, 0x22383c, 0x3c5a50).size(22.));
    m.add(ring(v(0., 0., -6.), 45.5, 3.6), brass());
    for i in 0..8 {
        let (s, c) = (i as f32 * 0.7854 + 0.3927).sin_cos();
        m.add(ball(v(c * 45.5, s * 45.5, -3.), 2.6), iron());
    }
    for s in [-1f32, 1.] {
        let (a, b) = (v(s * 33., 14., 0.), v(s * 5.5, 30., 0.));
        m.add(limb(a - v(0., 0., 2.), b - v(0., 0., 2.), 8.4, 5.2), cloth(0x4a1216, 0xa42c28, 0xe87050));
        m.add(limb(a + v(0., 0., 3.), b + v(0., 0., 2.), 6.8, 4.), wood(0x3a2012, 0x8a5830, 0xd8a468));
        m.add(egg(a + v(0., 0., 9.), v(4.6, 4.6, 3.)), brass());
    }
    let c = v(0., -11., 14.);
    m.add(ball(c, 21.), metal(0x2c3240, 0x6c7888, 0xd4e0ea));
    let band = |shape: Shape| shape.rz(24.).rx(-28.).at(c);
    m.add(band(ring(O, 20.2, 2.3)), brass());
    m.add(band(ring(O, 20.2, 2.3).rx(90.)), brass());
    m.add(band(ring(O, 20.2, 2.3).ry(90.)), brass());
    for d in [v(0., 0., 21.), v(0., 21., 0.), v(21., 0., 0.), v(-21., 0., 0.)] {
        m.add(band(egg(d, v(3.6, 3.6, 3.6))), iron());
    }
    m
}
