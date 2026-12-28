// Isolated OAuth + EventSub test. All Twitch traffic stays in the browser mock.
import assert from 'node:assert/strict';
import { browse, launch, log, shot } from './browser.mjs';
const client = 'upriftmockapplication';
const token = 'synthetic-for-playwright';
const make = (type, payload) => JSON.stringify({ metadata: { message_type: type }, payload });
await browse(async (browser, base) => {
  const context = await browser.newContext({
    viewport: { width: 1130, height: 775 },
    serviceWorkers: 'block',
    proxy: { server: 'http://127.0.0.1:1', bypass: '127.0.0.1,localhost' },
  });
  const errors = [];
  const endpoints = [];
  const connections = [];
  const owner = '771';
  let grant = true;
  let subscriptions = 0;
  let defer = false;
  let pending;
  const callback = base + 'twitch.html';
  const response = { headers: { 'access-control-allow-origin': '*' } };
  await context.route('https://*.twitch.tv/**', async route => {
    const request = route.request(),
      u = new URL(request.url());
    endpoints.push(u.pathname);
    if (u.pathname === '/oauth2/authorize') {
      const state = u.searchParams.get('state');
      assert.equal(u.searchParams.get('scope'), 'user:read:chat');
      assert.equal(u.searchParams.get('client_id'), client);
      assert.equal(u.searchParams.get('redirect_uri'), callback);
      assert.equal(u.searchParams.get('response_type'), 'token');
      assert.match(state, /^[a-f0-9-]{36}$/);
      const reply = new URL(callback);
      reply.hash = new URLSearchParams(
        grant ? { state, access_token: token } : { state, error: 'access_denied' },
      ).toString();
      return route.fulfill({
        contentType: 'text/html',
        body: '<script>location.replace(' + JSON.stringify(reply.href) + ')</script>',
      });
    }
    if (u.pathname === '/oauth2/validate') {
      assert.equal(request.headers().authorization, 'OAuth ' + token);
      assert.equal(request.method(), 'GET');
      if (defer)
        return new Promise(resolve => {
          pending = async () => {
            await route.fulfill({ ...response, status: 200, json: { scopes: [] } });
            resolve();
          };
        });
      return route.fulfill({
        ...response,
        json: { client_id: client, user_id: owner, scopes: ['user:read:chat'] },
      });
    }
    if (u.pathname === '/helix/eventsub/subscriptions') {
      const cmd = request.postDataJSON();
      assert.equal(request.headers().authorization, 'Bearer ' + token);
      assert.equal(request.headers()['client-id'], client);
      assert.equal(request.method(), 'POST');
      assert.deepEqual(cmd, {
        type: 'channel.chat.message',
        version: '1',
        condition: { broadcaster_user_id: owner, user_id: owner },
        transport: { method: 'websocket', session_id: 'session-' + connections.length },
      });
      subscriptions++;
      return route.fulfill({ ...response, status: 202, json: { data: [] } });
    }
    errors.push('Unexpected Twitch request ' + u.pathname);
    return route.abort();
  });
  await context.routeWebSocket(/^wss:\/\//, ws => {
    assert.equal(new URL(ws.url()).hostname, 'eventsub.wss.twitch.tv');
    const client = { ws, closed: false };
    connections.push(client);
    ws.onClose(() => (client.closed = true));
    ws.onMessage(() => errors.push('A message was sent to chat'));
    ws.send(
      make('session_welcome', {
        session: { id: 'session-' + connections.length, keepalive_timeout_seconds: 10 },
      }),
    );
  });
  const page = await context.newPage();
  log(page, errors);
  const button = id => page.locator('[data-act="' + id + '"]:visible').first();
  const click = id => button(id).click();
  const show = name => page.locator('#overlay[data-screen="' + name + '"]').waitFor({ state: 'attached' });
  const open = async () => {
    await page.keyboard.press('Escape');
    await show('pause');
    await click('stream');
    await show('stream');
  };
  const status = value =>
    page.waitForFunction(
      value => Array.from(document.querySelectorAll('#overlay small')).some(s => s.textContent === value),
      value,
    );
  const connect = async () => {
    await page.fill('#client-id', client);
    const popup = context.waitForEvent('page');
    await click('link-twitch');
    const opened = await popup;
    if (!opened.isClosed()) await opened.waitForEvent('close');
    await page.bringToFront();
  };
  const message = (who, text, broadcaster = owner) =>
    connections.at(-1).ws.send(
      make('notification', {
        subscription: { type: 'channel.chat.message' },
        event: { broadcaster_user_id: broadcaster, chatter_user_id: who, message: { text } },
      }),
    );
  await page.clock.install();
  await launch(page, base + 'play/?mode=yard&q=0', 'play');
  await open();
  await status('Offline');
  assert.equal(await page.locator('#overlay [readonly]').inputValue(), callback);
  assert.ok(await button('vote').isDisabled());
  assert.equal(endpoints.length + connections.length, 0);
  grant = false;
  await connect();
  await status('Offline');
  assert.deepEqual(endpoints, ['/oauth2/authorize']);
  grant = true;
  await connect();
  await status('Chat connected');
  assert.ok(await button('vote').isEnabled());
  await click('vote');
  await show('play');
  const ticker = page.locator('#aside');
  message('viewer-1', '!sun');
  message('viewer-1', '!DUSK');
  message('viewer-2', '!rain');
  message('viewer-3', '!sun', 'elsewhere');
  await page.waitForFunction(() => document.querySelector('#aside').textContent.includes('!dusk 1'));
  assert.match(await ticker.textContent(), /!sun 0.*!dusk 1.*!ribbon 0/);
  assert.equal(connections.length, 1);
  connections[0].ws.send(
    make('session_reconnect', { session: { reconnect_url: 'wss://eventsub.wss.twitch.tv/ws?rebind=1' } }),
  );
  await page.waitForTimeout(260);
  assert.equal(connections.length, 2);
  assert.equal(subscriptions, 1);
  assert.equal(connections[0].closed, true);
  message('viewer-2', '!dusk');
  await page.waitForFunction(() => document.querySelector('#aside').textContent.includes('!dusk 2'));
  await shot(page, 'stream-vote');
  for (const dt of [10000, 10000, 11000]) {
    connections.at(-1).ws.send(make('session_keepalive', {}));
    await page.waitForTimeout(70);
    await page.clock.fastForward(dt);
  }
  await page.waitForFunction(() => document.querySelector('#aside').textContent.includes('Chat chose dusk'));
  await shot(page, 'stream-result');
  await open();
  await click('disconnect');
  await status('Offline');
  assert.equal(await button('stop-vote').count(), 0);
  await page.keyboard.press('Escape');
  await show('pause');
  await click('back');
  await show('play');
  await ticker.waitFor({ state: 'hidden' });
  assert.ok(
    !(await page.evaluate(
      token => [localStorage, sessionStorage].some(site => JSON.stringify(site).includes(token)),
      token,
    )),
  );
  console.log(
    'Explicit opt-in, declined grant, read-only subscription, reconnect, ballots, winner and disconnect passed.',
  );
  await launch(page, base + 'play/?mode=speed&q=0', 'play');
  await open();
  await connect();
  await status('Chat connected');
  assert.ok(await button('vote').isDisabled());
  connections.at(-1).ws.send(make('revocation', {}));
  await status('Access revoked');
  defer = true;
  await connect();
  for (let i = 0; !pending && i < 30; i++) await page.waitForTimeout(50);
  assert.ok(pending);
  await click('disconnect');
  await status('Offline');
  defer = false;
  await connect();
  await status('Chat connected');
  await pending();
  await page.waitForTimeout(180);
  assert.equal(await button('disconnect').count(), 1, 'Late validation response closed a newer connection');
  await click('disconnect');
  await status('Offline');
  console.log('Ranked restrictions, access revocation and cancellation isolation passed.');
  assert.deepEqual(errors, []);
});
