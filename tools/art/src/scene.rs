//! A model is a list of painted shapes. A scene is a model with lamps.
use crate::math::*;
use crate::paint::Mat;
use crate::sdf::Shape;
use std::sync::Arc;

/// Chooses a material by place and slope, for ground that changes as it goes.
pub type Pick = Arc<dyn Fn(V3, V3) -> Mat + Send + Sync>;

#[derive(Clone)]
pub struct Part {
    pub shape: Shape,
    pub mat: Mat,
    pub pick: Option<Pick>,
    /// Throws a shadow without being in the picture.
    pub ghost: bool,
}

#[derive(Clone, Copy)]
pub struct Lamp {
    pub at: V3,
    pub colour: V3,
    pub reach: f32,
}

#[derive(Clone, Default)]
pub struct Model {
    pub parts: Vec<Part>,
    pub lamps: Vec<Lamp>,
}

impl Model {
    pub fn new() -> Model {
        Model::default()
    }
    pub fn add(&mut self, shape: Shape, mat: Mat) -> &mut Model {
        self.parts.push(Part { shape, mat, pick: None, ghost: false });
        self
    }
    pub fn picked(&mut self, shape: Shape, mat: Mat, pick: impl Fn(V3, V3) -> Mat + Send + Sync + 'static) -> &mut Model {
        self.parts.push(Part { shape, mat, pick: Some(Arc::new(pick)), ghost: false });
        self
    }
    pub fn ghost(&mut self, shape: Shape, mat: Mat) -> &mut Model {
        self.parts.push(Part { shape, mat, pick: None, ghost: true });
        self
    }
    pub fn lamp(&mut self, at: V3, colour: u32, strength: f32, reach: f32) -> &mut Model {
        self.lamps.push(Lamp { at, colour: hex(colour) * strength, reach });
        self
    }
    /// Another model set down here.
    pub fn put(&mut self, other: &Model, at: V3) -> &mut Model {
        for p in &other.parts {
            self.parts.push(Part { shape: p.shape.clone().at(at), ..p.clone() });
        }
        for l in &other.lamps {
            self.lamps.push(Lamp { at: l.at + at, ..*l });
        }
        self
    }
    pub fn map(&self, f: impl Fn(Shape) -> Shape) -> Model {
        Model {
            parts: self.parts.iter().map(|p| Part { shape: f(p.shape.clone()), ..p.clone() }).collect(),
            lamps: self.lamps.clone(),
        }
    }
}

const CELL: f32 = 24.;
/// Beyond this, a distance is only known to be at least this.
const FAR: f32 = 26.;

/// Parts sorted into columns over the table, so that big scenes stay quick.
pub struct Index<'a> {
    parts: Vec<&'a Part>,
    x0: f32,
    y0: f32,
    columns: usize,
    rows: usize,
    grid: Vec<Vec<u16>>,
    all: Vec<u16>,
}

impl<'a> Index<'a> {
    pub fn new(model: &'a Model, ghosts: bool) -> Index<'a> {
        let parts: Vec<&Part> = model.parts.iter().filter(|p| ghosts || !p.ghost).collect();
        let (mut x0, mut y0, mut x1, mut y1) = (9e9f32, 9e9f32, -9e9f32, -9e9f32);
        for p in &parts {
            x0 = x0.min(p.shape.c.x - p.shape.r);
            y0 = y0.min(p.shape.c.y - p.shape.r);
            x1 = x1.max(p.shape.c.x + p.shape.r);
            y1 = y1.max(p.shape.c.y + p.shape.r);
        }
        let span = |a: f32, b: f32| ((((b - a) / CELL).ceil().max(1.) as usize) + 1).min(120);
        let (columns, rows) = (span(x0, x1), span(y0, y1));
        let mut grid = vec![Vec::new(); columns * rows];
        for (i, p) in parts.iter().enumerate() {
            for row in 0..rows {
                for column in 0..columns {
                    let cx = x0 + (column as f32 + 0.5) * CELL - p.shape.c.x;
                    let cy = y0 + (row as f32 + 0.5) * CELL - p.shape.c.y;
                    if (cx * cx + cy * cy).sqrt() < p.shape.r + CELL * 0.71 + FAR {
                        grid[row * columns + column].push(i as u16);
                    }
                }
            }
        }
        let all = (0..parts.len() as u16).collect();
        Index { parts, x0, y0, columns, rows, grid, all }
    }

    fn near(&self, p: V3) -> (&[u16], f32) {
        let (i, j) = (((p.x - self.x0) / CELL).floor(), ((p.y - self.y0) / CELL).floor());
        if i < 0. || j < 0. || i >= self.columns as f32 || j >= self.rows as f32 {
            return (&self.all, 1e9);
        }
        (&self.grid[j as usize * self.columns + i as usize], FAR)
    }

    pub fn d(&self, p: V3) -> f32 {
        let (list, mut best) = self.near(p);
        for &i in list {
            let s = &self.parts[i as usize].shape;
            let q = p - s.c;
            let reach = best + s.r;
            if q.dot(q) < reach * reach || best > 1e8 {
                best = best.min(s.d(p));
            }
        }
        best
    }

    pub fn hit(&self, p: V3) -> (f32, usize) {
        let (list, _) = self.near(p);
        let (mut best, mut who) = (1e9, 0);
        for &i in list {
            let d = self.parts[i as usize].shape.d(p);
            if d < best {
                best = d;
                who = i as usize;
            }
        }
        (best, who)
    }

    pub fn mat(&self, who: usize, p: V3, n: V3) -> Mat {
        let part = self.parts[who];
        part.pick.as_ref().map_or(part.mat, |pick| pick(p, n))
    }
}
