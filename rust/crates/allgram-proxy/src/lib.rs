use std::collections::HashMap;
use std::time::Duration;

use reqwest::{Client, Proxy};
use serde::{Deserialize, Serialize};
use allgram_core::{MessengerError, Platform};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProxyProtocol {
    Direct,
    Socks5,
    Http,
    Mtproto,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlatformProxyConfig {
    pub enabled: bool,
    pub protocol: ProxyProtocol,
    pub host: Option<String>,
    pub port: Option<u16>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub mtproto_secret: Option<String>,
    #[serde(default = "default_remote_dns")]
    pub remote_dns: bool,
}

fn default_remote_dns() -> bool {
    true
}

impl Default for PlatformProxyConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            protocol: ProxyProtocol::Direct,
            host: None,
            port: None,
            username: None,
            password: None,
            mtproto_secret: None,
            remote_dns: true,
        }
    }
}

impl PlatformProxyConfig {
    pub fn validate(&self, platform: Platform) -> Result<(), MessengerError> {
        if self.protocol == ProxyProtocol::Mtproto && platform != Platform::Telegram {
            return Err(MessengerError::InvalidProxy(
                "MTProto поддерживается только для Telegram".into(),
            ));
        }

        if !self.enabled || self.protocol == ProxyProtocol::Direct {
            return Ok(());
        }

        let host = self.host.as_deref().unwrap_or("").trim();
        if host.is_empty() || host.contains(char::is_whitespace) {
            return Err(MessengerError::InvalidProxy("укажите корректный хост прокси".into()));
        }

        match self.port {
            Some(p) if p > 0 => {}
            _ => return Err(MessengerError::InvalidProxy("порт должен быть в диапазоне 1..=65535".into())),
        }

        if self.protocol == ProxyProtocol::Mtproto {
            let secret = self.mtproto_secret.as_deref().unwrap_or("");
            if secret.len() < 16 || !secret.chars().all(|c| c.is_ascii_hexdigit()) {
                return Err(MessengerError::InvalidProxy(
                    "MTProto secret должен содержать минимум 16 hex-символов".into(),
                ));
            }
        }

        Ok(())
    }

    pub fn proxy_url(&self) -> Option<String> {
        if !self.enabled || self.protocol == ProxyProtocol::Direct {
            return None;
        }
        let scheme = match self.protocol {
            ProxyProtocol::Socks5 => {
                if self.remote_dns {
                    "socks5h"
                } else {
                    "socks5"
                }
            }
            ProxyProtocol::Http => "http",
            ProxyProtocol::Mtproto => "mtproto",
            ProxyProtocol::Direct => return None,
        };
        let host = self.host.as_deref()?.trim();
        let port = self.port?;
        Some(format!("{scheme}://{host}:{port}"))
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ProxyRegistry {
    pub proxies: HashMap<Platform, PlatformProxyConfig>,
}

impl ProxyRegistry {
    pub fn from_toml(src: &str) -> Result<Self, MessengerError> {
        toml::from_str(src).map_err(|e| MessengerError::InvalidProxy(e.to_string()))
    }

    pub fn to_toml(&self) -> Result<String, MessengerError> {
        toml::to_string_pretty(self).map_err(|e| MessengerError::InvalidProxy(e.to_string()))
    }

    /// Создаёт полностью изолированный HTTP-клиент для конкретной платформы.
    /// Системные переменные HTTP_PROXY/ALL_PROXY отключаются, чтобы исключить утечки между мессенджерами.
    pub fn build_http_client(&self, platform: Platform) -> Result<Client, MessengerError> {
        let cfg = self.proxies.get(&platform).cloned().unwrap_or_default();
        cfg.validate(platform)?;

        let mut builder = Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(20))
            .pool_idle_timeout(Duration::from_secs(60));

        if cfg.enabled && matches!(cfg.protocol, ProxyProtocol::Socks5 | ProxyProtocol::Http) {
            if let Some(url) = cfg.proxy_url() {
                let mut proxy = Proxy::all(&url)
                    .map_err(|e| MessengerError::InvalidProxy(e.to_string()))?;
                if let (Some(u), Some(p)) = (cfg.username.as_deref(), cfg.password.as_deref()) {
                    if !u.is_empty() {
                        proxy = proxy.basic_auth(u, p);
                    }
                }
                builder = builder.proxy(proxy);
            }
        }

        builder
            .build()
            .map_err(|e| MessengerError::InvalidProxy(e.to_string()))
    }
}
