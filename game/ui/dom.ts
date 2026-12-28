import {
  createElement,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronsUp,
  ChevronRight,
  ChevronLeft,
  CirclePlay,
  Play,
  Pause,
  Camera,
  Settings,
  Shirt,
  Footprints,
  Map,
  Mountain,
  MoveUpRight,
  Medal,
  RotateCcw,
  Gamepad2,
  Maximize,
  Minimize,
  Flag,
  ChartNoAxesColumn,
  Wind,
  Zap,
  AudioLines,
  Volume2,
  VolumeX,
  Check,
  CheckCheck,
  TriangleAlert,
  Download,
  Upload,
  Clock3,
  BookOpen,
  SlidersHorizontal,
  Keyboard,
  Command,
  Mouse,
  Focus,
  Eye,
  EyeOff,
  PersonStanding,
  Trophy,
  Wrench,
  Layers2,
  ArrowDown,
  CloudSun,
  Navigation,
  X,
  Compass,
  LocateFixed,
  Share2,
  CircleHelp,
  House,
  LockKeyhole,
  Link2,
  Plus,
  Minus,
  Trash2,
  Copy,
  Undo2,
  Redo2,
  Grip,
  Save,
  Boxes,
  Timer,
  TimerReset,
  Sun,
  CloudRain,
  Sparkles,
  Radio,
  TvMinimal,
  Video,
  UserRound,
  Route,
  Code2,
  Terminal,
  Expand,
  Menu,
  Send,
  ExternalLink,
  List,
  Crosshair,
  Move,
  Circle,
  Globe,
  Users,
  FastForward,
  Ellipsis,
  CassetteTape,
  CircleDot,
  Laptop,
  BookOpenText,
} from 'lucide';
const icons = {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronsUp,
  ChevronRight,
  ChevronLeft,
  CirclePlay,
  Play,
  Pause,
  Camera,
  Settings,
  Shirt,
  Footprints,
  Map,
  Mountain,
  MoveUpRight,
  Medal,
  RotateCcw,
  Gamepad2,
  Maximize,
  Minimize,
  Flag,
  ChartNoAxesColumn,
  Wind,
  Zap,
  AudioLines,
  Volume2,
  VolumeX,
  Check,
  CheckCheck,
  TriangleAlert,
  Download,
  Upload,
  Clock3,
  BookOpen,
  SlidersHorizontal,
  Keyboard,
  Command,
  Mouse,
  Focus,
  Eye,
  EyeOff,
  PersonStanding,
  Trophy,
  Wrench,
  Layers2,
  ArrowDown,
  CloudSun,
  Navigation,
  X,
  Compass,
  LocateFixed,
  Share2,
  CircleHelp,
  House,
  LockKeyhole,
  Link2,
  Plus,
  Minus,
  Trash2,
  Copy,
  Undo2,
  Redo2,
  Grip,
  Save,
  Boxes,
  Timer,
  TimerReset,
  Sun,
  CloudRain,
  Sparkles,
  Radio,
  TvMinimal,
  Video,
  UserRound,
  Route,
  Code2,
  Terminal,
  Expand,
  Menu,
  Send,
  ExternalLink,
  List,
  Crosshair,
  Move,
  Circle,
  Globe,
  Users,
  FastForward,
  Ellipsis,
  CassetteTape,
  CircleDot,
  Laptop,
  BookOpenText,
};
export type SymbolName = keyof typeof icons;
const cache = new globalThis.Map<string, string>();
export function icon(k: SymbolName, size = 18) {
  const id = k + size;
  if (!cache.has(id))
    cache.set(
      id,
      createElement(icons[k], { width: size, height: size, strokeWidth: 2, 'aria-hidden': 'true' }).outerHTML,
    );
  return cache.get(id)!;
}
export const mark =
  '<svg class="brand-mark" viewBox="0 0 46 45" fill="currentColor" aria-hidden="true"><path d="M5.8 14.1 27.8.7l17.1 13.4-2 12.4L25.4 13 3.6 26.5zM2.6 32.2 24.7 19l17.2 13.2-2.2 12.2-17.2-13.2L.4 44.4z"/></svg>';
export const logo = '<span class="wordmark">' + mark + '<b>UPRIFT</b></span>';
export const esc = (v: unknown) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const two = (v: number) => String(v).padStart(2, '0');
export function time(t: number, decimals = 2) {
  const point = Math.floor(Math.max(0, t) * 100 + 0.00001);
  const n = Math.floor(point / 100),
    h = Math.floor(n / 3600);
  return (
    (h ? two(h) + ':' : '') +
    two(Math.floor((n % 3600) / 60)) +
    ':' +
    two(n % 60) +
    (decimals ? '.' + two(point % 100).slice(0, decimals) : '')
  );
}
export const label = (s: string) =>
  s
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase());
export function button(action: string, title: string, sign?: SymbolName, cls = 'btn', extras = '') {
  return (
    '<button class="' +
    cls +
    '" data-act="' +
    esc(action) +
    '" ' +
    extras +
    '>' +
    (sign ? icon(sign) : '') +
    '<span>' +
    esc(title) +
    '</span></button>'
  );
}
export function tool(action: string, title: string, sign: SymbolName, cls = 'tool') {
  return (
    '<button data-act="' +
    esc(action) +
    '" class="' +
    cls +
    '" title="' +
    esc(title) +
    '" aria-label="' +
    esc(title) +
    '">' +
    icon(sign) +
    '</button>'
  );
}
export const key = (s: string) => '<kbd>' + esc(s) + '</kbd>';
export const el = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;
export const show = (node: HTMLElement, value: boolean) => {
  if (node.hidden === value) node.hidden = !value;
};
export function render(node: HTMLElement, html: string) {
  if (node.dataset.render !== html) {
    node.innerHTML = html;
    node.dataset.render = html;
  }
}
export function download(file: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function readFile(accept: string, limit = 1024 * 1024 * 50) {
  return new Promise<File>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (f) {
        if (f.size > limit) reject(Error('File exceeds ' + limit + ' bytes.'));
        else resolve(f);
      }
    });
    input.click();
  });
}
