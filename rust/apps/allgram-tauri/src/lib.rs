use std::sync::Mutex;

use allgram_core::{Platform, UnifiedIdentity};
use allgram_identity::IdentityStore;
use allgram_proxy::{PlatformProxyConfig, ProxyRegistry};
use serde::Serialize;
use tauri::State;

/// Общее состояние Tauri v2 приложения (Linux, Windows, Android).
pub struct AppRuntime {
    pub proxies: Mutex<ProxyRegistry>,
    pub identities: Mutex<IdentityStore>,
}

impl Default for AppRuntime {
    fn default() -> Self {
        Self {
            proxies: Mutex::new(ProxyRegistry::default()),
            identities: Mutex::new(IdentityStore::new()),
        }
    }
}

#[derive(Serialize)]
pub struct RuntimeInfo {
    pub app_name: &'static str,
    pub os: &'static str,
    pub arch: &'static str,
    pub native_window: bool,
}

#[tauri::command]
fn get_runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        app_name: "Allgram",
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        native_window: true,
    }
}

#[tauri::command]
fn get_proxy_toml(runtime: State<'_, AppRuntime>) -> Result<String, String> {
    let guard = runtime
        .proxies
        .lock()
        .map_err(|_| "proxy state lock poisoned".to_string())?;
    guard.to_toml().map_err(|e| e.to_string())
}

#[tauri::command]
fn update_platform_proxy(
    runtime: State<'_, AppRuntime>,
    platform: Platform,
    cfg: PlatformProxyConfig,
) -> Result<String, String> {
    cfg.validate(platform).map_err(|e| e.to_string())?;
    let mut guard = runtime
        .proxies
        .lock()
        .map_err(|_| "proxy state lock poisoned".to_string())?;
    guard.proxies.insert(platform, cfg);
    guard.to_toml().map_err(|e| e.to_string())
}

#[tauri::command]
fn list_identities(runtime: State<'_, AppRuntime>) -> Result<Vec<UnifiedIdentity>, String> {
    let guard = runtime
        .identities
        .lock()
        .map_err(|_| "identity state lock poisoned".to_string())?;
    Ok(guard.list().into_iter().cloned().collect())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppRuntime::default())
        .invoke_handler(tauri::generate_handler![
            get_runtime_info,
            get_proxy_toml,
            update_platform_proxy,
            list_identities,
        ])
        .run(tauri::generate_context!())
        .expect("не удалось запустить нативное окно Allgram");
}
