import assert from 'node:assert/strict';
import { browse, log, launch, shot } from './browser.mjs';
import { compact, unpack } from '../editor/route.ts';
import { challenge } from '../game/modes/featured.ts';
import { scoreDraft, routeDraft, parseIssues, github } from '../game/progression/exchange.ts';
import { rules } from '../game/modes/catalog.ts';
const options = rules({ mode: 'yard' });
const post = (draft, number) => {
  const u = new URL(draft.url);
  return {
    state: 'open',
    user: { login: 'parapet-runner' },
    title: u.searchParams.get('title'),
    body: u.searchParams.get('body') || draft.copy,
    number,
  };
};
const score = { options, runner: 'Iri', altitude: 14, seconds: 23.46, falls: 0, score: 600 };
const design = challenge('turntable');
design.title = 'Delivery <img src=x> & "Gulls"';
const code = await compact(design);
const items = [
  post(scoreDraft(score), 2),
  post(routeDraft(design.title, code), 3),
  post(routeDraft('Broken', 'oops'.repeat(10)), 4),
];
await browse(async (browser, base) => {
  const page = await browser.newPage({ viewport: { width: 1230, height: 900 }, reducedMotion: 'reduce' });
  const errors = log(page);
  let reads = 0;
  await page.route('https://api.github.com/**', route => {
    assert.equal(route.request().method(), 'GET');
    assert.match(route.request().url(), /\/repos\/nearbycoder\/uprift\/issues\?/);
    assert.equal(route.request().headers().cookie, undefined);
    reads++;
    return route.fulfill({ json: items, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(base + '#community');
  await page.locator('#guide').waitFor();
  assert.equal(reads, 0);
  await page.selectOption('#category', 'endless');
  await page.fill('#tower-seed', '420');
  await page.keyboard.press('Tab');
  assert.match(await page.locator('#entries a').getAttribute('href'), /seed=420$/);
  await page.selectOption('#category', 'iron');
  await page.fill('#limit', '42');
  await page.keyboard.press('Tab');
  assert.match(await page.locator('#entries a').getAttribute('href'), /threshold=42$/);
  await page.selectOption('#category', 'yard');
  await page.selectOption('#level', 'Adventure');
  await page.click('#public-ranks');
  await page.waitForSelector('#entries table');
  assert.equal(reads, 1);
  assert.match(await page.locator('#entries').innerText(), /23.46/);
  await page.evaluate(() => document.getElementById('community').scrollIntoView());
  await shot(page, 'board');
  await page.click('#fetch-routes');
  await page.waitForSelector('.shared');
  assert.equal(reads, 1);
  assert.equal(await page.locator('.shared bdi').innerText(), design.title);
  assert.equal(await page.locator('#shared-routes img').count(), 0);
  const link = await page.locator('.shared a.text-link').evaluate(a => a.href);
  assert.equal(link, base + 'play/#route=' + code);
  for (const width of [1230, 683, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.getElementById('custom').scrollIntoView());
    await shot(page, 'studio-picks-' + width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  console.log('Opt-in board, seed and drop-limit links, safe route previews and responsive layouts passed.');
  await page.setViewportSize({ width: 1200, height: 800 });
  await launch(page, link, 'play');
  const click = id =>
    page
      .locator('[data-act="' + id + '"]:visible')
      .first()
      .click();
  await page.keyboard.press('Escape');
  await click('edit');
  await page.locator('[data-ed="title"]').waitFor();
  assert.equal(await page.inputValue('[data-ed=title]'), design.title);
  await click('ed/publish');
  const review = page.locator('.share-run a');
  await review.waitFor();
  const draft = new URL(await review.getAttribute('href'));
  assert.equal(draft.origin + draft.pathname, github + '/issues/new');
  assert.deepEqual(
    await unpack(parseIssues([post({ url: draft.href }, 6)]).routes[0].code),
    await unpack(code),
  );
  await shot(page, 'route-draft');
  await page.fill('[data-ed=title]', 'Letters');
  await page.keyboard.press('Tab');
  assert.equal(await review.count(), 0);
  await click('ed/test');
  await page.locator('[data-screen=play]').waitFor({ state: 'attached' });
  console.log('Editor imported a shared challenge, prepared a GitHub draft and invalidated it on edit.');
  if (!process.env.UPRIFT_URL && !process.env.BUILD) {
    await launch(page, base + 'play/?mode=yard&studio', 'play');
    await page.evaluate(async () => {
      const { yardLine } = await import('/game/movement/yard-line.ts');
      const { sim, app } = window.lab;
      const drive = yardLine(sim);
      for (let i = 0; i < 3000 && !app.run.done; i++) app.run.step(drive() || {});
    });
    await page.click('.finish summary');
    const postURL = await page.locator('.finish .share-run a').getAttribute('href');
    const record = parseIssues([post({ url: postURL }, 8)]).records[0].record;
    assert.ok(record.altitude >= 14 && record.seconds > 0);
    await shot(page, 'run-draft');
    console.log('Full Signal Yard run to public draft verified in', record.seconds.toFixed(2), 's.');
  }
  assert.deepEqual(errors, []);
});
