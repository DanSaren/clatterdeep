//! The camera and the light. One sun for the whole mountain, from the upper left, slightly in front.
use crate::math::*;
use crate::paint::Grain;
use crate::scene::{Index, Lamp, Model};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

#[derive(Clone, Copy)]
pub struct Mood {
    pub key: V3,
    pub sky: V3,
    pub bounce: V3,
}

/// Creatures and things: bright and neutral enough for every table.
pub fn studio() -> Mood {
    Mood { key: v(1.9, 1.68, 1.36), sky: v(0.36, 0.44, 0.62), bounce: v(0.3, 0.22, 0.18) }
}

#[derive(Clone, Copy)]
pub struct View {
    /// Degrees the camera leans back from straight above.
    pub tilt: f32,
    /// Pixels to a unit.
    pub scale: f32,
    /// The piece of the picture plane to paint, in units: left, top, right, bottom.
    pub frame: [f32; 4],
    pub samples: u32,
    /// Paints the shadow on the ground the thing stands on.
    pub ground: bool,
    pub outline: f32,
    pub mood: Mood,
    /// Paints nothing but what this lamp adds.
    pub only_lamp: Option<usize>,
}

pub struct Picture {
    pub w: usize,
    pub h: usize,
    /// Light, already multiplied by coverage.
    pub px: Vec<[f32; 4]>,
    /// How near each point is to the player's eye, in units.
    pub near: Vec<f32>,
}

const KEY: V3 = v(-0.56, 0.2, 0.80);

struct Hit {
    colour: V3,
    alpha: f32,
    near: f32,
    who: usize,
}

struct Tracer<'a> {
    seen: Index<'a>,
    solid: Index<'a>,
    lamps: &'a [Lamp],
    view: View,
    sin: f32,
    cos: f32,
    z1: f32,
    z0: f32,
}

impl Tracer<'_> {
    fn d(&self, p: V3) -> f32 {
        let d = self.solid.d(p);
        if self.view.ground { d.min(p.z) } else { d }
    }

    fn shadow(&self, p: V3, to: V3, far: f32, soft: f32) -> f32 {
        let (mut t, mut light) = (0.8, 1f32);
        for _ in 0..40 {
            let q = p + to * t;
            if q.z > self.z1 && to.z > 0. {
                break;
            }
            let d = self.solid.d(q);
            light = light.min(0.5 + 0.5 * soft * d / t);
            if light <= 0. {
                return 0.;
            }
            t += d.clamp(0.5, 14.);
            if t > far {
                break;
            }
        }
        light * light * (3. - 2. * light)
    }

    fn hollow(&self, p: V3, n: V3) -> f32 {
        let (mut dark, mut w) = (0., 1.);
        for h in [1.2f32, 3., 7., 14.] {
            dark += (h - self.d(p + n * h)).max(0.) / h * w;
            w *= 0.72;
        }
        (1. - dark * 0.42).clamp(0., 1.)
    }

    fn sample(&self, sx: f32, sy: f32) -> Hit {
        let dir = v(0., -self.sin, -self.cos);
        let mut p = v(sx, (sy + self.z1 * self.sin) / self.cos, self.z1);
        let far = (self.z1 - self.z0) / self.cos;
        let floor = if self.view.ground { self.z1 / self.cos } else { far };
        let (mut t, mut met) = (0., false);
        for _ in 0..140 {
            let d = self.seen.d(p + dir * t);
            if d < 0.03 {
                met = true;
                break;
            }
            t += d * 0.95;
            if t > floor.min(far) {
                break;
            }
        }
        if !met {
            if self.view.ground && floor <= far + 1e-3 {
                p = p + dir * floor;
                return self.shade_on_ground(p);
            }
            return Hit { colour: V3::default(), alpha: 0., near: -1e9, who: usize::MAX };
        }
        p = p + dir * t;
        let (_, who) = self.seen.hit(p);
        let e = 0.12;
        let base = |x: f32, y: f32, z: f32| self.seen.d(p + v(x, y, z) * e) ;
        let n = (v(1., -1., -1.) * base(1., -1., -1.)
            + v(-1., -1., 1.) * base(-1., -1., 1.)
            + v(-1., 1., -1.) * base(-1., 1., -1.)
            + v(1., 1., 1.) * base(1., 1., 1.))
        .norm();
                // Just inside a worn corner the surface is nearer than it should be; inside a crease it is further.
        let bend = |h: f32| (self.seen.d(p - n * h) / h + 1.).clamp(-1., 1.);
        let out = |h: f32| (1. - self.seen.d(p + n * h) / h).clamp(0., 1.);
        let edge = (bend(1.4) * 0.7 + bend(3.) * 0.5 - out(1.6) * 0.8).clamp(-1., 1.);
        let mat = self.seen.mat(who, p, n);
        let paint = mat.colour(p, n, edge);
        let colour = self.light(p, n, -dir, paint, &mat, edge);
        Hit { colour, alpha: 1., near: p.y * self.sin + p.z * self.cos, who }
    }

    fn light(&self, p: V3, n: V3, eye: V3, paint: V3, mat: &crate::paint::Mat, edge: f32) -> V3 {
        let mood = &self.view.mood;
        let metal = mat.grain == Grain::Metal;
        let mut sum = V3::default();
        if self.view.only_lamp.is_none() {
            let hollow = self.hollow(p, n);
            let key = KEY.norm();
            let wrap = if matches!(mat.grain, Grain::Skin | Grain::Fur | Grain::Moss | Grain::Ice) { 0.3 } else { 0.08 };
            let facing = ((n.dot(key) + wrap) / (1. + wrap)).max(0.);
            let shadow = if facing > 0. { self.shadow(p + n * 0.25, key, 170., 9.) } else { 0. };
            let up = 0.5 + 0.5 * n.z;
            let front = (n.y * 0.5 + 0.5) * 0.35;
            let dim = if metal { 0.55 } else { 1. };
            sum = sum + paint.tint(mood.key * (facing * shadow * dim));
            sum = sum + paint.tint(mood.sky * ((up * 0.8 + front) * hollow));
            sum = sum + paint.tint(mood.bounce * ((1. - up) * hollow));
            // Shine.
            let half = (key + eye).norm();
            let sharp = if metal { 40. } else { 14. + 40. * mat.gloss };
            let shine = n.dot(half).max(0.).powf(sharp) * mat.gloss * shadow;
            sum = sum + mood.key * (shine * if metal { 0.9 } else { 0.35 });
            if metal {
                let r = n * (2. * n.dot(eye)) - eye;
                let above = smoothstep(-0.1, 0.75, r.z);
                let bar = smoothstep(0.72, 0.9, r.dot(v(-0.75, -0.1, 0.65).norm()));
                let low = smoothstep(0.1, -0.5, r.z);
                let mirror = mood.sky * (above * 1.1) + mood.key * (bar * 0.9) + mood.bounce * (low * 0.8);
                sum = sum + paint.tint(mirror) * (1.5 * (0.4 + 0.6 * hollow));
            }
            if mat.grain == Grain::Ice {
                let rim = (1. - n.dot(eye).max(0.)).powi(2);
                sum = sum + mat.light * (rim * 0.9) + mat.mid * 0.16;
            } else {
                // A cool rim lifts things off the ground.
                let rim = (1. - n.dot(eye).max(0.)).powi(3) * smoothstep(-0.2, 0.6, n.z);
                sum = sum + mood.sky * (rim * 0.22 * hollow);
            }
            sum = sum * (1. + edge.min(0.) * 0.3);
            if mat.glow > 0. {
                let facing = n.dot(eye).max(0.);
                let core = if mat.grain == Grain::Glow { 0.55 + 0.45 * facing } else { 1. };
                sum = sum + paint * (mat.glow * core);
            }
        }
        for (i, lamp) in self.lamps.iter().enumerate() {
            if self.view.only_lamp.is_some_and(|only| only != i) {
                continue;
            }
            let to = lamp.at - p;
            let gap = to.len();
            if gap > lamp.reach {
                continue;
            }
            let to = to / gap.max(0.01);
            let facing = (n.dot(to) * 0.8 + 0.2).max(0.);
            let fade = (1. - gap / lamp.reach).powi(2) / (0.25 + gap / lamp.reach);
            if facing * fade < 0.002 {
                continue;
            }
            let shadow = self.shadow(p + n * 0.4, to, gap - 2., 5.);
            let shine = n.dot((to + eye).norm()).max(0.).powf(24.) * mat.gloss;
            sum = sum + (paint + v(shine, shine, shine) * 0.4).tint(lamp.colour) * (facing * fade * (0.15 + 0.85 * shadow));
        }
        sum
    }

    fn shade_on_ground(&self, p: V3) -> Hit {
        let up = v(0., 0., 1.);
        let light = self.shadow(p + up * 0.2, KEY.norm(), 170., 7.);
        let hollow = self.hollow(p, up);
        let alpha = 1. - (0.42 + 0.58 * light) * (0.35 + 0.65 * hollow);
        Hit { colour: hex(0x140f1e) * alpha, alpha, near: p.y * self.sin, who: usize::MAX }
    }
}

/// From light to paint on paper: soft shoulder, cool darks, warm lights, a hint of flat steps.
fn grade(c: V3) -> V3 {
    let l = c.luma().max(1e-5);
    let steps = 9.;
    let tone = |l: f32| l * (1. + l * 0.12) / (1. + l * 0.78);
    let target = tone(l);
    let s = target.powf(1. / 2.2) * steps;
    let flat = ((s.floor() + smoothstep(0.25, 0.75, s.fract())) / steps).powf(2.2);
    let target = target + (flat - target) * 0.4;
    let c = c * (target / l);
    let grey = v(target, target, target);
    let c = grey + (c - grey) * 1.04;
    let tint = v(0.94, 0.97, 1.12).mix(v(1.04, 1.0, 0.94), smoothstep(0.02, 0.35, target));
    c.tint(tint)
}

pub fn render(model: &Model, view: View) -> Picture {
    let [x0, y0, x1, y1] = view.frame;
    let n = view.samples as usize;
    let (w, h) = (((x1 - x0) * view.scale).round() as usize, ((y1 - y0) * view.scale).round() as usize);
    let (sin, cos) = view.tilt.to_radians().sin_cos();
    let top = model.parts.iter().map(|p| p.shape.c.z + p.shape.r).fold(1., f32::max).min(if view.tilt > 80. { 600. } else { 190. });
    let low = model.parts.iter().map(|p| p.shape.c.z - p.shape.r).fold(0., f32::min).max(-60.);
    let tracer = Tracer {
        seen: Index::new(model, false),
        solid: Index::new(model, true),
        lamps: &model.lamps,
        view,
        sin,
        cos,
        z1: top + 1.,
        z0: if view.ground { 0. } else { low },
    };
    let (fw, fh) = (w * n, h * n);
    let step = 1. / (view.scale * n as f32);
    // Sprites are mostly empty: look coarsely first, then work only on tiles that have something in or beside them.
    let tile = 4. * n as f32 * view.scale;
    let (tw, th) = ((fw as f32 / tile).ceil() as usize + 1, (fh as f32 / tile).ceil() as usize + 1);
    let full: Vec<bool> = (0..tw * th)
        .map(|i| {
            let at = |k: usize, o: f32| (k as f32 + o) * tile * step;
            !view.ground
                || [0.25, 0.75].iter().any(|oy| {
                    [0.25, 0.75].iter().any(|ox| tracer.sample(x0 + at(i % tw, *ox), y0 + at(i / tw, *oy)).alpha > 0.004)
                })
        })
        .collect();
    let busy = |x: usize, y: usize| {
        let (tx, ty) = ((x as f32 / tile) as usize, (y as f32 / tile) as usize);
        (ty.saturating_sub(1)..=(ty + 1).min(th - 1)).any(|j| (tx.saturating_sub(1)..=(tx + 1).min(tw - 1)).any(|i| full[j * tw + i]))
    };
    let nothing = || Hit { colour: V3::default(), alpha: 0., near: -1e9, who: usize::MAX };
    let rows = AtomicUsize::new(0);
    let done: Mutex<Vec<(usize, Vec<Hit>)>> = Mutex::new(Vec::with_capacity(fh));
    std::thread::scope(|s| {
        for _ in 0..std::thread::available_parallelism().map_or(4, |c| c.get()) {
            s.spawn(|| loop {
                let row = rows.fetch_add(1, Ordering::Relaxed);
                if row >= fh {
                    break;
                }
                let sy = y0 + (row as f32 + 0.5) * step;
                let line = (0..fw)
                    .map(|i| if busy(i, row) { tracer.sample(x0 + (i as f32 + 0.5) * step, sy) } else { nothing() })
                    .collect();
                done.lock().unwrap().push((row, line));
            });
        }
    });
    let mut lines = done.into_inner().unwrap();
    lines.sort_by_key(|l| l.0);
    let hits: Vec<Hit> = lines.into_iter().flat_map(|l| l.1).collect();
    let mut out = Picture { w, h, px: vec![[0.; 4]; w * h], near: vec![-1e9; w * h] };
    let reach = ((view.scale * n as f32) * 0.55).round().max(1.) as i32;
    let at = |x: i32, y: i32| (x >= 0 && y >= 0 && x < fw as i32 && y < fh as i32).then(|| &hits[y as usize * fw + x as usize]);
    for y in 0..h {
        for x in 0..w {
            let mut sum = [0f32; 4];
            let mut near = -1e9f32;
            for j in 0..n {
                for i in 0..n {
                    let (sx, sy) = ((x * n + i) as i32, (y * n + j) as i32);
                    let hit = at(sx, sy).unwrap();
                    let mut c = hit.colour;
                    if hit.who != usize::MAX && view.only_lamp.is_none() {
                        // Ink where something ends in front of something further away.
                        let mut ink = 0f32;
                        for (dx, dy) in [(reach, 0), (-reach, 0), (0, reach), (0, -reach)] {
                            let behind = at(sx + dx, sy + dy).map_or(-1e9, |o| if o.who == usize::MAX { -1e9 } else { o.near });
                            ink = ink.max(smoothstep(2.5, 7., hit.near - behind));
                        }
                        c = grade(c);
                        let line = v(c.x * 0.2, c.y * 0.17, c.z * 0.26) + hex(0x0b0812) * 0.5;
                        c = c.mix(line, ink * view.outline);
                    } else if view.only_lamp.is_some() {
                        c = v(c.x / (1. + c.x), c.y / (1. + c.y), c.z / (1. + c.z));
                    }
                    let k = 1. / (n * n) as f32;
                    sum[0] += c.x * k;
                    sum[1] += c.y * k;
                    sum[2] += c.z * k;
                    sum[3] += hit.alpha * k;
                    near = near.max(hit.near);
                }
            }
            out.px[y * w + x] = sum;
            out.near[y * w + x] = near;
        }
    }
    out
}
