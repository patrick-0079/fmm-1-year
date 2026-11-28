#![windows_subsystem = "windows"]
mod motion;
mod render;
use motion::{Aim, Motion, Pose};
use std::{
    cell::RefCell,
    mem::{size_of, zeroed},
    ptr::{null, null_mut},
};
use windows_sys::Win32::{
    Foundation::*,
    Graphics::Gdi::*,
    System::{
        LibraryLoader::GetModuleHandleW,
        Threading::{
            CreateWaitableTimerExW, SetWaitableTimer, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,
            INFINITE, SYNCHRONIZATION_SYNCHRONIZE, TIMER_MODIFY_STATE,
        },
    },
    UI::{Input::KeyboardAndMouse::*, WindowsAndMessaging::*},
};

const WIDTH: i32 = 120;
const HEIGHT: i32 = 150;
const ART_DENSITY: i32 = 5;
const ART_WIDTH: i32 = WIDTH * ART_DENSITY;
const ART_HEIGHT: i32 = HEIGHT * ART_DENSITY;
include!("../target/art/rig.rs");
const SIZES: [i32; 13] = [
    50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 450, 500,
];
const SIZE_COMMAND: usize = 10;
const FRAME_MS: i32 = 16;
const FALLBACK_TIMER: usize = 1;
const MENU_TIMER: usize = 2;
type Sprite = [u8; (ART_WIDTH * ART_HEIGHT * 4) as usize];
const BODY: &Sprite = include_bytes!("../target/art/body.rgba");
const HEAD: &Sprite = include_bytes!("../target/art/head.rgba");
const EYES: &Sprite = include_bytes!("../target/art/eyes.rgba");
#[derive(Default)]
struct State {
    drag: Option<(i32, i32)>,
    opacity: u8,
    size: i32,
    motion: Motion,
    animate: bool,
    last: Option<((i32, i32), Pose, u8)>,
}
thread_local! {static STATE: RefCell<State> = RefCell::new(State {opacity:255,size:100,..Default::default()});}
thread_local! { static SURFACE: RefCell<Option<Surface>> = const { RefCell::new(None) }; }
fn size_file() -> Option<std::path::PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|base| {
        std::path::PathBuf::from(base)
            .join("FufuPet")
            .join("size-v2")
    })
}
fn read_size() -> i32 {
    size_file()
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|text| text.trim().parse().ok())
        .filter(|value| SIZES.contains(value))
        .unwrap_or(100)
}
fn dimensions(percent: i32) -> (i32, i32) {
    (WIDTH * 2 * percent / 100, (HEIGHT * 2 * percent + 50) / 100)
}
fn visible_rect(width: i32, height: i32) -> RECT {
    let [left, top, visible_width, visible_height] = VISIBLE_BOUNDS;
    RECT {
        left: left * width / ART_WIDTH,
        top: top * height / ART_HEIGHT,
        right: (left + visible_width) * width / ART_WIDTH,
        bottom: (top + visible_height) * height / ART_HEIGHT,
    }
}
fn clamp_visible(origin: i32, start: i32, end: i32, work_start: i32, work_end: i32) -> i32 {
    let first = work_start - start;
    let last = work_end - end;
    origin.clamp(first.min(last), first.max(last))
}
fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(Some(0)).collect()
}
fn blend(out: &mut [u8], layer: &Sprite, x: i32, y: i32) {
    if !(0..ART_WIDTH).contains(&x) || !(0..ART_HEIGHT).contains(&y) {
        return;
    }
    let pixel = &layer[((y * ART_WIDTH + x) * 4) as usize..];
    let alpha = pixel[3] as u32;
    if alpha == 0 {
        return;
    }
    if alpha == 255 {
        out[..4].copy_from_slice(&[pixel[2], pixel[1], pixel[0], 255]);
        return;
    }
    for (channel, source) in [2, 1, 0].iter().enumerate() {
        out[channel] = ((pixel[*source] as u32 * alpha + out[channel] as u32 * (255 - alpha) + 127)
            / 255) as u8;
    }
    out[3] = (alpha + (out[3] as u32 * (255 - alpha) + 127) / 255) as u8;
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sprite_edges_are_transparent_and_sampling_is_bounded() {
        for sprite in [BODY, HEAD, EYES] {
            let mut pixel = [9, 12, 21, 30];
            for (x, y) in [(-1, 0), (0, -1), (ART_WIDTH, 0), (0, ART_HEIGHT), (0, 0)] {
                blend(&mut pixel, sprite, x, y);
            }
            assert_eq!(pixel, [9, 12, 21, 30]);
            assert!(sprite.chunks_exact(4).any(|pixel| pixel[3] == 255));
        }
    }
    #[test]
    fn inner_knees_keep_a_clear_background_gap() {
        for row in 530..569 {
            let alpha = |col: i32| BODY[((row * ART_WIDTH + col) * 4 + 3) as usize];
            assert!(alpha(285) > 240 && alpha(311) > 240);
            assert!(
                (297..303).all(|col| alpha(col) == 0),
                "knee matte at row {row}"
            );
        }
    }
    #[test]
    fn both_irises_center_at_rest_and_track_across_covered_eye_windows() {
        let travel_x = (ART_WIDTH as f32 * EYE_TRAVEL_X).ceil() as i32;
        let travel_y = (ART_HEIGHT as f32 * EYE_TRAVEL_Y).ceil() as i32;
        let pixel = |x: i32, y: i32| ((y * ART_WIDTH + x) * 4) as usize;
        for (bounds, mint) in [(241..300, true), (304..365, false)] {
            let mut window = Vec::new();
            for row in 199..231 {
                for col in bounds.clone() {
                    if HEAD[pixel(col, row) + 3] < 12 {
                        window.push((col, row));
                    }
                }
            }
            assert!(!window.is_empty());
            let center =
                window.iter().map(|&(col, _)| col).sum::<i32>() as f32 / window.len() as f32;
            let iris_center = |shift| {
                let mut sum = 0;
                let mut count = 0;
                for &(col, row) in &window {
                    for offset in [-travel_y, 0, travel_y] {
                        assert_eq!(EYES[pixel(col - shift, row - offset) + 3], 255);
                    }
                    let index = pixel(col - shift, row);
                    let contrast = EYES[index + 1] as i16 - EYES[index] as i16;
                    if (if mint { contrast } else { -contrast }) > 48 {
                        sum += col;
                        count += 1;
                    }
                }
                assert!(count > 0);
                sum as f32 / count as f32
            };
            let neutral = iris_center(0);
            assert!((neutral - center).abs() < 1.5);
            assert!(iris_center(travel_x) - neutral > 4.0);
            assert!(neutral - iris_center(-travel_x) > 4.0);
        }
    }
    #[test]
    fn size_menu_covers_half_to_five_times_the_default() {
        assert_eq!(SIZES.first(), Some(&50));
        assert_eq!(SIZES.last(), Some(&500));
        assert_eq!(dimensions(50), (WIDTH, HEIGHT));
        assert_eq!(dimensions(100), (240, 300));
        assert_eq!(dimensions(250), (ART_WIDTH, ART_HEIGHT));
        assert_eq!(dimensions(500), (1200, 1500));
        for size in SIZES {
            let (width, height) = dimensions(size);
            assert!((width * HEIGHT - height * WIDTH).abs() <= WIDTH / 2);
        }
    }
    #[test]
    fn oversized_pet_can_align_either_visible_edge_on_a_secondary_monitor() {
        let rect = visible_rect(1200, 1500);
        assert_eq!(
            clamp_visible(-3000, rect.left, rect.right, -1920, 0) + rect.left,
            -1920
        );
        assert_eq!(
            clamp_visible(0, rect.left, rect.right, -1920, 0) + rect.right,
            0
        );
        assert_eq!(
            clamp_visible(100, rect.top, rect.bottom, 0, 900) + rect.top,
            0
        );
        assert_eq!(
            clamp_visible(-2000, rect.top, rect.bottom, 0, 900) + rect.bottom,
            900
        );
    }
}
struct Surface {
    size: (i32, i32),
    dc: HDC,
    bitmap: HBITMAP,
    previous_bitmap: HGDIOBJ,
    pixels: *mut u8,
}

impl Surface {
    unsafe fn new(size: (i32, i32)) -> Option<Self> {
        let (width, height) = size;
        let dc = CreateCompatibleDC(null_mut());
        if dc.is_null() {
            return None;
        }
        let mut info: BITMAPINFO = zeroed();
        info.bmiHeader.biSize = size_of::<BITMAPINFOHEADER>() as u32;
        info.bmiHeader.biWidth = width;
        info.bmiHeader.biHeight = -height;
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        let mut bits = null_mut();
        let bitmap = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
        if bitmap.is_null() {
            DeleteDC(dc);
            return None;
        }
        let previous_bitmap = SelectObject(dc, bitmap);
        if previous_bitmap.is_null() {
            DeleteObject(bitmap);
            DeleteDC(dc);
            return None;
        }
        Some(Self {
            size,
            dc,
            bitmap,
            previous_bitmap,
            pixels: bits.cast(),
        })
    }

    unsafe fn paint(&mut self, hwnd: HWND, pose: Pose, opacity: u8) -> bool {
        let (width, height) = self.size;
        let pixels = std::slice::from_raw_parts_mut(self.pixels, (width * height * 4) as usize);
        render::compose(pixels, width, height, pose);
        UpdateLayeredWindow(
            hwnd,
            null_mut(),
            null(),
            &SIZE {
                cx: width,
                cy: height,
            },
            self.dc,
            &POINT { x: 0, y: 0 },
            0,
            &BLENDFUNCTION {
                BlendOp: AC_SRC_OVER as u8,
                BlendFlags: 0,
                SourceConstantAlpha: opacity,
                AlphaFormat: AC_SRC_ALPHA as u8,
            },
            ULW_ALPHA,
        ) != 0
    }
}

impl Drop for Surface {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.previous_bitmap);
            DeleteObject(self.bitmap);
            DeleteDC(self.dc);
        }
    }
}

unsafe fn draw(hwnd: HWND) {
    let mut rect: RECT = zeroed();
    let mut pos: POINT = zeroed();
    if GetWindowRect(hwnd, &mut rect) == 0 {
        return;
    }
    let cursor = (GetCursorPos(&mut pos) != 0).then_some(pos);
    let frame = STATE.with(|state| {
        let state = state.borrow();
        let size = dimensions(state.size);
        let aim = cursor.map_or(Aim::default(), |pos| {
            let pixel_scale = WIDTH as f32 / size.0 as f32;
            let dx = (pos.x - rect.left) as f32 * pixel_scale - 60.;
            let dy = (pos.y - rect.top) as f32 * pixel_scale - HEIGHT as f32 * EYE_Y;
            let scale = dx.hypot(dy).max(75.);
            Aim(dx / scale, dy / scale)
        });
        let pose = state.motion.pose(aim, state.animate);
        let frame = (size, pose, state.opacity);
        (state.last != Some(frame)).then_some(frame)
    });
    let Some((size, pose, opacity)) = frame else {
        return;
    };
    let painted = SURFACE.with(|surface| {
        let Ok(mut surface) = surface.try_borrow_mut() else {
            return false;
        };
        if surface.as_ref().is_none_or(|current| current.size != size) {
            *surface = Surface::new(size);
        }
        surface
            .as_mut()
            .is_some_and(|surface| surface.paint(hwnd, pose, opacity))
    });
    if painted {
        STATE.with(|state| state.borrow_mut().last = frame);
    }
}
unsafe fn resize_pet(hwnd: HWND, percent: i32) {
    let mut rect = zeroed();
    GetWindowRect(hwnd, &mut rect);
    let (width, height) = dimensions(percent);
    let before = visible_rect(rect.right - rect.left, rect.bottom - rect.top);
    let after = visible_rect(width, height);
    let mut left = rect.left + before.left - after.left;
    let mut top = rect.top + before.bottom - after.bottom;
    let mut monitor: MONITORINFO = zeroed();
    monitor.cbSize = size_of::<MONITORINFO>() as u32;
    if GetMonitorInfoW(
        MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST),
        &mut monitor,
    ) != 0
    {
        let area = monitor.rcWork;
        left = clamp_visible(left, after.left, after.right, area.left, area.right);
        top = clamp_visible(top, after.top, after.bottom, area.top, area.bottom);
    }
    SetWindowPos(
        hwnd,
        null_mut(),
        left,
        top,
        0,
        0,
        SWP_NOZORDER | SWP_NOSIZE | SWP_NOACTIVATE,
    );
    STATE.with(|state| state.borrow_mut().size = percent);
    draw(hwnd);
    if let Some(path) = size_file() {
        if std::fs::create_dir_all(path.parent().unwrap()).is_ok() {
            let _ = std::fs::write(path, percent.to_string());
        }
    }
}
unsafe fn refresh_motion_setting() {
    let mut enabled: BOOL = 1;
    SystemParametersInfoW(
        SPI_GETCLIENTAREAANIMATION,
        0,
        (&mut enabled as *mut BOOL).cast(),
        0,
    );
    STATE.with(|state| state.borrow_mut().animate = enabled != 0);
}
unsafe extern "system" fn procedure(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    let mut pos: POINT = zeroed();
    match msg {
        WM_TIMER if wp == FALLBACK_TIMER || wp == MENU_TIMER => draw(hwnd),
        WM_SETTINGCHANGE => {
            refresh_motion_setting();
            draw(hwnd);
        }
        WM_LBUTTONDOWN => {
            GetCursorPos(&mut pos);
            let mut rect = zeroed();
            GetWindowRect(hwnd, &mut rect);
            STATE.with(|state| {
                state.borrow_mut().drag = Some((pos.x - rect.left, pos.y - rect.top))
            });
            SetCapture(hwnd);
        }
        WM_MOUSEMOVE => {
            if let Some((dx, dy)) = STATE.with(|state| state.borrow().drag) {
                GetCursorPos(&mut pos);
                SetWindowPos(
                    hwnd,
                    null_mut(),
                    pos.x - dx,
                    pos.y - dy,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOZORDER,
                );
            }
        }
        WM_LBUTTONUP => {
            ReleaseCapture();
        }
        WM_CAPTURECHANGED => STATE.with(|state| state.borrow_mut().drag = None),
        WM_RBUTTONUP => {
            GetCursorPos(&mut pos);
            let menu = CreatePopupMenu();
            let sizes = CreatePopupMenu();
            let current = STATE.with(|state| state.borrow().size);
            for (index, percent) in SIZES.iter().enumerate() {
                let flags = if *percent == current { MF_CHECKED } else { 0 };
                AppendMenuW(
                    sizes,
                    MF_STRING | flags,
                    SIZE_COMMAND + index,
                    wide(&format!("{percent}%")).as_ptr(),
                );
            }
            AppendMenuW(menu, MF_POPUP, sizes as usize, wide("大小").as_ptr());
            for (id, text) in [
                (1, "透明度 25%"),
                (2, "透明度 50%"),
                (3, "透明度 75%"),
                (4, "透明度 100%"),
                (5, "退出小小芙"),
            ] {
                AppendMenuW(menu, MF_STRING, id, wide(text).as_ptr());
            }
            SetForegroundWindow(hwnd);
            SetTimer(hwnd, MENU_TIMER, FRAME_MS as u32, None);
            TrackPopupMenu(menu, TPM_RIGHTBUTTON, pos.x, pos.y, 0, hwnd, null());
            KillTimer(hwnd, MENU_TIMER);
            DestroyMenu(menu);
        }
        WM_COMMAND => {
            let id = wp & 0xffff;
            if id == 5 {
                DestroyWindow(hwnd);
            } else if (1..=4).contains(&id) {
                STATE.with(|state| state.borrow_mut().opacity = (id * 255 / 4) as u8);
                draw(hwnd);
            } else if let Some(percent) = id
                .checked_sub(SIZE_COMMAND)
                .and_then(|index| SIZES.get(index))
            {
                resize_pet(hwnd, *percent);
            }
        }
        WM_DESTROY => {
            PostQuitMessage(0);
        }
        _ => return DefWindowProcW(hwnd, msg, wp, lp),
    }
    0
}

unsafe fn run_message_loop(hwnd: HWND) {
    let access = SYNCHRONIZATION_SYNCHRONIZE | TIMER_MODIFY_STATE;
    let mut timer = CreateWaitableTimerExW(
        null(),
        null(),
        CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,
        access,
    );
    if timer.is_null() {
        timer = CreateWaitableTimerExW(null(), null(), 0, access);
    }
    let mut msg: MSG = zeroed();
    if !timer.is_null()
        && SetWaitableTimer(
            timer,
            &(-i64::from(FRAME_MS) * 10_000),
            FRAME_MS,
            None,
            null(),
            0,
        ) != 0
    {
        loop {
            let ready =
                MsgWaitForMultipleObjectsEx(1, &timer, INFINITE, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            if ready == WAIT_FAILED {
                break;
            }
            // Give input a turn even when a frame took longer than the timer interval.
            if PeekMessageW(&mut msg, null_mut(), 0, 0, PM_REMOVE) != 0 {
                if msg.message == WM_QUIT {
                    break;
                }
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            if ready == WAIT_OBJECT_0 {
                draw(hwnd);
            }
        }
        CloseHandle(timer);
    } else {
        if !timer.is_null() {
            CloseHandle(timer);
        }
        SetTimer(hwnd, FALLBACK_TIMER, FRAME_MS as u32, None);
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
}

fn main() {
    unsafe {
        SetProcessDPIAware();
        refresh_motion_setting();
        let instance = GetModuleHandleW(null());
        let name = wide("FufuDesktopPet");
        let mut class: WNDCLASSW = zeroed();
        class.lpfnWndProc = Some(procedure);
        class.hInstance = instance;
        class.lpszClassName = name.as_ptr();
        class.hCursor = LoadCursorW(null_mut(), IDC_HAND);
        assert_ne!(RegisterClassW(&class), 0);
        let mut area: RECT = zeroed();
        SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut area as *mut RECT).cast(), 0);
        let percent = read_size();
        STATE.with(|state| state.borrow_mut().size = percent);
        let (width, height) = dimensions(percent);
        let visible = visible_rect(width, height);
        let window = CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            name.as_ptr(),
            wide("小小芙").as_ptr(),
            WS_POPUP,
            area.left + 12 - visible.left,
            area.bottom - visible.bottom - 12,
            width,
            height,
            null_mut(),
            null_mut(),
            instance,
            null(),
        );
        assert!(!window.is_null());
        draw(window);
        ShowWindow(window, SW_SHOWNOACTIVATE);
        run_message_loop(window);
    }
}
