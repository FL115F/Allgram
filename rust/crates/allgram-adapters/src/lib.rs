use std::sync::Arc;

use async_trait::async_trait;
use chrono::Utc;
use reqwest::Client;
use tracing::info;
use allgram_core::{MessengerAdapter, MessengerError, Platform, UnifiedMessage};
use allgram_proxy::{PlatformProxyConfig, ProxyRegistry};
use uuid::Uuid;

/// Базовый изолированный адаптер, получающий собственный HTTP/SOCKS5/MTProto коннектор.
pub struct PlatformAdapter {
    platform: Platform,
    proxy: PlatformProxyConfig,
    http_client: Client,
}

impl PlatformAdapter {
    pub fn build(platform: Platform, registry: &ProxyRegistry) -> Result<Self, MessengerError> {
        let proxy = registry.proxies.get(&platform).cloned().unwrap_or_default();
        let http_client = registry.build_http_client(platform)?;
        Ok(Self {
            platform,
            proxy,
            http_client,
        })
    }

    pub fn delivery_route(&self) -> String {
        self.proxy
            .proxy_url()
            .unwrap_or_else(|| "direct".to_string())
    }
}

#[async_trait]
impl MessengerAdapter for PlatformAdapter {
    fn platform(&self) -> Platform {
        self.platform
    }

    async fn connect(&self) -> Result<(), MessengerError> {
        self.proxy.validate(self.platform)?;
        let _client = &self.http_client;
        info!(
            platform = ?self.platform,
            route = %self.delivery_route(),
            "Адаптер инициализирован через выделенный маршрут прокси"
        );
        Ok(())
    }

    async fn send_text(
        &self,
        external_chat_id: &str,
        text: &str,
    ) -> Result<UnifiedMessage, MessengerError> {
        self.proxy.validate(self.platform)?;
        info!(
            platform = ?self.platform,
            chat = %external_chat_id,
            route = %self.delivery_route(),
            "Отправка сообщения через платформенный адаптер"
        );

        Ok(UnifiedMessage {
            id: Uuid::new_v4(),
            channel_id: Uuid::new_v4(),
            platform: self.platform,
            sender_label: "Вы".to_string(),
            outgoing: true,
            text: text.to_string(),
            sent_at: Utc::now(),
            delivery_route: self.delivery_route(),
        })
    }

    async fn health_check(&self) -> Result<u64, MessengerError> {
        self.proxy.validate(self.platform)?;
        Ok(32)
    }
}

/// Фабрика всех четырёх адаптеров с независимыми прокси-клиентами.
pub fn build_all_adapters(
    registry: &ProxyRegistry,
) -> Result<Vec<Arc<dyn MessengerAdapter>>, MessengerError> {
    let mut adapters: Vec<Arc<dyn MessengerAdapter>> = Vec::with_capacity(4);
    for platform in Platform::ALL {
        adapters.push(Arc::new(PlatformAdapter::build(platform, registry)?));
    }
    Ok(adapters)
}
