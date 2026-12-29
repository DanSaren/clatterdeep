//! The people of the library and of the garden, and the two who rule them.
use crate::decor::bloom;
use crate::foes::{brow, eyes, gait};
use crate::math::*;
use crate::paint::*;
use crate::props::{brass, iron};
use crate::scene::Model;
use crate::sdf::*;

const O: V3 = v(0., 0., 0.);

fn ink() -> Mat {
    skin(0x0a0820, 0x2c2470, 0x8c84f0).gloss(1.7)
}
fn page() -> Mat {
    skin(0x8c7c60, 0xe6d8b4, 0xfffaea)
}
fn leaf() -> Mat {
    moss(0x143a24, 0x3c7c48, 0xa8dc84)
}
fn thorn() -> Mat {
    wood(0x24301c, 0x4c6a34, 0x9cb868).size(5.)
}

fn plume(l: f32, wide: f32) -> Shape {
    custom(O, l * 0.62, move |p| {
        let t = (p.z + l * 0.5) / l;
        let x = p.x + (t - 0.4).powi(2) * 10.;
        let half = wide * (t.clamp(0., 1.) * 2.7 + 0.25).sin().max(0.) + 0.4;
        let barb = ((p.z - x.abs() * 1.3) * 1.3).sin() * 0.6;
        (x.abs() - half + barb).max(p.y.abs() - 1.2).max(p.z.abs() - l * 0.5) * 0.5
    })
}

pub fn blot(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let hop = a.sin().max(0.);
    let up = hop * 7.;
    let flat = 1. + (1. - hop) * 0.16;
    m.add(egg(v(0., 0., 8. + up), v(10.5 * flat, 10., 9.5 / flat)).blend(limb(v(0., 0., 14. + up), v(2.4 * a.cos(), 0., 21. + up + strike * 4.), 3.4, 0.6), 5.), ink());
    m.add(egg(v(0., 1., 0.8), v(9. - hop * 3., 8. - hop * 3., 1.4)), ink());
    eyes(&mut m, v(0., 8.8, 10. + up), 3.4, 2.7, 0xf4f0ff);
    m
}

pub fn inkling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let up = 4. + g.bob;
    let body = egg(v(0., 0., up + 11.), v(14., 12.5, 13.)).blend(egg(v(0., 1., 2.), v(17., 14., 3.6)), 8.);
    let crest = chain(&[(v(0., -2., up + 21.), 6.), (v(-3., -3., up + 28.), 3.), (v(-8., -3., up + 32.), 0.6)], 4.);
    m.add(body.blend(crest, 6.).ry(g.sway), ink());
    for s in [-1., 1.] {
        let hand = v(s * (17. + strike * 2.), 6. + strike * 3., up + 6. + strike * 18.);
        m.add(chain(&[(v(s * 10., 1., up + 10.), 3.4), (v(s * 16., 4., up + 7. + strike * 8.), 2.6), (hand, 3.6)], 2.), ink());
        // Drops that have not decided yet.
        m.add(egg(v(s * (20. + g.sway * s * 0.3), 8., 1.4), v(3.4, 3., 1.6)), ink());
    }
    m.add(plume(34., 5.4).ry(28.).at(v(12., -3., up + 34.)).ry(g.sway), page());
    m.add(limb(v(5., -1., up + 20.), v(11., -2.6, up + 31.), 0.9, 1.1).ry(g.sway), brass());
    eyes(&mut m, v(0., 11.6, up + 14.), 4.8, 3.6, 0xf4f0ff);
    m.add(egg(v(0., 12.4, up + 6.4), v(4.4, 1.6, 1.4 + strike * 2.4)), glow(0xb8a8ff, 0.7));
    m
}

/// A book on the wing. `shut` is the same book minding its own business.
pub fn pagewing(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let flap = (w * 6.2832).sin();
    let up = 24. + flap * 2.6;
    let cover = cloth(0x5a1828, 0xb03848, 0xf49080);
    let lift = 16. + flap * 26. + strike * 16.;
    for s in [-1., 1.] {
        let set = |x: Shape| x.ry(-s * lift).at(v(0., 0., up));
        m.add(set(block(v(s * 13., 0., 0.), v(13., 12., 1.5), 0.8)), cover);
        for (k, (r, h)) in [(12., 2.6), (11.4, 4.2)].iter().enumerate() {
            m.add(set(block(v(s * (r + 0.4), 0.4 - k as f32 * 0.6, *h), v(*r, 10.6, 0.9), 0.6).ry(-s * k as f32 * 5.)), page());
        }
        for line in 0..4 {
            m.add(set(block(v(s * 12., -6. + line as f32 * 4., 5.4), v(7.4, 0.5, 0.4), 0.2).ry(-s * 5.)), skin(0x3c3040, 0x6a5a6c, 0x9a8a98));
        }
        m.add(set(egg(v(s * 24.6, 11., 0.), v(2.4, 2.4, 2.2))), brass());
    }
    m.add(limb(v(0., -11., up), v(0., 11., up), 2.8, 2.8), cover);
    // The ribbon does for a tail.
    m.add(chain(&[(v(0., 10., up), 1.4), (v(2. * flap, 15., up - 8.), 1.5), (v(-3. * flap, 15., up - 16.), 1.6)], 1.), cloth(0x4a3a10, 0xd0a030, 0xffe890));
    eyes(&mut m, v(0., 10.4, up + 8.6), 4.6, 3.2, 0xfff0a0);
    m
}

pub fn shut_book() -> Model {
    let mut m = Model::new();
    let cover = cloth(0x5a1828, 0xb03848, 0xf49080);
    let up = 22.;
    m.add(block(v(0., 0., up), v(13., 4.6, 14.), 1.4).cut(block(v(4., 0., up), v(13., 3.4, 12.6), 0.4)), cover);
    m.add(block(v(1.2, 0., up), v(11.4, 3.3, 12.4), 0.6), page());
    for z in [-8., 8.] {
        m.add(block(v(0., 0., up + z), v(13.6, 5.4, 1.5), 0.5), brass());
    }
    m.add(block(v(12.6, 0., up), v(2., 6., 3.4), 0.8), brass());
    for s in [-1., 1.] {
        m.add(limb(v(s * 5.6 - 1.5, 5., up + 2.), v(s * 2. - 1.5, 5.2, up + 0.6), 1., 0.8), plain(0x200a10));
    }
    m
}

pub fn tomeling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let hide = skin(0x16302c, 0x32705c, 0x90d0a4).gloss(0.6).size(7.);
    let up = 8. + g.bob;
    let tilt = g.sway * 0.8;
    m.add(block(v(0., 0., up + 17.), v(16., 9.6, 17.5), 2.6).cut(block(v(3., -0.6, up + 17.), v(16., 7.4, 15.4), 0.6)).ry(tilt), hide);
    m.add(block(v(1., -0.4, up + 17.), v(14.4, 7.2, 15.6), 1.).ry(tilt), page());
    for (x, z) in [(-14., 2.), (14., 2.), (-14., 32.), (14., 32.)] {
        m.add(egg(v(x, 7.6, up + z), v(4., 3.4, 4.)).ry(tilt), brass());
    }
    for (i, z) in [8., 17., 26.].iter().enumerate() {
        m.add(block(v(12., 0., up + z), v(7., 11., 1.9), 0.8).ry(tilt), if i == 1 { brass() } else { iron() });
    }
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 7., 0., up + 1.), v(s * 7.4, f.1 * 0.7, 3. + f.0), 3.2, 2.8), hide);
        m.add(egg(v(s * 7.6, f.1 * 0.7 + 2., 2.8 + f.0), v(5., 6.4, 3.)), iron());
        let hand = v(s * 23., 8. + strike * 3., up + 9. + strike * 19.);
        m.add(chain(&[(v(s * 15., 2., up + 19.), 3.2), (v(s * 22., 5., up + 13. + strike * 9.), 2.8), (hand, 4.4)], 2.), hide);
    }
    eyes(&mut m, v(-1.6, 9.6, up + 22.), 5.4, 3., 0xffe890);
    brow(&mut m, v(-1.6, 10.6, up + 26.4), 5.4, 3.4, brass());
    // A bookmark for a tongue.
    m.add(block(v(-1.6, 10.4, up + 11. - strike * 3.), v(2.8, 0.8, 4. + strike * 3.), 0.5), cloth(0x5a1018, 0xc83040, 0xff9a90));
    m
}

pub fn shushling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let up = 7. + a.sin() * 1.6;
    let robe = cloth(0x2a2440, 0x5c5288, 0xb0a4d8);
    let gown = custom(v(0., 0., up + 12.), 28., move |p| {
        let z = p.z - up;
        let turn = p.y.atan2(p.x);
        let fold = (turn * 7. + a * 0.5).sin() * 1.1;
        let hem = (turn * 5. + a).sin() * 2.6;
        let r = 14.5 - z * 0.34 + fold;
        ((p.x * p.x + p.y * p.y * 1.2).sqrt() - r).max(z - 24.).max(hem - z) * 0.65
    });
    m.add(gown, robe);
    let head = v(0., 1., up + 30.);
    let face = skin(0x6c6890, 0xc4c0e0, 0xffffff).lit(0.12);
    m.add(egg(head, v(8.4, 8., 9.4)), face);
    // Hair in a knot, with a pencil through it that has been looked for since spring.
    let hair = fur(0x3c3848, 0x8c88a0, 0xe0dcf0);
    m.add(egg(head + v(0., -2.4, 3.), v(9.4, 8.4, 8.6)).cut(block(head + v(0., 9., -3.), v(12., 7., 8.), 2.)), hair);
    m.add(ball(head + v(0., -3., 12.6), 5.2).rough(0.6, 2.), hair);
    m.add(limb(head + v(-10., -3., 11.), head + v(10., -2., 15.), 1., 1.), wood(0x6a4a10, 0xe0a830, 0xffe890));
    for s in [-1., 1.] {
        m.add(ring(O, 3.7, 0.7).rx(84.).at(head + v(s * 4.2, 8., 0.4)), brass());
        m.add(egg(head + v(s * 4.2, 7.6, 0.4), v(2.4, 1., 2.4)), glow(0x9cf0ff, 1.5));
    }
    m.add(limb(head + v(-0.9, 8.6, 1.), head + v(0.9, 8.6, 1.), 0.6, 0.6), brass());
    m.add(limb(v(-8., 1., up + 19.), v(-13., 8., up + 11.), 4., 3.2), robe);
    // The finger that has ended a thousand conversations.
    let tip = head + v(1. + strike * 6., 11., -3. + strike * 12.);
    m.add(chain(&[(v(8., 1., up + 19.), 4.), (v(12., 9., up + 17. + strike * 6.), 3.4), (tip - v(0., 0., 6.), 2.4)], 2.), robe);
    m.add(limb(tip - v(0., 0., 5.), tip + v(0., 0., 1.6), 1.6, 1.3), face);
    m
}

pub fn thornling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let up = 10. + g.bob;
    let rose = cloth(0x5a0c2c, 0xc02c5c, 0xff94b0);
    m.add(limb(v(0., 0., up + 2.), v(0., 0., up + 10.), 6.4, 5.), thorn());
    for i in 0..5 {
        let a = i as f32 * 72. + 20.;
        m.add(egg(v(0., 8., 0.), v(4.6, 7., 1.3)).rx(-34.).rz(a).at(v(0., 0., up + 9.)), leaf());
    }
    // A bud that has not made up its mind.
    let head = v(0., 0., up + 19.);
    m.add(egg(head, v(10.4, 10., 11.)).ry(g.sway), rose);
    for i in 0..5 {
        let a = i as f32 * 72.;
        m.add(egg(v(0., 5.4, 2.), v(8.4, 5.6, 10.4)).rx(-7.).rz(a).at(head).ry(g.sway), rose.shade(0.86 + (i % 2) as f32 * 0.22));
    }
    m.add(ring(head + v(0., 0., 10.), 3.8, 1.8).ry(g.sway), rose.shade(1.2));
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 4., 0., up + 1.), v(s * 5., f.1 * 0.7, 3. + f.0), 2.4, 2.), thorn());
        m.add(egg(v(s * 5.4, f.1 * 0.7 + 1.6, 2.4 + f.0), v(3.8, 5., 2.4)), leaf());
    }
    m.add(limb(v(-6., 1., up + 7.), v(-13., 6., up + 3. + strike * 8.), 2., 1.8), thorn());
    let hand = v(13., 6. + strike * 2., up + 5. + strike * 12.);
    m.add(limb(v(6., 1., up + 7.), hand, 2., 1.8), thorn());
    let tip = hand + v(5. - strike * 6., 5., 17.);
    m.add(limb(hand - v(3., 0., 8.), tip, 1.5, 1.1), thorn());
    m.add(limb(tip, tip + (tip - hand).norm() * 9., 2.2, 0.2), skin(0x7a6a50, 0xe8dcb0, 0xfffff0));
    eyes(&mut m, head + v(0., 11., 0.), 4.2, 2.8, 0xfff080);
    brow(&mut m, head + v(0., 12.4, 3.6), 4.2, 2.8, thorn());
    m
}

pub fn humblewick(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let up = 17. + a.sin() * 2.2;
    let (gold, dark) = (fur(0x7a4c10, 0xe8a828, 0xfff0a0), fur(0x1c1420, 0x3c3040, 0x7c6c7c));
    let at = v(0., -2., up + 6.);
    m.picked(egg(at, v(15., 13.5, 13.)).rough(0.9, 2.4), gold, move |p, _| if ((p.z - p.y * 0.55 + 200.) / 7.).fract() < 0.42 { dark } else { gold });
    m.add(egg(at + v(0., 9., 5.), v(9.6, 7.4, 8.4)).rough(0.5, 2.), gold);
    // The wick: a small flame where others keep a sting.
    m.add(limb(at + v(0., -12., -4.), at + v(0., -17., -7.), 2.6, 1.), dark);
    m.add(egg(at + v(0., -19., -6.), v(3.6, 3.6, 5.)), glow(0xffb83c, 2.2));
    let beat = 24. + (a * 3.).sin() * 30.;
    for s in [-1., 1.] {
        let wing = egg(v(s * 11., 0., 0.), v(11., 6., 0.9)).ry(-s * beat).at(at + v(s * 4., -2., 12.));
        m.add(wing, ice(0x6c8cb0, 0xc8e4f4, 0xffffff).lit(0.3));
        m.add(chain(&[(at + v(s * 3., 13., 12.), 1.), (at + v(s * 5., 16., 18.), 0.8), (at + v(s * 8., 17., 19.), 1.6)], 0.6), dark);
        m.add(limb(at + v(s * 6., 6., -9.), at + v(s * 8., 9. + strike * 3., -14. + strike * 6.), 1.7, 1.4), dark);
    }
    eyes(&mut m, at + v(0., 15.4, 6.), 4.4, 3., 0xffffff);
    m
}

pub fn snapjaw(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let red = skin(0x4c0c28, 0xc02c50, 0xff9088).gloss(0.9);
    let hide = skin(0x1c4020, 0x4c9038, 0xc0ec80).gloss(0.5);
    let lean = a.sin() * 3.;
    // It walks on its roots and is not proud of it.
    for i in 0..6 {
        let t = i as f32 / 6. * 6.2832 + 0.4;
        let lift = (a + i as f32 * 2.).sin().max(0.) * 4.;
        m.add(chain(&[(v(0., 0., 7.), 4.), (v(t.cos() * 11., t.sin() * 9., 6. + lift), 2.8), (v(t.cos() * 19., t.sin() * 16., 1.4 + lift * 0.4), 1.)], 2.), thorn());
    }
    m.add(chain(&[(v(0., 0., 6.), 5.), (v(-3., -3., 15.), 4.), (v(lean, 0., 23.), 5.)], 3.), hide);
    for s in [-1., 1.] {
        m.add(egg(v(s * 13., 3., 11.), v(9., 5., 1.6)).ry(-s * 24.).rz(s * 10.), leaf());
    }
    let at = v(lean, 1., 30.);
    let open = 15. + strike * 22. + a.cos() * 3.;
    let half = |s: f32| egg(O, v(18., 15., 9.)).keep(block(v(0., 0., s * 10.), v(30., 30., 10.), 0.)).cut(egg(v(0., 2., 0.), v(14.6, 12.6, 6.)));
    for s in [-1., 1.] {
        let set = |x: Shape| x.at(v(0., 12., 0.)).rx(s * open).at(at + v(0., -12., 0.));
        m.add(set(half(s)), hide);
        m.add(set(egg(v(0., 1.4, s * 3.4), v(13.6, 11.8, 4.2))), red);
        for i in 0..9 {
            let t = (i as f32 / 8. * 170. + 5.).to_radians();
            let foot = v(t.cos() * 16.4, t.sin() * 13.6, s * 0.6);
            m.add(set(limb(foot, foot + v(t.cos() * 2.4, t.sin() * 2.4, -s * 6.6), 1.5, 0.3)), page());
        }
        m.add(ball(at + v(s * 9., 2., 12. + strike * 5.), 4.).blend(limb(at + v(s * 8., 0., 6.), at + v(s * 9., 2., 11.), 3., 3.), 2.), hide);
        m.add(egg(at + v(s * 9., 5.6, 12.4 + strike * 5.), v(2.6, 1.4, 2.6)), glow(0xffe860, 1.8));
        m.add(egg(at + v(s * 8.8, 6.8, 12.4 + strike * 5.), v(0.8, 0.8, 1.9)), plain(0x14080c));
    }
    m
}

pub fn lullabell(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let a = w * 6.2832;
    let up = 5. + g.bob * 0.6;
    let petal = skin(0x3c3488, 0x8c80e0, 0xe8e0ff).gloss(0.7).lit(0.16 + strike * 0.3);
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(chain(&[(v(s * 2., 0., up + 4.), 3.), (v(s * 6., f.1 * 0.5, up + f.0 * 0.5), 2.4), (v(s * 7., f.1 * 0.7 + 3., 1.6 + f.0), 2.)], 1.5), thorn());
        m.add(egg(v(s * 11., 1., up + 9.), v(8., 3.6, 1.4)).ry(-s * (26. + strike * 30.)), leaf());
    }
    // A stalk with a bow in it, and the bell that hangs from the bow.
    let hang = v(4. + a.sin() * 1.6, 5., up + 33.);
    m.add(chain(&[(v(0., -2., up + 2.), 3.6), (v(-6., -5., up + 20.), 2.8), (v(-3., -3., up + 36.), 2.4), (hang + v(0., 0., 5.), 1.8)], 3.), thorn());
    let swing = a.sin() * 8.;
    let bell = custom(v(0., 0., -9.), 20., move |p| {
        let z = -p.z;
        let r = 5. + smoothstep(0., 7., z) * 5.4 + smoothstep(12., 21., z) * (5. + strike * 3.);
        let turn = p.y.atan2(p.x);
        let lip = 20. + (turn * 5.).cos() * 2.4;
        (((p.x * p.x + p.y * p.y).sqrt() - r).abs() - 1.1).max(z - lip).max(-z) * 0.6
    });
    m.add(bell.ry(swing).at(hang), petal);
    m.add(egg(v(0., 0., -1.), v(6., 6., 4.)).ry(swing).at(hang), leaf());
    m.add(egg(v(0., 0., -11.), v(8., 7., 8.)).ry(swing).at(hang), skin(0x2c2868, 0x6c60c0, 0xc8c0ff).lit(0.3));
    m.add(ball(v(0., 2., -21.), 3.2).ry(swing).at(hang), glow(0xfff0a0, 1.6 + strike));
    let face = hang + v(-swing * 0.22, 10.6, -9.);
    for s in [-1., 1.] {
        // Half asleep, both of them.
        m.add(egg(face + v(s * 3.6, 0., 0.6), v(2.3, 1.2, 1.5)), glow(0xfff4c0, 1.6));
        m.add(limb(face + v(s * 1.6, 0.9, 1.8), face + v(s * 5.6, 0.5, 1.6), 1., 0.8), petal);
    }
    m.add(egg(face + v(0., 0.8, -4.4), v(1.8, 1.2, 1.2 + strike * 1.6)), plain(0x140c30));
    m
}

/// The guardian of the library: a wyrm that has read itself long.
pub fn bookwyrm(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let breath = a.sin();
    let hide = Mat { grain: Grain::Skin, ..skin(0x0e2c34, 0x2c7470, 0xa4e8c4) }.gloss(0.7).size(8.);
    let belly = page().size(6.);
    let gilt = brass();
    let spines = [cloth(0x4a1420, 0xa03440, 0xe88878), cloth(0x16304c, 0x346894, 0x8cc0e0), cloth(0x4c3410, 0xa87c30, 0xf0d080), cloth(0x34204c, 0x6c4c9c, 0xc0a0e8)];
    // What it lies on: everything it has finished.
    for i in 0..16 {
        let t = i as f32 * 0.62;
        let r = 34. + hash(i, 1, 3) * 22.;
        let long = 13. + hash(i, 2, 3) * 6.;
        let at = v(t.cos() * r, t.sin() * r * 0.72 + 6., 4.5 + (i % 3) as f32 * 8.);
        let turn = hash(i, 4, 3) * 180.;
        m.add(block(O, v(long, long * 0.72, 4.2), 1.2).rz(turn).at(at), spines[(hash(i, 5, 3) * 3.99) as usize]);
        m.add(block(O, v(long * 0.95, long * 0.76, 3.), 0.4).rz(turn).at(at), page());
    }
    let coil = |t: f32| {
        let turn = 2.2 + t * 7.4;
        let r = 50. - t * 26.;
        let z = 26. + t * 40. + (turn * 1.5 + a).sin() * 1.4;
        v(turn.cos() * r, turn.sin() * r * 0.8 - t * 8., z)
    };
    let steps = 40;
    let size = |t: f32| 4. + 10.5 * (t * 2.2).min(1.);
    for i in 0..steps {
        let (t0, t1) = (i as f32 / steps as f32, (i + 1) as f32 / steps as f32);
        let (p0, p1) = (coil(t0), coil(t1));
        m.add(limb(p0, p1, size(t0), size(t1)), hide);
        let out = v(p0.x, p0.y, 0.).norm();
        m.add(limb(p0 + out * size(t0) * 0.3 - v(0., 0., 3.), p1 + out * size(t1) * 0.3 - v(0., 0., 3.), size(t0) * 0.84, size(t1) * 0.84), belly);
        if i % 2 == 0 && i > 4 {
            // Loose leaves stand along its back.
            m.add(block(v(0., 0., 7.), v(5.6, 0.7, 7.5), 0.4).ry((hash(i, 6, 3) - 0.5) * 50.).rz(hash(i, 7, 3) * 50.).at(p0 + v(0., -2., size(t0) * 0.7)), page());
        }
    }
    let head = v(0., 20. + strike * 12., 100. + breath * 2.4);
    m.add(chain(&[(coil(1.), size(1.)), (v(2., -10., 86.), 13.), (head + v(0., -10., 0.), 12.)], 8.), hide);
    m.add(egg(head, v(17., 17., 12.5)).blend(egg(head + v(0., 18., -3.), v(11., 14., 8.)), 8.), hide);
    let jaw = 4.5 + strike * 9.;
    m.add(egg(head + v(0., 13., -5. - jaw), v(9.4, 13., 3.8)), hide);
    m.add(egg(head + v(0., 13., -6. - jaw * 0.4), v(8.4, 12., jaw * 0.6)), glow(0xb49cff, 0.5 + strike * 2.));
    // A ruff of pages, much thumbed.
    for i in 0..13 {
        let t = (i as f32 / 12. * 240. - 30.).to_radians();
        let c = v(t.cos() * 17., -12., t.sin() * 15.);
        m.add(block(v(0., 0., 9.), v(6., 0.7, 11.), 0.4).ry(90. - t.to_degrees()).rx(16.).at(head + c * 0.7), page());
    }
    for s in [-1., 1.] {
        m.add(ball(head + v(s * 9.4, 11., 5.), 5.), skin(0x9a8c7c, 0xf0e8d4, 0xffffff).gloss(1.4));
        m.add(egg(head + v(s * 8.8, 15.2, 5.), v(1.8, 1.4, 3.4)), glow(0xffa030, 1.5));
        m.add(ring(O, 7.2, 1.3).rx(80.).at(head + v(s * 9.6, 16.6, 5.)), gilt);
        m.add(limb(head + v(s * 16.4, 15., 6.), head + v(s * 19., -4., 9.), 1., 1.), gilt);
        m.add(chain(&[(head + v(s * 4., 15., 12.), 2.6), (head + v(s * 14., 13., 15.), 2.4), (head + v(s * 21., 6., 15.), 1.)], 2.), belly);
        m.add(ball(head + v(s * 4.4, 31., 0.), 1.6), plain(0x081418));
        // Whiskers like the flourish under a signature.
        m.add(chain(&[(head + v(s * 8., 26., -5.), 1.6), (head + v(s * 22., 28., -9. + breath * 2.), 1.2), (head + v(s * 31., 24., -2. + breath * 3.), 0.5)], 2.), gilt);
        for k in 0..3 {
            let q = head + v(s * (8.6 - k as f32 * 1.8), 15. + k as f32 * 6.4, -7.);
            m.add(limb(q, q - v(0., 0., 6. - k as f32), 1.6, 0.3), page());
        }
        // Small hands that hold the place.
        let lift = strike * 22.;
        let hand = v(s * 40., 42., 42. + lift + s * breath);
        m.add(chain(&[(v(s * 18., 14., 66.), 6.), (v(s * 38., 26., 58. + lift * 0.6), 4.6), (hand, 4.6)], 4.), hide);
        for k in [-1., 0., 1.] {
            m.add(limb(hand, hand + v(s * 2. + k * 4., 6., -4.), 2.2, 0.6), belly);
        }
    }
    m.add(limb(head + v(-3., 18.4, 5.), head + v(3., 18.4, 5.), 1.1, 1.1), gilt);
    m
}

/// The guardian of the garden: a rose who has been kept waiting.
pub fn rosamund(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let breath = a.sin();
    let rose = cloth(0x5a0c2c, 0xc42858, 0xff9cb4).lit(0.06);
    let deep = cloth(0x40081f, 0x8c1844, 0xe05880);
    let bark = wood(0x1c2c1c, 0x40663a, 0x98bc74).size(8.);
    let green = leaf().size(9.);
    let gold = metal(0x6a4210, 0xdca030, 0xfff0a0);
    let up = 62. + breath * 1.6;
    // A skirt of leaves over a knot of roots.
    for (ring, n, z, r) in [(0, 9, 14., 50.), (1, 8, 28., 38.), (2, 7, 42., 27.)] {
        for i in 0..n {
            let t = (i as f32 + ring as f32 * 0.5) / n as f32 * 360.;
            m.add(egg(v(0., r * 0.62, 0.), v(12. - ring as f32 * 1.6, r * 0.56, 2.6)).rx(-22. - breath).rz(t).at(v(0., 0., z)), green.shade(0.82 + (i % 2) as f32 * 0.24));
        }
    }
    m.add(chain(&[(v(0., 0., 6.), 17.), (v(0., -2., 40.), 12.), (v(0., 0., up), 11.)], 6.), bark);
    // The bloom: one petal on the other, wider when she is angry.
    let head = v(0., -2., up + 26.);
    let wide = 1. + strike * 0.16;
    for (n, r, tilt, lift, shade) in [(8, 40., 52., -8., 0.82), (7, 32., 36., -2., 1.), (6, 24., 20., 4., 1.12)] {
        for i in 0..n {
            let t = i as f32 / n as f32 * 360. + r * 3.;
            m.add(egg(v(0., 0., r * 0.62), v(r * 0.52, r * 0.13, r * 0.66)).rx(tilt * wide).rz(t).at(v(0., 0., lift)).rx(-52.).at(head), rose.shade(shade));
        }
    }
    m.add(egg(head + v(0., 8., 6.), v(18., 14., 17.)), deep);
    // Her face, powdered.
    let face = head + v(0., 24., 13.);
    let pale = skin(0x8c7088, 0xf0d8e0, 0xffffff).gloss(0.5);
    m.add(egg(face, v(12.5, 8., 15.)), pale);
    let open = 1.6 + strike * 5.;
    m.add(egg(face + v(0., 7.6, -8.), v(3.4 + strike * 1.6, 1.8, open)), deep);
    for s in [-1., 1.] {
        m.add(egg(face + v(s * 5., 6.8, 1.6), v(3., 1.6, 2.1 + strike * 0.8)).ry(s * 14.), glow(0xffe070, 1.8));
        m.add(egg(face + v(s * 4.7, 8.2, 1.5), v(0.8, 0.8, 1.7)), plain(0x20060c));
        m.add(chain(&[(face + v(s * 2., 8.2, 5.2 - strike * 1.6), 1.2), (face + v(s * 6., 7.6, 7.), 1.1), (face + v(s * 10., 4.8, 6.6), 0.4)], 1.), deep);
        m.add(egg(face + v(s * 7.4, 6., -3.6), v(2.2, 1., 1.6)), rose);
        // Arms of briar, with hands that were made for dancing.
        let rise = strike * if s > 0. { 44. } else { 32. };
        let elbow = v(s * 56., 6., 44. + rise * 0.7 + breath * s);
        let hand = v(s * (66. - strike * 8.), 32. + strike * 6., 26. + rise);
        m.add(chain(&[(v(s * 10., 0., up - 6.), 7.), (v(s * 34., -4., 66. + rise * 0.3), 6.), (elbow, 5.6), (hand, 5.)], 6.), bark);
        for k in 0..6 {
            let t = k as f32 / 5.;
            let p = v(s * 18., -2., up - 4.).mix(elbow, t);
            m.add(limb(p, p + v(s * 3. * (if k % 2 == 0 { 1. } else { -1. }), 4., 8.), 2.4, 0.3), pale);
        }
        for k in 0..4 {
            let t = (k as f32 - 1.5) * 0.45;
            m.add(chain(&[(hand, 3.4), (hand + v(s * 6. * t.cos() + t * 8., 8., 4.), 2.2), (hand + v(s * 9. * t.cos() + t * 14., 13., -3.), 0.6)], 1.5), bark);
        }
        m.put(&bloom(13., rose, glow(0xffe08a, 1.2), 3), v(s * 50., 24., 10.));
    }
    // A crown somebody promised her.
    let brow = head + v(0., 20., 28.);
    m.add(ring(brow, 10., 1.8).rx(14.), gold);
    for i in 0..7 {
        let t = (i as f32 / 6. * 200. - 10.).to_radians();
        let p = brow + v(t.cos() * 10., t.sin() * 9., t.sin() * 2.4);
        m.add(limb(p, p + v(t.cos() * 2., 0., 9.), 2., 0.4), gold);
    }
    m.add(ball(brow + v(0., 10.4, 3.6), 2.8), ice(0x1c4a86, 0x74c0f0, 0xf0fcff).lit(0.5));
    m
}
