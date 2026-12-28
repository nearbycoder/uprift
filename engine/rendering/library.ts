import { asset as fileURL } from '../storage/asset.ts';
import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface ModelPart {
  name: string;
  slot: string;
  color: T.Color;
  geometry: T.BufferGeometry;
}
export type Palette = Record<string, string>;
export class Library {
  readonly list = new Map<string, ModelPart[]>();
  private loader = new GLTFLoader();
  async load(file: string, prefix = '') {
    const scene = (await this.loader.loadAsync(fileURL('models/' + file + '.glb'))).scene;
    scene.traverse(node => {
      if (!(node as T.Mesh).isMesh) return;
      const mesh = node as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
      const [module, slot] = node.name.split('__');
      const name = prefix + module;
      const sources = this.list.get(name) ?? [];
      const geometry = mesh.geometry;
      sources.push({ name, slot, geometry, color: mesh.material.color.clone() });
      this.list.set(name, sources);
      mesh.material.dispose();
    });
  }
  paint(name: string, palette: Palette = {}, hide: string[] = []) {
    const ps = this.list.get(name);
    if (!ps) throw Error('Missing Bloodshot module ' + name);
    const gs: T.BufferGeometry[] = [];
    if (hide.length === 0 && ['chest', 'head', 'hat'].includes(name))
      hide = ['post', 'canister', 'duo', 'fringe', 'braids', 'curls', 'wool', 'bucket', 'band'];
    for (const { geometry, color, slot } of ps) {
      if (hide.includes(slot)) continue;
      const g = geometry.clone(),
        s = palette[slot] ? new T.Color(palette[slot]) : color;
      const n = g.getAttribute('position').count;
      const shades = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) s.toArray(shades, j * 3);
      g.setAttribute('color', new T.BufferAttribute(shades, 3));
      gs.push(g);
    }
    if (gs.length === 0) return new T.BufferGeometry();
    const surface = mergeGeometries(gs, false)!;
    gs.forEach(g => g.dispose());
    return surface;
  }
}
