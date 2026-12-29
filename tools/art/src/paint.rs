//! Paint. Every material mixes its colours the way a brush would: broad patches first, then strokes, then wear.
use crate::math::*;

#[derive(Clone, Copy, PartialEq)]
pub enum Grain {
    Plain,
    Stone,
    /// Fine short strokes that run down.
    Fur,
    Wood,
    Metal,
    Moss,
    Skin,
    Ice,
    Glow,
    Cloth,
}

#[derive(Clone, Copy)]
pub struct Mat {
    pub grain: Grain,
    pub dark: V3,
    pub mid: V3,
    pub light: V3,
    /// Size of the patches, in table units.
    pub size: f32,
    pub gloss: f32,
    pub glow: f32,
    /// How much worn edges brighten.
    pub wear: f32,
    /// Darkens or brightens the whole.
    pub shade: f32,
}

const fn mat(grain: Grain, colours: [V3; 3], size: f32, gloss: f32, wear: f32) -> Mat {
    Mat { grain, dark: colours[0], mid: colours[1], light: colours[2], size, gloss, glow: 0., wear, shade: 1. }
}

fn three(a: u32, b: u32, c: u32) -> [V3; 3] {
    [hex(a), hex(b), hex(c)]
}

pub fn stone(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Stone, three(a, b, c), 16., 0.08, 0.55)
}
pub fn wood(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Wood, three(a, b, c), 7., 0.12, 0.45)
}
pub fn metal(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Metal, three(a, b, c), 9., 0.9, 0.8)
}
pub fn moss(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Moss, three(a, b, c), 6., 0., 0.35)
}
pub fn skin(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Skin, three(a, b, c), 9., 0.3, 0.3)
}
pub fn fur(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Fur, three(a, b, c), 5., 0.05, 0.4)
}
pub fn cloth(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Cloth, three(a, b, c), 8., 0.03, 0.4)
}
pub fn ice(a: u32, b: u32, c: u32) -> Mat {
    mat(Grain::Ice, three(a, b, c), 14., 1., 0.9)
}
pub fn plain(c: u32) -> Mat {
    mat(Grain::Plain, [hex(c); 3], 9., 0.5, 0.1)
}
pub fn glow(c: u32, strength: f32) -> Mat {
    Mat { glow: strength, ..mat(Grain::Glow, [hex(c); 3], 9., 0., 0.) }
}

impl Mat {
    pub fn size(self, size: f32) -> Mat {
        Mat { size, ..self }
    }
    pub fn gloss(self, gloss: f32) -> Mat {
        Mat { gloss, ..self }
    }
    pub fn wear(self, wear: f32) -> Mat {
        Mat { wear, ..self }
    }
    pub fn shade(self, shade: f32) -> Mat {
        Mat { shade: self.shade * shade, ..self }
    }
    pub fn lit(self, glow: f32) -> Mat {
        Mat { glow, ..self }
    }

    fn ramp(&self, t: f32) -> V3 {
        if t < 0.5 { self.dark.mix(self.mid, t * 2.) } else { self.mid.mix(self.light, t * 2. - 1.) }
    }

    /// The colour at a point. `edge` is above zero on worn corners and below in creases.
    pub fn colour(&self, p: V3, n: V3, edge: f32) -> V3 {
        let q = p / self.size;
        let broad = fbm(q, 3);
        let stroke = |along: V3, across: f32| noise(v(q.x * along.x, q.y * along.y, q.z * along.z) * across);
        let t = match self.grain {
            Grain::Plain | Grain::Glow => 0.5,
            Grain::Stone => {
                let hatch = stroke(v(1., 2.2, 1.2), 3.1);
                let vein = (fbm(q * 0.7 + v(9., 3., 1.), 3) - 0.5).abs();
                0.12 + broad * 0.62 + hatch * 0.24 - smoothstep(0.02, 0., vein) * 0.1
            }
            Grain::Fur => 0.1 + broad * 0.4 + stroke(v(3., 3., 0.55), 2.4) * 0.55,
            Grain::Wood => {
                let wave = fbm(v(q.x * 0.6, q.y * 0.6, q.z * 0.35), 2) * 5.;
                let rings = ((q.x * 1.3 + q.y * 1.1 + wave) * 2.6).sin() * 0.5 + 0.5;
                0.15 + rings * 0.35 + broad * 0.35 + stroke(v(3., 3., 0.4), 3.) * 0.2
            }
            Grain::Metal => 0.3 + broad * 0.35 + stroke(v(1., 1., 3.), 2.) * 0.18,
            Grain::Moss => 0.05 + broad * 0.45 + noise(q * 4.3) * 0.5,
            Grain::Skin => 0.25 + broad * 0.4 + noise(q * 2.6) * 0.15,
            Grain::Ice => 0.15 + broad * 0.5 + smoothstep(0.04, 0., (fbm(q * 0.8, 2) - 0.5).abs()) * 0.4,
            Grain::Cloth => 0.2 + broad * 0.45 + stroke(v(1., 1., 4.), 2.) * 0.2,
        };
        // Tops catch dust and light, undersides sink: painted in, whatever the lamp does.
        let t = t + n.z * 0.12 + edge.max(0.) * self.wear + edge.min(0.) * 0.35;
        self.ramp(t.clamp(0., 1.)) * self.shade
    }
}
