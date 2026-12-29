//! The five old beasts and the magpie, from the chest up, looking the player in the eye.
use crate::math::*;
use crate::paint::*;
use crate::props::brass;
use crate::scene::Model;
use crate::sdf::*;

const O: V3 = v(0., 0., 0.);

/// Living eyes: ball, iris, pupil, glint and a lid.
fn eye(m: &mut Model, at: V3, r: f32, iris: u32, pupil: V3, side: f32, lid: Mat, droop: f32) {
    let out = v(side * 0.35, 0.93, 0.06).norm();
    m.add(ball(at, r), skin(0x9a8c7c, 0xe8e0d0, 0xffffff).gloss(1.4));
    m.add(ball(at + out * r * 0.42, r * 0.74), skin(0x181008, iris, iris).gloss(1.6).lit(0.28));
    m.add(egg(at + out * r * 0.98, pupil * r), plain(0x080508).gloss(1.5));
    m.add(ball(at + out * r * 1.12 + v(-0.3, 0., 0.34) * r, r * 0.17), glow(0xffffff, 1.6));
    m.add(ball(at + v(0., -r * 0.12, r * 0.1), r * 1.16).cut(block(at + v(0., r, -r * (1. + droop)), v(r * 3., r * 2., r * 1.35), r * 0.1)), lid);
}

pub fn ram() -> Model {
    let mut m = Model::new();
    let wool = fur(0x5c6478, 0xb8c0cc, 0xffffff).size(8.);
    let face = fur(0x1c1c28, 0x4a4a5c, 0x9c98a4).size(9.);
    let horn = wood(0x4a3420, 0xa88858, 0xf0dcA8).size(6.);
    m.add(egg(v(0., -10., -44.), v(52., 34., 40.)).rough(7., 9.), wool);
    m.add(egg(v(0., 0., 12.), v(21., 21., 23.)).blend(chain(&[(v(0., 14., 4.), 15.), (v(0., 30., -14.), 11.5)], 6.), 10.), face);
    m.add(egg(v(0., -3., 33.), v(21., 18., 13.)).rough(5., 7.), wool);
    for s in [-1., 1.] {
        // Horns: a full curl, ridged.
        let mut list = Vec::new();
        for i in 0..=16 {
            let t = i as f32 / 16.;
            let a = 1.9 - t * 7.2;
            let r = 23. - t * 9.;
            list.push((v(s * (31. + a.cos() * r * 0.75 + t * 9.), t * 20. - 2., 14. + a.sin() * r), 11.5 * (1. - t * 0.82)));
        }
        m.add(chain(&list, 2.), horn);
        for w in list.windows(2).step_by(2) {
            let along = (w[1].0 - w[0].0).norm();
            let r = w[0].1;
            let c = w[0].0;
            m.add(custom(c, r + 2., move |p| {
                let q = p - c;
                let h = q.dot(along);
                let ring = (q - along * h).len() - r * 0.99;
                (ring * ring + h * h).sqrt() - 1.
            }), horn);
        }
        m.add(egg(v(s * 24., -2., 4.), v(11., 4., 5.)).ry(s * 18.), face);
        eye(&mut m, v(s * 12.5, 15., 14.), 6., 0xffd84a, v(0.62, 0.2, 0.2), s, face, 0.05);
        m.add(limb(v(s * 5., 22., 21.), v(s * 20., 13., 24.), 4., 3.2), face);
        m.add(egg(v(s * 5., 40., -12.), v(2.6, 2., 1.7)).ry(s * 24.), plain(0x100c12));
        m.add(limb(v(0., 40.6, -18.), v(s * 7., 37., -21.), 0.9, 0.6), plain(0x100c12));
    }
    let bolt = slab(vec![(2., -13.), (-7., 2.), (-1., 2.), (-4., 13.), (8., -3.), (1., -3.), (6., -13.)], -1.6, 1.6, 0.8).rx(90.);
    m.add(bolt.at(v(0., 28., -34.)), glow(0xffe468, 1.5));
    m.add(ring(O, 14., 2.).rx(90.).at(v(0., 27., -34.)), brass());
    m
}

pub fn vixen() -> Model {
    let mut m = Model::new();
    let red = fur(0x6c2410, 0xc85a24, 0xffb468).size(8.);
    let white = fur(0xa89080, 0xf0e4d4, 0xffffff).size(8.);
    let dark = fur(0x1c1014, 0x40282c, 0x7c5a54);
    m.add(egg(v(0., -8., -46.), v(38., 28., 42.)).rough(3., 8.), red);
    m.add(egg(v(0., 10., -40.), v(22., 17., 30.)).rough(4.5, 7.), white);
    m.add(egg(v(0., 0., 10.), v(24., 20., 20.)).blend(chain(&[(v(0., 14., 4.), 11.), (v(0., 36., -3.), 5.6)], 5.), 8.), red);
    for s in [-1., 1.] {
        m.add(egg(v(s * 16., 8., 1.), v(12., 11., 11.)).blend(limb(v(s * 18., 6., 0.), v(s * 31., 0., -7.), 7., 1.), 5.), white);
        m.add(chain(&[(v(s * 5., 18., -3.), 7.), (v(s * 2.5, 34., -6.), 4.6)], 4.), white);
        let ear = |r: f32, l: f32| {
            custom(v(0., 0., l * 0.5), l * 0.75, move |p| {
                let t = (p.z / l).clamp(0., 1.);
                let half = r * (1. - t).powf(0.75);
                (v(p.x, p.y * 1.7, 0.).len() - half).max(p.z - l).max(-p.z - 4.) * 0.6
            })
        };
        let set = |x: Shape| x.ry(s * 17.).at(v(s * 16., 0., 22.));
        m.add(set(ear(12.5, 34.).cut(ear(9., 27.).at(v(0., 6., 0.)))), red);
        m.add(set(ear(8.4, 25.).at(v(0., 2.2, 0.))), dark);
        m.add(set(ear(6., 12.).at(v(0., -0.6, 22.5))), dark);
        eye(&mut m, v(s * 11., 16., 12.), 5.6, 0xffb020, v(0.22, 0.2, 0.7), s, red, 0.);
        m.add(chain(&[(v(s * 6., 21., 10.), 1.3), (v(s * 12., 21., 16.), 1.5), (v(s * 20., 15., 18.), 0.6)], 1.), dark);
        m.add(limb(v(0., 39., -7.), v(s * 8., 31., -8.), 0.9, 0.5), dark);
    }
    m.add(egg(v(0., 41.6, -0.6), v(3.8, 2.8, 2.9)), plain(0x120a0c).gloss(1.4));
    let flame = egg(v(0., 0., -3.), v(7., 4., 7.5)).blend(chain(&[(O, 5.), (v(-2., 0., 8.), 3.), (v(2., 0., 15.), 0.5)], 3.), 3.);
    m.add(flame.at(v(0., 29., -40.)), glow(0xff8a34, 1.6));
    m.add(ring(O, 14., 2.).rx(90.).at(v(0., 25., -37.)), brass());
    m
}

pub fn owl() -> Model {
    let mut m = Model::new();
    let white = fur(0x7c8cac, 0xd4e0f0, 0xffffff).size(8.);
    let grey = fur(0x34425c, 0x7488a8, 0xc8d8ec).size(8.);
    m.add(egg(v(0., -6., -36.), v(42., 32., 48.)).rough(2.4, 6.), white);
    for (i, (x, z)) in [(-16., -40.), (0., -46.), (16., -40.), (-8., -30.), (8., -30.), (-24., -28.), (24., -28.)].iter().enumerate() {
        m.add(egg(v(*x, 24. - x.abs() * 0.32, *z), v(4.6, 3., 2.2)).rz(i as f32 * 3.), grey);
    }
    m.add(egg(v(0., 0., 18.), v(35., 27., 28.)), grey);
    for s in [-1., 1.] {
        // The dish of feathers round each eye.
        m.add(egg(v(s * 13.5, 17., 16.), v(17., 9., 18.)).rough(1.3, 4.), white);
        for i in 0..14 {
            let (sn, c) = (i as f32 / 14. * 6.2832).sin_cos();
            m.add(limb(v(s * 13.5 + c * 8., 25.4, 16. + sn * 8.4), v(s * 13.5 + c * 14.4, 23., 16. + sn * 15.2), 1., 0.4), grey);
        }
        eye(&mut m, v(s * 13., 22., 16.), 8.4, 0x48b8f0, v(0.42, 0.2, 0.42), s * 0.4, white, 0.25);
        m.add(chain(&[(v(s * 5., 25., 25.), 3.4), (v(s * 17., 21., 33.), 3.4), (v(s * 30., 9., 47.), 0.6)], 3.), grey);
        m.add(egg(v(s * 40., -8., -34.), v(12., 24., 42.)).rough(1.5, 7.), grey);
    }
    m.add(chain(&[(v(0., 28., 13.), 4.2), (v(0., 33., 6.), 3.), (v(0., 30.6, 0.), 0.6)], 2.), skin(0x3a3428, 0x8c7c58, 0xf0dca0).gloss(1.2));
    let flake = limb(O, v(0., 0., 11.), 1.7, 1.2).join(limb(v(0., 0., 6.4), v(3.8, 0., 10.), 1.1, 0.7).both()).rx(-90.).around_z(6).rx(90.);
    m.add(flake.at(v(0., 34., -18.)), ice(0x2870b8, 0x8cd4ff, 0xffffff).lit(0.8));
    m.add(ring(O, 14., 2.).rx(90.).at(v(0., 31., -18.)), brass());
    m
}

pub fn toad() -> Model {
    let mut m = Model::new();
    let green = skin(0x24381c, 0x5c7c34, 0xb4cc70).gloss(0.6).size(10.);
    let pale = skin(0x7c7444, 0xc8c484, 0xf8f4c8).gloss(0.4);
    let leaf = moss(0x1d3a1e, 0x4c7a30, 0xb6c85a);
    m.add(egg(v(0., -6., -34.), v(52., 38., 40.)).rough(1.6, 9.), green);
    m.add(egg(v(0., 10., -30.), v(38., 26., 28.)), pale);
    m.add(egg(v(0., 4., 4.), v(43., 32., 22.)).blend(egg(v(0., 14., -4.), v(36., 24., 14.)), 6.), green);
    m.add(custom(v(0., 20., -4.), 44., |p| {
        let z = -6. + (p.x / 34.).powi(2) * 9.;
        let y = 38.6 - (p.x / 40.).powi(2) * 20.;
        (v(0., p.y - y, p.z - z).len() - 1.5).max(p.x.abs() - 33.) * 0.6
    }), plain(0x141808));
    for s in [-1., 1.] {
        m.add(egg(v(s * 22., 8., 23.), v(14., 14., 13.)), green);
        eye(&mut m, v(s * 22.6, 14., 24.), 9.6, 0xe8a828, v(0.72, 0.2, 0.3), s, green, -0.22);
        m.add(egg(v(s * 5., 36.6, 6.), v(1.5, 1.2, 1.2)), plain(0x141808));
        for (x, y, z, r) in [(33., 16., 8., 4.), (38., 6., 0., 3.2), (30., 24., 4., 2.6), (12., 24., 21., 2.6), (44., 4., -24., 5.), (48., -4., -36., 4.), (40., 14., -38., 3.4)] {
            m.add(ball(v(s * x, y, z), r), green.shade(1.15));
        }
    }
    // Old enough for things to grow on.
    m.add(egg(v(-4., -10., 26.), v(24., 16., 7.)).rough(3.4, 4.), leaf);
    let red = skin(0x5a1420, 0xb03a2c, 0xf08850).gloss(0.45);
    m.put(&crate::decor::mushroom(16., 9., red, 1), v(3., -8., 30.));
    m.put(&crate::decor::mushroom(10., 6., red, 2), v(-13., -4., 30.));
    let sprig = custom(O, 12., |p| {
        let t = (p.z + 11.) / 22.;
        let half = 7.6 * (t.clamp(0., 1.) * 3.14).sin().powf(0.8) + 0.3;
        (p.x.abs() - half).max((p.y - p.x.abs() * 0.16).abs() - 1.4).max(p.z.abs() - 11.) * 0.6
    });
    m.add(sprig.ry(24.).at(v(0., 40., -27.)), moss(0x24581c, 0x64b038, 0xdcf07c).lit(0.4));
    m.add(ring(O, 13., 2.).rx(90.).at(v(0., 37., -27.)), brass());
    m
}

pub fn magpie() -> Model {
    let mut m = Model::new();
    let black = fur(0x0c1020, 0x24304c, 0x6888b0).size(8.);
    let white = fur(0x9c98a0, 0xecebf0, 0xffffff).size(8.);
    let coat = cloth(0x4a1c14, 0x9c3c28, 0xe08050);
    m.add(egg(v(0., -8., -44.), v(42., 30., 42.)), coat);
    m.add(egg(v(0., 6., -38.), v(22., 20., 30.)).rough(3., 7.), white);
    for s in [-1., 1.] {
        m.add(chain(&[(v(s * 20., 4., -10.), 7.), (v(s * 13., 21., -30.), 6.), (v(s * 8., 24., -60.), 5.)], 4.), coat.shade(1.25));
    }
    m.add(ring(v(0., 0., -8.), 19., 6.).rx(-10.).rough(1., 4.), cloth(0x1c3a4c, 0x3c7c8c, 0xa0dcd0));
    let tilt = |x: Shape| x.at(v(0., 0., -8.)).ry(9.).at(v(0., 0., 8.));
    m.add(tilt(egg(v(0., 0., 14.), v(23., 23., 23.))), black);
    m.add(tilt(chain(&[(v(0., 18., 13.), 7.5), (v(0., 34., 9.), 4.6), (v(0., 47., 4.), 0.8)], 4.)), skin(0x141418, 0x3a3a44, 0x9c9cac).gloss(1.4));
    m.add(tilt(limb(v(0., 22., 9.), v(0., 40., 5.4), 4.4, 1.6)), skin(0x0c0c10, 0x2a2a32, 0x70707c).gloss(1.));
    for s in [-1., 1.] {
        let mut face = Model::new();
        eye(&mut face, v(s * 12., 15., 19.), 5.4, 0x9cf060, v(0.4, 0.2, 0.4), s, black, 0.12);
        for p in face.parts {
            m.add(tilt(p.shape), p.mat);
        }
    }
    // An eyeglass on a chain, and a hat that has seen every market.
    m.add(tilt(ring(O, 8., 1.4).rx(84.).rz(-20.).at(v(12.6, 20.4, 19.))), brass());
    for i in 0..8 {
        let t = i as f32 / 7.;
        m.add(ball(v(21. + t * 5. + (t * 3.14).sin() * 5., 17. - t * 6., 14. - t * 34.), 1.1), brass());
    }
    let felt = cloth(0x24301c, 0x546c34, 0xa4b870);
    m.add(tilt(egg(v(0., -2., 32.), v(35., 30., 4.4)).rough(1., 8.)), felt);
    m.add(tilt(egg(v(0., -4., 36.), v(20., 19., 21.)).keep(block(v(0., 0., 56.), v(50., 50., 22.), 0.)).carve(limb(v(0., -26., 60.), v(0., 14., 58.), 6., 5.), 5.)), felt);
    m.add(tilt(ring(v(0., -4., 37.), 19.6, 2.4)), coat);
    m.add(tilt(chain(&[(v(18., 4., 38.), 3.), (v(26., -2., 52.), 4.4), (v(29., -8., 68.), 0.6)], 3.)), fur(0x103c5c, 0x2c80a8, 0xa0e8ff));
    m.add(ball(v(6., 27., -44.), 3.), brass());
    m.add(ball(v(6., 27., -56.), 3.), brass());
    m
}

/// The hare: all ears, and never quite still.
pub fn hare() -> Model {
    let mut m = Model::new();
    let coat = fur(0x5c4038, 0xb08c74, 0xf0d8bc).size(8.);
    let white = fur(0xa09088, 0xf0e8e0, 0xffffff).size(8.);
    let pink = skin(0x7c3044, 0xd87c90, 0xffc8cc);
    m.add(egg(v(0., -8., -46.), v(35., 27., 42.)).rough(3., 8.), coat);
    m.add(egg(v(0., 10., -42.), v(20., 16., 30.)).rough(4., 6.), white);
    m.add(egg(v(0., 0., 4.), v(20., 20., 20.)).blend(egg(v(0., 17., -3.), v(12., 13., 11.)), 8.), coat);
    for s in [-1., 1.] {
        m.add(egg(v(s * 6.4, 26., -7.), v(7.4, 7., 6.4)), white);
        // One ear up, one ear listening to something else.
        let (lean, l) = if s > 0. { (12., 46.) } else { (34., 44.) };
        let ear = |r: f32, l: f32| {
            custom(v(0., 0., l * 0.5), l * 0.7, move |p| {
                let t = (p.z / l).clamp(0., 1.);
                let half = r * (t * 2.5 + 0.55).sin().max(0.) + 0.4;
                (v(p.x, p.y * 1.9, 0.).len() - half).max(p.z - l).max(-p.z - 4.) * 0.6
            })
        };
        let set = |x: Shape| x.rx(6.).ry(s * lean).at(v(s * 9., -3., 18.));
        m.add(set(ear(8.6, l).cut(ear(6., l - 8.).at(v(0., 4.4, 2.)))), coat);
        m.add(set(ear(5.4, l - 9.).at(v(0., 1.4, 2.))), pink);
        eye(&mut m, v(s * 12.6, 13.4, 7.), 6.4, 0xff70b4, v(0.42, 0.2, 0.56), s, coat, -0.05);
        for k in 0..3 {
            let z = -5. - k as f32 * 3.;
            m.add(limb(v(s * 10., 30., z), v(s * 27., 29., z + 3. - k as f32 * 3.4), 0.5, 0.25), white);
        }
        m.add(block(v(s * 1.9, 33.4, -15.), v(1.8, 1., 3.4), 0.6), skin(0xb0a890, 0xf8f0dc, 0xffffff));
        // Sticks, crossed and ready.
        m.add(limb(v(s * 26., 20., -62.), v(-s * 8., 34., -28.), 2., 1.6), wood(0x4a2c18, 0xa87040, 0xf0c080));
        m.add(ball(v(-s * 8.4, 34.2, -27.4), 3.6), white);
    }
    m.add(egg(v(0., 34., -4.), v(3.4, 2.4, 2.4)), pink);
    // The drum she never puts down.
    let red = skin(0x5a1024, 0xc02c50, 0xff90a4).gloss(0.9);
    m.add(post(v(0., 0., -7.), 14., 17., 17., 1.5).rx(76.).at(v(0., 28., -58.)), red);
    m.add(post(v(0., 0., 0.), 3., 16., 16., 1.).rx(76.).at(v(0., 20.4, -56.)).at(v(0., 14., -1.)), skin(0x9c8c70, 0xf0e4c8, 0xffffff));
    m.add(ring(O, 17., 1.8).rx(76.).at(v(0., 34.6, -57.4)), brass());
    m
}
