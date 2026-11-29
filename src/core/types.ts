export type Platform = 'telegram' | 'discord' | 'vk' | 'whatsapp';

export type ProxyProtocol = 'direct' | 'socks5' | 'http' | 'mtproto';

export type ProxyCheckStatus = 'idle' | 'ok' | 'error';

export interface PlatformProxyConfig {
  platform: Platform;
  enabled: boolean;
  protocol: ProxyProtocol;
  host: string;
  port: number;
  username: string;
  password: string;
  mtprotoSecret?: string;
  remoteDns: boolean;
  lastCheckedAt: string | null;
  lastStatus: ProxyCheckStatus;
  lastLatencyMs: number | null;
  lastError: string | null;
}

export interface PlatformAccountLink {
  id: string;
  platform: Platform;
  handle: string;
  externalChatId: string;
  displayNameOnPlatform: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  platform: Platform;
  sender: 'me' | 'contact';
  senderLabel: string;
  text: string;
  timestamp: string; // ISO string
  deliveryRoute: string;
}

export interface Identity {
  id: string;
  name: string;
  roleOrNote: string;
  avatarUrl?: string;
  initials: string;
  channels: PlatformAccountLink[];
  unreadCount: number;
  pinned?: boolean;
}

export interface CliLine {
  id: string;
  kind: 'command' | 'output' | 'error' | 'success';
  text: string;
  timestamp: string;
}

export interface AppState {
  identities: Identity[];
  messages: ChatMessage[];
  proxies: Record<Platform, PlatformProxyConfig>;
  selectedIdentityId: string;
}

export type WorkspaceSection = 'inbox' | 'proxies' | 'cli' | 'docs';

export const ALL_PLATFORMS: Platform[] = ['telegram', 'discord', 'vk', 'whatsapp'];

export const PLATFORM_META: Record<
  Platform,
  {
    label: string;
    short: string;
    color: string;
    supportedProtocols: ProxyProtocol[];
    defaultTransport: string;
    rustCrate: string;
  }
> = {
  telegram: {
    label: 'Telegram',
    short: 'TG',
    color: '#0284C7',
    supportedProtocols: ['direct', 'socks5', 'http', 'mtproto'],
    defaultTransport: 'MTProto / TCP',
    rustCrate: 'grammers-client',
  },
  discord: {
    label: 'Discord',
    short: 'DC',
    color: '#4F46E5',
    supportedProtocols: ['direct', 'socks5', 'http'],
    defaultTransport: 'Gateway WSS + REST',
    rustCrate: 'twilight-gateway',
  },
  vk: {
    label: 'VK',
    short: 'VK',
    color: '#2563EB',
    supportedProtocols: ['direct', 'socks5', 'http'],
    defaultTransport: 'Long Poll HTTPS',
    rustCrate: 'reqwest + vk-api',
  },
  whatsapp: {
    label: 'WhatsApp',
    short: 'WA',
    color: '#15803D',
    supportedProtocols: ['direct', 'socks5', 'http'],
    defaultTransport: 'Noise / WebSocket',
    rustCrate: 'whatsapp-rust',
  },
};
