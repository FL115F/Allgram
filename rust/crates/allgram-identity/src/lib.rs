use std::collections::{HashMap, HashSet};

use allgram_core::{ChannelLink, MessengerError, Platform, UnifiedIdentity, UnifiedMessage};
use uuid::Uuid;

/// Хранилище и движок объединения чатов разных мессенджеров в единые личности.
#[derive(Debug, Default)]
pub struct IdentityStore {
    identities: HashMap<Uuid, UnifiedIdentity>,
    messages: Vec<UnifiedMessage>,
}

impl IdentityStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn upsert_identity(&mut self, identity: UnifiedIdentity) {
        self.identities.insert(identity.id, identity);
    }

    pub fn list(&self) -> Vec<&UnifiedIdentity> {
        self.identities.values().collect()
    }

    pub fn push_message(&mut self, msg: UnifiedMessage) {
        self.messages.push(msg);
    }

    /// Возвращает единую хронологическую ленту сообщений личности по всем (или одной) платформам.
    pub fn timeline(&self, identity_id: Uuid, platform: Option<Platform>) -> Vec<&UnifiedMessage> {
        let Some(identity) = self.identities.get(&identity_id) else {
            return Vec::new();
        };

        let allowed_channels: HashSet<Uuid> = identity
            .channels
            .iter()
            .filter(|ch| platform.map(|p| ch.platform == p).unwrap_or(true))
            .map(|ch| ch.id)
            .collect();

        let mut feed: Vec<&UnifiedMessage> = self
            .messages
            .iter()
            .filter(|m| allowed_channels.contains(&m.channel_id))
            .collect();

        feed.sort_by_key(|m| m.sent_at);
        feed
    }

    /// Атомарно объединяет несколько чатов/личностей в одну личность.
    pub fn merge_identities(
        &mut self,
        source_ids: &[Uuid],
        display_name: String,
    ) -> Result<UnifiedIdentity, MessengerError> {
        if source_ids.len() < 2 {
            return Err(MessengerError::Storage(
                "для объединения требуется минимум две записи".into(),
            ));
        }

        let mut combined_channels: Vec<ChannelLink> = Vec::new();
        let mut seen = HashSet::new();

        for id in source_ids {
            let entry = self.identities.remove(id).ok_or_else(|| {
                MessengerError::Storage(format!("личность {id} не найдена"))
            })?;
            for ch in entry.channels {
                if seen.insert(ch.id) {
                    combined_channels.push(ch);
                }
            }
        }

        let merged = UnifiedIdentity {
            id: Uuid::new_v4(),
            display_name,
            note: Some("Объединённая личность".into()),
            channels: combined_channels,
        };
        self.identities.insert(merged.id, merged.clone());
        Ok(merged)
    }

    /// Отвязывает канал конкретной платформы обратно в самостоятельный чат без потери истории.
    pub fn split_channel(
        &mut self,
        identity_id: Uuid,
        channel_id: Uuid,
    ) -> Result<UnifiedIdentity, MessengerError> {
        let identity = self.identities.get_mut(&identity_id).ok_or_else(|| {
            MessengerError::Storage("личность не найдена".into())
        })?;

        if identity.channels.len() <= 1 {
            return Err(MessengerError::Storage(
                "нельзя отвязать единственный канал контакта".into(),
            ));
        }

        let pos = identity
            .channels
            .iter()
            .position(|c| c.id == channel_id)
            .ok_or_else(|| MessengerError::Storage("канал не найден в составе личности".into()))?;

        let detached_channel = identity.channels.remove(pos);
        let detached = UnifiedIdentity {
            id: Uuid::new_v4(),
            display_name: detached_channel.display_name.clone(),
            note: Some(format!("Отдельный чат · {:?}", detached_channel.platform)),
            channels: vec![detached_channel],
        };
        self.identities.insert(detached.id, detached.clone());
        Ok(detached)
    }
}
