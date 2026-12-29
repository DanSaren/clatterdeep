//! Finished pictures: bytes, files and sheets.
use crate::render::Picture;
use serde::Serialize;
use std::collections::BTreeMap;
use std::fs::File;
use std::io::BufWriter;
use std::path::Path;

#[derive(Clone)]
pub struct Bitmap {
    pub w: usize,
    pub h: usize,
    pub px: Vec<[u8; 4]>,
}

fn to_screen(c: f32) -> u8 {
    (c.clamp(0., 1.).powf(1. / 2.2) * 255. + 0.5) as u8
}

impl Bitmap {
    pub fn new(w: usize, h: usize) -> Bitmap {
        Bitmap { w, h, px: vec![[0; 4]; w * h] }
    }

    pub fn from(p: &Picture) -> Bitmap {
        let px = p
            .px
            .iter()
            .map(|c| {
                let a = c[3].max(1e-5);
                [to_screen(c[0] / a), to_screen(c[1] / a), to_screen(c[2] / a), (c[3].clamp(0., 1.) * 255. + 0.5) as u8]
            })
            .collect();
        Bitmap { w: p.w, h: p.h, px }
    }

    /// Light to be added to a picture: black where it does nothing.
    pub fn light(p: &Picture) -> Bitmap {
        let px = p.px.iter().map(|c| [to_screen(c[0]), to_screen(c[1]), to_screen(c[2]), 255]).collect();
        Bitmap { w: p.w, h: p.h, px }
    }

    pub fn paste(&mut self, o: &Bitmap, x: usize, y: usize) {
        for j in 0..o.h.min(self.h.saturating_sub(y)) {
            for i in 0..o.w.min(self.w.saturating_sub(x)) {
                self.px[(y + j) * self.w + x + i] = o.px[j * o.w + i];
            }
        }
    }

    /// Lays a picture over this one, as the game would.
    pub fn over(&mut self, o: &Bitmap, x: i32, y: i32) {
        for j in 0..o.h as i32 {
            for i in 0..o.w as i32 {
                let (tx, ty) = (x + i, y + j);
                if tx < 0 || ty < 0 || tx >= self.w as i32 || ty >= self.h as i32 {
                    continue;
                }
                let s = o.px[(j * o.w as i32 + i) as usize];
                let d = &mut self.px[(ty * self.w as i32 + tx) as usize];
                let a = s[3] as u32;
                for c in 0..3 {
                    d[c] = ((s[c] as u32 * a + d[c] as u32 * (255 - a)) / 255) as u8;
                }
                d[3] = d[3].max(s[3]);
            }
        }
    }

    /// The smallest box that holds everything visible.
    pub fn content(&self) -> Option<[usize; 4]> {
        let (mut x0, mut y0, mut x1, mut y1) = (self.w, self.h, 0, 0);
        for y in 0..self.h {
            for x in 0..self.w {
                if self.px[y * self.w + x][3] > 3 {
                    x0 = x0.min(x);
                    y0 = y0.min(y);
                    x1 = x1.max(x + 1);
                    y1 = y1.max(y + 1);
                }
            }
        }
        (x1 > x0).then_some([x0, y0, x1, y1])
    }

    pub fn crop(&self, [x0, y0, x1, y1]: [usize; 4]) -> Bitmap {
        let mut out = Bitmap::new(x1 - x0, y1 - y0);
        for y in 0..out.h {
            for x in 0..out.w {
                out.px[y * out.w + x] = self.px[(y0 + y) * self.w + x0 + x];
            }
        }
        out
    }

    pub fn save(&self, path: &Path) {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).unwrap();
        }
        let mut encoder = png::Encoder::new(BufWriter::new(File::create(path).unwrap()), self.w as u32, self.h as u32);
        encoder.set_color(png::ColorType::Rgba);
        encoder.set_depth(png::BitDepth::Eight);
        encoder.write_header().unwrap().write_image_data(self.px.as_flattened()).unwrap();
    }
}

/// Where a picture lies on its sheet, and where its foot is, in table units.
#[derive(Serialize)]
pub struct Place {
    pub x: usize,
    pub y: usize,
    pub w: usize,
    pub h: usize,
    pub ox: f32,
    pub oy: f32,
}

pub struct Sprite {
    pub name: String,
    pub image: Bitmap,
    /// Top left corner relative to the foot, in units.
    pub ox: f32,
    pub oy: f32,
}

#[derive(Serialize)]
struct Atlas {
    scale: f32,
    frames: BTreeMap<String, Place>,
}

/// Packs sprites on shelves, tallest first, and writes the sheet with its list.
pub fn write_sheet(mut sprites: Vec<Sprite>, scale: f32, width: usize, image: &Path, list: &Path) {
    sprites.sort_by(|a, b| b.image.h.cmp(&a.image.h).then(a.name.cmp(&b.name)));
    let (mut x, mut y, mut shelf) = (1, 1, 0);
    let mut frames = BTreeMap::new();
    let mut spots = Vec::new();
    for s in &sprites {
        if x + s.image.w + 1 > width {
            x = 1;
            y += shelf + 2;
            shelf = 0;
        }
        shelf = shelf.max(s.image.h);
        spots.push((x, y));
        frames.insert(s.name.clone(), Place { x, y, w: s.image.w, h: s.image.h, ox: s.ox, oy: s.oy });
        x += s.image.w + 2;
    }
    let mut sheet = Bitmap::new(width, y + shelf + 1);
    for (s, (x, y)) in sprites.iter().zip(spots) {
        sheet.paste(&s.image, x, y);
    }
    sheet.save(image);
    std::fs::write(list, serde_json::to_string(&Atlas { scale, frames }).unwrap() + "\n").unwrap();
}
