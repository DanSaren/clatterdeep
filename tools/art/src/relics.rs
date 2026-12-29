//! Things worth carrying: one small sculpture each, shown as pictures in frames.
use crate::math::*;
use crate::paint::*;
use crate::props::{brass, heart, iron, oak};
use crate::scene::Model;
use crate::sdf::*;

const O: V3 = v(0., 0., 0.);

fn bone() -> Mat {
    skin(0x7a6a50, 0xd8c8a0, 0xfffae4)
}
fn silver() -> Mat {
    metal(0x2c3444, 0x8c9cb0, 0xf4faff)
}
fn gold() -> Mat {
    metal(0x6a4210, 0xdca030, 0xfff0a0)
}

/// The emblem of each beast: bolt, flame, flake, leaf, and two strokes of a drum.
fn sign(beast: usize) -> (Shape, Mat) {
    match beast {
        0 => (
            slab(vec![(3., -17.), (-9., 2.), (-1., 2.), (-5., 17.), (10., -4.), (1.5, -4.), (9., -17.)], -2.4, 2.4, 0.9).rx(90.),
            glow(0xffe468, 1.3),
        ),
        1 => (
            egg(v(0., 0., -5.), v(8., 4., 8.5))
                .blend(chain(&[(v(0., 0., 0.), 6.), (v(-2.5, 0., 9.), 3.6), (v(2., 0., 17.), 0.5)], 3.), 3.)
                .blend(chain(&[(v(4.5, 0., -2.), 4.), (v(8.6, 0., 6.), 0.5)], 2.), 3.),
            glow(0xff8a34, 1.4),
        ),
        2 => (
            limb(O, v(0., 0., 15.), 2.2, 1.5)
                .join(limb(v(0., 0., 9.), v(5., 0., 14.), 1.5, 0.8).both())
                .rx(-90.)
                .around_z(6)
                .rx(90.),
            ice(0x2870b8, 0x8cd4ff, 0xffffff).lit(0.6),
        ),
        4 => (
            ring(O, 9.5, 2.6).rx(90.).join(ring(O, 16., 1.5).rx(90.).keep(block(v(0., 0., 0.), v(20., 6., 7.), 0.).join(block(O, v(4.6, 6., 20.), 0.)))).join(ball(O, 3.6)),
            glow(0xff70bc, 1.4),
        ),
        _ => (
            custom(O, 17., |p| {
                let t = (p.z + 15.) / 30.;
                let half = 10.5 * (t.clamp(0., 1.) * 3.14).sin().powf(0.8) + 0.3;
                let rib = smoothstep(1.4, 0., p.x.abs()) * 0.8;
                (p.x.abs() - half).max((p.y - p.x.abs() * 0.16).abs() - 1.6 - rib).max(p.z.abs() - 15.) * 0.6
            })
            .ry(26.),
            moss(0x24581c, 0x64b038, 0xdcf07c).lit(0.25),
        ),
    }
}

const TINTS: [(u32, u32, u32); 5] =
    [(0x141c4c, 0x2c4ca0, 0x7cb0ff), (0x4c1010, 0xa83418, 0xff9850), (0x123c5c, 0x2c80a8, 0xa0e8ff), (0x14341c, 0x2c6c34, 0x9cd870), (0x3c1030, 0x84286c, 0xf080c0)];

fn medal(m: &mut Model, a: usize, b: usize) {
    let disc = post(v(0., 0., -3.), 4., 25., 25., 1.5).rx(90.).at(v(0., -9., 0.));
    let tint = |i: usize| skin(TINTS[i].0, TINTS[i].1, TINTS[i].2).gloss(0.7).size(14.);
    let (left, right) = (tint(a), tint(b));
    m.picked(disc, left, move |p, _| if p.x * 0.8 + p.z * 0.6 < 0. { left } else { right });
    m.add(ring(O, 25., 2.6).rx(90.).at(v(0., -8., 0.)), brass());
    for i in 0..8 {
        let (s, c) = (i as f32 * 0.7854).sin_cos();
        m.add(ball(v(c * 25., -5.6, s * 25.), 1.8), gold());
    }
}

fn iron_ball() -> Model {
    let mut m = Model::new();
    m.add(ball(O, 11.), iron());
    m.add(ring(O, 10.6, 1.2).rx(60.).ry(20.), brass());
    m
}

/// A blessing: medal of its beast, with a sign of the part of the table it changes.
pub fn boon(beast: usize, slot: &str) -> Model {
    let mut m = Model::new();
    medal(&mut m, beast, beast);
    let mut emblem = |at: V3, size: f32| {
        let (shape, mat) = sign(beast);
        m.add(shape.scale(size).at(at), mat);
    };
    match slot {
        "strike" => {
            emblem(v(-7., 2., 6.), 0.72);
            m.put(&iron_ball(), v(6., 5., -6.));
        }
        "flip" => {
            emblem(v(4., 0., 8.), 0.72);
            m.add(limb(v(-15., 6., -3.), v(14., 6., -13.), 6.4, 3.8), wood(0x3a2012, 0x8a5830, 0xd8a468));
            m.add(limb(v(-15., 9.6, -3.), v(14., 8.2, -13.), 3., 1.6), brass());
            m.add(ball(v(-15., 11., -3.), 3.6), iron());
        }
        "bump" => {
            emblem(v(0., 0., 10.), 0.68);
            m.add(egg(v(0., 4., -9.), v(14., 11., 10.)).keep(block(v(0., 0., 0.), v(30., 30., 9.5), 0.)), skin(0x5a1420, 0xb0302a, 0xf08048).gloss(0.6));
            m.add(limb(v(0., 3., -8.), v(0., 3., -17.), 6., 6.4), bone());
            for x in [-7., 0., 6.] {
                m.add(egg(v(x, 13. - x.abs() * 0.5, -5. + x.abs() * 0.1), v(2.4, 1.4, 2.4)), bone());
            }
        }
        "nudge" => {
            emblem(v(5., 0., 8.), 0.72);
            // A boot that knows where to kick.
            m.add(limb(v(-8., 5., 5.), v(-8., 5., -9.), 5.4, 4.8).blend(limb(v(-7., 5., -12.), v(8., 6., -13.), 5., 4.2), 3.), cloth(0x3a2014, 0x7c4a2a, 0xc89060));
            m.add(ring(v(-8., 5., 7.), 5., 1.9), fur(0xa89878, 0xe8dcc0, 0xffffff));
            m.add(block(v(0., 5.5, -17.4), v(13., 5.4, 1.6), 1.), iron());
        }
        "gift" => emblem(v(0., 1., 0.), 1.12),
        _ => {
            for (x, z, s) in [(-7., 5., 0.62), (7., 5., 0.62), (0., -8., 0.62)] {
                emblem(v(x, 1., z), s);
            }
        }
    }
    m
}

pub fn duo(a: usize, b: usize) -> Model {
    let mut m = Model::new();
    medal(&mut m, a, b);
    let (sa, ma) = sign(a);
    let (sb, mb) = sign(b);
    m.add(sa.scale(0.78).at(v(-7., 2., 5.)), ma);
    m.add(sb.scale(0.78).at(v(8., 4., -5.)), mb);
    m
}

pub fn relic(name: &str) -> Model {
    let mut m = Model::new();
    match name {
        "whetstone" => {
            m.add(block(O, v(20., 8., 7.), 2.).rough(0.8, 6.).ry(-24.), stone(0x3a3c48, 0x7c8088, 0xc8c8bc));
            m.add(block(v(0., 5., 0.), v(8., 5., 7.6), 1.4).ry(-24.), cloth(0x4a1c14, 0x9c4428, 0xe08850));
            m.add(limb(v(-4., 10., 14.), v(8., 10., 17.), 0.5, 0.1), glow(0xfff0a0, 2.));
        }
        "feather" => {
            m.add(custom(O, 24., |p| {
                let t = (p.z + 21.) / 42.;
                let bend = (t - 0.5).powi(2) * 9.;
                let x = p.x + bend;
                let half = 7.5 * (t.clamp(0., 1.) * 2.6 + 0.3).sin().max(0.) + 0.4;
                let barb = ((p.z - x.abs() * 0.9) * 1.6).sin() * 0.5;
                (x.abs() - half + barb).max(p.y.abs() - 1.3).max(p.z.abs() - 21.) * 0.55
            }).ry(32.), fur(0x8c8478, 0xe8e0d0, 0xffffff));
            m.add(chain(&[(v(-1.5, 1., -25.), 0.9), (v(1., 1., 0.), 1.1), (v(-1., 1., 16.), 0.5)], 1.).ry(32.), bone());
        }
        "lodestone" => {
            let arch = ring(O, 11., 5.4).rx(90.).keep(block(v(0., 0., 12.), v(30., 9., 14.), 0.)).join(limb(v(11., 0., -2.), v(11., 0., -9.), 5.4, 5.4).both());
            m.add(arch, skin(0x5a1018, 0xbc2c2c, 0xff8060).gloss(0.9));
            m.add(limb(v(11., 0., -10.), v(11., 0., -15.), 5.5, 5.5).both(), silver());
            for (x, z) in [(-3., -17.), (3., -19.), (0., -13.)] {
                m.add(egg(v(x, 2., z), v(1.4, 1.4, 1.4)), glow(0x9cffc0, 1.6));
            }
        }
        "coil" => {
            let c = metal(0x40200f, 0xb86a38, 0xffc890);
            for i in 0..6 {
                m.add(ring(O, 9.5, 2.1).rx(12.).at(v(0., 0., -14. + i as f32 * 5.4)), c);
            }
            m.add(limb(v(0., 0., -19.), v(0., 0., 19.), 3.6, 3.6), glow(0x8cd8ff, 1.));
            m.add(post(v(0., 0., -22.), 5., 12., 10., 1.2).join(post(v(0., 0., 17.), 4., 8., 6., 1.)), iron());
        }
        "tinheart" => {
            m.add(heart(2.1), silver());
            m.add(heart(1.5).at(v(0., 5.4, 0.)), skin(0x6a0c1c, 0xd8283a, 0xff8a7c).gloss(1.2).lit(0.3));
            m.add(ring(O, 4., 1.4).rx(90.).at(v(0., 0., 17.)), brass());
        }
        "paw" => {
            let f = fur(0x6c4c30, 0xb88c5c, 0xf4d8a8);
            m.add(limb(v(0., 0., 12.), v(0., 2., -9.), 6., 8.4).rough(0.9, 2.5), f);
            for x in [-5.4, 0., 5.4] {
                m.add(egg(v(x, 5., -15.), v(3.6, 4.6, 4.4)), f);
                m.add(egg(v(x, 9.6, -15.), v(1.6, 1., 1.8)), skin(0x8a4a50, 0xe090a0, 0xffd0d8));
            }
            m.add(post(v(0., 0., 11.), 6., 7.4, 7.4, 1.), gold());
            m.add(ring(O, 3.4, 1.1).rx(90.).at(v(0., 0., 20.)), gold());
        }
        "oil" => {
            m.add(ball(v(0., 0., -5.), 13.).cut(ball(v(0., 0., -5.), 11.5)).join(ball(v(0., 0., -5.), 12.)), skin(0x5a3408, 0xd8902c, 0xffe890).gloss(1.6).lit(0.25));
            m.add(post(v(0., 0., 6.), 9., 4.6, 4., 1.), ice(0x5a7a80, 0xb0d0c8, 0xffffff));
            m.add(post(v(0., 0., 14.), 6., 4., 4.6, 1.2), oak());
            m.add(ring(v(0., 0., 7.), 5.4, 1.5), cloth(0x4a1c14, 0xa84a2c, 0xe89858));
        }
        "tusk" => {
            m.add(chain(&[(v(-13., 0., -12.), 7.5), (v(2., 0., -10.), 6.5), (v(13., 0., 1.), 4.6), (v(15., 0., 17.), 0.6)], 4.), bone());
            m.add(limb(v(-17., 0., -12.6), v(-10., 0., -12.2), 8.6, 8.2), oak());
            m.add(ring(O, 7.6, 1.5).ry(90.).at(v(-8.4, 0., -12.)), gold());
        }
        "boot" => {
            let l = cloth(0x2c1a30, 0x64406c, 0xb488b8);
            m.add(limb(v(-6., 0., 14.), v(-6., 0., -6.), 7.4, 6.6).blend(limb(v(-5., 0., -10.), v(12., 1., -11.), 6.8, 5.6), 4.), l);
            m.add(ring(v(-6., 0., 16.), 6.6, 2.4), fur(0xa89878, 0xe8dcc0, 0xffffff));
            for i in 0..4 {
                m.add(ring(O, 5., 1.1).rx(8.).at(v(3., 0., -20. - i as f32 * 2.4)), silver());
            }
            m.add(block(v(3., 0., -17.), v(16., 7., 1.8), 1.), iron());
        }
        "splinter" => {
            m.put(&crate::decor::shards(30., ice(0x5a1c7a, 0xc060f0, 0xffe0ff).lit(0.45), 12), v(0., 0., -16.));
        }
        "echobell" => {
            let shape = custom(v(0., 0., 0.), 24., |p| {
                let z = p.z + 15.;
                let r = 8. + 9. * (1. - (z / 24.).clamp(0., 1.)).powf(1.8) - smoothstep(20., 27., z) * 8.;
                ((p.x * p.x + p.y * p.y).sqrt() - r).max(z - 26.).max(-z) * 0.7
            });
            m.add(shape.ry(16.), gold());
            m.add(ring(v(0., 0., -9.), 14.4, 1.2).ry(16.), brass());
            m.add(ball(v(-4.6, 2., -17.), 4.).ry(0.), iron());
            m.add(ring(O, 4., 1.4).rx(90.).at(v(3.6, 0., 15.)), brass());
        }
        "fang" => {
            m.add(chain(&[(v(-4., 0., 12.), 7.), (v(1., 0., 0.), 5.6), (v(5., 0., -18.), 0.5)], 4.), bone());
            m.add(chain(&[(v(4., 4., -10.), 2.4), (v(5.4, 3., -19.), 1.4)], 1.), skin(0x5a0410, 0xc81c2c, 0xff7060).gloss(1.4));
            m.add(ring(O, 7.6, 2.2).rx(8.).ry(-20.).at(v(-4., 0., 14.)), gold());
        }
        "fuse" => {
            m.add(ball(v(-2., 0., -5.), 13.), iron());
            m.add(post(v(-2., 0., 6.), 5., 5., 4.6, 1.).ry(0.), brass());
            m.add(chain(&[(v(-2., 0., 11.), 1.6), (v(2., 0., 17.), 1.5), (v(9., 0., 18.), 1.4), (v(14., 1., 14.), 1.3)], 1.), cloth(0x5a4a38, 0xb8a078, 0xf0e0b8));
            m.add(ball(v(15., 1., 13.), 3.6).rough(1.8, 1.8), glow(0xffd860, 2.4));
        }
        "luckycoin" => {
            let disc = |r: f32, t: f32| post(v(0., 0., -t / 2.), t, r, r, 1.).rx(90.);
            m.add(disc(17., 4.).rz(18.), gold());
            m.add(ring(O, 14.6, 1.3).rx(90.).at(v(0., 2., 0.)).rz(18.), gold());
            m.add(heart(0.95).at(v(0., 2., 0.)).rz(18.), gold());
        }
        "hourglass" => {
            for z in [-18., 18.] {
                m.add(post(v(0., 0., z - 2.), 4., 12., 12., 1.2), oak());
            }
            let glass = egg(v(0., 0., 8.), v(9., 9., 9.)).blend(egg(v(0., 0., -8.), v(9., 9., 9.)), 3.);
            m.add(glass, ice(0x4a7a90, 0xa8d8e0, 0xffffff));
            m.add(limb(v(5.6, 7.6, 3.), v(2., 8.6, 10.), 0.6, 0.6), plain(0x142430));
            m.add(egg(v(0., 3., -11.), v(8., 7., 5.)), gold());
            for (x, y) in [(-10., 3.), (10., 3.), (0., -10.)] {
                m.add(limb(v(x, y, -17.), v(x, y, 17.), 1.4, 1.4), brass());
            }
        }
        "twin" => {
            m.put(&iron_ball(), v(-7., 0., 5.));
            let mut other = Model::new();
            other.add(ball(O, 11.), skin(0x103c4c, 0x2c98a8, 0xc8fff0).gloss(1.6));
            other.add(chain(&[(v(-6., 6., 6.), 1.4), (v(1., 10., 1.), 2.6), (v(7., 6., -6.), 1.2)], 1.), glow(0xeafff0, 0.6));
            m.put(&other, v(8., 7., -7.));
        }
        "giantring" => {
            m.add(ring(O, 13., 4.6).rx(74.).at(v(0., 0., -4.)), gold());
            m.add(egg(v(0., 5., 11.), v(8., 6., 7.)), ice(0x6a0c1c, 0xe03048, 0xffc0b0).lit(0.35));
            for i in 0..4 {
                let (s, c) = (i as f32 * 1.571 + 0.78).sin_cos();
                m.add(limb(v(c * 8., 5. + s * 4., 7.), v(c * 6., 6. + s * 5., 14.), 1.6, 1.2), gold());
            }
        }
        "quill" => {
            let plume = |l: f32, wide: f32| {
                custom(O, l * 0.62, move |p| {
                    let t = (p.z + l * 0.5) / l;
                    let x = p.x + (t - 0.4).powi(2) * 12.;
                    let half = wide * (t.clamp(0., 1.) * 2.7 + 0.25).sin().max(0.) + 0.4;
                    let barb = ((p.z - x.abs() * 1.3) * 1.1).sin() * 0.8;
                    (x.abs() - half + barb).max(p.y.abs() - 1.5).max(p.z.abs() - l * 0.5) * 0.5
                })
            };
            let fire = |p: V3, _: V3| {
                let t = p.z + noise(p / 3.) * 7. - 3.;
                glow(if t > 9. { 0xffe07a } else if t > -4. { 0xff9630 } else { 0xd23c1c }, 1.05)
            };
            m.picked(plume(44., 9.).ry(24.), glow(0xff9630, 1.), fire);
            m.picked(plume(24., 6.).ry(52.).at(v(-6., 1.5, -8.)), glow(0xff9630, 1.), fire);
            m.add(chain(&[(v(8., 2., 18.), 0.6), (v(-1., 2., -2.), 1.2), (v(-12., 2., -26.), 1.)], 1.), gold());
        }
        "spring" => {
            for i in 0..6 {
                m.add(ring(O, 11. - i as f32 * 0.5, 2.2).rx(14.).at(v(0., 0., -13. + i as f32 * 5.)), silver());
            }
            m.add(block(v(0., 0., -18.), v(14., 11., 2.6), 1.2).join(block(v(0., 0., 17.), v(12., 9., 2.6), 1.2)), brass());
        }
        "mirror" => {
            m.add(post(v(0., 0., -1.6), 3.2, 14., 14., 1.).rx(90.).at(v(0., 0., 6.)), ice(0x3a5a9a, 0x9cc8f4, 0xffffff).lit(0.15));
            m.add(ring(O, 14.6, 2.4).rx(90.).at(v(0., 0., 6.)), silver());
            m.add(limb(v(0., 0., -10.), v(0., 0., -23.), 3., 2.4), silver());
            m.add(ring(O, 6.4, 2.6).rx(90.).at(v(0., 2., 6.)).keep(ball(v(-5., 2., 6.), 8.)), glow(0xfff4c0, 1.));
        }
        "crown" => {
            m.add(ring(v(0., 0., -8.), 14., 2.6).stretch(v(1., 0.8, 1.)), gold());
            m.add(post(v(0., 0., -9.), 11., 14., 15.4, 0.6).shell(1.1).cut(block(v(0., 0., 20.), v(30., 30., 18.5), 0.)).stretch(v(1., 0.8, 1.)), gold());
            for i in 0..7 {
                let (s, c) = (i as f32 / 7. * 6.2832 + 1.571).sin_cos();
                m.add(limb(v(c * 14.6, s * 11.6, -2.), v(c * 16.4, s * 13., 11.), 3.8, 0.8), gold());
                m.add(ball(v(c * 16.6, s * 13.2, 12.4), 2.), ice(0x1c5a4a, 0x40d8a8, 0xf0fff8).lit(0.4));
            }
            m.add(egg(v(0., 13.4, -4.), v(3.6, 2., 4.4)), ice(0x6a0c1c, 0xe03048, 0xffc0b0).lit(0.4));
        }
        "glove" => {
            let hide = cloth(0x3a1c10, 0x8c4c28, 0xd89058);
            m.add(block(v(0., 0., -14.), v(9., 6.4, 7.), 2.4).blend(egg(v(0., 0., 0.), v(11.5, 6.6, 10.)), 5.), hide);
            for (x, l) in [(-8., 11.), (-2.8, 15.), (2.8, 14.), (8., 10.)] {
                m.add(limb(v(x * 0.85, 0., 5.), v(x * 1.15, 1., 5. + l), 3.3, 2.9), hide);
            }
            m.add(limb(v(9., 1., -3.), v(18., 3., 4.), 3.8, 3.), hide);
            m.add(ring(v(0., 0., -17.), 9., 2.4).stretch(v(1., 0.72, 1.)), fur(0xa89878, 0xe8dcc0, 0xffffff));
            m.add(egg(v(0., 6.4, 0.), v(5., 1.8, 5.)), glow(0xff8a30, 1.6));
        }
        "candle" => {
            let wax = skin(0x9a8a6a, 0xf0e4c4, 0xffffff);
            m.add(post(v(0., 0., -14.), 15., 7.4, 6.4, 1.4).blend(chain(&[(v(6., 3., 0.), 2.4), (v(7.4, 3.4, -9.), 2.8)], 1.), 2.), wax);
            m.add(ring(v(0., 0., 1.), 5.4, 1.5), wax);
            m.add(egg(v(0., 0., 11.), v(4.6, 4.4, 8.4)).blend(limb(v(0., 0., 16.), v(1.6, 0., 23.), 2.4, 0.3), 3.), glow(0xffb040, 1.8));
            m.add(egg(v(0., 2.4, 8.4), v(2.4, 2.4, 4.4)), glow(0xfff4c0, 2.4));
            m.add(post(v(0., 0., -18.), 3., 16., 14., 1.2), brass());
            m.add(ring(O, 4.6, 1.5).rx(90.).at(v(18., 0., -15.)), brass());
        }
        "pebble" => {
            m.add(egg(v(0., 0., 5.), v(16., 10., 6.6)).ry(-14.), stone(0x3a4858, 0x7c90a4, 0xd8e4ec).gloss(0.8));
            m.add(ring(v(0., 3., 5.), 11., 1.).stretch(v(1.1, 0.9, 1.)).ry(-14.), skin(0x8c9cac, 0xe4eef4, 0xffffff));
            for (r, x) in [(7., -8.), (11., 0.), (15., 5.)] {
                m.add(ring(v(x, 0., -13.), r, 1.1).stretch(v(1., 0.7, 1.)), ice(0x2c6c9c, 0x80ccf0, 0xffffff).lit(0.4));
            }
        }
        "thread" => {
            for z in [-15., 13.] {
                m.add(post(v(0., 0., z), 4.4, 12.5, 12.5, 1.4), oak());
            }
            let red = cloth(0x5a0c14, 0xd02c38, 0xff9488);
            for i in 0..8 {
                m.add(ring(v(0., 0., -9. + i as f32 * 3.), 8.6, 2.1).ry(if i % 2 == 0 { 3. } else { -3. }), red);
            }
            m.add(chain(&[(v(9., 3., 8.), 1.3), (v(16., 6., 2.), 1.2), (v(13., 8., -9.), 1.2), (v(20., 8., -19.), 1.)], 1.), red);
            m.add(limb(v(17., 9., -22.), v(24., 6., -4.), 0.9, 0.5), silver());
        }
        "lens" => {
            m.add(ring(O, 13., 2.6).rx(90.).at(v(-3., 0., 6.)), brass());
            m.add(egg(v(-3., 0., 6.), v(12., 3.4, 12.)), ice(0x4a7a90, 0xb8e4f0, 0xffffff).lit(0.12));
            m.add(limb(v(6., 0., -5.), v(17., 0., -19.), 2.8, 3.4), oak());
            m.add(egg(v(-6., 4., 9.), v(3., 1.4, 4.4)).ry(30.), glow(0xffffff, 1.));
            m.add(ball(v(-3., 6., 3.), 2.6), glow(0xffa030, 2.4));
        }
        "drum" => {
            let red = skin(0x5a1024, 0xc02c50, 0xff90a4).gloss(0.9);
            m.add(post(v(0., 0., -12.), 19., 14., 14., 1.).rx(10.), red);
            for z in [-11.4, 6.6] {
                m.add(ring(v(0., 0., z), 14., 1.8).rx(10.), brass());
            }
            m.add(post(v(0., 0., 6.2), 2.4, 13., 13., 1.).rx(10.), skin(0x9c8c70, 0xf0e4c8, 0xffffff));
            for i in 0..8 {
                let (s, c) = (i as f32 * 0.785).sin_cos();
                let (s2, c2) = (i as f32 * 0.785 + 0.39).sin_cos();
                m.add(limb(v(c * 14.4, s * 14.4, 6.), v(c2 * 14.4, s2 * 14.4, -11.), 0.8, 0.8).rx(10.), skin(0xa09070, 0xf0e4c8, 0xffffff));
            }
            for s in [-1., 1.] {
                m.add(limb(v(s * 17., 8., 20.), v(-s * 3., 4., 10.), 1.3, 1.1), oak());
                m.add(ball(v(-s * 3.4, 4., 10.), 2.4), bone());
            }
        }
        "bottle" => {
            m.add(limb(v(0., 0., 2.), v(0., 0., -19.), 2.4, 2.1), bone());
            m.add(egg(v(0., 1., 10.), v(9., 8., 9.4)).blend(block(v(0., 2., 2.), v(5., 5., 4.), 1.5), 3.), bone());
            for s in [-1., 1.] {
                m.add(egg(v(s * 3.6, 7.6, 10.), v(2.7, 2., 3.)), plain(0x1c1014));
                m.add(block(v(s * 2., 7.4, -0.4), v(1., 0.8, 2.), 0.3), bone());
            }
            m.add(egg(v(0., 8.6, 6.), v(1., 0.8, 1.6)), plain(0x1c1014));
            for (z, l) in [(-17., 9.), (-11., 7.)] {
                m.add(limb(v(0., 0., z), v(l, 0., z), 2., 1.9), bone());
            }
        }
        "nest" => {
            for i in 0..14 {
                let a = i as f32 * 0.9;
                let r = 13. + (i % 3) as f32 * 1.4;
                let p = |t: f32, z: f32| v(t.cos() * r, t.sin() * r * 0.8, z);
                let z = -13. + (i % 5) as f32 * 2.6;
                m.add(chain(&[(p(a, z), 1.6), (p(a + 0.9, z + 1.4), 1.8), (p(a + 1.8, z - 0.6), 1.3)], 1.), wood(0x3c2818, 0x84603c, 0xd0a870));
            }
            m.add(egg(v(0., 0., -11.), v(12., 9.6, 5.)), wood(0x2c1c12, 0x5c4028, 0x94704c));
            for (x, y, z) in [(-5., 2., -4.), (5., 1., -4.6), (0., -3., -2.), (1., 6., -5.)] {
                m.add(post(v(0., 0., -1.), 2.2, 6., 6., 0.6).rx(30. + x * 6.).ry(x * 4.).at(v(x, y, z)), gold());
            }
            m.add(egg(v(4., -2., 6.), v(3.4, 3., 4.4)), ice(0x6a0c1c, 0xe03048, 0xffc0b0).lit(0.4));
        }
        "anchor" => {
            m.add(limb(v(0., 0., 13.), v(0., 0., -16.), 2.8, 3.2), iron());
            m.add(ring(O, 4.4, 1.7).rx(90.).at(v(0., 0., 18.)), iron());
            m.add(limb(v(-9., 0., 9.), v(9., 0., 9.), 2., 2.), oak());
            for s in [-1., 1.] {
                m.add(chain(&[(v(0., 0., -17.), 3.2), (v(s * 9., 0., -14.), 2.8), (v(s * 15., 0., -5.), 2.)], 2.), iron());
                m.add(limb(v(s * 10., 0., -7.), v(s * 17., 0., -1.), 0.6, 3.4), iron());
            }
            m.add(chain(&[(v(4., 2., 19.), 1.4), (v(9., 5., 8.), 1.5), (v(2., 6., -2.), 1.5), (v(-6., 5., -9.), 1.4), (v(-10., 4., -20.), 1.1)], 1.), cloth(0x6a5434, 0xc8a870, 0xfff0c4));
        }
        "jar" => {
            let glass = post(v(0., 0., -16.), 25., 12.5, 12., 3.4).shell(0.7).cut(egg(v(0., 16., -3.), v(9., 9., 10.)));
            m.add(glass, ice(0x4a7a90, 0xa8d8e0, 0xffffff));
            m.add(post(v(0., 0., 9.), 5., 9.6, 9., 1.), oak());
            m.add(ring(v(0., 0., 7.6), 10.4, 1.4), cloth(0x6a5434, 0xc8a870, 0xfff0c4));
            for s in [-1., 1.] {
                m.add(egg(v(s * 4.6, 3., -1.), v(4.8, 1., 6.)).ry(-s * 34.), glow(0xffe8a0, 1.6));
                m.add(egg(v(s * 3.4, 3., -7.4), v(3., 1., 3.6)).ry(s * 24.), glow(0xffc860, 1.5));
            }
            m.add(egg(v(0., 4., -4.), v(1.7, 1.7, 5.)), bone());
        }
        "shears" => {
            for s in [-1., 1.] {
                let blade = slab(vec![(-2.6, 0.), (2.6, 0.), (0.4, 25.), (-1.4, 21.)], -1.1, 1.1, 0.4).rx(90.);
                m.add(blade.ry(s * 13.).at(v(0., s * 1.2, -1.)), silver());
                m.add(limb(v(0., s * 1.2, 0.), v(-s * 6.4, s * 1.2, -8.), 1.9, 1.7), silver());
                m.add(ring(O, 5.2, 1.7).rx(90.).at(v(-s * 9., s * 1.2, -14.)), gold());
            }
            m.add(ball(v(0., 2.6, 0.), 2.2), gold());
        }
        "die" => {
            let turn = |x: Shape| x.rx(24.).rz(34.);
            m.add(turn(block(O, v(12., 12., 12.), 3.)), skin(0x2c1050, 0x6c34a8, 0xd0a0f8).gloss(1.2));
            for (x, z) in [(-5.4, -5.4), (5.4, 5.4), (0., 0.), (-5.4, 5.4), (5.4, -5.4)] {
                m.add(turn(egg(v(x, 12., z), v(2.2, 1., 2.2))), glow(0xfff0b0, 1.3));
                if x != 0. {
                    m.add(turn(egg(v(x, z, 12.), v(2.2, 2.2, 1.))), glow(0xfff0b0, 1.3));
                }
            }
            m.add(turn(egg(v(-12., 0., 0.), v(1., 3., 3.))), glow(0xfff0b0, 1.3));
        }
        "bellows" => {
            let red = skin(0x5a0c1c, 0xc82c40, 0xff8c80).gloss(0.6);
            m.add(heart(1.75).at(v(0., -2., 4.)), red);
            m.add(heart(1.5).at(v(0., 3.4, 4.)), red.shade(1.15));
            for i in 0..3 {
                m.add(heart(1.82).keep(block(v(0., -5. + i as f32 * 3.6, 0.), v(40., 0.7, 40.), 0.)).at(v(0., -1., 4.)).grow(0.7), brass());
            }
            m.add(limb(v(0., 0., -8.), v(0., 0., -20.), 4., 2.2), iron());
            m.add(egg(v(0., 1., -23.), v(3., 3., 4.6)), glow(0xffa040, 2.));
        }
        "moon" => {
            let face = post(v(0., 0., -3.), 6., 17., 17., 2.).rx(90.).cut(post(v(0., 0., -6.), 12., 14., 14., 1.).rx(90.).at(v(9., 0., 5.)));
            m.add(face, skin(0x7c84b0, 0xe0e4ff, 0xffffff).lit(0.7));
            m.add(ball(v(8., 0., 5.), 6.6).rough(0.5, 3.), skin(0x8c7440, 0xf4dc90, 0xfffae0).lit(0.6));
            for (x, z, r) in [(17., 17., 1.8), (-2., -20., 1.4), (20., -10., 1.6), (-19., 16., 1.3)] {
                m.add(ball(v(x, 0., z), r), glow(0xffffff, 1.4));
            }
        }
        "choir" => {
            m.add(limb(v(-19., 0., 15.), v(19., 0., 15.), 2.2, 2.2), oak());
            for (x, r, z) in [(-12., 7., 0.), (0., 8.6, -3.), (12., 6., 2.)] {
                let bell = custom(v(0., 0., -6.), r * 2.2, move |p| {
                    let t = (-p.z / (r * 1.9)).clamp(0., 1.);
                    let q = r * (0.42 + 0.3 * smoothstep(0., 0.35, t) + 0.4 * smoothstep(0.6, 1., t));
                    ((p.x * p.x + p.y * p.y).sqrt() - q).max(p.z).max(-p.z - r * 1.9) * 0.7
                });
                m.add(bell.at(v(x, 0., z + r)), gold());
                m.add(ball(v(x, 0., z - r * 0.95), r * 0.3), iron());
                m.add(limb(v(x, 0., z + r), v(x, 0., 15.), 0.9, 0.9), brass());
            }
        }
        _ => {
            // The anvil that is never full.
            let body = block(v(0., 0., 8.), v(17., 8., 6.), 1.8).join(limb(v(15., 0., 9.), v(25., 0., 12.), 5.4, 1.)).blend(block(v(0., 0., -3.), v(8., 6., 9.), 1.), 5.).join(block(v(0., 0., -14.), v(14., 9., 4.), 1.4));
            m.add(body, iron());
            m.add(egg(v(0., 7.4, 5.4), v(9., 2., 3.)), glow(0xff7a28, 1.8));
            for x in [-6., -2., 2., 6.] {
                m.add(limb(v(x, 9., 8.4), v(x, 9.4, 4.6), 1.4, 0.4), bone());
            }
            for s in [-1., 1.] {
                m.add(ball(v(s * 6., 7.4, 11.), 2.2), glow(0xffe080, 1.8));
            }
        }
    }
    m
}

pub const RELICS: [&str; 37] = [
    "whetstone", "feather", "lodestone", "coil", "tinheart", "paw", "oil", "tusk", "boot", "splinter", "echobell", "fang", "fuse",
    "luckycoin", "hourglass", "twin", "giantring", "quill", "spring", "mirror", "crown", "anvil", "glove", "candle", "pebble", "thread", "lens", "drum", "bottle", "nest", "anchor", "jar", "shears", "die",
    "bellows", "moon", "choir",
];
pub const SLOTS: [&str; 6] = ["strike", "flip", "bump", "nudge", "gift", "bounty"];
pub const BEASTS: [&str; 5] = ["ram", "vixen", "owl", "toad", "hare"];
pub const PLACES: [&str; 5] = ["moss", "library", "garden", "forge", "frost"];

/// The sign of a place, for the door that leads there.
pub fn place(id: &str) -> Model {
    let mut m = Model::new();
    let (n, _) = PLACES.iter().enumerate().find(|(_, p)| **p == id).unwrap();
    let tints = [(0x14341c, 0x2c6c34, 0x9cd870), (0x241a48, 0x503c8c, 0xb8a0f0), (0x3c1038, 0x883070, 0xf490c8), (0x4c1c10, 0xa84c20, 0xffb060), (0x123c5c, 0x2c80a8, 0xa0e8ff)];
    let (a, b, c) = tints[n];
    m.add(post(v(0., 0., -3.), 4., 25., 25., 1.5).rx(90.).at(v(0., -9., 0.)), skin(a, b, c).gloss(0.7).size(14.));
    m.add(ring(O, 25., 2.6).rx(90.).at(v(0., -8., 0.)), brass());
    match id {
        "moss" => {
            m.put(&crate::decor::mushroom(20., 14., skin(0x5a1420, 0xb0302a, 0xf08048).gloss(0.6), 2), v(-3., 2., -17.));
            m.put(&crate::decor::mushroom(11., 7., skin(0x5a1420, 0xb0302a, 0xf08048).gloss(0.6), 5), v(12., 6., -17.));
        }
        "library" => {
            for s in [-1., 1.] {
                m.add(block(v(s * 9., 0., 0.), v(9.6, 1.4, 12.), 0.8).rz(-s * 14.).at(v(0., 1., 0.)), cloth(0x5a1828, 0xb03848, 0xf49080));
                m.add(block(v(s * 8.6, 2.4, 0.), v(8.8, 1.6, 11.), 0.8).rz(-s * 14.).at(v(0., 1., 0.)), skin(0x8c7c60, 0xe6d8b4, 0xfffaea));
            }
        }
        "garden" => {
            let flower = crate::decor::bloom(19., cloth(0x5a1038, 0xd04884, 0xffb0cc).lit(0.2), glow(0xffe08a, 1.3), 2);
            m.put(&flower.map(|p| p.rx(-74.)), v(0., 0., 0.));
        }
        "forge" => {
            let (shape, mat) = sign(1);
            m.add(shape.scale(1.05).at(v(0., 1., 0.)), mat);
        }
        _ => {
            m.add(chain(&[(v(0., 0., 13.), 3.), (v(0., 0., 8.), 7.), (v(0., 0., -4.), 9.4), (v(0., 0., -11.), 13.)], 3.), gold());
            m.add(ball(v(0., 2., -17.), 4.2), iron());
            for x in [-12., 0., 12.] {
                m.add(limb(v(x, 6., 20. - x.abs() * 0.5), v(x, 6., 12. - x.abs() * 0.5), 2.4, 0.3), ice(0x1c4a86, 0x74c0f0, 0xf0fcff).lit(0.4));
            }
        }
    }
    m
}
