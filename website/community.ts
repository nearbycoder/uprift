import { dailySeed, CAMPAIGN_SEED } from '../worlds/atlas.ts';
import { el, esc, icon, time, two } from '../game/ui/dom.ts';
import { board, readProfile, type RecordRow } from '../game/progression/profile.ts';
import {
  ranked,
  getIssues,
  rankings,
  type CommunityRoute,
  type CommunityRun,
} from '../game/progression/exchange.ts';
import { modes, difficulties, rules, bracket, type Mode, type Difficulty } from '../game/modes/catalog.ts';
import { featured } from '../game/modes/featured.ts';
import { play, repo, photo } from './globals.ts';

const issue = (number: number, owner: string) =>
  '<a href="' +
  repo +
  '/issues/' +
  number +
  '" target="_blank" rel="noopener noreferrer">@' +
  esc(owner) +
  '</a>';
function raceTime(r: RecordRow) {
  return r.options.mode === 'style'
    ? String(r.score)
    : r.options.mode === 'endless'
      ? r.altitude + ' m'
      : time(r.seconds);
}
function header(date: Date) {
  el('#day').textContent = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  el('#seed').textContent = 'Seed ' + dailySeed(date) + ' · 92 m · Merciless';
}

export function community() {
  const tables = el('#boards');
  tables.innerHTML =
    '<div class="ranking-switch"><button type="button" id="local-ranks" aria-pressed="true">On this device</button><button type="button" id="public-ranks" aria-pressed="false">Community</button></div>' +
    '<div class="filters">' +
    '<label><span class="mono">Mode</span><select id="category">' +
    modes
      .filter(([id]) => ranked.includes(id))
      .map(([id, name]) => '<option value="' + id + '">' + esc(name) + '</option>')
      .join('') +
    '</select></label>' +
    '<label><span class="mono">Difficulty</span><select id="level">' +
    difficulties.map(name => '<option>' + name + '</option>').join('') +
    '</select></label>' +
    '<label><span class="mono">Assistance</span><select id="guide"><option value="1">Guided</option><option value="0">Manual</option></select></label>' +
    '<label hidden><span class="mono">Seed</span><input type="number" min="0" max="4294967295" value="' +
    CAMPAIGN_SEED +
    '" id="tower-seed"></label>' +
    '<label hidden><span class="mono">Drop limit (m)</span><input type="number" min="4" max="100" value="12" id="limit"></label></div>' +
    '<div id="entries" aria-live="polite"></div><div id="page-buttons"></div>';
  el('#custom').innerHTML =
    '<h3>Community challenges</h3><p>Run a studio pick or take it apart in the editor. Make it yours, test the landings and share a link with your friends.</p>' +
    '<div class="picks">' +
    featured
      .map(
        f =>
          '<a href="' +
          play +
          '?challenge=' +
          f.id +
          '"><div><img loading="lazy" src="' +
          photo(f.id) +
          '" alt="" width="1176" height="662"></div><span class="mono">' +
          esc(f.skill) +
          '</span><h4>' +
          esc(f.title) +
          ' ' +
          icon('ArrowUpRight', 24) +
          '</h4><p>' +
          esc(f.text) +
          '</p></a>',
      )
      .join('') +
    '</div>' +
    '<div class="demo-link"><a class="ticket ink" href="' +
    play +
    '?mode=creator">Create a route ' +
    icon('ArrowUpRight') +
    '</a><button id="fetch-routes" class="text-link">Browse player routes ' +
    icon('ArrowDown') +
    '</button></div>' +
    '<div id="shared-routes" aria-live="polite"></div>';
  const category = el<HTMLSelectElement>('#category'),
    level = el<HTMLSelectElement>('#level'),
    guide = el<HTMLSelectElement>('#guide');
  const tower = el<HTMLInputElement>('#tower-seed'),
    limit = el<HTMLInputElement>('#limit');
  const local = el('#local-ranks'),
    remote = el('#public-ranks');
  const browse = el<HTMLButtonElement>('#fetch-routes'),
    shared = el('#shared-routes');
  let viewing = false,
    page = 0,
    more = true,
    loading = false,
    failed = false,
    shown = 0,
    expanded = false;
  const runs = new Map<number, CommunityRun>(),
    routes = new Map<number, CommunityRoute>();
  const processed = new Set<number>();
  const index = new Map<number, string>();
  const message = () =>
    loading
      ? 'Loading public posts from GitHub…'
      : failed
        ? 'Couldn’t load GitHub posts. Your local records are still here.'
        : '';
  function moreButton() {
    if (loading || !more) return '';
    return (
      '<button class="text-link" data-next>' +
      (failed ? 'Retry GitHub' : page ? 'Load older posts' : 'Load from GitHub') +
      icon('ArrowDown') +
      '</button>'
    );
  }
  function list() {
    const date = new Date();
    header(date);
    const mode = category.value as Mode,
      difficulty = level.value as Difficulty;
    const options = rules(
      {
        mode,
        difficulty,
        assist: guide.value === '1',
        seed: tower.valueAsNumber,
        threshold: limit.valueAsNumber,
      },
      date,
    );
    level.value = options.difficulty;
    guide.value = String(+options.assist);
    limit.parentElement!.hidden = mode !== 'iron';
    tower.parentElement!.hidden = mode !== 'endless';
    if (mode === 'endless') tower.value = String(options.seed);
    if (mode === 'iron') limit.value = String(options.threshold);
    level.disabled = ['daily', 'speed', 'iron'].includes(mode);
    guide.disabled = ['daily', 'speed'].includes(mode);
    local.setAttribute('aria-pressed', String(!viewing));
    remote.setAttribute('aria-pressed', String(viewing));
    const metric = mode === 'style' ? 'Points' : mode === 'endless' ? 'Height' : 'Time';
    const link =
      play +
      '?mode=' +
      mode +
      '&amp;difficulty=' +
      level.value +
      '&amp;assist=' +
      guide.value +
      (mode === 'endless'
        ? '&amp;seed=' + options.seed
        : mode === 'iron'
          ? '&amp;threshold=' + options.threshold
          : '');
    const top = viewing ? rankings([...runs.values()], bracket(options)).slice(0, 10) : [];
    const records = viewing ? top.map(item => item.record) : board(readProfile(), options).slice(0, 5);
    const notice = viewing
      ? '<p class="notice">Self-reported on GitHub. Each runner’s best result from ' +
        (more ? 'the posts loaded so far.' : 'all loaded posts.') +
        '</p>'
      : '';
    const empty = viewing
      ? 'No shared runs in this category yet. Finish an uninterrupted run to share your time.'
      : 'Finish a run to set the first record for this category.';
    el('#entries').innerHTML =
      notice +
      (records.length
        ? '<table><thead><tr><th>#</th><th>' +
          (viewing ? 'Runner' : 'Courier') +
          '</th><th>Falls</th><th>' +
          metric +
          '</th></tr></thead><tbody>' +
          records
            .map(
              (r, i) =>
                '<tr><td>' +
                two(i + 1) +
                '</td><td>' +
                (viewing ? issue(top[i].number, top[i].owner) : esc(r.runner)) +
                '</td><td>' +
                esc(r.falls) +
                '</td><td>' +
                esc(raceTime(r)) +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table>'
        : viewing && message()
          ? ''
          : '<p>' + empty + '</p>') +
      (viewing && message() ? '<p>' + message() + '</p>' : '') +
      '<a class="text-link" href="' +
      link +
      '">Start this run ' +
      icon('ArrowUpRight') +
      '</a>';
    el('#page-buttons').innerHTML = viewing ? moreButton() : '';
  }
  function showRoutes() {
    if (!expanded) return;
    shared.innerHTML =
      '<p>Challenges from <a href="' +
      repo +
      '/issues" target="_blank" rel="noopener noreferrer">public GitHub posts</a>. Routes are player-made and may have impossible jumps.</p>' +
      [...index.values()].join('') +
      (message() ? '<p>' + message() + '</p>' : index.size ? '' : '<p>No shared routes loaded yet.</p>') +
      (routes.size > processed.size
        ? '<button class="text-link" id="more-routes">Show more routes ' + icon('ArrowDown') + '</button>'
        : moreButton());
  }
  async function previewRoutes() {
    if (!expanded) return;
    const batch = [...routes.values()].filter(r => !processed.has(r.number)).slice(0, 6);
    if (!batch.length) {
      showRoutes();
      return;
    }
    const { unpack } = await import('../editor/route.ts');
    for (const { number, code, owner } of batch) {
      if (processed.has(number)) continue;
      processed.add(number);
      try {
        const route = await unpack(code);
        index.set(
          number,
          '<div class="shared"><span><bdi>' +
            esc(route.title || 'Untitled') +
            '</bdi> ' +
            issue(number, owner) +
            '</span><span class="mono">' +
            route.items.length +
            ' pieces</span><a class="text-link" href="' +
            play +
            '#route=' +
            code +
            '">Play ' +
            icon('ArrowUpRight') +
            '</a></div>',
        );
      } catch {
        /* Ignore malformed or unsupported challenge files. */
      }
    }
    shown = processed.size;
    showRoutes();
  }
  async function load() {
    if (loading || !more) return;
    failed = false;
    loading = true;
    list();
    showRoutes();
    try {
      const { entries, more: older } = await getIssues(page + 1);
      page++;
      for (const record of entries.records) runs.set(record.number, record);
      for (const route of entries.routes) routes.set(route.number, route);
      more = older;
    } catch {
      failed = true;
    } finally {
      loading = false;
      list();
      await previewRoutes();
    }
  }
  local.onclick = () => {
    viewing = false;
    list();
  };
  remote.onclick = () => {
    viewing = true;
    list();
    if (page === 0) void load();
  };
  browse.onclick = () => {
    expanded = !expanded;
    browse.setAttribute('aria-expanded', String(expanded));
    browse.innerHTML = expanded
      ? 'Hide player routes ' + icon('ArrowDown')
      : 'Browse player routes ' + icon('ArrowDown');
    shared.hidden = !expanded;
    if (!expanded) return;
    if (!page) void load();
    else if (!shown) void previewRoutes();
    else showRoutes();
  };
  browse.setAttribute('aria-expanded', 'false');
  browse.setAttribute('aria-controls', 'shared-routes');
  el('#community').addEventListener('click', event => {
    const node = event.target as Element;
    if (node.closest('[data-next]')) void load();
    if (node.closest('#more-routes')) void previewRoutes();
  });
  tables.onchange = list;
  window.addEventListener('storage', list);
  window.addEventListener('pageshow', list);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) list();
  });
  function midnight() {
    list();
    window.setTimeout(midnight, 86400000 - (Date.now() % 86400000) + 100);
  }
  midnight();
}
