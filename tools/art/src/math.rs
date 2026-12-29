//! Vectors, colours and noise. x is right, y towards the player, z up from the table.
use std::ops::{Add, Div, Mul, Neg, Sub};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct V3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

pub const fn v(x: f32, y: f32, z: f32) -> V3 {
    V3 { x, y, z }
}

impl V3 {
    pub fn dot(self, o: V3) -> f32 {
        self.x * o.x + self.y * o.y + self.z * o.z
    }
    pub fn len(self) -> f32 {
        self.dot(self).sqrt()
    }
    pub fn norm(self) -> V3 {
        self / self.len().max(1e-9)
    }
    pub fn cross(self, o: V3) -> V3 {
        v(self.y * o.z - self.z * o.y, self.z * o.x - self.x * o.z, self.x * o.y - self.y * o.x)
    }
    /// Part by part, for colours.
    pub fn tint(self, o: V3) -> V3 {
        v(self.x * o.x, self.y * o.y, self.z * o.z)
    }
    pub fn mix(self, o: V3, t: f32) -> V3 {
        self + (o - self) * t.clamp(0., 1.)
    }
    pub fn luma(self) -> f32 {
        self.x * 0.25 + self.y * 0.65 + self.z * 0.1
    }
}

impl Add for V3 {
    type Output = V3;
    fn add(self, o: V3) -> V3 {
        v(self.x + o.x, self.y + o.y, self.z + o.z)
    }
}
impl Sub for V3 {
    type Output = V3;
    fn sub(self, o: V3) -> V3 {
        v(self.x - o.x, self.y - o.y, self.z - o.z)
    }
}
impl Mul<f32> for V3 {
    type Output = V3;
    fn mul(self, s: f32) -> V3 {
        v(self.x * s, self.y * s, self.z * s)
    }
}
impl Div<f32> for V3 {
    type Output = V3;
    fn div(self, s: f32) -> V3 {
        self * (1. / s)
    }
}
impl Neg for V3 {
    type Output = V3;
    fn neg(self) -> V3 {
        self * -1.
    }
}

pub fn smoothstep(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// A colour as people write it, in light as it adds up.
pub fn hex(c: u32) -> V3 {
    let part = |s: u32| (((c >> s) & 255) as f32 / 255.).powf(2.2);
    v(part(16), part(8), part(0))
}

pub fn hash(x: i32, y: i32, z: i32) -> f32 {
    let mut h = (x as u32).wrapping_mul(0x8da6b343) ^ (y as u32).wrapping_mul(0xd8163841) ^ (z as u32).wrapping_mul(0xcb1ab31f);
    h = (h ^ (h >> 13)).wrapping_mul(0x5bd1e995);
    h = (h ^ (h >> 15)).wrapping_mul(0x2c1b3c6d);
    ((h ^ (h >> 14)) & 0xffffff) as f32 / 16777215.
}

/// Smooth noise from 0 to 1.
pub fn noise(p: V3) -> f32 {
    let (ix, iy, iz) = (p.x.floor(), p.y.floor(), p.z.floor());
    let f = |t: f32| t * t * (3. - 2. * t);
    let (fx, fy, fz) = (f(p.x - ix), f(p.y - iy), f(p.z - iz));
    let (x, y, z) = (ix as i32, iy as i32, iz as i32);
    let l = |a: f32, b: f32, t: f32| a + (b - a) * t;
    let plane = |z: i32| l(l(hash(x, y, z), hash(x + 1, y, z), fx), l(hash(x, y + 1, z), hash(x + 1, y + 1, z), fx), fy);
    l(plane(z), plane(z + 1), fz)
}

pub fn fbm(p: V3, octaves: u32) -> f32 {
    let (mut sum, mut amp, mut p, mut total) = (0., 0.5, p, 0.);
    for _ in 0..octaves {
        sum += noise(p) * amp;
        total += amp;
        amp *= 0.5;
        p = v(p.x * 2.03 + 17.1, p.y * 2.03 + 9.2, p.z * 2.03 + 3.7);
    }
    sum / total
}

/// Cells on a plane: distance to the nearest edge between cells, and a number for the cell.
pub fn cells(x: f32, y: f32, jitter: f32) -> (f32, f32) {
    let (ix, iy) = (x.floor() as i32, y.floor() as i32);
    let site = |i: i32, j: i32| {
        (i as f32 + 0.5 + (hash(i, j, 7) - 0.5) * jitter, j as f32 + 0.5 + (hash(i, j, 13) - 0.5) * jitter)
    };
    let (mut best, mut at, mut who) = (9e9f32, (0., 0.), 0.);
    for j in iy - 1..=iy + 1 {
        for i in ix - 1..=ix + 1 {
            let s = site(i, j);
            let d = (s.0 - x).powi(2) + (s.1 - y).powi(2);
            if d < best {
                best = d;
                at = s;
                who = hash(i, j, 29);
            }
        }
    }
    let mut edge = 9f32;
    for j in iy - 2..=iy + 2 {
        for i in ix - 2..=ix + 2 {
            let s = site(i, j);
            let (dx, dy) = (s.0 - at.0, s.1 - at.1);
            let l = (dx * dx + dy * dy).sqrt();
            if l > 1e-4 {
                edge = edge.min((((s.0 + at.0) / 2. - x) * dx + ((s.1 + at.1) / 2. - y) * dy) / l);
            }
        }
    }
    (edge, who)
}
