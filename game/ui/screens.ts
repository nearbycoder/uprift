import { scoreDraft, ranked } from '../progression/exchange.ts';
import { diagram } from './gamepad.ts';
import { meters } from './pad-meters.ts';
import { devices, prompt, movePrompt, xbox } from './prompts.ts';
import { type Source, type PadAction } from '../../engine/input/pad.ts';
import { Tuning, MOVE, STATE } from '../../engine/abi.ts';
import { defaultKeys, keyLabel, type Binding } from '../../engine/input/controls.ts';
import { cast, categories, cost, colors, itemCount, defaultOption, rank } from '../characters/wardrobe.ts';
import { difficulties, difficultyText, modes, modeName, type Options } from '../modes/catalog.ts';
import { medals, board, type Profile, type Settings } from '../progression/profile.ts';
import type { Run } from '../session.ts';
import { landmarks } from '../../worlds/landmarks.ts';
import { counters, postmark } from '../../worlds/shops.ts';
import { regions } from '../../worlds/atlas.ts';
import { button, esc, icon, key, label, logo, mark, time, tool, two, type SymbolName } from './dom.ts';
import { moves } from './hud.ts';

export const tabs = ['Gameplay', 'Camera', 'Graphics', 'Audio', 'Controls'] as const;
export function top(title: string, kicker: string, back = 'back') {
  return (
    '<div class="dialog-head"><div><small>' +
    esc(kicker) +
    '</small><h1>' +
    esc(title) +
    '</h1></div>' +
    tool(back, 'Back', 'X') +
    '</div>'
  );
}
function row(act: string, title: string, i: SymbolName, help = '') {
  return (
    '<button class="menu-item" data-act="' +
    act +
    '">' +
    icon(i, 21) +
    '<span>' +
    esc(title) +
    '</span>' +
    (help ? key(help) : icon('ChevronRight', 16)) +
    '</button>'
  );
}
export function pause(run: Run, device: Source = 'keyboard') {
  const o = run.options,
    s = run.profile.settings;
  const menu = [
    ['modes', 'Choose run', 'Mountain', ''],
    ['closet', 'Courier kit', 'Shirt', ''],
    ['moves', 'Move guide', 'BookOpen', 'guide'],
    ['photo', 'Photo mode', 'Camera', 'photo'],
    ['replay', 'Instant replay', 'Video', 'replay'],
    ['log', 'Logbook', 'Medal', ''],
    ['settings', 'Settings', 'SlidersHorizontal', ''],
    ['stream', 'Stream tools', 'Radio', ''],
  ] as [string, string, SymbolName, string][];
  return (
    '<div class="drawer"><div class="bar">' +
    logo +
    tool('back', 'Resume', 'X') +
    '</div><div class="space"><small>' +
    esc(modeName(o.mode)) +
    '  /  ' +
    o.difficulty +
    '</small><h1>Paused</h1><p>' +
    esc(regions[run.zone].name) +
    ' · ' +
    Math.floor(run.sim.runner.y) +
    ' m · ' +
    time(run.elapsed) +
    '</p></div>' +
    button('back', 'Resume', 'Play', 'btn primary wide') +
    (device === 'touch'
      ? '<div class="quick-actions"><small>Quick actions</small><div class="buttons">' +
        button('quick/side', 'Shoulder', 'Move', 'btn soft') +
        button('quick/view', s.firstPerson ? 'Chase' : 'First person', 'Eye', 'btn soft') +
        (o.difficulty === 'Training' ? button('quick/anchor', 'Anchor', 'Flag', 'btn soft') : '') +
        tool('full', 'Fullscreen', 'Maximize') +
        '</div></div>'
      : '') +
    '<nav>' +
    menu
      .map(([id, t, i, b]) => row(id, t, i, b && device !== 'touch' ? prompt(s, device, b as Binding) : ''))
      .join('') +
    '</nav>' +
    '<div class="buttons">' +
    (run.custom
      ? button('edit', 'Edit route', 'Wrench', 'btn soft')
      : o.mode === 'endless'
        ? button('finish', 'End run', 'Flag', 'btn soft')
        : o.difficulty !== 'Merciless'
          ? button('return', 'Return', 'LocateFixed', 'btn soft')
          : '') +
    button('restart', 'Restart', 'RotateCcw', 'btn soft') +
    '</div>' +
    '<div class="buttons">' +
    button('lab', 'Physics lab', 'Terminal', 'bare') +
    '<a class="bare" href="' +
    import.meta.env.BASE_URL +
    '">' +
    icon('House', 15) +
    ' Home</a></div></div>'
  );
}
const sigils: SymbolName[] = [
  'Mountain',
  'Boxes',
  'Wind',
  'Timer',
  'ArrowDown',
  'Layers2',
  'Sun',
  'Users',
  'Wrench',
  'Zap',
];
export function choose(p: Profile, o: Options, hasGhost: string) {
  const selected = modes.find(m => m[0] === o.mode)!;
  const fixed = ['speed', 'iron', 'daily', 'creator', 'free', 'ghost'].includes(o.mode);
  const save = p.resume;
  return (
    '<div class="dialog broad">' +
    top('Choose a run', 'UPRIFT   /   Modes') +
    '<div class="mode-panels"><div class="roster">' +
    modes
      .map(
        ([id, name], i) =>
          '<button class="entry ' +
          (o.mode === id ? 'on' : '') +
          '" data-act="mode/' +
          id +
          '">' +
          icon(sigils[i], 18) +
          esc(name) +
          icon('ChevronRight', 15) +
          '</button>',
      )
      .join('') +
    '</div><div class="detail"><small>' +
    two(modes.indexOf(selected) + 1) +
    ' &nbsp; / &nbsp; ' +
    two(modes.length) +
    '</small><h2>' +
    selected[1] +
    '</h2><p>' +
    selected[2] +
    '</p>' +
    (o.mode === 'ghost'
      ? '<div class="cluster"><small>Opponent</small><p>' +
        esc(hasGhost || 'No recording loaded yet. Complete Signal Yard or import a ghost file.') +
        '</p>' +
        button('ghost-upload', 'Import file', 'Upload', 'btn soft') +
        '</div>'
      : '') +
    (!fixed
      ? '<div class="cluster"><small>Difficulty</small><div class="tabs">' +
        difficulties
          .map(d => button('difficulty/' + d, d, undefined, d === o.difficulty ? 'active' : ''))
          .join('') +
        '</div><p>' +
        difficultyText[o.difficulty] +
        '</p></div>'
      : '') +
    (o.mode === 'endless'
      ? '<label>World seed<input data-seed type="number" value="' +
        o.seed +
        '" min="0" max="4294967295"></label>'
      : '') +
    (o.mode === 'daily' ? '<p class="hot">UTC course ' + o.seed + '</p>' : '') +
    (o.mode === 'free'
      ? '<label>Start in<select data-stage>' +
        regions
          .map(
            (r, i) =>
              '<option value="' +
              i +
              '" ' +
              (i > p.metrics.freeZone ? 'disabled' : '') +
              ' ' +
              (o.stage === i ? 'selected' : '') +
              '>' +
              esc(r.name) +
              (i > p.metrics.freeZone ? ' · Locked' : '') +
              '</option>',
          )
          .join('') +
        '</select></label>'
      : '') +
    (o.mode === 'iron'
      ? '<label>Drop limit in metres<input data-threshold type="number" min="4" max="100" value="' +
        o.threshold +
        '"></label>'
      : '') +
    (o.mode === 'ascent' && save
      ? button('continue', 'Continue from ' + Math.round(save.point.y) + ' m', 'Flag', 'btn soft wide')
      : '') +
    '<div class="buttons">' +
    button(
      'start',
      o.mode === 'creator' ? 'Open editor' : save && o.mode === 'ascent' ? 'Fresh climb' : 'Start run',
      'ArrowRight',
      'btn primary grow',
      o.mode === 'ghost' && !hasGhost ? 'disabled' : '',
    ) +
    (o.mode === 'daily' || o.mode === 'endless' ? tool('share-seed', 'Copy challenge link', 'Share2') : '') +
    '</div></div></div></div>'
  );
}
export function range(
  text: string,
  prop: string,
  value: number,
  min: number,
  max: number,
  step: number,
  unit = '',
  owner = 'setting',
) {
  return (
    '<label class="slider"><span>' +
    esc(text) +
    '</span><input type="range" data-' +
    owner +
    '="' +
    esc(prop) +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '"><output data-unit="' +
    unit +
    '">' +
    Number(value.toFixed(3)) +
    unit +
    '</output></label>'
  );
}
export function toggle(text: string, prop: string, value: boolean, disabled = false) {
  return (
    '<label class="switch">' +
    esc(text) +
    '<input type="checkbox" role="switch" data-setting="' +
    esc(prop) +
    '" ' +
    (value ? 'checked' : '') +
    (disabled ? ' disabled' : '') +
    '><i></i></label>'
  );
}
const bindNames: Record<Binding, string> = {
  up: 'Forward',
  down: 'Back',
  left: 'Left',
  right: 'Right',
  jump: 'Jump',
  grip: 'Parkour & grab',
  sprint: 'Sprint',
  walk: 'Precision',
  duck: 'Slide & roll',
  dive: 'Dive',
  trick: 'Trick',
  retry: 'Return / retire',
  anchor: 'Training anchor',
  replay: 'Instant replay',
  photo: 'Photo mode',
  view: 'First person',
  side: 'Swap shoulder',
  guide: 'Move guide',
  debug: 'Instruments',
  fullscreen: 'Fullscreen',
  hud: 'Toggle HUD',
  menu: 'Pause',
  align: 'Aim at route',
};
export function settings(
  s: Settings,
  tab: string,
  run: Run,
  quality: number,
  listening?: Binding,
  device: Source = 'keyboard',
  padBinding?: PadAction,
) {
  let content = '';
  const yes = (t: string, k: keyof Settings, disabled = false) => toggle(t, k, !!s[k], disabled);
  if (tab === 'Gameplay')
    content =
      yes('Automatic catches and vaults', 'assist', run.competitive) +
      yes('Always sprint', 'autorun') +
      yes('Route markers and prompts', 'markers') +
      yes('Jump forecast in Training', 'trajectory') +
      yes('Show timer', 'timer') +
      yes('Show altitude', 'altitude') +
      yes('Fall counter', 'stats') +
      yes('Notifications', 'captions') +
      yes('High contrast HUD', 'contrast') +
      yes('Minimal HUD', 'minimal') +
      '<p>Assistance changes take effect on the next run. Speedrun and Daily use manual catches.</p><div hidden id="offline"><p role="status"></p>' +
      button('offline', 'Save for offline play', undefined, 'btn soft') +
      '</div>';
  if (tab === 'Camera')
    content =
      range('Field of view', 'fov', s.fov, 44, 100, 1, '°') +
      range('Distance', 'distance', s.distance, 2.5, 8, 0.05, ' m') +
      range('Shoulder offset', 'shoulder', s.shoulder, 0, 1.5, 0.05, ' m') +
      range('Mouse sensitivity', 'sensitivity', s.sensitivity, 0.2, 3, 0.05) +
      range('Camera shake', 'shake', s.shake, 0, 1, 0.05) +
      yes('First person', 'firstPerson') +
      yes('Invert vertical look', 'invert') +
      yes('Follow route turns', 'followTurns') +
      yes('Steady horizon', 'steady') +
      yes('Speed-sensitive FOV', 'dynamicFov') +
      yes('Motion blur', 'motionBlur', quality === 0) +
      '<p>Follow route turns eases the camera toward the next roof on assisted landings. Looking around cancels the turn.</p>';
  if (tab === 'Graphics')
    content =
      '<small>Quality preset</small><div class="tabs">' +
      ['Performance', 'Balanced', 'Cinematic']
        .map((name, i) => button('quality/' + i, name, undefined, i === s.quality ? 'active' : ''))
        .join('') +
      '</div><p>' +
      [
        'Lower resolution meshes and unlit water for slower hardware.',
        'Soft shadows, reflection, normal maps, fog and bloom.',
        'Full effects, fine shadows and screen-space ambient occlusion.',
      ][s.quality] +
      '</p>' +
      (quality !== s.quality
        ? button('reload', 'Apply and reload game', 'RotateCcw', 'btn soft') +
          '<p>This reloads from the last saved relay.</p>'
        : '') +
      yes('Lightning flashes', 'flashes') +
      yes('Fabric streamer', 'trail') +
      yes('Performance readout', 'profile') +
      button('full', 'Toggle fullscreen', 'Maximize', 'btn soft');
  if (tab === 'Audio')
    content =
      yes('Mute all', 'muted') +
      range('Music', 'music', s.music, 0, 1, 0.01) +
      range('Effects', 'effects', s.effects, 0, 1, 0.01) +
      '<p>Two original themes per district. High Flow brings in a faster arrangement. The sound of wind and landings follows your speed.</p>';
  if (tab === 'Controls') {
    const buttons = (Object.keys(devices) as Source[])
      .map(id =>
        button(
          'controls/' + id,
          devices[id],
          id === 'keyboard' ? 'Keyboard' : id === 'gamepad' ? 'Gamepad2' : 'Move',
          device === id ? 'active' : '',
          'aria-pressed="' + (device === id) + '"',
        ),
      )
      .join('');
    content = '<div class="tabs controls-tabs">' + buttons + '</div>';
    if (device === 'keyboard') {
      content +=
        '<p>Click the game to capture the pointer. Left click jumps once locked, right click grabs and the middle button aligns the view. Use the wheel to change camera distance.</p>' +
        range('Mouse sensitivity', 'sensitivity', s.sensitivity, 0.2, 3, 0.05) +
        '<p>Choose an action and press a key or mouse button. Duplicate bindings swap. Escape cancels.</p><div class="bindings">' +
        (Object.keys(bindNames) as Binding[])
          .map(
            a =>
              '<button class="' +
              (listening === a ? 'listening' : '') +
              '" data-act="bind/' +
              a +
              '" ' +
              (a === 'menu' ? 'disabled' : '') +
              '>' +
              bindNames[a] +
              key(listening === a ? '…' : keyLabel(s.keys[a])) +
              '</button>',
          )
          .join('') +
        '</div>' +
        button('bindings-reset', 'Reset keys', 'RotateCcw', 'bare');
    } else if (device === 'gamepad') {
      const preset = s.padMap.jump === 4 && s.padMap.grip === 5 && s.padMap.dive === 2;
      const pair: PadAction[] = [
        'jump',
        'sprint',
        'grip',
        'walk',
        'duck',
        'dive',
        'trick',
        'side',
        'align',
        'view',
        'retry',
        'anchor',
        'guide',
        'replay',
        'photo',
        'menu',
      ];
      const binds = pair
        .map(
          a =>
            '<button class="' +
            (padBinding === a ? 'listening' : '') +
            '" data-bind-id="' +
            s.padMap[a] +
            '" data-act="pad-bind/' +
            a +
            '" ' +
            (a === 'menu' ? 'disabled' : '') +
            '><span>' +
            bindNames[a] +
            '</span>' +
            (padBinding === a ? key('Press…') : xbox(s.padMap[a], true)) +
            '</button>',
        )
        .join('');
      content +=
        '<div class="pad-layout"><div class="pad-response"><section class="pad-lab"><div class="pad-config"><small id="device-live">Press any button</small>' +
        button('pad-test', 'Test inputs', 'AudioLines', 'bare', 'aria-pressed="false"') +
        '</div>' +
        diagram(s.padMap, bindNames) +
        '<div class="pad-caption"><div class="pad-legend"><span>' +
        xbox(10) +
        ' Move</span><span>' +
        xbox(11) +
        ' Look</span></div><div class="pad-readout" hidden></div></div></section>' +
        '<div class="response">' +
        range('Look speed', 'stickSpeed', s.stickSpeed, 0.2, 3, 0.05) +
        range('Left dead zone', 'stickDeadzone', s.stickDeadzone, 0.04, 0.36, 0.005) +
        range('Right dead zone', 'lookDeadzone', s.lookDeadzone, 0.04, 0.36, 0.005) +
        yes('Controller vibration', 'rumble') +
        '</div></div>' +
        meters +
        '<section class="pad-mapping"><div class="mapping-title"><h3>Button layout</h3>' +
        button('pad-tuning', 'Tuning', 'SlidersHorizontal', 'bare', 'aria-pressed="false"') +
        button('pad-reset', 'Reset', 'RotateCcw', 'bare') +
        '</div>' +
        '<p>Choose an action, then press or tap a controller button.</p><div class="bindings">' +
        binds +
        '</div>' +
        '<div class="pad-preset">' +
        button('bumper', 'Bumper jump', 'Gamepad2', 'bare', 'aria-pressed="' + preset + '"') +
        '<span>' +
        xbox(4) +
        ' Jump ' +
        xbox(5) +
        ' Grab</span></div></section></div>';
    } else {
      content +=
        '<p>Drag the stick to move. Swipe the scenery to look around. Push the stick past its rim to sprint or tap Run to toggle sprint. Tap Precision for small landings.</p>' +
        '<p>Slide your thumb from Grab to Jump to launch without letting go. Keep a finger on Jump for height. Under the pause menu, use Quick actions to change view or set a Training anchor.</p>' +
        range('Swipe sensitivity', 'swipeSpeed', s.swipeSpeed, 0.2, 3, 0.05) +
        range('Control size', 'touchScale', s.touchScale, 0.76, 1.32, 0.04) +
        range('Opacity', 'touchOpacity', s.touchOpacity, 0.3, 1, 0.05) +
        yes('Sprint at stick edge', 'edgeSprint') +
        yes('Left-handed layout', 'leftHanded') +
        button('touch-reset', 'Reset touch layout', 'RotateCcw', 'bare');
    }
  }
  return (
    '<div class="dialog preferences' +
    (tab === 'Controls' && device === 'gamepad' ? ' controller-dialog' : '') +
    '">' +
    top('Settings', 'Preferences') +
    '<div class="tabs navtabs">' +
    tabs.map(name => button('tab/' + name, name, undefined, tab === name ? 'active' : '')).join('') +
    '</div><div class="settings">' +
    content +
    '</div></div>'
  );
}
export function wardrobe(p: Profile, category: string) {
  const i = p.dress.courier,
    c = cast[i],
    items = p.dress.items;
  const part = categories[category],
    level = rank(p);
  const def = defaultOption(i, category);
  const selected = items[category] ?? def;
  return (
    '<div class="drawer wardrobe">' +
    top('Courier kit', 'Equipment rank ' + two(level) + ' / 12') +
    '<div class="bar">' +
    tool('prev', 'Previous courier', 'ChevronLeft') +
    '<div class="identity"><small>' +
    two(i + 1) +
    ' / 10  ·  ' +
    c.job +
    '</small><h2>' +
    c.name +
    '</h2></div>' +
    tool('next', 'Next courier', 'ChevronRight') +
    '</div><p>' +
    c.bio +
    '</p><select aria-label="Customise slot" data-slot>' +
    Object.entries(categories)
      .map(
        ([k, x]) =>
          '<option value="' + k + '" ' + (k === category ? 'selected' : '') + '>' + x.label + '</option>',
      )
      .join('') +
    '</select>' +
    '<div class="swatches">' +
    part.options
      .map((name, j) => {
        const levelNeeded = cost(category, j),
          locked = levelNeeded > level;
        const paint = part.options.length === colors.length;
        return (
          '<button title="' +
          name +
          (locked ? ' · rank ' + levelNeeded : '') +
          '" class="' +
          (selected === j ? 'chosen ' : '') +
          (paint ? 'color' : '') +
          '" data-act="wear/' +
          j +
          '" aria-label="' +
          name +
          '" ' +
          (paint ? 'style="--color:' + colors[j] + '"' : '') +
          (locked ? ' disabled' : '') +
          '>' +
          (locked ? icon('LockKeyhole', 14) : selected === j ? icon('Check', 16) : '') +
          (paint ? '' : esc(name)) +
          '</button>'
        );
      })
      .join('') +
    '</div><p>Earn patches and find archives to unlock colours across ' +
    itemCount +
    ' options across all slots. Every courier has the same reach and speed.</p><div class="buttons">' +
    button('rotate', 'Rotate', 'RotateCcw', 'btn soft') +
    button('undress', 'Defaults', 'Settings', 'btn soft') +
    '</div>' +
    button('back', 'Done', 'Check', 'btn primary wide') +
    '</div><div class="inspect">' +
    '<small>' +
    icon('Move', 15) +
    'Drag to rotate</small>' +
    tool('zoom/out', 'Zoom out', 'Minus') +
    tool('fit', 'Show full outfit', 'PersonStanding') +
    tool('zoom/in', 'Zoom in', 'Plus') +
    '</div>'
  );
}
export function logbook(run: Run, which: string) {
  const p = run.profile,
    m = p.metrics;
  const list = [
    ['Peak', Math.floor(m.high) + ' m'],
    ['Distance', (m.metres / 1000).toFixed(2) + ' km'],
    ['Climbed', Math.round(m.ascent) + ' m'],
    ['Lost', Math.round(m.lost) + ' m'],
    ['Longest chain', '×' + m.bestChain],
    ['Saves', m.rescues],
    ['Falls', m.falls],
    ['Close calls', m.close],
    ['Moves', p.moves.length + ' / ' + (moves.length - 1)],
    ['Archives', p.finds.length + ' / 120'],
    ['Trials', p.trials.length + ' / 120'],
    ['Stamps', p.stamps.length + ' / 60'],
    ['Signal roofs', p.seals.length + ' / 10'],
    ['Top sector', m.bestRoute || '—'],
    ['Play time', time(m.play, 0)],
    ['Speedrun', m.speed ? time(m.speed) : '—'],
    ['Summits', m.finishes],
  ];
  const records = board(p, run.options);
  let content = '';
  if (which === 'Career')
    content =
      '<div class="metrics">' +
      list.map(([k, v]) => '<div><small>' + k + '</small><strong>' + v + '</strong></div>').join('') +
      '</div>';
  if (which === 'Patches')
    content = medals
      .map(
        ([id, goal]) =>
          '<div class="patch ' +
          (p.achievements.includes(id) ? 'earned' : '') +
          '">' +
          icon(p.achievements.includes(id) ? 'Medal' : 'LockKeyhole', 24) +
          '<div><strong>' +
          id +
          '</strong><p>' +
          goal +
          '</p></div></div>',
      )
      .join('');
  if (which === 'Districts')
    content = regions
      .map(
        r =>
          '<div class="patch ' +
          (p.story.includes(r.index) ? 'earned' : '') +
          '"><b>' +
          two(r.index + 1) +
          '</b><div><strong>' +
          esc(r.name) +
          ' · ' +
          r.start +
          ' m</strong><p>' +
          esc(p.story.includes(r.index) ? r.story : 'A letter is waiting.') +
          '</p><p class="signal-note' +
          (p.seals.includes(r.index) ? ' opened' : '') +
          '"><strong>' +
          esc(landmarks[r.index].name) +
          '</strong> · ' +
          esc(
            p.seals.includes(r.index)
              ? landmarks[r.index].note
              : 'Look for a gold arrow at ' + landmarks[r.index].fork.toLocaleString('en-US') + ' m.',
          ) +
          '</p>' +
          button('demo/signal-' + (r.index + 1), 'Practice this route', 'Play', 'signal-link') +
          '</div></div>',
      )
      .join('');
  if (which === 'Stamps')
    content =
      '<p>Take the blue route and land outside a post office to collect its stamp.</p>' +
      counters
        .map(({ name, notes }, i) => {
          const entries = notes.map((_, j) => (i * 6 + j + 1) * 2).filter(n => p.stamps.includes(n));
          const letters = entries
            .map(n => {
              const { n: index, note } = postmark(n);
              return '<p>' + two(index + 1) + ' · ' + esc(note) + '</p>';
            })
            .join('');
          return (
            '<div class="patch ' +
            (entries.length ? 'earned' : '') +
            '"><b>' +
            two(i + 1) +
            '</b><div><strong>' +
            esc(name) +
            ' · ' +
            entries.length +
            ' / 6</strong><p>' +
            esc(regions[i].name) +
            '</p>' +
            letters +
            '</div></div>'
          );
        })
        .join('');
  if (which === 'Records')
    content =
      '<small>' +
      esc(modeName(run.options.mode)) +
      '   /   ' +
      run.options.difficulty +
      '   /   ' +
      (run.options.assist ? 'Guided' : 'Manual') +
      '</small><div class="cluster">' +
      (records.length
        ? records
            .map(
              (row, j) =>
                '<div class="result"><b>' +
                two(j + 1) +
                '</b>' +
                esc(row.runner) +
                '<span>' +
                time(row.seconds) +
                ' · ' +
                row.score +
                ' pts · ' +
                row.altitude +
                ' m</span></div>',
            )
            .join('')
        : '<p>Finish a run to set your first local record in this category.</p>') +
      '</div>' +
      button('ghost-save', 'Export last ghost', 'Download', 'btn soft') +
      button('ghost-upload', 'Import ghost', 'Upload', 'btn soft') +
      '<a class="btn soft" target="_blank" rel="noopener noreferrer" href="' +
      import.meta.env.BASE_URL +
      '#community">' +
      icon('Users') +
      ' Community scores</a>';
  return (
    '<div class="dialog">' +
    top('Logbook', 'Progress   /   Local save') +
    '<div class="tabs navtabs">' +
    ['Career', 'Patches', 'Districts', 'Stamps', 'Records']
      .map(n => button('log/' + n, n, undefined, which === n ? 'active' : ''))
      .join('') +
    '</div>' +
    content +
    '</div>'
  );
}

export const techniques = [
  [
    'Yard basics',
    [
      [
        'Sprint and leap',
        'sprint jump',
        'Run toward the first gap. Jump just before the edge and keep holding for height.',
      ],
      [
        'Context parkour',
        'grip',
        'Run toward a crate while holding parkour. Speed, angle and approach decide the vault.',
      ],
      [
        'Slide or roll',
        'duck',
        'Tap while running to roll, or hold at speed to glide under the sign. Jump out of a slide for distance.',
      ],
      [
        'Aim at the next roof',
        'align',
        'Align the camera with the marked route. Follow lime arrows, or leave the line and explore.',
      ],
      ['Emergency reach', 'grip', 'Hold near an edge during a fall to catch it. Press forward to climb up.'],
      [
        'Precision',
        'walk jump',
        'Brake in the air or take a short leap onto a rail. Keep holding through touchdown.',
      ],
      [
        'Beam catch',
        'walk grip',
        'Hold both in the air to pull onto a narrow beam. Grab alone vaults across the far edge.',
      ],
    ],
  ],
  [
    'Vertical',
    [
      [
        'Wall run',
        'sprint jump',
        'Meet a wall at an angle. Hold jump and steer along the face to run. Face inward to scramble.',
      ],
      ['Rebound', 'jump', 'Tap jump again on the wall to kick across. Hit a second wall and repeat.'],
      [
        'Cat leap',
        'grip jump',
        'Launch while reaching. Catch the lip, then steer sideways to shimmy around a corner.',
      ],
      [
        'Ladder and pipe',
        'grip up',
        'Hold to catch and climb. Steer to rotate on a pipe. Jump with backward input to launch away.',
      ],
      [
        'Swing',
        'grip jump',
        'Catch a bar or moving rope. Pump forward on the downswing and jump on the rise.',
      ],
      ['Rope climb', 'walk grip', 'Approach slowly to climb hand over hand. Push off toward the next ledge.'],
      ['Drop', 'duck', 'Release a wall, bar or ledge to drop onto a lower route.'],
    ],
  ],
  [
    'Flow & style',
    [
      [
        'Long jump',
        'sprint grip jump',
        'Build speed, then launch with both sprint and grip. Allow extra room for landing.',
      ],
      ['Dive', 'dive', 'Use in the air to stretch forward. Time a roll on touchdown.'],
      [
        'Acrobatics',
        'trick',
        'Use midair with forward, back or side input for different flips. Fully rotate before landing.',
      ],
      ['Twist and tuck', 'grip trick', 'Hold grab for a twist or crouch for a tuck, then tap trick.'],
      [
        'Impact roll',
        'duck',
        'Tap just before a hard impact. A well-timed roll redirects the fall into speed.',
      ],
      [
        'Flow',
        'sprint',
        'Keep moving between successful techniques. Flow helps acceleration, reach and climbing speed.',
      ],
    ],
  ],
  [
    'Controls',
    [
      [
        'Move and look',
        'up left down right',
        'Click to capture the mouse, drag on touch or use arrow keys. Escape frees the cursor.',
      ],
      [
        'Camera',
        'side view',
        'Swap shoulder or switch to first person. Change distance and field of view in Settings.',
      ],
      [
        'Return and mark',
        'retry anchor',
        'Return to a saved relay. In Training you can set an anchor on a stable landing. In Merciless a return ends your attempt.',
      ],
      ['Replay and photo', 'replay photo', 'Review the last 32 seconds or pause to frame a photo.'],
      [
        'Gamepad',
        '',
        'Left stick moves. Right stick looks. A jumps, X grabs, B rolls, Y flips. RT sprints, LT walks, RB dives. L3 aligns. Start pauses.',
      ],
      [
        'Instruments',
        'debug',
        'Inspect volumes, current actions, jump forecasts and frame costs. Try new parameters in the physics lab.',
      ],
    ],
  ],
] as [string, [string, string, string][]][];
export function guide(s: Settings, section: string, profile: Profile, device: Source = 'keyboard') {
  const selected = techniques.find(t => t[0] === section) ?? techniques[0];
  const contents = selected[1]
    .map(([title, keys, how]) => {
      let marks = keys
        .split(' ')
        .filter(Boolean)
        .map(k => prompt(s, device, k as Binding))
        .join('');
      if (title === 'Move and look') {
        marks =
          movePrompt(s, device) +
          (device === 'gamepad' ? xbox(11) : device === 'keyboard' ? icon('Mouse', 18) : key('Swipe'));
        how = {
          gamepad:
            'Tilt the left stick to steer. Use the right stick for camera control. Adjust both dead zones in Controls.',
          touch:
            'Use the stick to steer. Drag the scenery with a second finger to look around. Push the stick beyond its rim to sprint.',
          keyboard:
            'Click to capture the mouse. Move it or use the arrow keys to look around. Escape frees the cursor.',
        }[device];
      }
      if (title === 'Gamepad') {
        title = 'Xbox controller';
        marks = xbox(0) + xbox(1) + xbox(2) + xbox(3);
        how =
          'Change the Xbox layout, dead zones and vibration in Settings. In menus, move with the D-pad, choose with A and go back with B.';
      }
      if (device === 'touch' && title === 'Camera')
        how = 'Use Quick actions in the pause menu to switch shoulder or change camera.';
      if (device === 'touch' && title === 'Return and mark')
        how =
          'Pause and tap Return. In Training, Quick actions can set an anchor when standing on a stable landing.';
      return (
        '<div class="lesson"><div><strong>' +
        title +
        '</strong><span>' +
        marks +
        '</span></div><p>' +
        how +
        '</p></div>'
      );
    })
    .join('');
  return (
    '<div class="dialog">' +
    top('Move guide', 'Training   /   ' + profile.moves.length + ' moves found') +
    '<div class="tabs navtabs">' +
    techniques
      .map(([name]) => button('guide/' + name, name, undefined, name === selected[0] ? 'active' : ''))
      .join('') +
    '</div>' +
    contents +
    '<details><summary>All techniques</summary><div class="tags">' +
    moves
      .slice(1)
      .map(
        (name, j) =>
          '<span class="' + (profile.moves.includes(j + 1) ? 'earned' : '') + '">' + name + '</span>',
      )
      .join('') +
    '</div></details><div class="guide-demos"><small>Watch and try a line</small><div class="buttons">' +
    button('demo', 'Signal Yard', 'Play', 'btn soft') +
    button('demo/lift', 'Crane shortcut', 'Play', 'btn soft') +
    button('demo/archive', 'Archive shortcut', 'Play', 'btn soft') +
    button('demo/signal-1', 'Roof to roll', 'Play', 'btn soft') +
    '</div></div><div class="buttons">' +
    button('practice', 'Train in the yard', 'Footprints', 'btn primary') +
    '</div></div>'
  );
}
export function conclusion(run: Run, canContinue = false) {
  const r = run.sim.runner,
    o = run.options;
  const publish = run.result && ranked.includes(o.mode) ? scoreDraft(run.result) : undefined;
  const share = publish
    ? '<details class="share-run"><summary>Share result</summary><p>Review a draft with your time, height, points, falls, courier, seed and run settings. Posting makes this result public under your GitHub name.</p><a class="btn soft" href="' +
      esc(publish.url) +
      '" target="_blank" rel="noopener noreferrer">' +
      icon('ExternalLink') +
      ' Review on GitHub</a></details>'
    : '';
  const heading = run.failure
    ? 'Run ended'
    : o.mode === 'style'
      ? 'Time’s up'
      : run.custom
        ? 'Route clear'
        : o.mode === 'yard'
          ? 'Yard clear'
          : o.mode === 'daily'
            ? 'Daily clear'
            : o.mode === 'endless'
              ? 'Tower run'
              : o.mode === 'ghost'
                ? run.elapsed <= run.ghost!.meta.seconds
                  ? 'Ghost beaten'
                  : 'Ghost finished first'
                : 'Delivered';
  const text =
    run.failure ||
    (
      {
        style: 'Your express line is on the board.',
        yard: 'Next stop, the Construction Spine. Take the outer road or cut across the shaft.',
        daily: 'A new course arrives at midnight UTC.',
        endless: 'Keep the seed to race the same skyline again.',
        creator: 'The route is ready to share.',
        ghost:
          'Split to your rival  ' + Math.abs(run.elapsed - (run.ghost?.meta.seconds ?? 0)).toFixed(2) + ' s',
      } as Partial<Record<string, string>>
    )[o.mode] ||
    'You fold the letter into a paper glider. Far below, the city hears the last bell and a thousand windows open. For the first time since the Lift, a letter travels down.';
  return (
    '<div class="dialog finish"><small>' +
    esc(modeName(o.mode)) +
    ' / ' +
    o.difficulty +
    '</small><h1>' +
    heading +
    '</h1><p>' +
    esc(text) +
    '</p><div class="metrics">' +
    [
      ['Time', time(run.elapsed)],
      ['Peak', Math.floor(r.high) + ' m'],
      ['Style', Math.round(r.style)],
      ['Falls', r.falls],
      ['Best chain', '×' + r.best_chain],
      ['Recoveries', r.recoveries],
    ]
      .map(([k, v]) => '<div><small>' + k + '</small><strong>' + v + '</strong></div>')
      .join('') +
    '</div>' +
    (run.best ? '<strong class="hot">' + icon('Trophy') + ' New personal best</strong>' : '') +
    '<div class="buttons">' +
    (run.custom
      ? button('edit', 'Edit', 'Wrench', 'btn primary')
      : canContinue
        ? button('ascent', 'The Ascent', 'Mountain', 'btn primary')
        : button('restart', 'Run again', 'RotateCcw', 'btn primary')) +
    button('replay', 'Replay', 'Video', 'btn soft') +
    button('modes', 'Modes', 'Layers2', 'btn soft') +
    '</div><div class="bar">' +
    button('ghost-save', 'Save ghost', 'Download', 'bare') +
    button('photo', 'Photo mode', 'Camera', 'bare') +
    '</div>' +
    share +
    '</div>'
  );
}
export function labPanel(sim: Run['sim'], debug: boolean) {
  const controls = (Object.keys(Tuning) as (keyof typeof Tuning)[])
    .map(k => {
      const v = Tuning[k];
      const hi = ['height', 'radius', 'crouch_height'].includes(k) ? 1.24 : 2.5;
      return range(label(k), k, sim.params[k], v * 0.54, v * hi, v / 40, '', 'tune');
    })
    .join('');
  return (
    '<div class="drawer lab">' +
    top('Physics lab', 'Developer tools') +
    '<p>Use this sandbox to try live movement settings. A changed run is unranked. Start a new run to restore defaults.</p><div class="buttons">' +
    button('debug', debug ? 'Hide overlay' : 'Show overlay', 'Boxes', 'btn soft') +
    button('edit', 'World editor', 'Wrench', 'btn soft') +
    '</div>' +
    button('tune-reset', 'Reset physics', 'RotateCcw', 'bare') +
    controls +
    '</div>'
  );
}

import type { Poll } from '../modes/vote.ts';
import { choices } from '../modes/vote.ts';
import type { Channel } from '../../engine/net/chat.ts';
export function community(run: Run, channel: Channel, poll: Poll, client: string) {
  return (
    '<div class="dialog">' +
    top('Stream tools', 'Optional   /   Twitch') +
    '<p>Open a 30-second vote in your own chat. Only each viewer’s latest valid command counts. Ties go to the first listed option. A winning effect lasts 35 seconds. Stop a vote at any time.</p>' +
    '<p>UPRIFT reads your chat while connected. The game never sends chat messages or saves access tokens. Audience changes make this run unranked. Competitive modes disable voting.</p>' +
    '<small>' +
    esc(channel.status) +
    '</small>' +
    (channel.status === 'Offline' || (!channel.socket && channel.status !== 'Waiting for permission')
      ? '<details open><summary>Connect your channel</summary><p>Use a Twitch developer app with this OAuth redirect address.</p><input readonly class="wide" value="' +
        esc(channel.callback) +
        '"><label>Public client ID<input id="client-id" placeholder="Client ID only" value="' +
        esc(client) +
        '" autocomplete="off"></label>' +
        button('link-twitch', 'Connect to Twitch', 'Radio', 'btn soft') +
        '</details>'
      : button('disconnect', 'Disconnect', 'X', 'btn soft')) +
    '<div class="settings">' +
    choices
      .map(
        (c, i) =>
          '<label class="switch">!' +
          c +
          ' · ' +
          ['Clear skies', 'Golden hour', 'Bright scarf', 'Storm with crosswind', 'Raise the amber bridge'][
            i
          ] +
          '<input type="checkbox" role="switch" data-vote="' +
          c +
          '" ' +
          (poll.enabled.has(c) ? 'checked ' : '') +
          (poll.active ? 'disabled' : '') +
          '><i></i></label>',
      )
      .join('') +
    '</div><div class="buttons">' +
    (poll.active || poll.winner
      ? button('stop-vote', 'Stop effects', 'X', 'btn soft')
      : button(
          'vote',
          'Open vote',
          'Radio',
          'btn primary',
          run.competitive || channel.status !== 'Chat connected' || poll.enabled.size < 2 ? 'disabled' : '',
        )) +
    button('minimal', 'Toggle minimal HUD', 'Eye', 'bare') +
    '</div></div>'
  );
}
