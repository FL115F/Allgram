use std::sync::Mutex;

use allgram_core::{Platform, UnifiedIdentity};
use allgram_identity::IdentityStore;
use allgram_proxy::{PlatformProxyConfig, ProxyRegistry};
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccountSession {
    pub account_id: String,
    pub platform: Platform,
    pub display_name: String,
    pub identifier: String,
    pub auth_method: String,
    pub is_active: bool,
}

/// Общее состояние Tauri v2 приложения (Linux, Windows, Android).
pub struct AppRuntime {
    pub proxies: Mutex<ProxyRegistry>,
    pub identities: Mutex<IdentityStore>,
    pub accounts: Mutex<Vec<AccountSession>>,
}

impl Default for AppRuntime {
    fn default() -> Self {
        Self {
            proxies: Mutex::new(ProxyRegistry::default()),
            identities: Mutex::new(IdentityStore::new()),
            accounts: Mutex::new(Vec::new()),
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
fn save_platform_account(
    runtime: State<'_, AppRuntime>,
    session: AccountSession,
) -> Result<Vec<AccountSession>, String> {
    let mut guard = runtime
        .accounts
        .lock()
        .map_err(|_| "account state lock poisoned".to_string())?;
    for acc in guard.iter_mut() {
        if acc.platform == session.platform && session.is_active {
            acc.is_active = false;
        }
    }
    if let Some(existing) = guard
        .iter_mut()
        .find(|acc| acc.account_id == session.account_id)
    {
        *existing = session;
    } else {
        guard.push(session);
    }
    Ok(guard.clone())
}

#[tauri::command]
fn list_platform_accounts(
    runtime: State<'_, AppRuntime>,
) -> Result<Vec<AccountSession>, String> {
    let guard = runtime
        .accounts
        .lock()
        .map_err(|_| "account state lock poisoned".to_string())?;
    Ok(guard.clone())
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
            save_platform_account,
            list_platform_accounts,
            list_identities,
        ])
        .run(tauri::generate_context!())
        .expect("не удалось запустить нативное окно Allgram");
}
