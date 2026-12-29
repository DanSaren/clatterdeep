//! The people of the deep. `w` walks from 0 to 1 and round again; `strike` lifts from 0 to 1.
use crate::decor::shards;
use crate::math::*;
use crate::paint::*;
use crate::people;
use crate::props::{brass, iron, oak};
use crate::scene::Model;
use crate::sdf::*;

const O: V3 = v(0., 0., 0.);

pub struct Gait {
    /// Lift and swing of the left and right foot, and the bob and sway of the body.
    pub left: (f32, f32),
    pub right: (f32, f32),
    pub bob: f32,
    pub sway: f32,
}

pub fn gait(w: f32) -> Gait {
    let a = w * 6.2832;
    let foot = |a: f32| (a.sin().max(0.) * 5., a.cos() * 5.);
    Gait { left: foot(a), right: foot(a + 3.1416), bob: (2. * a).sin().abs() * 1.8, sway: a.sin() * 4. }
}

pub fn eyes(m: &mut Model, at: V3, gap: f32, r: f32, colour: u32) {
    for s in [-1., 1.] {
        let c = at + v(gap * s, 0., 0.);
        m.add(egg(c, v(r, r * 0.6, r * 0.9)).ry(0.), glow(colour, 1.9));
        m.add(egg(c + v(-s * r * 0.1, r * 0.55, 0.), v(r * 0.34, r * 0.3, r * 0.5)), plain(0x120a0c));
    }
}

/// Heavy lids make a round eye angry.
pub fn brow(m: &mut Model, at: V3, gap: f32, size: f32, mat: Mat) {
    for s in [-1., 1.] {
        m.add(limb(at + v(s * gap * 0.3, 0.6, -size * 0.35), at + v(s * (gap + size), -0.6, size * 0.45), size * 0.42, size * 0.3), mat);
    }
}

pub fn burrkin(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let nut = skin(0x4c2c14, 0xa86c34, 0xeab870).gloss(0.4);
    let cap = wood(0x2c1c12, 0x64462a, 0xa47c4c).size(4.);
    let leaf = moss(0x24481c, 0x5c9234, 0xc4dc6c);
    let up = 13. + g.bob + strike * 5.;
    m.add(egg(v(0., 0., up + 5.), v(13., 12., 13.5)).blend(limb(v(0., 0., up - 4.), v(0., 1., up - 9.), 5., 1.5), 4.).ry(g.sway), nut);
    let hat = egg(v(0., -1.5, up + 10.5), v(15., 14., 10.)).keep(block(v(0., 0., up + 17.), v(22., 22., 8.), 0.)).rough(1.1, 2.6);
    m.add(hat.ry(g.sway), cap);
    m.add(chain(&[(v(0., 0., up + 17.), 1.9), (v(2., 0., up + 23.), 1.6), (v(6., 0., up + 26.), 1.2)], 1.).ry(g.sway), cap);
    m.add(egg(O, v(7., 3.4, 1.2)).ry(-24.).at(v(12., 0., up + 28.)).ry(g.sway), leaf);
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 5.5, 0., up - 4.), v(s * 6., f.1 * 0.7, 3. + f.0), 2.4, 2.), cap);
        m.add(egg(v(s * 6.4, f.1 * 0.7 + 1.5, 2.4 + f.0), v(4., 5., 2.6)), cap);
        let hand = v(s * (17. + strike * 1.), 4. + strike * 3., up + 1. + strike * 17. - s * g.sway * 0.4);
        m.add(chain(&[(v(s * 11.5, 1., up + 4.), 1.9), (v(s * 17., 1., up + 1. + strike * 6.), 1.6), (hand, 1.5)], 1.), cap);
        for k in [-1., 0., 1.] {
            m.add(limb(hand, hand + v(s * 2.4 + k * 1.8, 2., 2.6 + strike * 2.), 1., 0.4), cap);
        }
    }
    eyes(&mut m, v(0., 11.4, up + 4.6), 4.8, 3.1, 0xffe060);
    brow(&mut m, v(0., 12.2, up + 8.2), 4.8, 3.2, cap);
    m.add(egg(v(0., 12.2, up - 1.6), v(3.8, 1.6, 1. + strike * 2.)), plain(0x1c0c08));
    m
}

pub fn shellback(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let shell = metal(0x0e2a24, 0x2c7058, 0xa4e8a8);
    let limbs = metal(0x18161a, 0x44404a, 0x8c8a90);
    let up = 10. + g.bob * 0.6;
    let dome = egg(v(0., -3., up + 3.), v(17., 18., 14.)).keep(block(v(0., 0., up + 16.), v(30., 30., 14.), 0.));
    let seam = block(v(0., -4., up + 12.), v(0.8, 22., 14.), 0.3).cut(egg(v(0., -3., up + 3.), v(16.2, 17.2, 13.2)));
    m.add(dome.cut(seam), shell);
    m.add(egg(v(0., -3., up + 2.5), v(15., 16., 11.)), limbs);
    m.add(egg(v(0., 13., up + 1.), v(8.6, 7., 6.4)), limbs);
    // The great pincers, thrown open before the blow.
    let open = 6. + strike * 6.;
    for s in [-1., 1.] {
        m.add(
            chain(&[(v(s * 4., 18., up + 3.), 2.8), (v(s * (open + 5.), 23., up + 7. + strike * 5.), 2.5), (v(s * open, 30., up + 9. + strike * 7.), 1.8), (v(s * (open - 5.), 33., up + 10. + strike * 8.), 0.7)], 1.5),
            shell,
        );
        m.add(limb(v(s * (open + 2.), 29., up + 8.6 + strike * 7.), v(s * (open - 3.), 28., up + 9. + strike * 7.), 1.4, 0.4), shell);
        for k in 0..3 {
            let f = if (k % 2 == 0) == (s > 0.) { g.left } else { g.right };
            let y = -12. + k as f32 * 10. + f.1 * 0.5;
            m.add(chain(&[(v(s * 11., y * 0.8, up), 2.2), (v(s * 21., y, up + 4. + f.0), 1.9), (v(s * 24., y + 1.5, 1. + f.0), 1.)], 1.), limbs);
        }
        for (x, y, r) in [(6.5, -8., 2.8), (9.5, 2., 2.2)] {
            let z = up + 3. + 14. * (1. - (x / 17.0_f32).powi(2) - ((y + 3.) / 18.0_f32).powi(2)).max(0.).sqrt();
            m.add(egg(v(s * x, y, z), v(r, r, 1.)), brass());
        }
    }
    eyes(&mut m, v(0., 18.4, up + 4.), 5., 2.2, 0xff9a40);
    m
}

pub fn puffcap(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let flesh = skin(0x5c4a5c, 0xb49cb0, 0xf4e0e4);
    let cap = skin(0x32185a, 0x7440a8, 0xd49af0).gloss(0.5);
    let up = 6. + g.bob;
    let swell = 1. + strike * 0.16;
    m.add(chain(&[(v(0., 0., up + 3.), 10.5), (v(0., 0., up + 14.), 8.5 * swell)], 4.).ry(g.sway * 0.7), flesh);
    let at = v(0., -1. - strike * 2., up + 19. + strike * 3.);
    let hood = egg(at, v(19. * swell, 18. * swell, 13.)).keep(block(at + v(0., 0., 9.), v(30., 30., 11.5), 0.)).rough(0.7, 7.);
    m.add(hood.rx(strike * 12.).ry(g.sway), cap);
    for (x, y, z, r) in [(-9., 7., 8., 3.), (7., 9., 7.4, 2.4), (1., 0., 12.6, 3.6), (12., -1., 8., 2.6), (-12., -4., 7.4, 2.2)] {
        m.add(egg(at + v(x * swell, y * swell, z), v(r, r, r * 0.6)).rx(strike * 12.).ry(g.sway), skin(0x6a8a3a, 0xc8f070, 0xf8ffd0).lit(0.6 + strike));
    }
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(egg(v(s * 6., 2. + f.1 * 0.6, 2.8 + f.0 * 0.7), v(5., 6., 3.4)), flesh);
        m.add(limb(v(s * 9., 3., up + 9.), v(s * 14., 6., up + 5. + strike * 5.), 2.4, 2.8), flesh);
    }
    // A mouth made for spitting.
    let pout = 1. + strike * 0.8;
    m.add(ring(O, 3. * pout, 1.7).rx(80.).at(v(0., 10.6 + strike * 1.5, up + 5.)), flesh);
    m.add(egg(v(0., 10.4 + strike, up + 5.), v(2.8 * pout, 1.4, 2.8 * pout)), plain(0x1a0c1c));
    eyes(&mut m, v(0., 9.4, up + 11.6), 4.4, 2.3, 0xd8ff60);
    m
}

pub fn glimmoth(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let flap = (w * 6.2832).sin();
    let up = 26. + flap * 2.4;
    let down = fur(0x5c5470, 0xb8aed0, 0xfff8f4);
    m.add(egg(v(0., 2., up + 4.), v(6.5, 6., 7.)).blend(egg(v(0., -4., up - 5.), v(5.2, 6., 9.)), 3.), down);
    m.add(ring(O, 5., 2.6).rx(20.).at(v(0., 2., up - 0.5)).rough(0.8, 1.5), fur(0x8a7258, 0xe8d0a4, 0xfffaea));
    let wing = |r: f32, l: f32, seed: f32| {
        custom(v(l * 0.55, 0., 0.), l * 0.75, move |p| {
            let t = p.x / l;
            let half = r * (t * 2.6 + 0.3).sin().max(0.) * (0.94 + 0.06 * (t * 22. + seed).sin()) + 0.6;
            let q = v((t - 0.5).abs() * l - l * 0.5, p.z.abs() - half, p.y.abs() - 0.8);
            q.x.max(q.y).max(q.z) * 0.6
        })
    };
    let (blue, spot) = (cloth(0x1c4c68, 0x5cb4c4, 0xe8fff0).lit(0.25), glow(0xffe8a0, 1.2));
    let sweep = 14. + flap * 30. + strike * 20.;
    for s in [-1., 1.] {
        let turn = if s > 0. { 0. } else { 180. };
        let set = |shape: Shape, lift: f32| {
            let shape = if s > 0. { shape.ry(-lift) } else { shape.ry(lift) };
            shape.at(v(s * 3.5, -1.5, up + 2.))
        };
        m.add(set(wing(9., 25., 1.).rz(turn), sweep + 10.), blue);
        m.add(set(wing(6.5, 17., 2.).rz(turn), sweep - 34.), blue);
        m.add(set(egg(v(s * 16., 1., 0.), v(3.2, 0.9, 3.2)), sweep + 10.), spot);
        m.add(chain(&[(v(s * 2., 4., up + 9.), 0.9), (v(s * 5., 6., up + 15.), 0.7), (v(s * 9., 7., up + 17.), 1.3)], 0.6), down);
    }
    eyes(&mut m, v(0., 7.2, up + 5.), 3.4, 2.5, 0xff80a0);
    m
}

pub fn cinderling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let coal = stone(0x121014, 0x363036, 0x807070).size(6.);
    let hot = glow(0xff7420, 2.1);
    let up = 14. + g.bob;
    m.add(ball(v(0., 0., up + 4.), 11.6), hot);
    // Lumps of coal with the fire showing between them.
    let lump = |a: f32, b: f32, r: f32, seed: f32| {
        let (s, c) = a.to_radians().sin_cos();
        let (sb, cb) = b.to_radians().sin_cos();
        block(O, v(r, r, r * 0.8), r * 0.4).rx(seed * 40.).rz(a).at(v(c * cb * 9., s * cb * 9., up + 4. + sb * 9.5)).rough(0.9, 4.)
    };
    for (i, (a, b)) in [(-20., 10.), (40., -22.), (140., -20.), (200., 12.), (255., 0.), (310., 32.), (90., 44.), (20., 50.), (165., 48.), (265., 60.), (90., -46.), (180., -40.), (0., -40.)].iter().enumerate() {
        m.add(lump(*a, *b, 6.4, i as f32), coal);
    }
    for i in 0..5 {
        let x = (i as f32 - 2.) * 4.;
        let flick = ((w * 6.2832) + i as f32 * 1.9).sin();
        let h = 13. - x.abs() * 0.7 + flick * 2.4 + strike * 5.;
        m.add(chain(&[(v(x, -2., up + 11.), 3.4), (v(x * 1.2 + flick, -3., up + 11. + h * 0.5), 2.4), (v(x * 1.1 - flick * 1.5, -4., up + 11. + h), 0.4)], 1.5), glow(if i % 2 == 0 { 0xff8a24 } else { 0xffc24a }, 2.));
    }
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 5., 0., up - 5.), v(s * 6., f.1 * 0.7, 3.5 + f.0), 3., 2.6), coal);
        m.add(egg(v(s * 6., f.1 * 0.7 + 2., 2.6 + f.0), v(4.4, 5.4, 2.8)).rough(0.6, 3.), coal);
        let hand = v(s * 17., 5. + strike * 3., up + strike * 17.);
        m.add(limb(v(s * 11., 1., up + 4.), hand, 2.6, 2.8), coal);
        m.add(ball(hand, 4.4).rough(1., 3.), if strike > 0.5 { hot } else { coal });
    }
    eyes(&mut m, v(0., 12.4, up + 6.), 4.6, 2.9, 0xfff0a0);
    brow(&mut m, v(0., 13.2, up + 9.4), 4.6, 3.2, coal);
    m.add(egg(v(0., 13., up - 0.6), v(5., 1.6, 1.5 + strike * 2.)), hot);
    m
}

pub fn gobsmith(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let green = skin(0x2c3c18, 0x6e8c38, 0xc4d880);
    let apron = cloth(0x3a2014, 0x7c4a2a, 0xc08a58);
    let up = 9. + g.bob;
    m.add(egg(v(0., 0., up + 7.), v(11., 9., 11.)), apron);
    m.add(ring(v(0., 0., up + 3.), 9.8, 1.7), oak());
    m.add(block(v(0., 9.6, up + 3.), v(2.6, 1.2, 2.4), 0.6), brass());
    // A bucket for a helmet, with a slot sawn in.
    let head = v(0., 2., up + 15.);
    m.add(egg(head + v(0., 1., 4.), v(8.4, 8., 7.4)), green);
    let bucket = post(head + v(0., 0., 3.), 14., 10.4, 8.6, 1.5).cut(block(head + v(0., 10., 6.4), v(7.4, 6., 2.2), 0.8));
    m.add(bucket.ry(g.sway), iron());
    m.add(ring(head + v(0., 0., 4.), 10., 1.3).ry(g.sway), brass());
    m.add(ring(head + v(0., 0., 15.6), 8.6, 1.2).ry(g.sway), brass());
    for s in [-1., 1.] {
        m.add(chain(&[(head + v(s * 9., 0., 3.), 2.6), (head + v(s * 16., -1., 6.), 2.2), (head + v(s * 21., -2., 9.), 0.5)], 1.5).ry(g.sway), green);
    }
    m.add(egg(head + v(0., 9.4, 0.8), v(2.6, 4., 2.4)), green);
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 5., 0., up + 1.), v(s * 6., f.1 * 0.7, 3. + f.0), 3.6, 3.), green);
        m.add(egg(v(s * 6.4, f.1 * 0.7 + 2., 2.8 + f.0), v(4.4, 6., 3.)), oak());
    }
    // Pot lid on the left arm.
    let lid = v(-13., 9. - strike * 3., up + 7.);
    m.add(limb(v(-9., 1., up + 11.), lid, 3., 3.), green);
    m.add(egg(O, v(11.5, 2.6, 11.5)).rz(18.).at(lid + v(0., 2., 0.)), iron());
    m.add(ring(O, 11., 1.3).rx(90.).rz(18.).at(lid + v(0., 2.4, 0.)), brass());
    m.add(ball(lid + v(0., 5., 0.), 2.8), brass());
    let hand = v(14., 5. + strike * 2., up + 5. + strike * 18.);
    m.add(limb(v(9., 1., up + 11.), hand, 3., 3.), green);
    let tip = hand + v(3. - strike * 2., 2., 14.);
    m.add(limb(hand - v(1., 0., 5.), tip, 1.5, 1.4), oak());
    m.add(block(O, v(7.5, 4., 4.), 1.).ry(12.).at(tip), iron());
    eyes(&mut m, head + v(0., 8.2, 6.4), 3.6, 2., 0xffd040);
    m
}

pub fn keggit(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let up = 7. + g.bob;
    let staves = custom(v(0., 0., up + 12.), 20., move |p| {
        let z = p.z - up - 12.;
        let r = 12.8 - (z / 13.).powi(2) * 2.6;
        let a = p.y.atan2(p.x);
        let groove = smoothstep(0.42, 0.5, (((a * 14. / 6.2832).fract() + 1.).fract() - 0.5).abs()) * 0.8;
        ((p.x * p.x + p.y * p.y).sqrt() - r + groove).max(z.abs() - 12.5) * 0.9
    });
    m.add(staves.ry(g.sway), wood(0x4a1a12, 0xa03c28, 0xe07850));
    for z in [3.5, 20.5] {
        m.add(ring(v(0., 0., up + z), 11.6, 1.5).ry(g.sway), iron());
    }
    m.add(post(v(0., 0., up + 23.), 2.6, 5., 4., 0.8).ry(g.sway), iron());
    let tip = v(5., 1., up + 34.);
    m.add(chain(&[(v(0., 0., up + 25.), 1.2), (v(1., 0., up + 31.), 1.1), (tip, 1.)], 0.8).ry(g.sway), cloth(0x5a4a38, 0xb8a078, 0xf0e0b8));
    m.add(ball(tip, 2.6 + strike * 3. + (w * 12.566).sin().abs()).rough(1.4, 1.6).ry(g.sway), glow(0xffd860, 2.6));
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 5.5, 0., up + 1.), v(s * 6., f.1, 3. + f.0), 2.2, 2.), iron());
        m.add(egg(v(s * 6., f.1 + 2., 2.6 + f.0), v(3.8, 5.6, 2.6)), iron());
        m.add(limb(v(s * 12., 0., up + 12.), v(s * 18., 3., up + 8. + strike * 14. + s * g.sway), 1.8, 2.8), iron());
    }
    eyes(&mut m, v(0., 11.8, up + 14.), 4.6, 3.3, 0xfff4c0);
    m.add(egg(v(0., 12.2, up + 7.4), v(5., 1.6, 1.8 + strike)), plain(0x180a08));
    for x in [-2.6, 0., 2.6] {
        m.add(block(v(x, 13., up + 8.2), v(1.1, 0.8, 0.9), 0.3), skin(0xb0a080, 0xf0e4c4, 0xffffff));
    }
    m
}

pub fn wheezer(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let breath = (w * 6.2832).sin() * 0.04 + strike * 0.14;
    let copper = metal(0x40200f, 0xa86034, 0xf8bc84);
    let up = 5. + g.bob * 0.5;
    let wide = 1. + breath;
    let pot = egg(v(0., -1., up + 11.), v(16.5 * wide, 15. * wide, 13.5));
    m.add(pot.cut(egg(v(0., 15., up + 10.), v(8.5, 9., 5. + strike * 1.5))), copper);
    m.add(egg(v(0., 6., up + 10.), v(8., 7., 5.)), glow(0xff7a22, 1.6 + strike * 1.4));
    for x in [-4.6, 0., 4.6] {
        m.add(limb(v(x, 14.2, up + 5.4), v(x, 13.6, up + 14.6 + strike), 1.1, 1.1), iron());
    }
    m.add(ring(v(0., -1., up + 13.), 16.2 * wide, 1.3), iron());
    for i in 0..10 {
        let (s, c) = (i as f32 * 0.6283).sin_cos();
        m.add(ball(v(c * 16.6 * wide, s * 15.6 * wide - 1., up + 15.4), 1.3), brass());
    }
    m.add(post(v(0., -4., up + 22.), 9. + strike * 3., 5.4, 4.2, 1.).cut(post(v(0., -4., up + 27.), 12., 3., 3., 0.)), iron());
    m.add(ring(v(0., -4., up + 30.6 + strike * 3.), 4.6, 1.4), copper);
    for s in [-1., 1.] {
        m.add(ball(v(s * 8., 6., up + 23.), 4.6), copper);
        for (y, f) in [(8., if s > 0. { g.left } else { g.right }), (-9., if s > 0. { g.right } else { g.left })] {
            m.add(chain(&[(v(s * 12., y * 0.7, up + 5.), 3.6), (v(s * 19., y, up + 5.), 3.), (v(s * 19., y + f.1 * 0.6, 2. + f.0 * 0.5), 2.6)], 2.), iron());
        }
    }
    eyes(&mut m, v(0., 9.6, up + 24.), 8., 2.8, 0xfff0a0);
    m
}

pub fn rimeling(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let snow = fur(0x7c98c4, 0xd4e4f4, 0xffffff);
    let blue = ice(0x1c4a86, 0x62b0e8, 0xecfcff).lit(0.15);
    let up = 8. + g.bob;
    m.add(egg(v(0., 0., up + 7.), v(13.5, 12.5, 12.)).rough(1.1, 3.), snow);
    for i in 0..9 {
        let a = (190. + (i % 5) as f32 * 40.).to_radians();
        let lift = if i < 5 { 28. } else { 62. };
        let tilt: f32 = lift + 0.;
        let (s, c) = a.sin_cos();
        let out = tilt.to_radians().cos();
        let dir = v(c * out, s * out * 0.9 - 0.1, tilt.to_radians().sin()).norm();
        let l = 13. + hash(i, 4, 4) * 5. + strike * 4.;
        m.add(limb(v(0., -1., up + 8.) + dir * 9., v(0., -1., up + 8.) + dir * (9. + l), 3.6, 0.2), blue);
    }
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(egg(v(s * 6., f.1 * 0.6 + 2., 3. + f.0), v(4.4, 5.6, 3.2)), blue);
        m.add(limb(v(s * 11., 4., up + 5.), v(s * 15., 9. + strike * 3., up + 3. + strike * 13.), 2.8, 3.), snow);
        for k in [-1., 0., 1.] {
            let hand = v(s * 15., 9. + strike * 3., up + 3. + strike * 13.);
            m.add(limb(hand, hand + v(k * 2.4, 4.6, 1.), 1.2, 0.2), blue);
        }
    }
    eyes(&mut m, v(0., 11.4, up + 8.6), 4.6, 2.8, 0x80f0ff);
    brow(&mut m, v(0., 12.2, up + 11.8), 4.6, 2.8, blue);
    m.add(egg(v(0., 12.4, up + 2.8), v(4., 1.4, 1.2 + strike * 1.6)), plain(0x14203c));
    m
}

pub fn barrowman(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let g = gait(w);
    let bone = skin(0x6a6458, 0xc4bca0, 0xfaf4dc);
    let mail = metal(0x181e28, 0x485468, 0x9cacc0);
    let rag = cloth(0x1c2440, 0x3c4c78, 0x8494b8);
    let up = 12. + g.bob;
    m.add(chain(&[(v(0., 0., up + 2.), 6.), (v(0., 0., up + 14.), 8.4)], 3.), mail);
    m.add(ring(v(0., 0., up + 2.), 6.6, 1.8), oak());
    let skirt = post(v(0., 0., up - 7.), 10., 9.5, 6.4, 1.).shell(0.9);
    m.add(skirt.rough(0.9, 4.), rag);
    let head = v(0., 3., up + 24.);
    m.add(egg(head, v(7.6, 7.6, 7.6)).blend(block(head + v(0., 3., -6.), v(4.4, 3.4, 3.), 1.4), 2.), bone);
    m.add(egg(head + v(0., 7.4, -2.2), v(1.3, 1.2, 1.6)), plain(0x14101a));
    for x in [-2.8, -0.9, 0.9, 2.8] {
        m.add(block(head + v(x, 6.8, -6.4), v(0.7, 0.8, 1.4), 0.3), bone.shade(1.2));
    }
    let helm = egg(head + v(0., -0.6, 1.), v(9.4, 9.4, 10.)).keep(block(head + v(0., 0., 9.), v(20., 20., 7.4), 0.));
    m.add(helm, mail);
    m.add(ring(head + v(0., -0.6, 2.), 9.2, 1.3), brass());
    m.add(limb(head + v(0., 8.6, 6.), head + v(0., 9.2, -1.), 1.3, 1.1), brass());
    for s in [-1., 1.] {
        m.add(chain(&[(head + v(s * 8., 0., 5.), 2.8), (head + v(s * 15., 0., 8.), 2.3), (head + v(s * 17., 1., 16.), 0.4)], 1.5), bone);
        m.add(ball(v(s * 10., 0., up + 16.), 5.).rough(0.5, 4.), mail);
    }
    for (s, f) in [(-1., g.left), (1., g.right)] {
        m.add(limb(v(s * 4.4, 0., up - 3.), v(s * 5., f.1 * 0.8, 3. + f.0), 2.2, 1.9), bone);
        m.add(egg(v(s * 5., f.1 * 0.8 + 2., 2.4 + f.0), v(3.4, 5.4, 2.6)), mail);
    }
    let shield = v(-15., 7., up + 8.);
    m.add(limb(v(-10., 1., up + 14.), shield, 2., 1.9), bone);
    m.add(egg(O, v(10.5, 2.4, 10.5)).rz(16.).at(shield + v(0., 2., 0.)), wood(0x1c2848, 0x3a5488, 0x8aa4cc));
    m.add(ring(O, 10., 1.2).rx(90.).rz(16.).at(shield + v(0., 2.4, 0.)), mail);
    m.add(ball(shield + v(0., 4.6, 0.), 3.), brass());
    let hand = v(14., 6., up + 7. + strike * 16.);
    m.add(limb(v(10., 1., up + 14.), hand, 2., 1.9), bone);
    let lean = v(0.15 - strike * 0.3, 0.25, 1.).norm();
    m.add(custom(hand + lean * 13., 16., move |p| {
        let q = p - hand;
        let t = q.dot(lean);
        let side = q - lean * t;
        let w = 2.7 * (1. - smoothstep(18., 27., t));
        (side.x.abs() - w).max(side.y.abs() - 0.9).max(t - 27.).max(3. - t) * 0.7 - 0.2
    }), metal(0x2c3c54, 0x8ca4c0, 0xf0faff));
    m.add(limb(hand + lean * 3. - v(4.6, 0., 0.), hand + lean * 3. + v(4.6, 0., 0.), 1.3, 1.3), brass());
    m.add(limb(hand - lean * 4., hand + lean * 3., 1.4, 1.4), oak());
    eyes(&mut m, head + v(0., 6.6, 1.), 3., 2., 0x70e8ff);
    m
}

pub fn sleetwing(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let flap = (w * 6.2832).sin();
    let up = 26. + flap * 2.6;
    let pelt = fur(0x1c2848, 0x44608c, 0xa8c4e0);
    let skinny = cloth(0x182450, 0x3c5ca0, 0x9cc0f0);
    m.add(egg(v(0., 0., up), v(8., 7., 9.)).rough(0.7, 2.5), pelt);
    m.add(egg(v(0., 5., up + 6.), v(6.6, 6., 6.)), pelt);
    m.add(egg(v(0., 10.4, up + 4.4), v(3., 2.6, 2.2)), pelt);
    for s in [-1., 1.] {
        m.add(limb(v(s * 3.6, 4., up + 10.), v(s * 7., 3., up + 20.), 3., 0.4), pelt);
        m.add(limb(v(s * 1.2, 11.6, up + 2.4), v(s * 1.4, 11.8, up - 1.6 - strike), 0.9, 0.2), ice(0x9ab0d0, 0xe0f0ff, 0xffffff));
        let lift = flap * 13. + strike * 8.;
        let shoulder = v(s * 6., 0., up + 4.);
        let wrist = v(s * 17., -1., up + 12. + lift * 0.6);
        let tips = [v(s * 33., 0., up + 8. + lift), v(s * 28., 1., up - 5. + lift * 0.7), v(s * 17., 1., up - 9. + lift * 0.3)];
        m.add(limb(shoulder, wrist, 2., 1.5), pelt);
        for t in tips {
            m.add(limb(wrist, t, 1.3, 0.4), pelt);
        }
        // Skin stretched between the fingers.
        let sheet = |a: V3, b: V3, c: V3| {
            let mid = (a + b + c) / 3.;
            let n = (b - a).cross(c - a).norm();
            let r = (a - mid).len().max((b - mid).len()).max((c - mid).len());
            custom(mid, r + 1., move |p| {
                let side = |a: V3, b: V3, o: V3| {
                    let e = (b - a).norm();
                    let mut out = (p - a) - e * (p - a).dot(e);
                    out = out - n * out.dot(n);
                    let inward = (o - a) - e * (o - a).dot(e);
                    -out.dot(inward.norm())
                };
                (p - a).dot(n).abs().max(side(a, b, c)).max(side(b, c, a)).max(side(c, a, b)) - 0.6
            })
        };
        m.add(sheet(wrist, tips[0], tips[1]), skinny);
        m.add(sheet(wrist, tips[1], tips[2]), skinny);
        m.add(sheet(wrist, tips[2], shoulder - v(0., 0., 6.)), skinny);
        m.add(sheet(wrist, shoulder, shoulder - v(0., 0., 6.)), skinny);
    }
    eyes(&mut m, v(0., 9.8, up + 7.6), 3.4, 2., 0xffe070);
    m
}

pub fn candlewidow(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let up = 8. + a.sin() * 2.;
    let robe = cloth(0x182038, 0x40547c, 0xa0b8dc);
    // Nothing under the robe but cold air: the hem frays away.
    let gown = custom(v(0., 0., up + 12.), 25., move |p| {
        let z = p.z - up;
        let turn = p.y.atan2(p.x);
        let fold = (turn * 7. + z * 0.05).sin() * 1.1 * smoothstep(20., 2., z);
        let hem = (turn * 5. + a).sin() * 3. + (turn * 11.).sin() * 1.4;
        let r = 14. - z * 0.32 + fold;
        ((p.x * p.x + p.y * p.y * 1.2).sqrt() - r).max(z - 25.).max(hem - z) * 0.65
    });
    m.add(gown, robe);
    let head = v(0., 2., up + 28.);
    let hood = egg(head, v(9.4, 9.6, 10.5)).blend(limb(head + v(0., -3., 6.), head + v(a.sin(), -9., 12.), 4., 0.8), 4.);
    m.add(hood.carve(egg(head + v(0., 8., -1.), v(6., 7.6, 7.)), 2.), robe);
    m.add(egg(head + v(0., 1., -1.), v(6.4, 5., 7.)), plain(0x05060e));
    eyes(&mut m, head + v(0., 6.4, 0.), 2.8, 1.9, 0x9af4ff);
    m.add(ring(v(0., 1.5, up + 20.), 9., 1.6).rx(12.), metal(0x3a4660, 0x90a2bc, 0xf0f8ff));
    let hand = v(13., 9., up + 15. + strike * 13.);
    m.add(limb(v(8., 1., up + 18.), hand, 4., 3.2), robe);
    m.add(limb(v(-8., 1., up + 18.), v(-10., 9., up + 11. + strike * 8.), 4., 3.), robe);
    m.add(limb(hand, hand + v(3., 2., 3.), 1.6, 1.3), skin(0x5a7090, 0xa8c0dc, 0xf0f8ff));
    let light = hand + v(5., 4., -8.);
    m.add(limb(hand + v(3., 2., 3.), light + v(0., 0., 7.), 0.7, 0.7), iron());
    m.add(egg(light, v(3.8, 3.8, 4.6)), glow(0x8ceaff, 1.9 + strike * 1.5));
    m.add(post(light + v(0., 0., 3.6), 3.4, 4.4, 1.4, 0.6), iron());
    m.add(post(light - v(0., 0., 5.6), 1.8, 3.6, 3.6, 0.6), iron());
    m
}

/// The first guardian: a stump that has been awake for a very long time.
pub fn gnarl(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let breath = a.sin();
    let bark = wood(0x2a1c12, 0x674a2e, 0xb08c5c).size(11.);
    let heart = wood(0x7c5a34, 0xc89c60, 0xf8dca0).size(6.);
    let leaf = moss(0x1d3a1e, 0x4c7a30, 0xb6c85a);
    let up = breath * 1.6;
    let trunk = custom(v(0., 0., 44.), 72., move |p| {
        let turn = p.y.atan2(p.x);
        let z = p.z - up;
        let ridge = (turn * 9. + (p.z * 0.07).sin() * 2.).sin() * 2.4 + (turn * 4. + 1.).sin() * 3.;
        let r = 42. - smoothstep(0., 60., z) * 6. + smoothstep(22., 0., z) * 12. + ridge;
        let crown = 82. + (turn * 5.).sin() * 5. + (turn * 13.).cos() * 2.5;
        ((p.x * p.x + p.y * p.y * 1.25).sqrt() - r).max(z - crown).max(-p.z) * 0.6
    });
    let open = 5. + strike * 9. + breath;
    let mouth = egg(v(0., 38., 30. + up), v(20., 16., open));
    let sockets = egg(v(15., 38., 53. + up), v(10., 9., 8.)).both();
    let bowl = egg(v(0., 0., 92. + up), v(31., 27., 16.));
    m.add(trunk.carve(mouth.clone(), 4.).carve(sockets, 4.).cut(bowl), bark);
    m.add(egg(v(0., 0., 74. + up), v(33., 29., 6.)), heart);
    for r in [9., 17., 25.] {
        m.add(ring(v(0., 0., 79.6 + up - r * 0.03), r, 0.8), bark);
    }
    m.add(egg(v(0., 25., 30. + up), v(17., 6., open * 0.9)), glow(0x9aff70, 0.5 + strike * 1.4));
    for (i, x) in [-14., -8., -1., 6., 13.].iter().enumerate() {
        let big = 5. + (i % 2) as f32 * 3.;
        m.add(limb(v(*x, 32., 30. + up + open), v(*x + 0.6, 34., 30. + up + open - big), 2.8, 0.5), heart);
        m.add(limb(v(*x + 3., 32., 30. + up - open), v(*x + 3., 34., 30. + up - open + big), 2.8, 0.5), heart);
    }
    for s in [-1., 1.] {
        m.add(ball(v(s * 15., 30., 52. + up), 6.6), glow(0xffc040, 1.7 + strike * 0.7));
        m.add(egg(v(s * 14., 36.2, 51.6 + up), v(1.8, 1.4, 4.)), plain(0x1a0c04));
        m.add(chain(&[(v(s * 4., 37., 58. + up - strike * 2.), 5.), (v(s * 15., 38., 63. + up), 5.4), (v(s * 29., 30., 68. + up), 3.6)], 3.).rough(1., 5.), bark);
        // Branches like antlers.
        let b = v(s * 33., -4., 74. + up);
        let c = v(s * 54., -8., 98. + up + breath * 2.);
        m.add(chain(&[(b, 7.5), (c, 5.), (v(s * 60., -10., 124. + up + breath * 3.), 2.)], 4.).rough(0.9, 6.), bark);
        m.add(chain(&[(c, 4.2), (v(s * 74., -6., 104. + up), 2.6), (v(s * 82., -4., 116. + up), 1.)], 2.), bark);
        m.add(chain(&[(b + v(s * 10., -2., 12.), 3.6), (v(s * 38., -4., 112. + up), 1.2)], 2.), bark);
        for (x, y, z, r) in [(60., -10., 124., 11.), (82., -4., 116., 9.), (38., -4., 113., 8.), (70., -7., 103., 7.)] {
            m.add(egg(v(s * x, y, z + up + breath * 2.), v(r, r * 0.8, r * 0.7)).rough(2.4, 4.), leaf);
        }
        // Fists of root.
        let lift = if s > 0. { strike * 42. } else { strike * 26. };
        let elbow = v(s * 62., 14., 44. + up + lift * 0.7);
        let fist = v(s * (64. - strike * 6.), 34. + strike * 6., 16. + lift - s * breath * 1.5);
        m.add(chain(&[(v(s * 38., 6., 48. + up), 9.), (elbow, 7.5), (fist, 9.)], 6.).rough(1.2, 7.), bark);
        m.add(ball(fist, 14.).rough(1.8, 9.), bark);
        for k in 0..4 {
            m.add(limb(fist + v((k as f32 - 1.5) * 7., 8., 6.), fist + v((k as f32 - 1.5) * 7., 14., -4.), 4.4, 3.4), bark);
        }
    }
    for i in 0..7 {
        let (s, c) = (i as f32 / 7. * 3.4 - 0.13).sin_cos();
        m.add(chain(&[(v(c * 38., s * 34., 12.), 9.), (v(c * 56., s * 48., 5.), 6.), (v(c * 70., s * 58., 1.), 2.)], 4.).rough(1., 6.), bark);
    }
    let red = skin(0x5a1420, 0xb03a2c, 0xf08850).gloss(0.45);
    for (x, y, z, h, r, k) in [(-36., 12., 62., 12., 9., 1), (-41., 16., 50., 8., 6., 2), (39., 10., 58., 10., 7.5, 3), (20., -14., 80., 14., 9., 4)] {
        m.put(&crate::decor::mushroom(h, r, red, k), v(x, y, z + up));
    }
    m.add(egg(v(-14., 20., 80. + up), v(16., 10., 4.)).rough(2., 4.), leaf);
    m
}

/// The second guardian: a furnace that learned to be hungry.
pub fn maw(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let breath = a.sin();
    let black = metal(0x16141a, 0x46424c, 0xa09aa4);
    let copper = metal(0x40200f, 0xa86034, 0xf8bc84);
    let hot = glow(0xff7620, 1.7 + strike * 0.9);
    let up = 14. + breath * 1.2;
    let belly = egg(v(0., 0., up + 36.), v(49., 42., 40.));
    let open = 9. + strike * 8.;
    let door = egg(v(0., 42., up + 30.), v(29., 22., open));
    m.add(belly.cut(door), black);
    m.add(egg(v(0., 14., up + 30.), v(30., 22., open)), hot);
    m.add(egg(v(0., 30., up + 29. - open * 0.6), v(24., 8., 5.)).rough(2.4, 5.), glow(0xffc050, 2.));
    // Lips and teeth of iron.
    for s in [-1., 1.] {
        m.add(custom(v(0., 34., up + 30.), 34., move |p| {
            let x = p.x / 30.;
            let z = up + 30. + s * open * (1. - x * x).max(0.).sqrt() * 1.08;
            let y = 41. - x * x * 13. - (p.z - up - 36.).powi(2) * 0.004;
            (v(0., p.y - y, p.z - z).len() - 3.6).max(p.x.abs() - 30.) * 0.6
        }), copper);
        for k in 0..5 {
            let x = (k as f32 - 2.) * 10. + if s > 0. { 0. } else { 5. };
            let z = up + 30. + s * open * (1. - (x / 30.0_f32).powi(2)).max(0.).sqrt();
            let y = 41. - (x / 30.0_f32).powi(2) * 12.;
            m.add(limb(v(x, y, z), v(x, y + 1., z - s * 9.), 3.6, 0.7), metal(0x3a3a42, 0x9a9aa4, 0xffffff));
        }
    }
    for z in [up + 58., up + 12.] {
        let r = (1. - ((z - up - 36.) / 40.0_f32).powi(2)).sqrt();
        m.add(custom(v(0., 0., z), 54., move |p| {
            let q = v(p.x / (49. * r), p.y / (42. * r), 0.).len() - 1.;
            v(q * 42. * r, 0., p.z - z).len() * 0.85 - 2.8
        }), copper);
        for i in 0..16 {
            let (s, c) = (i as f32 * 0.3927).sin_cos();
            m.add(ball(v(c * 50. * r, s * 43. * r, z), 2.6), brass());
        }
    }
    // A crown of chimneys.
    for (x, y, h, r) in [(0., -12., 34., 10.), (-24., -8., 24., 7.5), (24., -8., 26., 7.5)] {
        let foot = v(x, y, up + 66. - x.abs() * 0.4);
        m.add(post(foot, h, r, r * 0.86, 1.5).cut(post(foot + v(0., 0., h - 10.), 20., r * 0.62, r * 0.62, 0.)), black);
        m.add(ring(foot + v(0., 0., h), r * 0.92, 2.2), brass());
        m.add(post(foot + v(0., 0., h - 9.), 2., r * 0.6, r * 0.6, 0.4), hot);
        for k in 0..3 {
            let q = (k as f32 * 2.094 + 0.5).sin_cos();
            m.add(limb(foot + v(q.1 * r * 0.9, q.0 * r * 0.9, h), foot + v(q.1 * r * 1.1, q.0 * r * 1.1, h + 9.), 2.4, 0.4), brass());
        }
    }
    for s in [-1., 1.] {
        m.add(egg(v(s * 20., 33., up + 53.), v(8.5, 6., 6.5)), glow(0xffe080, 2.));
        m.add(egg(v(s * 18.6, 38.4, up + 52.4), v(2., 1.6, 4.)), plain(0x200804));
        m.add(limb(v(s * 7., 39., up + 58. - strike * 2.), v(s * 33., 29., up + 65.), 4.4, 3.6), black);
        // Arms of pipe with hammer hands.
        let lift = strike * if s > 0. { 50. } else { 30. };
        let elbow = v(s * 70., 6., up + 40. + lift * 0.6);
        let hand = v(s * 72., 30., up + 6. + lift + s * breath * 1.6);
        m.add(chain(&[(v(s * 44., 2., up + 46.), 8.), (elbow, 7.), (hand, 7.)], 2.), copper);
        m.add(ball(v(s * 45., 2., up + 46.), 12.), black);
        m.add(ball(elbow, 9.5), black);
        m.add(block(O, v(13., 18., 13.), 3.).rz(-s * 10.).at(hand + v(0., 4., -4.)), black);
        m.add(block(O, v(14.4, 4., 14.4), 2.).rz(-s * 10.).at(hand + v(0., 6., -4.)), brass());
        m.add(post(v(s * 26., 14., 0.), up + 8., 10., 8., 2.), black);
        m.add(egg(v(s * 26., 20., 4.), v(14., 17., 6.)), black);
    }
    m
}

/// The last guardian: a wyrm asleep round the great bell, until now.
pub fn belleater(w: f32, strike: f32) -> Model {
    let mut m = Model::new();
    let a = w * 6.2832;
    let breath = a.sin();
    let scale = Mat { grain: Grain::Skin, ..skin(0x142448, 0x3c6a9c, 0xb0e0f4) }.gloss(0.8).size(7.);
    let pale = skin(0x5a7898, 0xb8d0e0, 0xffffff);
    let spike = ice(0x1c4a86, 0x74c0f0, 0xf0fcff).lit(0.2);
    // The bell.
    let bell = custom(v(0., 0., 44.), 56., move |p| {
        let z = p.z - 6.;
        let r = 25. + 17. * (1. - (z / 70.).clamp(0., 1.)).powf(1.8) + 6. * smoothstep(12., 0., z) - smoothstep(66., 84., z) * 26.;
        ((p.x * p.x + p.y * p.y).sqrt() - r).max(z - 83.).max(-z) * 0.72
    });
    m.add(bell, metal(0x4a3014, 0xb48438, 0xffe6a0));
    for (z, r) in [(24., 38.5), (31., 36.), (72., 25.)] {
        m.add(ring(v(0., 0., z), r, 1.8), brass());
    }
    for x in [-1., 0., 1.] {
        m.add(limb(v(x * 10., 27. - x.abs() * 2.4, 64.), v(x * 10., 31.5 - x.abs() * 2.2, 40.), 2.1, 2.1), glow(0x90ecff, 0.7 + strike * 1.6));
    }
    // One long coil round the foot, then up behind the bell.
    let coil = |t: f32| {
        let turn = 1.9 + t * 5.0;
        let r = 66. - t * 14.;
        let z = 9. + smoothstep(0.55, 1., t) * 40. + (turn * 2. + a).sin() * 1.2;
        v(turn.cos() * r, turn.sin() * r * 0.82 - smoothstep(0.6, 1., t) * 14., z)
    };
    let steps = 34;
    let size = |t: f32| 5. + 9. * (t * 2.4).min(1.) + if t > 0.8 { (t - 0.8) * -8. } else { 0. };
    for i in 0..steps {
        let (t0, t1) = (i as f32 / steps as f32, (i + 1) as f32 / steps as f32);
        if t1 > 0.9 {
            break;
        }
        let (p0, p1) = (coil(t0), coil(t1));
        m.add(limb(p0, p1, size(t0), size(t1)), scale);
        let out = v(p0.x, p0.y, 0.).norm();
        m.add(limb(p0 + out * size(t0) * 0.25 - v(0., 0., 3.), p1 + out * size(t1) * 0.25 - v(0., 0., 3.), size(t0) * 0.86, size(t1) * 0.86), pale);
        if i % 2 == 0 {
            m.add(limb(p0 + v(0., 0., size(t0) * 0.8), p0 + out * 3. + v(0., 0., size(t0) + 8.), 3., 0.3), spike);
        }
    }
    let neck = coil(0.9);
    let head = v(0., 14. + strike * 14., 108. + breath * 2.);
    m.add(chain(&[(neck, size(0.9)), (v(34., -36., 78.), 12.5), (v(14., -26., 108. + breath), 12.), (head + v(0., -8., 2.), 11.)], 8.), scale);
    m.add(egg(head, v(15., 16., 11.)).blend(egg(head + v(0., 17., -2.), v(9.5, 13., 6.5)), 7.), scale);
    let jaw = 5. + strike * 9.;
    m.add(egg(head + v(0., 12., -3. - jaw), v(8., 12., 3.4)), pale);
    m.add(egg(head + v(0., 12., -5. - jaw * 0.4), v(7., 11., jaw * 0.6)), glow(0x60d8ff, 0.4 + strike * 2.));
    for s in [-1., 1.] {
        m.add(egg(head + v(s * 10.4, 9., 4.), v(3.4, 4., 3.2)), glow(0xffe060, 2.));
        m.add(egg(head + v(s * 12., 11.4, 4.), v(1.6, 1.4, 2.8)), plain(0x140804));
        m.add(limb(head + v(s * 4., 14., 8.4), head + v(s * 15., 2., 11.), 3., 2.2), scale);
        m.add(chain(&[(head + v(s * 10., -6., 7.), 4.6), (head + v(s * 22., -18., 18.), 3.4), (head + v(s * 26., -22., 36.), 0.5)], 3.), spike);
        m.add(chain(&[(head + v(s * 13., -2., 0.), 3.4), (head + v(s * 24., -8., 2.), 2.2), (head + v(s * 32., -10., 9.), 0.4)], 2.), spike);
        m.add(ball(head + v(s * 4., 28., 2.4), 1.5), plain(0x0c1424));
        for k in 0..3 {
            let q = head + v(s * (7.6 - k as f32 * 1.6), 14. + k as f32 * 6., -5.);
            m.add(limb(q, q - v(0., 0., 6.5 - k as f32), 1.6, 0.2), pale);
        }
    }
    m.put(&shards(22., spike, 6), v(-62., 34., 0.));
    m.put(&shards(16., spike, 9), v(64., 30., 0.));
    m
}

pub struct Kind {
    pub name: &'static str,
    pub build: fn(f32, f32) -> Model,
}

pub const ALL: [Kind; 20] = [
    Kind { name: "burrkin", build: burrkin },
    Kind { name: "shellback", build: shellback },
    Kind { name: "puffcap", build: puffcap },
    Kind { name: "glimmoth", build: glimmoth },
    Kind { name: "cinderling", build: cinderling },
    Kind { name: "gobsmith", build: gobsmith },
    Kind { name: "keggit", build: keggit },
    Kind { name: "wheezer", build: wheezer },
    Kind { name: "rimeling", build: rimeling },
    Kind { name: "barrowman", build: barrowman },
    Kind { name: "sleetwing", build: sleetwing },
    Kind { name: "candlewidow", build: candlewidow },
    Kind { name: "inkling", build: people::inkling },
    Kind { name: "pagewing", build: people::pagewing },
    Kind { name: "tomeling", build: people::tomeling },
    Kind { name: "shushling", build: people::shushling },
    Kind { name: "thornling", build: people::thornling },
    Kind { name: "humblewick", build: people::humblewick },
    Kind { name: "snapjaw", build: people::snapjaw },
    Kind { name: "lullabell", build: people::lullabell },
];

pub const GUARDIANS: [Kind; 5] = [
    Kind { name: "gnarl", build: gnarl },
    Kind { name: "maw", build: maw },
    Kind { name: "belleater", build: belleater },
    Kind { name: "bookwyrm", build: people::bookwyrm },
    Kind { name: "rosamund", build: people::rosamund },
];
