// No console window beside the game on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{AppHandle, WebviewWindow};

#[tauri::command]
fn toggle_fullscreen(window: WebviewWindow) -> Result<(), String> {
    let on = window.is_fullscreen().map_err(|e| e.to_string())?;
    window.set_fullscreen(!on).map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

fn main() {
    // The game paints its own picture on the processor. WebKitGTK's GPU path costs far more memory
    // on machines without a graphics card, and shows an empty window with some NVIDIA drivers,
    // so it stays off unless somebody asks for it.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![toggle_fullscreen, quit])
        .run(tauri::generate_context!())
        .expect("Clatterdeep could not open its window");
}
