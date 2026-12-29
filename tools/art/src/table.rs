//! The tables: rock, masonry, floor and rails, built on the very lines the ball runs along.
use crate::decor;
use crate::math::*;
use crate::paint::*;
use crate::render::Mood;
use crate::scene::Model;
use crate::sdf::*;
use serde::Deserialize;
use std::sync::Arc;

#[derive(Deserialize, Clone)]
pub struct Wall {
    pub kind: String,
    pub role: String,
    pub points: Vec<(f32, f32)>,
    pub thick: f32,
    pub height: f32,
    pub closed: bool,
}

#[derive(Deserialize, Clone)]
pub struct Spinner {
    pub x: f32,
    pub y: f32,
    pub width: f32,
}

#[derive(Deserialize, Clone)]
pub struct Shell {
    pub id: String,
    pub place: String,
    /// How much wider and taller than the smallest table.
    pub dx: f32,
    pub dy: f32,
    pub seal: (f32, f32),
    pub gates: Vec<(f32, f32)>,
    pub bounds: Vec<(f32, f32)>,
    pub walls: Vec<Wall>,
    pub rail: Vec<(f32, f32, f32)>,
    pub shrine: (f32, f32),
    pub spinners: Vec<Spinner>,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Tables {
    pub shells: Vec<Shell>,
    pub gate_width: f32,
}

pub const TILT: f32 = 35.;

impl Shell {
    /// The whole table in picture units: left, top, right, bottom.
    pub fn frame(&self) -> [f32; 4] {
        [-28., -60., 668. + self.dx, 966. + (self.dy * TILT.to_radians().cos()).round()]
    }
    fn middle(&self) -> f32 {
        298. + self.dx / 2.
    }
}

/// What a place is made of.
pub struct Theme {
    pub rock: Mat,
    /// What lies on top of the rock.
    pub cover: Mat,
    pub brick: Mat,
    pub trim: Mat,
    pub flag: Mat,
    pub joint: Mat,
    pub inlay: Mat,
    pub guide: Mat,
    pub plinth: Mat,
    pub band: Mat,
    pub timber: Mat,
    pub iron: Mat,
    pub mood: Mood,
    /// Light rising from the pit below the flippers.
    pub pit: (u32, f32),
    pub lamp: u32,
}

pub fn theme(id: &str) -> Theme {
    let brass = metal(0x3b2814, 0x9a6f34, 0xf2d184);
    let iron = metal(0x1b1c24, 0x4d525e, 0xaab2be);
    match id {
        "moss" => Theme {
            rock: stone(0x23292e, 0x4c5650, 0x8d9580),
            cover: moss(0x1c3420, 0x3f6a30, 0x93ac4c),
            brick: stone(0x2d3236, 0x626a60, 0xa8ab8c),
            trim: stone(0x4a4438, 0x8c8468, 0xd2c89c),
            flag: stone(0x39443f, 0x59675a, 0x7f8b72).size(34.).wear(0.3),
            joint: moss(0x20331f, 0x35502c, 0x5b7a3c),
            inlay: brass,
            guide: wood(0x3a2214, 0x7d5230, 0xc49258),
            plinth: stone(0x34383a, 0x6d7268, 0xb4b498),
            band: cloth(0x5a1a18, 0xa8382a, 0xe88a50),
            timber: wood(0x2e1c12, 0x68442a, 0xa87a4a),
            iron,
            mood: Mood { key: v(0.98, 0.94, 0.74), sky: v(0.2, 0.33, 0.42), bounce: v(0.12, 0.18, 0.12) },
            pit: (0x3fd8c0, 1.0),
            lamp: 0xffb45a,
        },
        "forge" => Theme {
            rock: stone(0x241d22, 0x4c3f42, 0x8c786c),
            cover: stone(0x1a161a, 0x352c2e, 0x6a5650),
            brick: stone(0x33262a, 0x6e5148, 0xae8464),
            trim: metal(0x2e2018, 0x7a5638, 0xd8a868),
            flag: stone(0x2f2c33, 0x4e4a50, 0x787070).size(34.).wear(0.35),
            joint: stone(0x1a161a, 0x2a2224, 0x443634),
            inlay: metal(0x3f2413, 0xa06030, 0xf2b070),
            guide: iron,
            plinth: metal(0x201c22, 0x58505a, 0xaaa0a4),
            band: cloth(0x4a2410, 0x9a5a20, 0xe8a848),
            timber: wood(0x241610, 0x503420, 0x8c6038),
            iron,
            mood: Mood { key: v(1.12, 0.86, 0.64), sky: v(0.25, 0.25, 0.4), bounce: v(0.36, 0.16, 0.08) },
            pit: (0xff6a1c, 1.7),
            lamp: 0xff9a3c,
        },
        "library" => Theme {
            rock: stone(0x1e2234, 0x434864, 0x8286a4),
            cover: cloth(0x24223a, 0x504a68, 0x8c84a0),
            brick: stone(0x2a2438, 0x5c5070, 0x9c90b0),
            trim: wood(0x3c2018, 0x84502c, 0xd09a5c),
            flag: wood(0x2a1a1c, 0x5c3c34, 0x94684c).size(9.),
            joint: wood(0x140c10, 0x2a1a1c, 0x44302c),
            inlay: brass,
            guide: wood(0x361a14, 0x7c4630, 0xc88a58),
            plinth: wood(0x2c1822, 0x5e3a44, 0xa07870),
            band: cloth(0x1c1a54, 0x4440a4, 0x9c98f0),
            timber: wood(0x2e1c18, 0x68442e, 0xac7e50),
            iron,
            mood: Mood { key: v(1., 0.88, 0.76), sky: v(0.24, 0.26, 0.46), bounce: v(0.2, 0.14, 0.24) },
            pit: (0x9a78ff, 1.2),
            lamp: 0xffc060,
        },
        "garden" => Theme {
            rock: stone(0x241f3c, 0x4c4870, 0x9088b0),
            cover: moss(0x142c34, 0x2c5c58, 0x78b090),
            brick: stone(0x4a4668, 0x8c86ac, 0xd0c8e0),
            trim: stone(0x6c6688, 0xb4aecc, 0xf4eefc),
            flag: stone(0x3c3a58, 0x645f84, 0x9890b4).size(30.).wear(0.3),
            joint: moss(0x14282c, 0x2a4c48, 0x588c74),
            inlay: metal(0x4a2c40, 0xb07894, 0xffd0dc),
            guide: wood(0x2c2438, 0x645478, 0xb4a0c4),
            plinth: stone(0x504a6c, 0x9890b4, 0xe4dcf4),
            band: cloth(0x561438, 0xb03468, 0xf890b4),
            timber: wood(0x261c2c, 0x5a4658, 0x9c8494),
            iron,
            mood: Mood { key: v(0.86, 0.88, 1.12), sky: v(0.3, 0.26, 0.5), bounce: v(0.26, 0.14, 0.26) },
            pit: (0xff78c8, 1.2),
            lamp: 0xffd890,
        },
        _ => Theme {
            rock: stone(0x2c3a54, 0x5d728e, 0xa4b8c8),
            cover: Mat { grain: Grain::Cloth, ..moss(0x8aa4cc, 0xccdcee, 0xf8fcff) },
            brick: stone(0x35405a, 0x6d7e9a, 0xb4c4d2),
            trim: stone(0x5a6680, 0xa0b0c4, 0xe4eef4),
            flag: stone(0x4a5a76, 0x6f829c, 0x9cb0c2).size(34.).wear(0.3),
            joint: Mat { grain: Grain::Cloth, ..moss(0x7890b4, 0xa8bcd4, 0xdce8f4) },
            inlay: metal(0x3a4660, 0x90a2bc, 0xeaf4ff),
            guide: wood(0x2c2430, 0x645058, 0xaa9488),
            plinth: stone(0x3c4864, 0x7c8eaa, 0xc4d2de),
            band: cloth(0x1c2a5c, 0x3a5ca4, 0x8cb8e8),
            timber: wood(0x282028, 0x5a4a50, 0x988680),
            iron,
            mood: Mood { key: v(0.95, 0.94, 0.98), sky: v(0.24, 0.33, 0.56), bounce: v(0.2, 0.24, 0.4) },
            pit: (0x6ab8ff, 1.0),
            lamp: 0xffc070,
        },
    }
}

/// A number for every place on the table, worked out once and then only looked up.
pub struct Chart {
    grid: Vec<f32>,
}

const STEP: f32 = 1.;
/// Room for the widest and the tallest table there is.
const COLUMNS: usize = 744 + 240;
const ROWS: usize = 1320 + 340;
const X0: f32 = -50.;
const Y0: f32 = -60.;

impl Chart {
    fn new(f: impl Fn(f32, f32) -> f32 + Sync) -> Chart {
        let mut grid = vec![0.; COLUMNS * ROWS];
        std::thread::scope(|s| {
            for (k, part) in grid.chunks_mut(COLUMNS * ROWS.div_ceil(4)).enumerate() {
                let f = &f;
                s.spawn(move || {
                    let first = k * ROWS.div_ceil(4);
                    for (i, cell) in part.iter_mut().enumerate() {
                        *cell = f(X0 + (i % COLUMNS) as f32 * STEP, Y0 + (first + i / COLUMNS) as f32 * STEP);
                    }
                });
            }
        });
        Chart { grid }
    }

    pub fn d(&self, x: f32, y: f32) -> f32 {
        let fx = ((x - X0) / STEP).clamp(0., COLUMNS as f32 - 1.01);
        let fy = ((y - Y0) / STEP).clamp(0., ROWS as f32 - 1.01);
        let (i, j) = (fx as usize, fy as usize);
        let (u, w) = (fx - i as f32, fy - j as f32);
        let g = |i: usize, j: usize| self.grid[j * COLUMNS + i];
        (g(i, j) * (1. - u) + g(i + 1, j) * u) * (1. - w) + (g(i, j + 1) * (1. - u) + g(i + 1, j + 1) * u) * w
    }
}

const EVERYWHERE: V3 = v(420., 700., 30.);

/// A tube along a chain of points, lying at one height.
fn fence(w: &Wall, z0: f32, z1: f32, round: f32) -> Shape {
    let mut points = w.points.clone();
    if w.closed {
        points.push(points[0]);
    }
    let (mut lo, mut hi) = ((9e9f32, 9e9f32), (-9e9f32, -9e9f32));
    for p in &points {
        lo = (lo.0.min(p.0), lo.1.min(p.1));
        hi = (hi.0.max(p.0), hi.1.max(p.1));
    }
    let c = v((lo.0 + hi.0) / 2., (lo.1 + hi.1) / 2., (z0 + z1) / 2.);
    let r = v(hi.0 - c.x, hi.1 - c.y, z1 - c.z).len() + w.thick;
    let thick = w.thick - round;
    custom(c, r, move |p| {
        let mut d = 9e9f32;
        for s in points.windows(2) {
            let (ex, ey) = (s[1].0 - s[0].0, s[1].1 - s[0].1);
            let (wx, wy) = (p.x - s[0].0, p.y - s[0].1);
            let t = ((wx * ex + wy * ey) / (ex * ex + ey * ey)).clamp(0., 1.);
            d = d.min((wx - ex * t).powi(2) + (wy - ey * t).powi(2));
        }
        let side = d.sqrt() - thick;
        let ends = (p.z - (z0 + z1) / 2.).abs() - (z1 - z0) / 2. + round;
        side.max(ends).min(0.) + v(side.max(0.), ends.max(0.), 0.).len() - round
    })
}

fn floor(m: &mut Model, theme: &Theme, line: &Arc<Chart>, shell: &Shell) {
    let id = shell.place.as_str();
    let (mid, dx, dy) = (shell.middle(), shell.dx, shell.dy);
    let (seal_x, seal_y) = (shell.seal.0, shell.seal.1 + 2.);
    let planks = id == "library";
    let l = line.clone();
    // Flagstones, a hollow at the drain, and a rim that rises softly to the walls.
    let relief = move |x: f32, y: f32| {
        let warp = (noise(v(x / 40., y / 40., 3.)) - 0.5) * 0.5;
        // Boards laid in herringbone in the library, broken flags everywhere else.
        let (edge, who) = if planks {
            let (u, w) = ((x + y) / 26., (x - y) / 26.);
            let odd = ((u / 4.).floor() + (w / 4.).floor()) as i32 & 1 == 1;
            let (a, b) = if odd { (u, w) } else { (w, u) };
            let across = (a.fract() + 1.).fract();
            let along = ((b / 4.).fract() + 1.).fract() * 4.;
            let near = across.min(1. - across).min(along.min(4. - along));
            (near * 0.6, hash(a.floor() as i32, (b / 4.).floor() as i32, 9))
        } else {
            cells(x / 58. + warp, y / 46. + warp, 0.62)
        };
        let stone = smoothstep(0.004, 0.055, edge);
        let worn = fbm(v(x / 9., y / 9., 1.), 2) * 0.7;
        let pit = smoothstep(1092. + dy, 1118. + dy, y) * smoothstep(mid - 116., mid - 102., x) * smoothstep(mid + 116., mid + 102., x);
        let banked = smoothstep(-9., 0., l.d(x, y)) * 2.5;
        (stone * (1.6 + who * 0.9 - worn) - 2.6 + banked - pit * 70., stone, pit)
    };
    let ground = relief.clone();
    let ground = Chart::new(move |x, y| ground(x, y).0);
    let shape = custom(EVERYWHERE, 980., move |p| {
        if p.z > 6. {
            return p.z - 5.;
        }
        (p.z - ground.d(p.x, p.y)) * if p.y > 1080. + dy { 0.3 } else { 0.62 }
    });
    let (flag, joint, inlay, plank) = (theme.flag, theme.joint, theme.inlay, theme.timber);
    let (l, cover) = (line.clone(), theme.cover);
    let mossy = id == "moss";
    let glow = Mat { glow: 0., ..plain(0x07060a) };
    m.picked(shape, flag, move |p, _| {
        if p.x > 584. + dx && p.y > 215. {
            return plank;
        }
        let (_, stone, pit) = relief(p.x, p.y);
        if pit > 0.4 {
            return glow;
        }
        // Growth, soot or snow creeps in from the walls.
        let creep = -l.d(p.x, p.y) + (fbm(v(p.x / 26., p.y / 26., 5.), 3) - 0.5) * 60.;
        // Broad light and dark places, so the ground is never one even carpet.
        let tone = 0.62 + fbm(v(p.x / 120., p.y / 120., 11.), 3) * 0.76;
        let tone = tone * (0.72 + 0.28 * smoothstep(4., 60., -l.d(p.x, p.y)));
        if creep < if mossy { 13. } else { 7. } {
            return cover.shade(tone);
        }
        // The old seal in the middle, worn away where feet have passed.
        let (dx, dy) = (p.x - seal_x, p.y - seal_y);
        let far = (dx * dx + dy * dy).sqrt();
        let turn = dy.atan2(dx);
        let ray = (turn * 4.).cos().abs();
        let seal = (far - 128.).abs() < 2.2
            || (far - 118.).abs() < 0.9
            || (far - 52.).abs() < 1.6
            || (far > 52. && far < 118. && (far - 52.) / 66. < 1.15 * ray - 0.34 && (far - 52.) / 66. > 1.15 * ray - 0.40);
        if seal && fbm(v(p.x / 17., p.y / 17., 8.), 3) > 0.40 {
            return inlay;
        }
        if stone < 0.35 { joint.shade(tone) } else { flag.shade(tone) }
    });
}

fn mountain(m: &mut Model, theme: &Theme, line: &Arc<Chart>, mid: f32) {
    let l = line.clone();
    let height = |x: f32, y: f32| {
        let top = smoothstep(170., 60., y) * 40. + smoothstep(76., 52., y) * 16. + smoothstep(120., 172., (x - mid).abs()) * smoothstep(96., 70., y) * 14.;
        38. + top + (fbm(v(x / 34., y / 34., 2.), 3) - 0.5) * 34.
    };
    let height = Chart::new(height);
    let shape = custom(EVERYWHERE, 980., move |p| {
        let gap = -l.d(p.x, p.y);
        if gap > 12. {
            return gap - 8.;
        }
        if p.z > 135. {
            return p.z - 125.;
        }
        // The foot stands on the line; above it the rock leans back in ledges.
        let ledge = fbm(v(p.x / 21., p.y / 21., p.z / 13.), 3);
        let side = gap + 1. + ledge * 7. * smoothstep(1., 16., p.z) + (p.z * 0.06).max(0.);
        side.max(p.z - height.d(p.x, p.y)) * 0.62
    });
    let (rock, cover, l2) = (theme.rock, theme.cover, line.clone());
    m.picked(shape, rock, move |p, n| {
        let patch = fbm(v(p.x / 23., p.y / 23., 4.), 3) + (n.z - 0.8) * 0.5;
        // Away from the lamps the mountain sinks into the dark.
        let tone = 0.22 + 0.85 * smoothstep(62., -4., l2.d(p.x, p.y));
        if patch > 0.47 { cover.shade(tone) } else { rock.shade(tone) }
    });
}

/// The back wall with its three doorways.
fn masonry(m: &mut Model, theme: &Theme, gates: &[(f32, f32)], half: f32) {
    let mid = gates[1].0;
    let mut wall = custom(v(mid, 60., 46.), 190., move |p| {
        let row = (p.z / 13.).floor();
        let shift = if row as i32 % 2 == 0 { 0. } else { 13. };
        let bx = ((p.x - mid + 1300. + shift) / 26.).fract() - 0.5;
        let bz = (p.z / 13.).fract() - 0.5;
        let brick = hash(((p.x + shift) / 26.).floor() as i32, row as i32, 3);
        let groove = smoothstep(0.42, 0.5, bz.abs()).max(smoothstep(0.455, 0.5, bx.abs()));
        let dent = groove * 1.6 + brick * 1.3 + fbm(p / 7., 2) * 1.2;
        let d = v((p.x - mid).abs() - 166., (p.y - 68.).abs() - 12. + dent, (p.z - 46.).abs() - 46. + groove * 0.6);
        d.x.max(d.y).max(d.z) * 0.6
    });
    for &(x, y) in gates {
        let arch = block(v(x, y - 8., 16.), v(half - 6., 22., 20.), 1.).join(
            egg(v(x, y - 8., 34.), v(half - 6., 22., 27.)).keep(block(v(x, y - 8., 60.), v(40., 22., 27.), 0.)),
        );
        wall = wall.cut(arch);
        // Dressed stones around the opening.
        for i in 0..9 {
            let a = (180. - i as f32 * 22.5_f32).to_radians();
            let c = v(x + a.cos() * (half - 1.), y + 1., 34. + a.sin() * 32.);
            m.add(block(v(0., 0., 0.), v(5.6, 4., 6.6), 1.6).ry(-(90. - 180. + i as f32 * 22.5)).at(c).rough(0.5, 4.), theme.trim);
        }
        for side in [-1., 1.] {
            for k in 0..3 {
                m.add(block(v(x + side * (half - 1.), y + 1., 5. + k as f32 * 11.), v(5.8, 4.4, 5.4), 1.6).rough(0.5, 4.), theme.trim);
            }
        }
        m.add(block(v(x, y - 16., 30.), v(half, 2., 34.), 0.), plain(0x060509));
    }
    m.add(wall, theme.brick);
    // Coping along the top.
    for i in 0..13 {
        let x = mid - 150. + i as f32 * 25.;
        let h = hash(i, 5, 5);
        m.add(block(v(x, 70., 93. + h * 2.), v(12., 13., 5.), 2.).rough(0.8, 6.), theme.trim);
    }
}

fn walls(m: &mut Model, shell: &Shell, theme: &Theme) {
    for w in &shell.walls {
        match (w.kind.as_str(), w.role.as_str()) {
            ("guide", _) => {
                m.add(fence(w, 0., w.height, 2.6).rough(0.35, 5.), theme.guide);
                for &(x, y) in &w.points {
                    m.add(post(v(x, y, 0.), w.height + 3., 7., 6., 2.), theme.inlay);
                }
            }
            ("rubber", _) => {
                let inner: Vec<(f32, f32)> = w.points.clone();
                m.add(slab(inner.clone(), 0., w.height, 6.4).rough(0.3, 6.), theme.plinth);
                m.add(fence(w, w.height * 0.42, w.height * 0.8, 2.4), theme.band);
                let (cx, cy) = inner.iter().fold((0., 0.), |a, p| (a.0 + p.0 / 3., a.1 + p.1 / 3.));
                m.add(ring(v(cx, cy, w.height), 9., 1.3), theme.inlay);
                m.add(egg(v(cx, cy, w.height), v(5., 5., 3.)), glow(theme.lamp, 0.8));
                for &(x, y) in &w.points {
                    m.add(post(v(x, y, 0.), w.height + 3., 5., 4., 1.5), theme.inlay);
                }
            }
            ("lane", _) => {
                m.add(fence(w, 0., w.height, 2.), theme.timber);
                m.add(fence(&Wall { thick: 2.4, ..w.clone() }, w.height - 1., w.height + 3., 1.6), theme.inlay);
            }
            ("post", _) => {
                let (a, b) = (w.points[0], w.points[1]);
                m.add(limb(v(a.0, a.1, 10.), v(b.0, b.1, 10.), 1.8, 1.4), theme.inlay);
            }
            (_, "shrine") => shrine(m, w, theme),
            (_, "mouth") => mouth(m, w, theme),
            _ => {
                m.add(fence(w, 0., w.height, 3.).rough(1., 8.), theme.brick);
                m.add(fence(&Wall { thick: w.thick + 0.5, ..w.clone() }, w.height - 3., w.height + 4., 2.).rough(0.7, 5.), theme.trim);
            }
        }
    }
}

/// Middle and size of a hood.
fn hood_of(w: &Wall) -> (f32, f32, f32) {
    let first = w.points[0];
    let last = w.points[w.points.len() - 1];
    ((first.0 + last.0) / 2., first.1, (last.0 - first.0) / 2.)
}

fn shrine(m: &mut Model, w: &Wall, theme: &Theme) {
    let (x, front, half) = hood_of(w);
    let back = front - 46.;
    m.add(fence(w, 0., w.height, 3.).rough(0.8, 7.), theme.brick);
    let mut roof = w.points.clone();
    roof.push((x + half, front - 18.));
    roof.insert(0, (x - half, front - 18.));
    let roof: Vec<(f32, f32)> = roof.into_iter().filter(|p| p.1 <= front - 17.).collect();
    m.add(slab(roof, w.height - 2., w.height + 5., 9.).rough(0.7, 6.), theme.trim);
    // An old lantern on the roof: here the beasts listen.
    let at = v(x, back + 2., w.height + 4.);
    m.add(post(at, 5., 13., 11., 1.5), theme.plinth);
    m.add(post(at + v(0., 0., 5.), 16., 7.5, 6.5, 1.), glow(theme.lamp, 1.5));
    for i in 0..4 {
        let a = (45. + i as f32 * 90_f32).to_radians();
        m.add(limb(at + v(a.cos() * 8.5, a.sin() * 8.5, 4.), at + v(a.cos() * 7., a.sin() * 7., 22.), 1.2, 1.), theme.inlay);
    }
    m.add(post(at + v(0., 0., 21.), 8., 11., 2.5, 1.), theme.inlay);
    m.add(ring(v(0., 0., 0.), 3., 1.).rx(90.).at(at + v(0., 0., 31.)), theme.inlay);
    m.lamp(at + v(0., 26., 26.), theme.lamp, 1.8, 130.);
    m.lamp(v(x, front - 28., 14.), theme.lamp, 1.6, 74.);
    // The bowl that catches the ball.
    m.add(ring(v(x, front - 42., 0.6), 15., 2.4), theme.inlay);
    m.add(egg(v(x, front - 42., -2.), v(13., 13., 3.)), glow(theme.lamp, 0.5));
}

fn mouth(m: &mut Model, w: &Wall, theme: &Theme) {
    let (x, front, half) = hood_of(w);
    m.add(fence(w, 0., w.height - 8., 3.).rough(0.8, 7.), theme.brick);
    // A pit frame of heavy timber.
    for side in [-1., 1.] {
        m.add(limb(v(x + side * half, front - 2., 0.), v(x + side * (half - 3.), front - 4., 44.), 5., 4.4), theme.timber);
        m.add(post(v(x + side * half, front - 2., 0.), 7., 7., 6.5, 1.2), theme.iron);
    }
    m.add(limb(v(x - half - 7., front - 4., 42.), v(x + half + 7., front - 4., 44.), 5., 4.8).rough(0.5, 5.), theme.timber);
    for side in [-1., 1.] {
        m.add(ring(v(0., 0., 0.), 5.2, 1.3).ry(90.).at(v(x + side * (half - 2.), front - 4., 43.)), theme.iron);
    }
    m.add(limb(v(x, front + 1., 40.), v(x, front + 2., 33.), 0.9, 0.9), theme.iron);
    m.add(egg(v(x, front + 2., 28.), v(4.4, 4.4, 5.4)), glow(theme.lamp, 1.6));
    m.add(ring(v(x, front + 2., 32.5), 3., 1.1), theme.inlay);
    m.lamp(v(x, front + 6., 26.), theme.lamp, 1.3, 84.);
}

/// Mine track on trestles, drawn over everything on the ground.
pub fn track(shell: &Shell, theme: &Theme) -> Model {
    let mut m = Model::new();
    let path: Vec<V3> = shell.rail.iter().map(|p| v(p.0, p.1, p.2)).collect();
    let side = |i: usize| {
        let d = (path[(i + 1).min(path.len() - 1)] - path[i.saturating_sub(1)]).norm();
        v(-d.y, d.x, 0.).norm()
    };
    for s in [-9.5f32, 9.5] {
        for i in 0..path.len() - 1 {
            let a = path[i] + side(i) * s + v(0., 0., 2.);
            let b = path[i + 1] + side(i + 1) * s + v(0., 0., 2.);
            m.add(limb(a, b, 1.9, 1.9), theme.inlay);
        }
    }
    let (mut run, mut next, mut count) = (0., 8., 0);
    for i in 0..path.len() - 1 {
        let gap = (path[i + 1] - path[i]).len();
        while run + gap > next {
            let c = path[i].mix(path[i + 1], (next - run) / gap);
            let d = side(i);
            if c.z > 9. {
                m.add(limb(c - d * 13. - v(0., 0., 2.), c + d * 13. - v(0., 0., 2.), 2.3, 2.3).rough(0.4, 4.), theme.timber);
                if count % 5 == 2 && c.z > 24. {
                    for s in [-12., 12.] {
                        m.add(limb(c + d * s - v(0., 0., 3.), v(c.x + d.x * s * 1.2, c.y + d.y * s * 1.2, 0.), 2.2, 2.6), theme.timber);
                    }
                }
                count += 1;
            }
            next += 13.;
        }
        run += gap;
    }
    m
}

pub fn build(shell: &Shell, tables: &Tables) -> (Model, Theme) {
    let theme = theme(&shell.place);
    let line = Arc::new(Chart::new(|x, y| polygon(&shell.bounds, x, y)));
    let mut m = Model::new();
    let (mid, dy) = (shell.middle(), shell.dy);
    floor(&mut m, &theme, &line, shell);
    mountain(&mut m, &theme, &line, mid);
    masonry(&mut m, &theme, &shell.gates, tables.gate_width / 2.);
    walls(&mut m, shell, &theme);
    for p in track(shell, &theme).parts {
        m.ghost(p.shape, p.mat);
    }
    m.lamp(v(mid, 1150. + dy, -20.), theme.pit.0, theme.pit.1 * 2.2, 150.);
    // Light falls out of the doorways and onto the flippers.
    for &(x, y) in &shell.gates {
        m.lamp(v(x, y + 26., 40.), theme.lamp, 0.7, 120.);
    }
    for x in [mid - 148., mid + 148.] {
        m.lamp(v(x, 930. + dy, 60.), theme.lamp, 0.75, 190.);
    }
    m.lamp(v(mid, shell.seal.1, 120.), theme.lamp, 0.45, 300.);
    decor::dress(&mut m, shell, &theme);
    (m, theme)
}
