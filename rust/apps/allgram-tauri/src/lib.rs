use std::sync::Mutex;

use allgram_core::{Platform, UnifiedIdentity};
use allgram_identity::IdentityStore;
use allgram_proxy::{PlatformProxyConfig, ProxyRegistry};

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

impl AppRuntime {
    pub fn update_platform_proxy(
        &self,
        platform: Platform,
        cfg: PlatformProxyConfig,
    ) -> Result<String, String> {
        cfg.validate(platform).map_err(|e| e.to_string())?;
        let mut guard = self.proxies.lock().map_err(|_| "lock poisoned".to_string())?;
        guard.proxies.insert(platform, cfg);
        guard.to_toml().map_err(|e| e.to_string())
    }

    pub fn list_identities(&self) -> Result<Vec<UnifiedIdentity>, String> {
        let guard = self
            .identities
            .lock()
            .map_err(|_| "lock poisoned".to_string())?;
        Ok(guard.list().into_iter().cloned().collect())
    }
}
