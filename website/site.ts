import { createElement, Images, TabletSmartphone } from 'lucide';
import { el, esc, icon, mark, two, type SymbolName } from '../game/ui/dom.ts';
import { landmarks } from '../worlds/landmarks.ts';
import { regions } from '../worlds/atlas.ts';
import { cast, categories, colors } from '../game/characters/wardrobe.ts';
import { modes } from '../game/modes/catalog.ts';
import { buttons, base, mod, photo, photoName, play, repo, toggle } from './globals.ts';
import { media, gallery, embedGame } from './media.ts';
import { techniques } from './techniques.ts';
import { controller } from './controller.ts';
import { community } from './community.ts';
import { version } from '../package.json';

function navigation() {
  for (const e of document.querySelectorAll<HTMLElement>('[data-mark]')) e.innerHTML = mark;
  for (const e of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    const key = e.dataset.icon!;
    if (key === 'TabletSmartphone' || key === 'Images')
      e.replaceWith(
        createElement(key === 'Images' ? Images : TabletSmartphone, {
          width: 20,
          height: 20,
          'aria-hidden': 'true',
        }),
      );
    else e.outerHTML = icon(key as SymbolName, 20);
  }
  for (const anchor of document.querySelectorAll<HTMLAnchorElement>('[data-source]'))
    anchor.href = repo + anchor.dataset.source;
  el('#version').textContent = 'v' + version;
  const trigger = el('#nav-trigger'),
    nav = el('#nav');
  const expand = (open: boolean) => {
    nav.classList.toggle('open', open);
    trigger.setAttribute('aria-expanded', String(open));
    trigger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    trigger.innerHTML = icon(open ? 'X' : 'Menu');
  };
  trigger.onclick = () => expand(!nav.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!e.composedPath().includes(trigger) && nav.classList.contains('open')) expand(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      expand(false);
      trigger.focus();
    }
  });
  const links = [...nav.querySelectorAll('a')],
    parts = links.map(a => el(a.hash));
  let current = -1;
  function highlight() {
    const next = Math.max(
      0,
      parts.findLastIndex(p => p.getBoundingClientRect().top <= window.innerHeight * 0.32),
    );
    if (next === current) return;
    current = next;
    links.forEach((a, i) => {
      if (i === next) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', highlight, { passive: true });
  highlight();
}

function world() {
  const rail = el('#regions'),
    art = el<HTMLImageElement>('#view');
  rail.innerHTML = regions
    .map(
      (region, i) =>
        '<button><b>' + two(i + 1) + '</b>' + esc(region.name) + icon('ArrowUpRight', 18) + '</button>',
    )
    .join('');
  let index = 0;
  const keys = buttons('#regions button');
  function choose(n: number) {
    index = mod(n, regions.length);
    keys.forEach((b, i) => toggle(b, i === index));
    const r = regions[index],
      name = photoName(index);
    art.alt = r.name + ' in UPRIFT';
    art.src = photo(name);
    el('#scene-copy').innerHTML =
      '<span class="mono">' +
      r.start.toLocaleString('en-US') +
      ' m / ' +
      esc(r.place) +
      '</span><h3>' +
      esc(r.name) +
      '</h3><p>' +
      esc(r.story) +
      '</p>';
    const landmark = landmarks[index];
    const launch = el<HTMLAnchorElement>('#signal-lesson');
    launch.href = play + '?demo=signal-' + (index + 1);
    launch.innerHTML =
      icon('Play', 16) +
      '<span>Try ' +
      esc(landmark.name) +
      '</span><small>' +
      landmark.fork.toLocaleString('en-US') +
      ' m</small>';
    launch.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      embedGame(launch.href, landmark.name);
    };
    if (rail.scrollWidth > rail.clientWidth) {
      const focus = keys[index];
      rail.scrollLeft = focus.offsetLeft - keys[0].offsetLeft + (focus.clientWidth - rail.clientWidth) * 0.5;
    }
  }
  keys.forEach((b, i) => (b.onclick = () => choose(i)));
  for (const b of buttons('[data-region-step]'))
    b.onclick = () => choose(index + Number(b.dataset.regionStep));
  el('#region-photo').onclick = el('#gallery-launch').onclick = () => gallery(index);
  choose(0);
}

function wardrobe() {
  const man = el<HTMLImageElement>('#costume'),
    person = el('#details'),
    dye = el('#dyes');
  const link = el<HTMLAnchorElement>('#kit-link'),
    roster = el('#roster');
  let index = 0;
  roster.innerHTML = cast
    .map(
      (p, i) =>
        '<button aria-label="Preview ' +
        p.name +
        '"><img src="' +
        base +
        'couriers/' +
        i +
        '-face.webp" width="152" height="152" loading="lazy" alt=""><span>' +
        esc(p.name) +
        '</span></button>',
    )
    .join('');
  const keys = buttons('button', roster);
  function tryOn(shell = -1) {
    const p = cast[index];
    man.src = base + 'couriers/' + index + '-' + (shell === -1 ? 'standard' : shell) + '.webp';
    man.alt =
      p.name +
      ' wearing ' +
      (shell === -1 ? 'the standard kit' : categories.shell.options[shell].toLowerCase() + ' gear');
    for (const b of buttons('button', dye)) toggle(b, Number(b.dataset.shell) === shell);
    link.href = play + '?courier=' + index + (shell === -1 ? '' : '&shell=' + shell);
  }
  const show = (next: number) => {
    index = mod(next, cast.length);
    const p = cast[index];
    el('#back-no').textContent = two(index + 1);
    person.innerHTML = '<h2>' + esc(p.name) + '</h2><h3>' + esc(p.job) + '</h3><p>' + esc(p.bio) + '</p>';
    link.innerHTML = 'Run as ' + esc(p.name) + icon('ArrowUpRight');
    dye.innerHTML = [-1, 1, 2, 5]
      .filter(j => j !== p.coat)
      .map(j => {
        const name = j === -1 ? 'Standard' : categories.shell.options[j];
        return (
          '<button data-shell="' +
          j +
          '" title="' +
          name +
          '" aria-label="' +
          name +
          '" style="--colour:' +
          colors[j === -1 ? p.coat : j] +
          '"></button>'
        );
      })
      .join('');
    keys.forEach((b, i) => toggle(b, index === i));
    tryOn();
  };
  for (const b of buttons('[data-person]')) b.onclick = () => show(index + Number(b.dataset.person));
  keys.forEach((b, i) => (b.onclick = () => show(i)));
  dye.onclick = e => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) tryOn(Number(b.dataset.shell));
  };
  show(0);
}
function formats() {
  el('#format-list').innerHTML = modes
    .map(([, name]) => '<button>' + esc(name) + icon('ArrowUpRight') + '</button>')
    .join('');
  const keys = buttons('#format-list button');
  const explain = (i: number) => {
    keys.forEach((b, j) => toggle(b, j === i));
    const [id, title, copy] = modes[i];
    const url = play + (id === 'ascent' ? '' : '?mode=' + id);
    const cta =
      id === 'creator'
        ? 'Open editor'
        : id === 'ghost'
          ? 'Choose ghost'
          : id === 'ascent'
            ? 'Play now'
            : 'Start ' + title;
    el('#format-summary').innerHTML =
      '<span class="mono">' +
      two(i + 1) +
      ' / ' +
      modes.length +
      '</span><h3>' +
      esc(title) +
      '</h3><p>' +
      esc(copy) +
      '</p><a class="ticket primary" href="' +
      url +
      '">' +
      esc(cta) +
      icon('ArrowUpRight') +
      '</a>';
  };
  keys.forEach((b, i) => (b.onclick = () => explain(i)));
  explain(0);
}
navigation();
media();
world();
techniques();
wardrobe();
formats();
community();
controller();
