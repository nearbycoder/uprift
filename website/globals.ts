export { github as repo } from '../game/progression/exchange.ts';
export const base = import.meta.env.BASE_URL;
export const play = base + 'play/';
export const photo = (file: string) => base + 'photos/' + file + '.webp';
export const photoName = (i: number) => (i === 0 ? 'yard' : 'region-' + i);
export const buttons = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLButtonElement>(selector));
export const toggle = (button: Element, active: boolean) =>
  button.setAttribute('aria-pressed', String(active));
export const mod = (n: number, count: number) => ((n % count) + count) % count;
