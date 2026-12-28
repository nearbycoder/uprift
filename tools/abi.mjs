// The header is the source of truth. Only flat doubles cross this ABI.
// No offsets, magic action identifiers or parallel tuning tables in the host.
import { readFileSync, writeFileSync } from 'node:fs';
const header = readFileSync('engine/src/contract.blood', 'utf8');
let out = '// Generated from contract.blood by tools/abi.mjs.\n';
const groups = {};
for (const [, group, name, value] of header.matchAll(/pub const ([A-Z]+)_(\w+): f64 = (-?[\d.]+)/g)) {
  (groups[group] ??= {})[name] = Number(value);
}
for (const [name, values] of Object.entries(groups)) {
  out += 'export const ' + name + ' = ' + JSON.stringify(values, null, 2) + ' as const;\n';
}
for (const [, name, body] of header.matchAll(/pub struct (\w+) \{([^}]+)\}/g)) {
  const fields = {};
  for (const [, prop, value] of body.matchAll(/(\w+): f64(?: = (-?[\d.]+))?/g)) {
    fields[prop] = Number(value ?? 0);
  }
  if (!Object.keys(fields).length) throw new Error('Empty struct ' + name);
  out += 'export const ' + name + ' = ' + JSON.stringify(fields, null, 2) + ';\n';
  out += 'export type ' + name + ' = typeof ' + name + ';\n';
}
writeFileSync('engine/abi.ts', out);
