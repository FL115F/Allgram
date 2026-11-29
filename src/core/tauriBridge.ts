import { Platform, PlatformAccount, PlatformProxyConfig } from './types';

interface TauriInternals {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

export interface NativeRuntimeInfo {
  app_name: string;
  os: string;
  arch: string;
  native_window: boolean;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && typeof window.__TAURI_INTERNALS__?.invoke === 'function';
}

export async function fetchNativeRuntimeInfo(): Promise<NativeRuntimeInfo | null> {
  if (!isTauriDesktop()) return null;
  try {
    return await window.__TAURI_INTERNALS__!.invoke<NativeRuntimeInfo>('get_runtime_info');
  } catch {
    return null;
  }
}

export async function syncProxyToNativeCore(
  platform: Platform,
  cfg: PlatformProxyConfig
): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await window.__TAURI_INTERNALS__!.invoke<string>('update_platform_proxy', {
      platform,
      cfg: {
        enabled: cfg.enabled,
        protocol: cfg.protocol,
        host: cfg.host || null,
        port: cfg.port > 0 ? cfg.port : null,
        username: cfg.username || null,
        password: cfg.password || null,
        mtproto_secret: cfg.mtprotoSecret || null,
        remote_dns: cfg.remoteDns,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncAccountToNativeCore(account: PlatformAccount): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await window.__TAURI_INTERNALS__!.invoke<void>('save_platform_account', {
      session: {
        account_id: account.id,
        platform: account.platform,
        display_name: account.displayName,
        identifier: account.identifier,
        auth_method: account.authMethod,
        is_active: account.isActive,
      },
    });
    return true;
  } catch {
    return false;
  }
}
