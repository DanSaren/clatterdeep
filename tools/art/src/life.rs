//! Small lives and large scenery: what makes a place a place, and never gets in anybody's way.
use crate::decor::{bloom, fern, moss_leaf, mushroom, shards};
use crate::math::*;
use crate::paint::*;
use crate::props::{brass, iron, oak};
use crate::scene::Model;
use crate::sdf::*;
use crate::table::theme;

const O: V3 = v(0., 0., 0.);

fn beads(m: &mut Model, at: V3, gap: f32, r: f32) {
    for s in [-1., 1.] {
        m.add(ball(at + v(s * gap, 0., 0.), r), plain(0x0c080c).gloss(1.6));
        m.add(ball(at + v(s * gap - 0.3, r * 0.8, r * 0.5), r * 0.36), glow(0xffffff, 1.4));
    }
}

/// Something that sits about and jumps when the ball comes by: `hop` 0 sitting, 1 in the air.
pub fn critter(place: &str, hop: f32) -> Model {
    let mut m = Model::new();
    let up = hop * 5.;
    match place {
        "moss" => {
            // A frog, smaller than its opinion of itself.
            let green = skin(0x234c1c, 0x5c9c34, 0xc4ec80).gloss(0.9);
            m.add(egg(v(0., 0., 5. + up), v(6., 6.4 + hop, 4.4)).blend(egg(v(0., 4., 6.6 + up), v(5., 4., 3.6)), 2.), green);
            for s in [-1., 1.] {
                m.add(ball(v(s * 3., 4.6, 10. + up), 2.1), green);
                m.add(chain(&[(v(s * 5., -2., 4. + up), 2.2), (v(s * 8., -4. - hop * 4., 5. + up), 1.7), (v(s * 8., 1. - hop * 9., 1. + up * 0.6), 1.2)], 1.), green);
            }
            beads(&mut m, v(0., 6.2, 10.2 + up), 3.1, 1.);
        }
        "library" => {
            // A mouse with somewhere to be.
            let grey = fur(0x3c3840, 0x8c8490, 0xe0d8dc);
            m.add(egg(v(0., -1., 4.6 + up), v(4.8, 6.8 + hop, 4.4)).blend(egg(v(0., 5., 5.4 + up), v(3.4, 4.2, 3.2)), 2.), grey);
            for s in [-1., 1.] {
                m.add(egg(v(s * 3.4, 3.4, 9. + up), v(2.8, 1., 2.8)), skin(0x7c4450, 0xe09ca4, 0xffd8d8));
            }
            m.add(chain(&[(v(0., -6., 4. + up), 1.), (v(4., -11., 3. + up * 1.4), 0.8), (v(1., -16., 4. + up * 1.8), 0.5)], 1.), skin(0x7c4450, 0xe09ca4, 0xffd8d8));
            m.add(ball(v(0., 9.2, 5.4 + up), 0.9), skin(0x7c4450, 0xe09ca4, 0xffd8d8));
            beads(&mut m, v(0., 7., 7. + up), 1.9, 0.9);
        }
        "garden" => {
            // A beetle that has polished itself.
            let shell = skin(0x3c1050, 0x9c3cb0, 0xf8b0ff).gloss(1.8);
            m.add(egg(v(0., -1., 4. + up), v(5.6, 6.6, 4.8)), shell);
            m.add(egg(v(0., 5.6, 4. + up), v(3.6, 3., 3.)), iron());
            for s in [-1., 1.] {
                if hop > 0. {
                    m.add(egg(v(s * 8., -2., 9. + up), v(7., 3.4, 0.7)).ry(-s * 26.), ice(0x6c8cb0, 0xc8e4f4, 0xffffff).lit(0.3));
                }
                for k in 0..3 {
                    m.add(limb(v(s * 4.6, -4. + k as f32 * 3.6, 3. + up), v(s * 8.4, -5. + k as f32 * 4.6, 0.8 + up * 0.7), 0.8, 0.5), iron());
                }
                m.add(limb(v(s * 1.4, 7.6, 5.6 + up), v(s * 4., 11., 8. + up), 0.5, 0.6), iron());
            }
            beads(&mut m, v(0., 7.6, 5.4 + up), 2., 0.8);
        }
        "forge" => {
            // A salamander, warm to the touch.
            let hide = skin(0x5c1408, 0xe05018, 0xffc860).lit(0.35);
            let bend = 2.6 - hop * 5.;
            m.add(chain(&[(v(0., 7., 4. + up), 2.8), (v(bend, 1., 3.6 + up), 3.1), (v(-bend * 0.4, -5., 3. + up), 2.4), (v(-bend, -11., 2. + up), 1.3), (v(bend * 0.6, -16., 1.6 + up), 0.4)], 2.), hide);
            m.add(egg(v(0., 9., 4.4 + up), v(3.4, 3.6, 2.6)), hide);
            for s in [-1., 1.] {
                m.add(limb(v(s * 2., 4., 3. + up), v(s * 6.4, 6. - hop * 3., 0.8 + up * 0.8), 1.2, 0.8), hide);
                m.add(limb(v(s * 2., -4., 3. + up), v(s * 6., -6. + hop * 3., 0.8 + up * 0.8), 1.2, 0.8), hide);
            }
            beads(&mut m, v(0., 10.6, 6. + up), 2., 0.9);
        }
        _ => {
            // A round bird that prefers walking.
            let down = fur(0x9cb0cc, 0xe8f0f8, 0xffffff);
            m.add(ball(v(0., 0., 6. + up), 5.8).blend(ball(v(0., 2., 11.4 + up), 4.), 2.).rough(0.4, 1.6), down);
            m.add(limb(v(0., 5.4, 11. + up), v(0., 8.6, 10.4 + up), 1.3, 0.3), metal(0x6a4210, 0xe0a030, 0xffe890));
            for s in [-1., 1.] {
                m.add(egg(v(s * (5. + hop * 3.), -1., 7. + up + hop * 2.), v(1.6 + hop * 2.4, 3.6, 3.4 - hop * 1.4)).ry(-s * hop * 30.), down.shade(0.86));
                m.add(limb(v(s * 2., 0., 1.6 + up), v(s * 2.4, 1.4, 0.6 + up * 0.8), 0.8, 0.9), metal(0x6a4210, 0xe0a030, 0xffe890));
            }
            beads(&mut m, v(0., 5.2, 12.6 + up), 1.9, 0.8);
        }
    }
    m
}

/// The fly made of lantern light. `flap` from 0 to 1.
pub fn lanternfly(flap: f32) -> Model {
    let mut m = Model::new();
    let gold = metal(0x6a4210, 0xdca030, 0xfff0a0).lit(0.4);
    let at = v(0., 0., 18.);
    m.add(egg(at, v(3., 4.6, 3.)), gold);
    m.add(egg(at + v(0., -7., -1.), v(3.8, 5.4, 3.8)), glow(0xffe070, 2.6));
    m.add(ball(at + v(0., 5., 1.), 2.6), gold);
    for s in [-1., 1.] {
        let lift = -10. + flap * 56.;
        m.add(egg(v(s * 10., 0., 0.), v(10., 5., 0.8)).ry(-s * lift).at(at + v(0., 0., 2.)), ice(0xa07830, 0xffe8a0, 0xffffff).lit(0.7));
        m.add(egg(v(s * 7., -5., 0.), v(7., 3.8, 0.7)).ry(-s * (lift - 14.)).at(at + v(0., 0., 1.)), ice(0xa07830, 0xffe8a0, 0xffffff).lit(0.5));
    }
    beads(&mut m, at + v(0., 6.6, 2.), 1.5, 0.8);
    m
}

/// A tall piece of the place for the side of the page: 150 wide and 520 high, seen from the front.
pub fn flank(id: &str) -> Model {
    let mut m = Model::new();
    let t = theme(id);
    let hang = |m: &mut Model, x: f32, top: f32, long: f32, y: f32| {
        m.add(limb(v(x, y, top), v(x, y, top - long), 0.9, 0.9), iron());
        let at = v(x, y, top - long - 12.);
        m.add(egg(at, v(7.4, 7.4, 9.6)), glow(t.lamp, 1.7));
        m.add(post(at + v(0., 0., 7.), 6., 8.8, 2.8, 1.), iron());
        m.add(post(at - v(0., 0., 11.4), 3., 6.6, 6.6, 1.), iron());
        for k in 0..4 {
            let a = k as f32 * 1.571 + 0.78;
            m.add(limb(at + v(a.cos() * 7.6, a.sin() * 7.6, 8.), at + v(a.cos() * 6.4, a.sin() * 6.4, -9.), 0.8, 0.8), iron());
        }
        m.lamp(at + v(0., 16., 0.), t.lamp, 2.4, 130.);
    };
    match id {
        "moss" => {
            let bark = wood(0x2a1c14, 0x5e4830, 0xa48c5c).size(12.);
            m.add(chain(&[(v(10., -10., 530.), 42.), (v(-12., -6., 380.), 34.), (v(8., -4., 240.), 36.), (v(-6., 0., 100.), 40.), (v(2., 4., -10.), 62.)], 30.).rough(3., 12.), bark);
            for (i, (x0, z0, x1, z1, r)) in [(30., 420., 66., 300., 9.), (-34., 360., -62., 200., 10.), (24., 210., 60., 60., 11.), (-30., 150., -58., 0., 13.)].iter().enumerate() {
                m.add(chain(&[(v(*x0, 14., *z0), *r), (v(*x1, 22., (z0 + z1) / 2.), r * 0.8), (v(*x1 * 0.8, 26., *z1), r * 0.45)], 5.).rough(1.2, 7.), bark.shade(0.9 + (i % 2) as f32 * 0.2));
            }
            let red = skin(0x5a1420, 0xb03a2c, 0xf08850).gloss(0.45);
            let teal = skin(0x0e3c48, 0x1f8a8c, 0x9af4d8).lit(0.45);
            for (i, (x, z, h, r)) in [(38., 330., 14., 19.), (-44., 262., 13., 16.), (46., 160., 15., 22.), (-40., 96., 12., 14.), (36., 438., 11., 13.), (-30., 440., 10., 12.)].iter().enumerate() {
                m.put(&mushroom(*h, *r, if i % 2 == 0 { red } else { teal }, i as i32), v(*x, 26., *z));
                m.lamp(v(*x, 46., z + 20.), if i % 2 == 0 { 0xffa060 } else { 0x50f0c8 }, 0.9, 80.);
            }
            for (i, (x, z, s)) in [(-46., 330., 26.), (40., 96., 30.), (-44., 26., 34.), (44., 262., 24.), (4., 6., 38.)].iter().enumerate() {
                m.put(&fern(*s, moss_leaf(), i as i32), v(*x, 34., *z));
            }
            hang(&mut m, -46., 520., 60., 40.);
            hang(&mut m, 52., 420., 56., 44.);
        }
        "library" => {
            let case = wood(0x2e1a16, 0x6a4430, 0xb48058).size(9.);
            let spines = [cloth(0x4a1420, 0xa03440, 0xe88878), cloth(0x16304c, 0x346894, 0x8cc0e0), cloth(0x1c3c24, 0x44805c, 0xa8d8a0), cloth(0x4c3410, 0xa87c30, 0xf0d080), cloth(0x34204c, 0x6c4c9c, 0xc0a0e8)];
            m.add(block(v(0., -14., 260.), v(66., 4., 270.), 2.), case.shade(0.6));
            for s in [-1., 1.] {
                m.add(block(v(s * 64., 0., 260.), v(5., 18., 272.), 2.), case);
            }
            for row in 0..8 {
                let z = 6. + row as f32 * 66.;
                m.add(block(v(0., 2., z), v(66., 18., 3.4), 1.4), case);
                let mut x = -56.;
                let mut i = 0;
                while x < 52. {
                    let w = 3.4 + hash(row, i, 1) * 4.;
                    let tall = 19. + hash(row, i, 2) * 8.;
                    let r = hash(row, i, 3);
                    if r > 0.14 {
                        let lean = if r > 0.9 { 11. } else { 0. };
                        m.add(block(O, v(w * 0.92, 11., tall), 1.4).ry(lean).at(v(x + w, 4., z + tall + 3.)), spines[(hash(row, i, 4) * 4.99) as usize]);
                        for k in [0.5, -0.6] {
                            m.add(block(O, v(w * 0.96, 11.4, 1.2), 0.4).ry(lean).at(v(x + w + k * lean * 0.3, 4., z + tall + 3. + k * tall)), brass());
                        }
                    }
                    x += w * 2.;
                    i += 1;
                }
            }
            // A ladder, for whoever still dares.
            for s in [-1., 1.] {
                m.add(limb(v(24. + s * 11., 44., -6.), v(4. + s * 11., 22., 400.), 2.8, 2.4), oak());
            }
            for i in 0..15 {
                let k = i as f32 / 15.;
                m.add(limb(v(13. - k * 20., 43. - k * 22., 14. + k * 380.), v(35. - k * 20., 43. - k * 22., 14. + k * 380.), 1.8, 1.8), oak());
            }
            for (x, z) in [(-44., 76.), (-40., 274.), (44., 340.)] {
                m.add(post(v(x, 16., z), 13., 4.4, 3.8, 1.), skin(0x9a8a6a, 0xf0e4c4, 0xffffff));
                m.add(egg(v(x, 16., z + 18.), v(2.6, 2.6, 5.4)), glow(0xffd070, 2.6));
                m.lamp(v(x, 34., z + 20.), t.lamp, 2.2, 120.);
            }
            hang(&mut m, -46., 530., 40., 34.);
        }
        "garden" => {
            let stem = wood(0x1c2c1c, 0x40663a, 0x98bc74).size(8.);
            let lattice = wood(0x4a4458, 0x9c94b0, 0xe8e0f4);
            for i in 0..9 {
                let z = i as f32 * 66.;
                m.add(limb(v(-60., -8., z - 60.), v(60., -8., z + 60.), 2.6, 2.6), lattice.shade(0.7));
                m.add(limb(v(60., -11., z - 60.), v(-60., -11., z + 60.), 2.6, 2.6), lattice.shade(0.62));
            }
            for s in [-1., 1.] {
                m.add(block(v(s * 62., -4., 262.), v(4.6, 6., 270.), 1.6), lattice);
            }
            m.add(chain(&[(v(-30., 2., -8.), 8.), (v(20., 6., 90.), 6.6), (v(-26., 4., 200.), 5.8), (v(24., 6., 310.), 5.), (v(-18., 4., 420.), 4.), (v(18., 4., 520.), 3.)], 8.), stem);
            m.add(chain(&[(v(36., 0., -8.), 6.), (v(-20., 2., 130.), 5.), (v(30., 2., 250.), 4.4), (v(-24., 2., 370.), 3.6), (v(10., 2., 500.), 2.4)], 8.), stem);
            let leaf = moss(0x12302c, 0x2c6450, 0x88c890);
            for i in 0..44 {
                let z = i as f32 * 12.;
                let x = (z * 0.028).sin() * 26. + (hash(i, 1, 6) - 0.5) * 66.;
                m.add(egg(v(0., 0., 9.), v(7.4, 1.6, 11.)).ry((hash(i, 2, 6) - 0.5) * 220.).rx(-18.).at(v(x, 12. + hash(i, 3, 6) * 8., z)), leaf.shade(0.8 + hash(i, 4, 6) * 0.5));
            }
            for (i, (x, z, r)) in [(-24., 60., 28.), (28., 142., 24.), (-32., 238., 26.), (20., 322., 28.), (-26., 412., 22.), (24., 480., 20.)].iter().enumerate() {
                let petal = if i % 2 == 0 { cloth(0x5a1038, 0xc03874, 0xffa8c8).lit(0.2) } else { cloth(0x5c5488, 0xb4acdc, 0xf8f4ff).lit(0.28) };
                m.put(&bloom(*r, petal, glow(0xffe08a, 1.4), i as i32).map(|p| p.rx(-66.)), v(*x, 22., *z));
                m.lamp(v(*x, 52., *z), if i % 2 == 0 { 0xff7ab8 } else { 0xb8b0ff }, 1.1, 90.);
            }
            hang(&mut m, 40., 530., 26., 34.);
            hang(&mut m, -46., 340., 30., 38.);
        }
        "forge" => {
            let copper = metal(0x40200f, 0xa86034, 0xf8bc84);
            let steel = metal(0x1c1a20, 0x4c4650, 0xa49ca4);
            for (x, r, mat) in [(-34., 21., copper), (12., 27., steel), (50., 13., copper)] {
                m.add(post(v(x, 0., -10.), 560., r, r, 1.), mat);
                for i in 0..7 {
                    m.add(ring(v(x, 0., 24. + i as f32 * 82. + x.abs() * 0.5), r + 1., 3.4), iron());
                }
            }
            m.add(chain(&[(v(-34., 24., 330.), 10.), (v(-10., 40., 300.), 10.), (v(30., 40., 260.), 10.), (v(50., 14., 230.), 10.)], 4.), copper);
            for (x, z, r) in [(12., 414., 19.), (-34., 150., 15.)] {
                m.add(post(v(0., 0., -3.), 6., r, r, 1.5).rx(90.).at(v(x, 32., z)), brass());
                m.add(post(v(0., 0., -3.), 7., r - 3.6, r - 3.6, 0.8).rx(90.).at(v(x, 32.6, z)), skin(0xb0a080, 0xf0e4c4, 0xffffff));
                m.add(limb(v(x, 38., z), v(x + r * 0.5, 38., z + r * 0.42), 1.4, 0.6), skin(0x5a0c10, 0xd02c28, 0xff9080));
                for k in 0..7 {
                    let a = (k as f32 * 40. - 30.).to_radians();
                    m.add(ball(v(x + a.cos() * r * 0.62, 37., z + a.sin() * r * 0.62), 1.), plain(0x1c1418));
                }
            }
            // A grate, and what goes on behind it.
            m.add(block(v(8., 20., 88.), v(36., 15., 44.), 6.).cut(block(v(8., 36., 88.), v(27., 14., 34.), 5.)), steel);
            m.add(block(v(8., 22., 84.), v(26., 5., 30.), 4.).rough(2.6, 7.), glow(0xff7a22, 2.));
            for i in 0..5 {
                m.add(limb(v(-14. + i as f32 * 11., 36., 56.), v(-14. + i as f32 * 11., 36., 120.), 2.4, 2.4), iron());
            }
            m.lamp(v(8., 64., 90.), 0xff7a2a, 3.4, 190.);
            m.lamp(v(-40., 60., 300.), 0xff9a4a, 1.4, 160.);
            for i in 0..11 {
                m.add(ring(O, 5.4, 1.8).rx(90.).rz((i % 2) as f32 * 90.).at(v(-58., 30., 524. - i as f32 * 9.)), iron());
            }
            hang(&mut m, 52., 530., 50., 40.);
        }
        _ => {
            let blue = ice(0x1c4a86, 0x5aa4dc, 0xd8f6ff).size(18.);
            let rock = stone(0x2c3a54, 0x5d728e, 0xa4b8c8).size(20.);
            m.add(chain(&[(v(4., -14., 540.), 48.), (v(-10., -12., 360.), 38.), (v(6., -10., 200.), 42.), (v(0., -8., -10.), 66.)], 30.).rough(7., 24.), rock);
            for (i, (x, z, s)) in [(-30., -6., 120.), (34., -6., 96.), (4., -6., 60.), (-46., 190., 62.), (44., 260., 58.)].iter().enumerate() {
                m.put(&shards(*s, blue, i as i32 + 2), v(*x, 20., *z));
                m.lamp(v(*x, 60., z + s * 0.5), 0x6cc0ff, 1.2, 130.);
            }
            for i in 0..16 {
                let x = -62. + i as f32 * 8.2;
                let l = 26. + hash(i, 1, 8) * 76.;
                m.add(limb(v(x, 24. + hash(i, 2, 8) * 10., 528.), v(x, 24. + hash(i, 2, 8) * 10., 528. - l), 5.4, 0.4), blue);
            }
            // A small bell nobody rings any more.
            let bell = custom(v(0., 0., -14.), 34., |p| {
                let k = (-p.z / 32.).clamp(0., 1.);
                let q = 17. * (0.42 + 0.3 * smoothstep(0., 0.35, k) + 0.4 * smoothstep(0.6, 1., k));
                ((p.x * p.x + p.y * p.y).sqrt() - q).max(p.z).max(-p.z - 32.) * 0.7
            });
            m.add(limb(v(10., 40., 400.), v(10., 40., 356.), 1.4, 1.4), iron());
            m.add(bell.at(v(10., 40., 356.)), metal(0x4a3014, 0xb48438, 0xffe6a0));
            m.add(ball(v(10., 40., 321.), 5.), iron());
            hang(&mut m, -46., 420., 40., 40.);
            hang(&mut m, 50., 190., 24., 44.);
        }
    }
    m
}
