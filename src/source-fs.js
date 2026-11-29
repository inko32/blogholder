// ContentSource 接口（与 source-github.js 可互换）：get(path) / list(dir)。
// 实现：本地磁盘目录，供 Bun/Node 运行或迁移。仅在 bun.js/node.js 入口被引用，不会打进 Worker bundle。
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { mime } from './util.js';

export function fsSource(root) {
  const base = resolve(root);
  const safe = (p) => {
    const r = join(base, p);
    return r.startsWith(base) ? r : null; // 防 ../ 路径穿越
  };

  return {
    async get(path) {
      const p = safe(path);
      if (!p) return null;
      try {
        return { body: await readFile(p, 'utf8'), type: mime(path) };
      } catch {
        try { // 大小写不敏感兜底（QSL 呼号）：列父目录按小写匹配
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
