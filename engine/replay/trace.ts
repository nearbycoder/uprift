import { Runner } from '../abi.ts';

// A ghost is a pose track. It cannot inject actions or modify the local player.
const fields = [
  'time',
  'x',
  'y',
  'z',
  'fx',
  'fz',
  'vx',
  'vy',
  'vz',
  'speed',
  'mode',
  'action',
  'age',
  'duration',
  'ground',
  'grabbed',
  'nx',
  'nz',
  'ax',
  'ay',
  'az',
  'theta',
  'omega',
  'length',
  'roll_buffer',
  'land_time',
  'impact',
  'trick',
  'trick_t',
  'duck',
  'balance',
  'reach',
  'flow',
  'lean',
  'contact_x',
  'contact_z',
  'stride',
  'side',
  'vault_top',
  'takeoff',
  'event',
  'event_age',
  'impact_side',
  'impact_forward',
] as const;
const stride = fields.length + 1;
const discrete = new Set(['mode', 'action', 'ground', 'grabbed', 'trick', 'side', 'takeoff', 'event']);
const maxSize = 48 * 1024 * 1024;
export type Metadata = {
  route: string;
  name: string;
  seconds: number;
  seed: number;
  stage: number;
  mode: string;
  identity: number;
};
const MAGIC = 'UPRIFT-GHOST/1';
const encoder = new TextEncoder();
function read(source: Float32Array, pos: number, key: number, k: number) {
  return source[pos + key] + (source[pos + stride + key] - source[pos + key]) * k;
}

export class Trace {
  private values = new Float32Array(128 * stride);
  private size = 0;
  private interval = 1 / 12;
  private last = -10;
  private cursor = 0;
  private pose = { ...Runner };
  meta: Metadata = { route: '', name: '', seconds: 0, seed: 0, mode: '', identity: 0, stage: 0 };
  get length() {
    return this.size / stride;
  }
  capture(seconds: number, r: Runner, force = false) {
    if (seconds - this.last < this.interval - 1e-5 && !force) return;
    if (this.size + stride > this.values.length) {
      if (this.values.byteLength * 2 > maxSize) {
        // Decimate long attempts progressively. Never throw away their start.
        for (let i = 0; i < this.size; i += 2 * stride) this.values.copyWithin(i / 2, i, i + stride);
        this.size /= 2;
        this.interval *= 2;
      } else {
        const a = new Float32Array(this.values.length * 2);
        a.set(this.values);
        this.values = a;
      }
    }
    this.last = seconds;
    this.values[this.size++] = seconds;
    for (const field of fields) this.values[this.size++] = r[field];
  }
  sample(seconds: number) {
    if (!this.length || seconds > this.values[this.size - stride] + 0.55) return;
    const data = this.values,
      p = this.pose;
    let i = this.cursor;
    while (i > 0 && data[i] > seconds) i -= stride;
    while (i + stride < this.size && data[i + stride] <= seconds) i += stride;
    this.cursor = i;
    const single = i + stride >= this.size;
    const t = single ? 0 : Math.max(0, Math.min(1, (seconds - data[i]) / (data[i + stride] - data[i] || 1)));
    const jump =
      !single &&
      Math.hypot(
        data[i + stride + 2] - data[i + 2],
        data[i + stride + 3] - data[i + 3],
        data[i + stride + 4] - data[i + 4],
      ) > 16;
    for (let k = 1; k < stride; k++) {
      const prop = fields[k - 1];
      p[prop] = single || jump || discrete.has(prop) ? data[i + k] : read(data, i, k, t);
    }
    return p;
  }
  binary() {
    const header = encoder.encode(JSON.stringify({ type: MAGIC, fields: stride, meta: this.meta }));
    const start = (4 + header.length + 3) & ~3;
    const out = new ArrayBuffer(start + this.size * 4);
    new DataView(out).setUint32(0, header.length, true);
    new Uint8Array(out, 4, header.length).set(header);
    new Float32Array(out, start).set(this.values.subarray(0, this.size));
    return out;
  }
  static parse(buf: ArrayBuffer) {
    if (buf.byteLength < 24 || buf.byteLength > maxSize + 8192) throw Error('Invalid ghost size.');
    const n = new DataView(buf).getUint32(0, true);
    const start = (4 + n + 3) & ~3;
    if (n > 4096 || start > buf.byteLength) throw Error('Incomplete ghost file.');
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const m: Metadata = header.meta;
    // Early yard ghosts predate the two contact impulse channels.
    const width = header.fields;
    if ((width !== stride && width !== stride - 2) || (buf.byteLength - start) % (width * 4))
      throw Error('Incomplete ghost file.');
    if (
      header.type !== MAGIC ||
      !m ||
      !Number.isFinite(m.seconds) ||
      m.seconds < 0 ||
      m.seconds > 1e7 ||
      !Number.isInteger(m.stage) ||
      m.stage < 0 ||
      m.stage > 9 ||
      !Number.isInteger(m.identity) ||
      m.identity < 0 ||
      m.identity >= 10 ||
      !Number.isInteger(m.seed) ||
      typeof m.name !== 'string' ||
      m.name.length > 40 ||
      typeof m.route !== 'string' ||
      typeof m.mode !== 'string'
    )
      throw Error('Unknown ghost format.');
    const trace = new Trace();
    trace.meta = m;
    const packed = new Float32Array(buf, start);
    if (width === stride) trace.values = packed;
    else {
      trace.values = new Float32Array((packed.length / width) * stride);
      for (let i = 0, j = 0; i < packed.length; i += width, j += stride)
        trace.values.set(packed.subarray(i, i + width), j);
    }
    trace.size = trace.values.length;
    if (!trace.length) throw Error('This ghost contains no frames.');
    for (let k = 0; k < trace.size; k++) {
      const f = trace.values[k];
      if (
        !Number.isFinite(f) ||
        Math.abs(f) > 1e8 ||
        (k % stride === 0 && (f < 0 || (k >= stride && f < trace.values[k - stride])))
      )
        throw Error('Invalid ghost coordinates.');
    }
    trace.last = trace.values[trace.size - stride];
    return trace;
  }
}

export function vault<T>(key: string, data?: T): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const connection = indexedDB.open('uprift-v1', 1);
    connection.onupgradeneeded = () => connection.result.createObjectStore('files');
    connection.onerror = () => reject(connection.error);
    connection.onsuccess = () => {
      const db = connection.result;
      const tx = db.transaction('files', data === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('files');
      const request = data === undefined ? store.get(key) : store.put(data, key);
      tx.oncomplete = () => {
        db.close();
        resolve(data ?? request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
