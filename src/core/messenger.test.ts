import assert from 'node:assert/strict';
import test from 'node:test';
import { executeCliCommand, tokenizeCli } from './cliEngine';
import {
  addPlatformAccount,
  generateProxyToml,
  getActiveAccount,
  getMessagesForIdentity,
  mergeIdentities,
  removePlatformAccount,
  selectPlatformAccount,
  sendMessageToIdentity,
  unlinkChannelFromIdentity,
  updatePlatformPreferences,
  validateProxyConfig,
} from './messengerLogic';
import { createInitialState } from './seedData';

test('mergeIdentities merges channels and orders unified message timeline chronologically', () => {
  const initial = createInitialState();
  const res = mergeIdentities(initial, ['id-dmitry-vk', 'id-dmitry-wa'], 'Дмитрий Орлов');

  assert.equal(res.error, undefined);
  assert.ok(res.mergedIdentity);
  assert.equal(res.mergedIdentity.channels.length, 2);
  assert.equal(res.nextState.identities.length, initial.identities.length - 1);

  const feed = getMessagesForIdentity(res.nextState, res.mergedIdentity.id, 'all');
  assert.equal(feed.length, 2);
  assert.equal(feed[0].platform, 'vk');
  assert.equal(feed[1].platform, 'whatsapp');
  assert.ok(new Date(feed[0].timestamp).getTime() < new Date(feed[1].timestamp).getTime());
});

test('unlinkChannelFromIdentity separates a platform channel without losing messages', () => {
  const initial = createInitialState();
  const res = unlinkChannelFromIdentity(initial, 'id-alexey', 'ch-alexey-vk');

  assert.equal(res.error, undefined);
  assert.ok(res.detachedIdentity);
  const alexey = res.nextState.identities.find((i) => i.id === 'id-alexey');
  assert.equal(alexey?.channels.length, 2);
  assert.equal(res.detachedIdentity.channels.length, 1);

  const vkFeed = getMessagesForIdentity(res.nextState, res.detachedIdentity.id, 'all');
  assert.equal(vkFeed.length, 1);
  assert.equal(vkFeed[0].platform, 'vk');
});

test('validateProxyConfig rejects invalid ports/hosts and accepts valid per-platform configs', () => {
  const initial = createInitialState();

  const badPort = validateProxyConfig({
    ...initial.proxies.discord,
    enabled: true,
    protocol: 'socks5',
    host: '127.0.0.1',
    port: 70000,
  });
  assert.equal(badPort.valid, false);
  assert.ok(badPort.errors.port);

  const badHost = validateProxyConfig({
    ...initial.proxies.whatsapp,
    enabled: true,
    protocol: 'http',
    host: '   ',
    port: 8080,
  });
  assert.equal(badHost.valid, false);
  assert.ok(badHost.errors.host);

  const badMtproto = validateProxyConfig({
    ...initial.proxies.telegram,
    enabled: true,
    protocol: 'mtproto',
    host: 'proxy.example.com',
    port: 443,
    mtprotoSecret: 'not-hex!',
  });
  assert.equal(badMtproto.valid, false);
  assert.ok(badMtproto.errors.mtprotoSecret);

  const goodDirect = validateProxyConfig({
    ...initial.proxies.vk,
    enabled: false,
    protocol: 'direct',
    host: '',
    port: 0,
  });
  assert.equal(goodDirect.valid, true);
});

test('generateProxyToml serializes all 4 platforms cleanly', () => {
  const initial = createInitialState();
  const toml = generateProxyToml(initial.proxies);

  assert.match(toml, /\[proxies\.telegram\]/);
  assert.match(toml, /\[proxies\.discord\]/);
  assert.match(toml, /\[proxies\.vk\]/);
  assert.match(toml, /\[proxies\.whatsapp\]/);
  assert.match(toml, /protocol = "mtproto"/);
  assert.match(toml, /port = 10808/);
});

test('CLI engine executes send, proxy set, and identities merge end-to-end', () => {
  const initial = createInitialState();
  assert.deepEqual(tokenizeCli('send --to="Алексей Волков" --text="Привет мир"'), [
    'send',
    '--to=Алексей Волков',
    '--text=Привет мир',
  ]);

  const proxyRes = executeCliCommand(initial, 'proxy set discord socks5 10.0.0.5:1080');
  assert.equal(proxyRes.kind, 'success');
  assert.equal(proxyRes.nextState.proxies.discord.host, '10.0.0.5');
  assert.equal(proxyRes.nextState.proxies.discord.port, 1080);

  const sendRes = executeCliCommand(
    proxyRes.nextState,
    'send --platform=discord --to="Алексей Волков" --text="Проверка CLI маршрута"'
  );
  assert.equal(sendRes.kind, 'success');
  const feed = getMessagesForIdentity(sendRes.nextState, 'id-alexey', 'discord');
  assert.equal(feed[feed.length - 1].text, 'Проверка CLI маршрута');
  assert.equal(feed[feed.length - 1].deliveryRoute, 'socks5://allgram_dc@10.0.0.5:1080');

  const mergeRes = executeCliCommand(
    sendRes.nextState,
    'identities merge "Дмитрий Орлов" id-dmitry-vk id-dmitry-wa'
  );
  assert.equal(mergeRes.kind, 'success');
  assert.ok(mergeRes.nextState.identities.some((i) => i.name === 'Дмитрий Орлов'));
});

test('sendMessageToIdentity prevents empty messages and unlinked platform sends', () => {
  const initial = createInitialState();
  const emptyRes = sendMessageToIdentity(initial, 'id-alexey', 'telegram', '   ');
  assert.ok(emptyRes.error);

  const unlinkedRes = sendMessageToIdentity(initial, 'id-alexey', 'whatsapp', 'Hello');
  assert.ok(unlinkedRes.error);
});

test('addPlatformAccount supports minimal phone-only and QR login without manual API keys', () => {
  const initial = createInitialState();
  const invalid = addPlatformAccount(initial, {
    platform: 'telegram',
    mode: 'standard',
    identifier: '123',
    secretOrCode: '',
  });
  assert.ok(invalid.error);

  const validTg = addPlatformAccount(initial, {
    platform: 'telegram',
    mode: 'standard',
    identifier: '+7 999 123-45-67',
    secretOrCode: '48291',
  });
  assert.equal(validTg.error, undefined);
  assert.equal(getActiveAccount(validTg.nextState, 'telegram')?.identifier, '+7 999 123-45-67');

  const validWa = addPlatformAccount(validTg.nextState, {
    platform: 'whatsapp',
    mode: 'standard',
    identifier: '+7 916 555-00-11',
  });
  assert.equal(validWa.error, undefined);
  assert.equal(getActiveAccount(validWa.nextState, 'whatsapp')?.identifier, '+7 916 555-00-11');

  const validQr = addPlatformAccount(validWa.nextState, {
    platform: 'discord',
    mode: 'qr',
  });
  assert.equal(validQr.error, undefined);
  assert.match(getActiveAccount(validQr.nextState, 'discord')?.displayName ?? '', /QR/);
});

test('selectPlatformAccount and removePlatformAccount manage multi-account state cleanly', () => {
  const initial = createInitialState();
  const switched = selectPlatformAccount(initial, 'telegram', 'acc-tg-work');
  assert.equal(getActiveAccount(switched, 'telegram')?.id, 'acc-tg-work');

  const afterRemove = removePlatformAccount(switched, 'telegram', 'acc-tg-work');
  assert.equal(getActiveAccount(afterRemove, 'telegram')?.id, 'acc-tg-main');
  assert.equal(afterRemove.accounts.telegram.length, 1);
});

test('updatePlatformPreferences updates only target platform settings', () => {
  const initial = createInitialState();
  const next = updatePlatformPreferences(initial, 'discord', {
    notificationsEnabled: false,
    mediaAutoDownload: 'manual',
    syncIntervalSec: 30,
  });
  assert.equal(next.preferences.discord.notificationsEnabled, false);
  assert.equal(next.preferences.discord.mediaAutoDownload, 'manual');
  assert.equal(next.preferences.discord.syncIntervalSec, 30);
  assert.equal(next.preferences.telegram.notificationsEnabled, true);
});

