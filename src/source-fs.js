// ContentSource interface (interchangeable with source-github.js): get(path) / list(dir).
// Impl: local disk directory, for Bun/Node or migration. Only imported by bun.js/node.js,
// never bundled into the Worker.
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { mime } from './util.js';

export function fsSource(root) {
  const base = resolve(root);
  const safe = (p) => {
    const r = join(base, p);
    return r.startsWith(base) ? r : null; // block ../ path traversal
  };

  return {
    async get(path) {
      const p = safe(path);
      if (!p) return null;
      try {
        return { body: await readFile(p, 'utf8'), type: mime(path) };
      } catch {
        try { // case-insensitive fallback (QSL callsigns): list parent dir, match lowercase
          const dir = path.slice(0, path.lastIndexOf('/')) || '/';
          const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
          const hit = (await readdir(safe(dir) ?? base))
            .find((f) => f.toLowerCase() === name);
          if (hit)
            return { body: await readFile(join(base, dir, hit), 'utf8'), type: mime(hit) };
        } catch {}
        return null;
      }
    },

    async list(dir) {
      try {
        const p = safe(dir);
        return p ? (await readdir(p)).map((f) => join(dir, f).replaceAll('\\', '/')) : [];
      } catch {
        return [];
      }
    },
  };
}
