// Por ahora toda la lógica vive en la interfaz (TypeScript).
// Rust solo arranca la ventana y los plugins para elegir carpetas y leer/escribir ficheros.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("error al arrancar Matrioska");
}
