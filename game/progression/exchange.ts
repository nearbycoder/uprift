import { bracket, difficulties, rules, modeName, validMode, type Mode } from '../modes/catalog.ts';
import { compare, object, type RecordRow } from './profile.ts';
import { cast } from '../characters/wardrobe.ts';
import { CAMPAIGN_SEED, HEIGHT } from '../../worlds/atlas.ts';

// Publication goes through a player-reviewed new-issue form. The game never
// holds a GitHub credential and never POSTs an issue or sends a player name.
export const repository = 'nearbycoder/uprift';
export const github = 'https://github.com/' + repository;
export const publicGame = 'https://nearbycoder.github.io/uprift/play/';
export const ranked: Mode[] = ['ascent', 'yard', 'speed', 'daily', 'iron', 'endless', 'style'];
export type CommunityRun = { owner: string; number: number; record: RecordRow };
export type CommunityRoute = { owner: string; number: number; code: string };
export type Entries = { routes: CommunityRoute[]; records: CommunityRun[] };
type Draft = { url: string; copy: string };
function issue(title: string, body: string): Draft {
  const u = new URL(github + '/issues/new');
  u.searchParams.set('title', title);
  u.searchParams.set('body', body);
  // Some proxies limit the size of an HTTP request line. Offer copy and
  // paste for large designs so the original data is never shortened.
  if (u.href.length <= 7000) return { url: u.href, copy: '' };
  u.searchParams.delete('body');
  return { url: u.href, copy: body };
}
export function scoreDraft(row: RecordRow) {
  const { runner, options, seconds, falls, altitude, score } = row;
  const { mode, seed, difficulty, assist, threshold } = options;
  const text = modeName(mode) + ' · ' + difficulty + ' · ' + (assist ? 'Guided' : 'Manual');
  const result = JSON.stringify([
    mode,
    difficulty,
    assist,
    seed,
    threshold,
    runner,
    seconds,
    falls,
    altitude,
    score,
  ]);
  return issue(
    '[Run] ' + text,
    [
      'I ran ' + text + ' as ' + runner + '.',
      seconds.toFixed(2) + ' seconds · ' + altitude + ' m · ' + falls + ' falls · ' + score + ' points',
      '',
      'UPRIFT-SCORE-1 ' + result,
    ].join('\n'),
  );
}
export function routeDraft(title: string, code: string) {
  if (!/^[A-Za-z0-9_-]{16,35000}$/.test(code)) throw Error('Invalid challenge code.');
  const name =
    title
      .replace(/[^\p{L}\p{N} .’'-]/gu, '')
      .trim()
      .slice(0, 44) || 'New delivery';
  return issue(
    '[Route] ' + name,
    'An UPRIFT challenge. Play the route or remix it in Route Studio.\n\n' + publicGame + '#route=' + code,
  );
}
const integer = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
export function parseResult(line: string): RecordRow | undefined {
  if (!line.startsWith('UPRIFT-SCORE-1 ') || line.length > 512) return;
  let values;
  try {
    values = JSON.parse(line.slice('UPRIFT-SCORE-1 '.length));
  } catch {
    return;
  }
  if (!Array.isArray(values) || values.length !== 10) return;
  const [mode, difficulty, assist, seed, threshold, runner, seconds, falls, altitude, score] = values;
  if (
    !validMode(mode) ||
    !ranked.includes(mode) ||
    !difficulties.includes(difficulty) ||
    typeof assist !== 'boolean' ||
    !cast.some(c => c.name === runner)
  )
    return;
  if (
    !integer(seed, 0, 4294967295) ||
    !integer(threshold, 4, 100) ||
    !Number.isFinite(seconds) ||
    seconds <= 0 ||
    seconds > 1e7
  )
    return;
  if (!integer(falls, 0, 1e6) || !integer(altitude, 0, 1e7) || !integer(score, 0, 1e12)) return;
  if (mode !== 'daily' && mode !== 'endless' && seed !== CAMPAIGN_SEED) return;
  if (mode !== 'iron' && threshold !== 12) return;
  const stamp = String(seed);
  const date =
    mode !== 'daily'
      ? new Date(0)
      : new Date(stamp.slice(0, 4) + '-' + stamp.slice(4, 6) + '-' + stamp.slice(6) + 'T00:00:00Z');
  if (!Number.isFinite(+date)) return;
  const options = rules({ mode, difficulty, assist, seed, threshold }, date);
  if (options.assist !== assist || options.difficulty !== difficulty || options.seed !== seed) return;
  const goal = mode === 'yard' ? 14 : mode === 'daily' ? 92 : HEIGHT;
  if (!['endless', 'style'].includes(mode) && (altitude < goal || altitude > goal + 6 || seconds < goal / 15))
    return;
  if (mode === 'style' && Math.abs(seconds - 120) > 0.05) return;
  return { runner, options, seconds, altitude, score, falls, at: 0 };
}
export function parseIssues(issues: unknown): Entries {
  const entries: Entries = { records: [], routes: [] };
  if (!Array.isArray(issues)) return entries;
  for (const issue of issues.slice(0, 100)) {
    if (
      !object(issue) ||
      issue.pull_request ||
      issue.state !== 'open' ||
      typeof issue.body !== 'string' ||
      typeof issue.title !== 'string' ||
      !object(issue.user)
    )
      continue;
    const owner = issue.user.login,
      number = issue.number;
    if (
      typeof owner !== 'string' ||
      !/^[A-Za-z0-9-]{1,39}$/.test(owner) ||
      typeof number !== 'number' ||
      !integer(number, 1, 1e9)
    )
      continue;
    if (issue.title.startsWith('[Run]')) {
      const line = issue.body.split(/\r?\n/).find(t => t.startsWith('UPRIFT-SCORE-1 '));
      const record = line && parseResult(line);
      if (record) entries.records.push({ owner, number, record });
    } else if (issue.title.startsWith('[Route]')) {
      const code = issue.body
        .split(/\r?\n/)
        .find(t => t.startsWith(publicGame + '#route='))
        ?.slice(publicGame.length + 7);
      if (code && /^[A-Za-z0-9_-]{16,35000}$/.test(code)) entries.routes.push({ owner, number, code });
    }
  }
  return entries;
}
export function rankings(rows: CommunityRun[], key: string) {
  const seen = new Set<string>();
  return rows
    .filter(r => bracket(r.record.options) === key)
    .sort((a, b) => compare(a.record, b.record))
    .filter(({ owner }) => {
      if (seen.has(owner)) return false;
      seen.add(owner);
      return true;
    });
}
export async function getIssues(page = 1) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 12000);
  try {
    const req = await fetch(
      'https://api.github.com/repos/' +
        repository +
        '/issues?state=open&sort=updated&per_page=100&page=' +
        page,
      {
        headers: { Accept: 'application/vnd.github+json' },
        signal: abort.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      },
    );
    if (!req.ok) throw Error('The community board is offline.');
    const data: unknown = await req.json();
    if (!Array.isArray(data)) throw Error('Unable to load community entries.');
    return { entries: parseIssues(data), more: data.length === 100 };
  } finally {
    clearTimeout(timeout);
  }
}
