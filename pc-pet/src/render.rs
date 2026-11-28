use crate::{
    blend, Aim, Pose, Sprite, ART_DENSITY, ART_HEIGHT, ART_WIDTH, BODY, EYES, EYE_TRAVEL_X,
    EYE_TRAVEL_Y, HEAD, HEIGHT, NECK_Y, WIDTH,
};
use std::sync::LazyLock;

struct Layer {
    sprite: &'static Sprite,
    bounds: [i32; 4],
}

impl Layer {
    fn new(sprite: &'static Sprite) -> Self {
        let mut bounds = [ART_WIDTH, ART_HEIGHT, 0, 0];
        for (index, pixel) in sprite.chunks_exact(4).enumerate() {
            if pixel[3] != 0 {
                let (x, y) = (index as i32 % ART_WIDTH, index as i32 / ART_WIDTH);
                bounds[0] = bounds[0].min(x);
                bounds[1] = bounds[1].min(y);
                bounds[2] = bounds[2].max(x + 1);
                bounds[3] = bounds[3].max(y + 1);
            }
        }
        Self { sprite, bounds }
    }
}

static LAYERS: LazyLock<[Layer; 3]> = LazyLock::new(|| [BODY, EYES, HEAD].map(Layer::new));

// The bitmap-to-art transform is affine. Map the art bounds in the opposite direction
// to find the output region that can contain visible pixels.
struct Transform {
    origin: (f32, f32),
    across: (f32, f32),
    down: (f32, f32),
}

impl Transform {
    fn new(width: i32, height: i32, map: impl Fn(f32, f32) -> (f32, f32)) -> Self {
        let origin = map(0., 0.);
        let right = map(width as f32, 0.);
        let bottom = map(0., height as f32);
        Self {
            origin,
            across: (
                (right.0 - origin.0) / width as f32,
                (right.1 - origin.1) / width as f32,
            ),
            down: (
                (bottom.0 - origin.0) / height as f32,
                (bottom.1 - origin.1) / height as f32,
            ),
        }
    }

    fn visible_region(
        &self,
        [left, top, right, bottom]: [i32; 4],
        width: i32,
        height: i32,
    ) -> [i32; 4] {
        let (ax, ay) = self.across;
        let (dx, dy) = self.down;
        let determinant = ax * dy - ay * dx;
        let (mut min_x, mut min_y, mut max_x, mut max_y) = (width, height, 0, 0);
        for (x, y) in [(left, top), (right, top), (left, bottom), (right, bottom)] {
            let x = x as f32 - self.origin.0;
            let y = y as f32 - self.origin.1;
            let col = (dy * x - dx * y) / determinant;
            let row = (ax * y - ay * x) / determinant;
            min_x = min_x.min(col.floor() as i32);
            min_y = min_y.min(row.floor() as i32);
            max_x = max_x.max(col.ceil() as i32);
            max_y = max_y.max(row.ceil() as i32);
        }
        [
            min_x.max(0),
            min_y.max(0),
            max_x.min(width),
            max_y.min(height),
        ]
    }
}

fn draw_layer(pixels: &mut [u8], width: i32, height: i32, layer: &Layer, transform: Transform) {
    let [left, top, right, bottom] = transform.visible_region(layer.bounds, width, height);
    if left >= right || top >= bottom {
        return;
    }
    for row in top..bottom {
        let y = row as f32 + 0.5;
        let start_x = transform.origin.0 + y * transform.down.0;
        let start_y = transform.origin.1 + y * transform.down.1;
        let start = ((row * width + left) * 4) as usize;
        let end = ((row * width + right) * 4) as usize;
        for (column, out) in (left..right).zip(pixels[start..end].chunks_exact_mut(4)) {
            let x = column as f32 + 0.5;
            let sx = start_x + x * transform.across.0;
            let sy = start_y + x * transform.across.1;
            if sx >= 0. && sy >= 0. {
                blend(out, layer.sprite, sx as i32, sy as i32);
            }
        }
    }
}

pub fn compose(pixels: &mut [u8], width: i32, height: i32, pose: Pose) {
    pixels.fill(0);
    let stance = pose.stance();
    let (scale_x, scale_y) = (WIDTH as f32 / width as f32, HEIGHT as f32 / height as f32);
    let density = ART_DENSITY as f32;
    let Aim(hx, hy) = pose.aim;
    let (sin, cos) = (hx * 2.5f32.to_radians()).sin_cos();
    let neck = HEIGHT as f32 * NECK_Y;
    let body = |x: f32, y: f32| {
        let (x, y) = stance.local(x * scale_x, y * scale_y);
        (x * density, y * density)
    };
    let head = |x: f32, y: f32| {
        let (x, y) = stance.local(x * scale_x, y * scale_y);
        let x = x - 60. - 0.54 * hx;
        let y = y - neck - 0.525 * hy;
        (
            (60. + cos * x + sin * y) * density,
            (neck - sin * x + cos * y) * density,
        )
    };
    let eyes = |x, y| {
        let (x, y) = head(x, y);
        (
            x - ART_WIDTH as f32 * EYE_TRAVEL_X * hx,
            y - ART_HEIGHT as f32 * EYE_TRAVEL_Y * hy,
        )
    };
    let [body, eyes, head] = [
        Transform::new(width, height, body),
        Transform::new(width, height, eyes),
        Transform::new(width, height, head),
    ];
    for (layer, transform) in LAYERS.iter().zip([body, eyes, head]) {
        draw_layer(pixels, width, height, layer, transform);
    }
}
