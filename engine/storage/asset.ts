declare const __UPRIFT_FILES__: Record<string, string>;
export function asset(path: string) {
  const key = typeof __UPRIFT_FILES__ === 'undefined' ? undefined : __UPRIFT_FILES__[path];
  return import.meta.env.BASE_URL + path + (key ? '?rev=' + key : '');
}
