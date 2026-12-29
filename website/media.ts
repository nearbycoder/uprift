import { el, esc, icon, two } from '../game/ui/dom.ts';
import { tracks } from '../audio/catalog.ts';
import { regions } from '../worlds/atlas.ts';
import { base, buttons, mod, photo, photoName, play, repo, toggle } from './globals.ts';

export const modal = () => el<HTMLDialogElement>('#lightbox');
const content = () => el('#content');
const state = () => el('#sound');
let music: HTMLAudioElement | undefined;
let listener: ((e: KeyboardEvent) => void) | undefined;
let restore = false;
function intent(on: boolean) {
  const trigger = state();
  toggle(trigger, on);
  trigger.title = on ? 'Pause soundtrack' : 'Play soundtrack';
  trigger.setAttribute('aria-label', trigger.title);
  el('.sound-state').textContent = on ? 'Sound on' : 'Sound off';
}
function playSong(file: string) {
  if (!music) {
    music = new Audio();
    music.volume = 0.47;
    music.loop = true;
    music.addEventListener('playing', () => intent(true));
    music.addEventListener('error', () => intent(false));
  }
  const url = new URL(base + 'audio/' + file, location.origin).href;
  if (url !== music.src) music.src = url;
  void music.play().catch(() => intent(false));
}
function stop() {
  music?.pause();
  intent(false);
}
function open(className: string, contents: string, label: string) {
  const box = modal();
  box.className = className;
  box.setAttribute('aria-label', label);
  content().innerHTML = contents;
  restore = !!music && !music.paused;
  if (restore) stop();
  box.showModal();
  document.dispatchEvent(new CustomEvent('mediaopen'));
}
export function embedGame(src: string, name: string) {
  open(
    'frame',
    '<div class="bar"><span class="mono">' +
      esc(name) +
      '</span><a href="' +
      esc(src) +
      '">Open full game ' +
      icon('ArrowUpRight', 16) +
      '</a></div><iframe title="UPRIFT — ' +
      esc(name) +
      '" src="' +
      esc(src) +
      '" allow="fullscreen; gamepad; autoplay"></iframe>',
    'Play ' + name,
  );
  el<HTMLIFrameElement>('#content iframe').focus();
}

const shots = [
  ...regions.map((r, i) => [photoName(i), r.name]),
  ['skyward', 'Morning post'],
  ['region-0', 'Rooftop relay'],
  ['vault', 'Express delivery'],
  ['slide', 'Underpass'],
  ['mantle', 'One hand up'],
  ['swing', 'Swing launch'],
  ['wall', 'On the wall'],
  ['balance', 'On the beam'],
  ['twist', 'Twist'],
  ['drop', 'Long way down'],
  ['roll', 'Second chance'],
];
export function gallery(selected = 0) {
  open(
    'gallery',
    '<div class="gallery-frame"><img id="slide" width="1920" height="1080" alt=""></div><div class="gallery-caption"><strong aria-live="polite"></strong><span class="mono"></span><a download>Save image ' +
      icon('Download', 16) +
      '</a><div class="advance"><button aria-label="Previous screenshot">' +
      icon('ArrowLeft') +
      '</button><button aria-label="Next screenshot">' +
      icon('ArrowRight') +
      '</button></div></div>',
    'Screenshot gallery',
  );
  const show = (n: number) => {
    selected = mod(n, shots.length);
    const [id, label] = shots[selected],
      img = el<HTMLImageElement>('#slide');
    img.src = photo(id);
    img.alt = label + ' in UPRIFT';
    el('.gallery-caption strong').textContent = label;
    el('.gallery-caption .mono').textContent = two(selected + 1) + ' / ' + shots.length;
    el<HTMLAnchorElement>('.gallery-caption a').href = img.src;
  };
  buttons('.gallery-caption button').forEach(
    (button, i) => (button.onclick = () => show(selected + (i ? 1 : -1))),
  );
  listener = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      show(selected + (e.key === 'ArrowRight' ? 1 : -1));
    }
  };
  document.addEventListener('keydown', listener);
  let x = 0;
  const img = el('#slide');
  img.addEventListener(
    'touchstart',
    e => {
      x = e.touches[0].clientX;
    },
    { passive: true },
  );
  img.addEventListener('touchend', e => {
    const d = x - e.changedTouches[0].clientX;
    if (Math.abs(d) > 47) show(selected + Math.sign(d));
  });
  show(selected);
}
export function movieSources(id: string) {
  return (
    '<source src="' +
    base +
    'reel/' +
    id +
    '.mp4" type="video/mp4"><source src="' +
    base +
    'reel/' +
    id +
    '.webm" type="video/webm">'
  );
}
export function media() {
  const box = modal();
  const close = () => box.close();
  el('#lightbox .close').onclick = close;
  box.addEventListener('click', e => {
    const { left, top, right, bottom } = box.getBoundingClientRect();
    if (e.target === box && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom))
      close();
  });
  box.addEventListener('close', () => {
    // Release the GPU context and stop trailer audio when returning to the page.
    content().querySelector('video')?.pause();
    content().replaceChildren();
    if (listener) {
      document.removeEventListener('keydown', listener);
      listener = undefined;
    }
    if (restore && music) void music.play().catch(() => intent(false));
    document.dispatchEvent(new CustomEvent('mediaclose'));
  });
  state().onclick = () => {
    if (!music || music.paused) playSong(tracks[0].file);
    else stop();
  };
  el('#watch').onclick = () => {
    open(
      'film',
      '<video aria-label="UPRIFT gameplay trailer" controls playsinline autoplay poster="' +
        photo('yard') +
        '">' +
        movieSources('trailer') +
        '<track kind="captions" srclang="en" label="English" src="' +
        base +
        'reel/flight.vtt"><a href="' +
        base +
        'reel/trailer.mp4">Download the trailer</a></video>',
      'Gameplay trailer',
    );
    const movie = el<HTMLVideoElement>('#content video');
    void movie.play().catch(() => {});
  };
  el('#demo').onclick = () => embedGame(play + '?mode=yard', 'Signal Yard');
  el('#credits').onclick = () => {
    open(
      'info',
      '<h2>Credits</h2><p>UPRIFT is a free, open-source game by nearbycoder and contributors. The couriers, equipment, streets and sky are built procedurally from the source in this project.</p><h3>Technology</h3><p>The simulation is written in <a href="https://blood-lang.org/">Blood</a> and compiled to WebAssembly. <a href="https://github.com/anomalyco/bloodshot">Bloodshot</a> builds the 3D models. Three.js powers the WebGPU and WebGL 2 renderers.</p><h3>Art & music</h3><p>The cover artwork was created with OpenAI image generation. The game footage comes from the running browser build. The 20 original tracks were generated with Sound. The trailer features <em>' +
        esc(tracks[1].title) +
        '</em>.</p><h3>Licences</h3><p><a href="' +
        repo +
        '/blob/main/LICENSE">MIT for code</a> · <a href="' +
        repo +
        '/blob/main/ASSETS.md">Creative asset terms</a> · <a href="' +
        repo +
        '/blob/main/THIRD_PARTY.md">Third-party notices</a></p><p>Barlow Condensed, IBM Plex Mono and Manrope. UI icons by Lucide. Xbox is a trademark of Microsoft. This independent project has no affiliation with Microsoft.</p>',
      'Credits and licences',
    );
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && music && !music.paused) stop();
  });
}
