import assert from 'node:assert/strict';
import test from 'node:test';
import { Drafts } from '../editor/drafts.ts';
import { encode, type Route } from '../editor/route.ts';
class TestArea {
  files = new Map<string, string>();
  full = false;
  get length() {
    return this.files.size;
  }
  getItem(key: string) {
    return this.files.get(key) ?? null;
  }
  key(index: number) {
    return [...this.files.keys()][index] ?? null;
  }
  setItem(key: string, value: string) {
    if (this.full) throw Error('Quota exceeded');
    this.files.set(key, value);
  }
  removeItem(key: string) {
    if (this.full) throw Error('Disabled');
    this.files.delete(key);
  }
}
const route = (title: string): Route => ({
  title,
  start: { x: 0, y: 0, z: 0, yaw: 0 },
  items: [{ x: 0, y: 0, z: 0, w: 5, d: 5, h: 1 }],
});

test('a legacy design survives opening, previewing and editing both shared and generated challenges', () => {
  const storage = new TestArea();
  storage.setItem('uprift.studio.1', encode(route('Solo')));
  storage.setItem('uprift.player.v1', 'keep this');
  const s = new Drafts(storage);
  assert.equal(s.resume()?.title, 'Solo');
  const old = s.active!;
  const shared = route('Visiting');
  s.preview(shared);
  assert.equal(s.status, 'preview');
  assert.equal(s.save(shared), undefined);
  assert.equal(new Drafts(storage).resume()?.title, 'Solo');
  assert.equal(s.save(route('Remix')), 'saved');
  assert.notEqual(s.active, old);
  assert.equal(new Drafts(storage).resume()?.title, 'Remix');
  assert.equal(s.open(old).title, 'Solo');
  assert.equal(s.save(route('Solo copy'), true), 'saved');
  assert.equal(s.list().length, 3);
  assert.equal(s.open(old).title, 'Solo');
  assert.equal(s.save(route('Renamed')), 'saved');
  assert.equal(s.active, old);
  assert.equal(s.list().length, 3);
  assert.equal(storage.getItem('uprift.player.v1'), 'keep this');
});
test('a stale edit forks instead of overwriting or deleting changes made in another tab', () => {
  const storage = new TestArea(),
    first = new Drafts(storage),
    second = new Drafts(storage);
  first.save(route('Original'));
  const old = first.active!;
  second.resume();
  const stale = first.list()[0];
  second.save(route('City orbit'));
  assert.equal(first.save(route('Hill sprint')), 'conflict');
  assert.notEqual(first.active, old);
  assert.deepEqual(
    first
      .list()
      .map(d => d.title)
      .sort(),
    ['City orbit', 'Hill sprint'],
  );
  assert.throws(() => first.remove(stale), /changed/);
  assert.equal(first.open(old).title, 'City orbit');
  first.remove(first.list().find(d => d.id === old)!);
  assert.equal(first.status, 'preview');
  assert.equal(second.save(route('Transit')), 'conflict');
  assert.notEqual(second.active, old);
  assert.equal(second.list().length, 2);
  assert.equal(new Drafts(storage).resume()?.title, 'Transit');
});
test('storage errors preserve the last saved route and a playable in-memory copy until the session ends', () => {
  const storage = new TestArea(),
    s = new Drafts(storage);
  s.save(route('Original'));
  const old = s.active!;
  storage.full = true;
  assert.equal(s.save(route('New changes')), 'temporary');
  assert.notEqual(s.active, old);
  const cache = s.active!;
  assert.equal(s.save(route('More changes')), 'temporary');
  assert.equal(s.active, cache);
  assert.equal(s.list().length, 2);
  assert.equal(new Drafts(storage).resume()?.title, 'Original');
  assert.equal(s.open(old).title, 'Original');
  assert.throws(() => s.remove(s.list().find(d => d.id === old)!), /delete/);
  assert.equal(s.open(cache).title, 'More changes');
  storage.full = false;
  assert.equal(s.save(route('After quota')), 'saved');
  assert.equal(s.status, 'saved');
  assert.equal(new Drafts(storage).resume()?.title, 'After quota');
  assert.equal(s.list().length, 2);
});
test('invalid data and unrelated keys do not hide or replace valid projects', () => {
  const storage = new TestArea(),
    s = new Drafts(storage);
  s.save(route('Good'));
  storage.setItem('uprift.studio.2.invalid', '{"updated":0,"source":"bad"}');
  storage.setItem('uprift.studio.current', 'not-present');
  storage.setItem('uprift.studio.2.<a>', encode(route('Skip')));
  assert.equal(s.list().length, 1);
  assert.equal(new Drafts(storage).resume()?.title, 'Good');
  assert.throws(() => s.open('../../player'), /no longer available/);
});
