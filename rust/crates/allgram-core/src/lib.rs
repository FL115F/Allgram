use async_trait::async_trait;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Telegram,
    Discord,
    Vk,
    WhatsApp,
}

impl Platform {
    pub const ALL: [Platform; 4] = [
        Platform::Telegram,
        Platform::Discord,
        Platform::Vk,
        Platform::WhatsApp,
    ];
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelLink {
    pub id: Uuid,
    pub platform: Platform,
    pub external_chat_id: String,
    pub handle: String,
    pub display_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedIdentity {
    pub id: Uuid,
    pub display_name: String,
    pub note: Option<String>,
    pub channels: Vec<ChannelLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedMessage {
    pub id: Uuid,
    pub channel_id: Uuid,
    pub platform: Platform,
    pub sender_label: String,
    pub outgoing: bool,
    pub text: String,
    pub sent_at: DateTime<Utc>,
    pub delivery_route: String,
}

#[derive(Debug, Error)]
pub enum MessengerError {
    #[error("некорректная конфигурация прокси: {0}")]
    InvalidProxy(String),
    #[error("канал {0:?} не привязан к личности")]
    ChannelNotFound(Platform),
    #[error("ошибка сети адаптера {platform:?}: {source}")]
    Transport {
        platform: Platform,
        #[source]
        source: Box<dyn std::error::Error + Send + Sync>,
    },
    #[error("внутренняя ошибка хранилища: {0}")]
    Storage(String),
}

#[async_trait]
pub trait MessengerAdapter: Send + Sync {
    fn platform(&self) -> Platform;
    async fn connect(&self) -> Result<(), MessengerError>;
    async fn send_text(&self, external_chat_id: &str, text: &str) -> Result<UnifiedMessage, MessengerError>;
    async fn health_check(&self) -> Result<u64, MessengerError>;
}
