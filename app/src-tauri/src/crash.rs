//! Ошибки, о которых нужно узнать разработчику: паника в Rust-части — текстом в файл в папке данных.
//! При следующем запуске страница показывает его (вместе с падением Java на телефоне —
//! `PolkaShare.takeCrash()`) с кнопкой «Скопировать». Записей и книг в тексте нет — только где сломалось.

use std::path::{Path, PathBuf};
use std::sync::OnceLock;

static FILE: OnceLock<PathBuf> = OnceLock::new();

/// Записывать паники в `<папка данных>/panic.txt`; дальше — как обычно.
pub fn install(dir: &Path) {
    let file = dir.join("panic.txt");
    if FILE.set(file.clone()).is_err() {
        return;
    }
    let default = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let thread = std::thread::current().name().unwrap_or("без имени").to_string();
        let trace = std::backtrace::Backtrace::force_capture();
        let text = format!("«Полка» {} · {} · поток «{thread}»\n{info}\n{trace}", env!("CARGO_PKG_VERSION"), std::env::consts::OS);
        let _ = std::fs::write(&file, text.chars().take(30_000).collect::<String>());
        default(info);
    }));
}

/// Текст прошлой паники (один раз), иначе ничего.
#[tauri::command]
pub fn take_crash() -> Option<String> {
    let file = FILE.get()?;
    let text = std::fs::read_to_string(file).ok();
    let _ = std::fs::remove_file(file);
    text.filter(|t| !t.trim().is_empty())
}
