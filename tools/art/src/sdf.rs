//! Clay. A shape is a distance function with a ball around it that says where it can be.
use crate::math::*;
use std::f32::consts::PI;
use std::sync::Arc;

type Field = Arc<dyn Fn(V3) -> f32 + Send + Sync>;

#[derive(Clone)]
pub struct Shape {
    pub f: Field,
    pub c: V3,
    pub r: f32,
}

fn shape(c: V3, r: f32, f: impl Fn(V3) -> f32 + Send + Sync + 'static) -> Shape {
    Shape { f: Arc::new(f), c, r }
}

pub fn custom(c: V3, r: f32, f: impl Fn(V3) -> f32 + Send + Sync + 'static) -> Shape {
    shape(c, r, f)
}

pub fn ball(c: V3, r: f32) -> Shape {
    shape(c, r, move |p| (p - c).len() - r)
}

pub fn egg(c: V3, r: V3) -> Shape {
    let big = r.x.max(r.y).max(r.z);
    shape(c, big, move |p| {
        let q = p - c;
        let k0 = v(q.x / r.x, q.y / r.y, q.z / r.z).len();
        let k1 = v(q.x / (r.x * r.x), q.y / (r.y * r.y), q.z / (r.z * r.z)).len();
        if k0 < 1e-4 { -r.x.min(r.y).min(r.z) } else { k0 * (k0 - 1.) / k1 }
    })
}

/// A limb: thick at one end, thin at the other.
pub fn limb(a: V3, b: V3, ra: f32, rb: f32) -> Shape {
    let ab = b - a;
    let l2 = ab.dot(ab).max(1e-6);
    shape((a + b) * 0.5, ab.len() / 2. + ra.max(rb), move |p| {
        let t = ((p - a).dot(ab) / l2).clamp(0., 1.);
        ((p - a - ab * t).len() - (ra + (rb - ra) * t)) * 0.92
    })
}

/// A limb along several points, thickness included, joined softly.
pub fn chain(points: &[(V3, f32)], k: f32) -> Shape {
    let mut s = limb(points[0].0, points[1].0, points[0].1, points[1].1);
    for w in points.windows(2).skip(1) {
        s = s.blend(limb(w[0].0, w[1].0, w[0].1, w[1].1), k);
    }
    s
}

pub fn block(c: V3, half: V3, round: f32) -> Shape {
    let h = half - v(round, round, round);
    shape(c, half.len(), move |p| {
        let q = p - c;
        let d = v(q.x.abs() - h.x, q.y.abs() - h.y, q.z.abs() - h.z);
        v(d.x.max(0.), d.y.max(0.), d.z.max(0.)).len() + d.x.max(d.y).max(d.z).min(0.) - round
    })
}

/// An upright post that may taper: radius at the foot and at the head.
pub fn post(foot: V3, height: f32, r0: f32, r1: f32, round: f32) -> Shape {
    let c = foot + v(0., 0., height / 2.);
    let slope = (r0 - r1) / height;
    let lean = 1. / (1. + slope * slope).sqrt();
    shape(c, (height * height / 4. + r0.max(r1).powi(2)).sqrt(), move |p| {
        let q = p - foot;
        let ring = (q.x * q.x + q.y * q.y).sqrt();
        let side = (ring - (r0 - slope * q.z)) * lean + round;
        let ends = (q.z - height / 2.).abs() - height / 2. + round;
        side.max(ends).min(0.) + v(side.max(0.), ends.max(0.), 0.).len() - round
    })
}

/// A ring lying flat.
pub fn ring(c: V3, big: f32, small: f32) -> Shape {
    shape(c, big + small, move |p| {
        let q = p - c;
        let a = (q.x * q.x + q.y * q.y).sqrt() - big;
        (a * a + q.z * q.z).sqrt() - small
    })
}

/// A flat outline given height, from z0 to z1. Corners go round by `round`.
pub fn slab(points: Vec<(f32, f32)>, z0: f32, z1: f32, round: f32) -> Shape {
    let (mut lo, mut hi) = ((9e9f32, 9e9f32), (-9e9f32, -9e9f32));
    for p in &points {
        lo = (lo.0.min(p.0), lo.1.min(p.1));
        hi = (hi.0.max(p.0), hi.1.max(p.1));
    }
    let c = v((lo.0 + hi.0) / 2., (lo.1 + hi.1) / 2., (z0 + z1) / 2.);
    let r = v(hi.0 - c.x, hi.1 - c.y, z1 - c.z).len() + round;
    shape(c, r, move |p| {
        let side = polygon(&points, p.x, p.y);
        let ends = (p.z - c.z).abs() - (z1 - z0) / 2. + round;
        let s = side + round * 0.;
        s.max(ends).min(0.) + v(s.max(0.), ends.max(0.), 0.).len() - round
    })
}

/// Signed distance to a closed outline.
pub fn polygon(points: &[(f32, f32)], x: f32, y: f32) -> f32 {
    let mut d = 9e9f32;
    let mut inside = false;
    let mut j = points.len() - 1;
    for i in 0..points.len() {
        let (a, b) = (points[i], points[j]);
        let (ex, ey) = (b.0 - a.0, b.1 - a.1);
        let (wx, wy) = (x - a.0, y - a.1);
        let t = ((wx * ex + wy * ey) / (ex * ex + ey * ey).max(1e-9)).clamp(0., 1.);
        d = d.min((wx - ex * t).powi(2) + (wy - ey * t).powi(2));
        if (a.1 > y) != (b.1 > y) && x < (b.0 - a.0) * (y - a.1) / (b.1 - a.1) + a.0 {
            inside = !inside;
        }
        j = i;
    }
    if inside { -d.sqrt() } else { d.sqrt() }
}

fn soft_min(a: f32, b: f32, k: f32) -> f32 {
    let h = (k - (a - b).abs()).max(0.) / k;
    a.min(b) - h * h * k * 0.25
}

fn turn(p: V3, axis: u8, s: f32, c: f32) -> V3 {
    match axis {
        0 => v(p.x, p.y * c - p.z * s, p.y * s + p.z * c),
        1 => v(p.x * c + p.z * s, p.y, -p.x * s + p.z * c),
        _ => v(p.x * c - p.y * s, p.x * s + p.y * c, p.z),
    }
}

impl Shape {
    pub fn d(&self, p: V3) -> f32 {
        (self.f)(p)
    }

    fn around(&self, o: &Shape) -> (V3, f32) {
        let gap = (o.c - self.c).len();
        if gap + o.r <= self.r {
            (self.c, self.r)
        } else if gap + self.r <= o.r {
            (o.c, o.r)
        } else {
            let r = (gap + self.r + o.r) / 2.;
            (self.c + (o.c - self.c) * ((r - self.r) / gap), r)
        }
    }

    pub fn join(self, o: Shape) -> Shape {
        let (c, r) = self.around(&o);
        shape(c, r, move |p| self.d(p).min(o.d(p)))
    }

    /// Joins like wet clay.
    pub fn blend(self, o: Shape, k: f32) -> Shape {
        let (c, r) = self.around(&o);
        shape(c, r + k * 0.25, move |p| soft_min(self.d(p), o.d(p), k))
    }

    pub fn cut(self, o: Shape) -> Shape {
        shape(self.c, self.r, move |p| self.d(p).max(-o.d(p)))
    }

    pub fn carve(self, o: Shape, k: f32) -> Shape {
        shape(self.c, self.r, move |p| -soft_min(-self.d(p), o.d(p), k))
    }

    pub fn keep(self, o: Shape) -> Shape {
        let (c, r) = if o.r < self.r { (o.c, o.r) } else { (self.c, self.r) };
        shape(c, r, move |p| self.d(p).max(o.d(p)))
    }

    pub fn grow(self, by: f32) -> Shape {
        shape(self.c, self.r + by, move |p| self.d(p) - by)
    }

    pub fn at(self, by: V3) -> Shape {
        shape(self.c + by, self.r, move |p| self.d(p - by))
    }

    pub fn scale(self, s: f32) -> Shape {
        shape(self.c * s, self.r * s, move |p| self.d(p / s) * s)
    }

    /// Stretches part by part; distances stay on the safe side.
    pub fn stretch(self, s: V3) -> Shape {
        let small = s.x.min(s.y).min(s.z);
        let big = s.x.max(s.y).max(s.z);
        shape(self.c.tint(s), self.r * big, move |p| self.d(v(p.x / s.x, p.y / s.y, p.z / s.z)) * small)
    }

    fn turned(self, axis: u8, degrees: f32) -> Shape {
        let (s, c) = (degrees * PI / 180.).sin_cos();
        let centre = turn(self.c, axis, s, c);
        shape(centre, self.r, move |p| self.d(turn(p, axis, -s, c)))
    }
    /// Nods: positive tips the top towards the back.
    pub fn rx(self, degrees: f32) -> Shape {
        self.turned(0, degrees)
    }
    pub fn ry(self, degrees: f32) -> Shape {
        self.turned(1, degrees)
    }
    pub fn rz(self, degrees: f32) -> Shape {
        self.turned(2, degrees)
    }

    /// The same again on the other side of x = 0.
    pub fn both(self) -> Shape {
        let c = v(0., self.c.y, self.c.z);
        let r = self.r + self.c.x.abs();
        shape(c, r, move |p| self.d(p).min(self.d(v(-p.x, p.y, p.z))))
    }

    /// Copies around the upright axis through the origin.
    pub fn around_z(self, count: u32) -> Shape {
        let reach = (self.c.x * self.c.x + self.c.y * self.c.y).sqrt() + self.r;
        let c = v(0., 0., self.c.z);
        shape(c, reach, move |p| {
            let mut d = 9e9f32;
            for i in 0..count {
                let (s, k) = (i as f32 / count as f32 * 2. * PI).sin_cos();
                d = d.min(self.d(turn(p, 2, -s, k)));
            }
            d
        })
    }

    /// Lumps and dents, as if worked by hand.
    pub fn rough(self, amount: f32, size: f32) -> Shape {
        shape(self.c, self.r + amount, move |p| self.d(p) * 0.85 - (fbm(p / size, 3) - 0.5) * 2. * amount)
    }

    /// Hollow, with a wall this thick.
    pub fn shell(self, wall: f32) -> Shape {
        shape(self.c, self.r + wall, move |p| self.d(p).abs() - wall)
    }
}
