// Content hashes, never mtimes. The release contains every required output.
// A clean source checkout can therefore validate without native tools.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validateGLB } from './check-glb.mjs';
import sharp from 'sharp';
const args = process.argv.slice(2),
  force = args.includes('--force'),
  check = args.includes('--check');
if (args.some(f => !['--check', '--force'].includes(f)) || (force && check))
  throw Error('usage: npm run assets -- [--check | --force]');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const path = 'assets/generated/dependencies.json';
const old = existsSync(path) ? read(path) : {};
const next = {};
const hash = file =>
  existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null;
const hashes = paths => Object.fromEntries(paths.map(f => [f, hash(f)]));
const sources = dir =>
  readdirSync(dir)
    .filter(name => name.endsWith('.blood'))
    .sort()
    .map(name => dir + '/' + name);
const lock = read('package-lock.json').packages;
const versions = names => Object.fromEntries(names.map(key => [key, lock['node_modules/' + key].version]));
const run = (tool, ...args) =>
  execFileSync(tool.endsWith('.sh') ? 'bash' : process.execPath, ['tools/' + tool, ...args], {
    stdio: 'inherit',
  });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const glbs = ['runner', 'runner-low', 'yard', 'yard-low'].map(n => 'public/models/' + n + '.glb');
const textures = ['clouds', 'paving-normal', 'paving-arm'].map(n => 'public/models/' + n + '.webp');
mkdirSync('build', { recursive: true });
mkdirSync('assets/generated', { recursive: true });
mkdirSync('public/models', { recursive: true });
function step(name, inputs, outputs, packages, compile) {
  const dependencies = { inputs: hashes(inputs), versions: versions(packages) };
  const current = { ...dependencies, outputs: hashes(outputs) };
  const clean = same(old[name], current) && Object.values(current.outputs).every(Boolean);
  if (!Object.values(dependencies.inputs).every(Boolean)) throw Error(name + ' has missing inputs');
  if (!clean || force) {
    if (check) throw Error(name + ' changed. Rebuild and commit the outputs with npm run assets.');
    console.log('Building', name);
    compile();
    current.outputs = hashes(outputs);
    if (!Object.values(current.outputs).every(Boolean)) throw Error('Missing ' + name + ' outputs');
  } else console.log('Current', name);
  next[name] = current;
}
const blood = ['tools/setup.sh', 'tools/export.sh', ...sources('bloodshot/uprift')];
const manifest = 'assets/generated/modules.json';
step(
  'models',
  [...blood, 'tools/pack.mjs', 'tools/occlusion.mjs', 'tools/check-glb.mjs'],
  [...glbs, manifest],
  ['@gltf-transform/core', '@gltf-transform/functions', 'meshoptimizer', 'gltf-validator'],
  () => {
    const state = old.models;
    const nativeChanged =
      !state ||
      blood.some(f => hash(f) !== state.inputs[f]) ||
      Object.keys(state.inputs).some(f => f.startsWith('bloodshot/') && !blood.includes(f));
    if (
      force ||
      nativeChanged ||
      !existsSync(manifest) ||
      !existsSync('build/studio.glb') ||
      hash('build/studio.glb') !== read(manifest).source
    )
      run('export.sh');
    run('pack.mjs');
  },
);
const catalog = read(manifest);
const tiles = Object.entries(catalog.modules)
  .filter(([, part]) => part.bundle === 'yard')
  .map(([name]) => 'public/parts/' + name + '.webp');
step(
  'collision',
  [glbs[0], glbs[2], 'tools/collision.mjs', 'tools/check-glb.mjs'],
  ['assets/generated/collision.glb'],
  ['three', '@gltf-transform/core', '@gltf-transform/functions', 'gltf-validator'],
  () => run('collision.mjs'),
);
step(
  'thumbnails',
  [glbs[2], 'tools/thumbnails.mjs'],
  [...tiles, 'assets/generated/library.webp'],
  ['three', '@gltf-transform/core', 'sharp'],
  () => run('thumbnails.mjs'),
);
step(
  'surfaces',
  [
    'tools/setup.sh',
    'tools/paving.mjs',
    'tools/sky.mjs',
    'tools/sky.sh',
    'assets/source/sky/package.blood',
    ...sources('assets/source/sky/src'),
  ],
  textures,
  ['sharp'],
  () => run('sky.sh'),
);

// Also validate the structure of checked-in artifacts on a cache hit.
for (const file of [...glbs, 'assets/generated/collision.glb']) {
  await validateGLB(file, readFileSync(file));
  if (file.startsWith('public/') && catalog.files[file.split('/').pop()]?.hash !== hash(file))
    throw Error('Invalid catalog entry ' + file);
}
for (const file of [...tiles, ...textures]) {
  const { format, width, height } = await sharp(file).metadata();
  const size = file.includes('parts/') ? [280, 216] : file.includes('clouds') ? [2048, 1024] : [512, 512];
  if (format !== 'webp' || width !== size[0] || height !== size[1]) throw Error('Unexpected texture ' + file);
}
if (!same(old, next)) {
  if (check) throw Error('Asset dependency manifest changed');
  writeFileSync(path + '.tmp', JSON.stringify(next, null, 2) + '\n');
  renameSync(path + '.tmp', path);
}
console.log(
  'Validated',
  Object.keys(catalog.modules).length,
  'modules, 5 glTF bundles and',
  tiles.length + textures.length,
  'images.',
);
