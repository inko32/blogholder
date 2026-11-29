// ContentSource interface (interchangeable with source-fs.js):
//   get(path)  -> Promise<{ body: string, type: string } | null>   path starts with /, case-insensitive
//   list(dir)  -> Promise<string[]>                                web paths one level deep (starting with /)
// Impl: GitHub private repo (branch=web_root). Only standard fetch; works on Worker/Bun/Node.
import { mime } from './util.js';

const TTL = 60_000; // in-memory lifetime of the git tree index (per isolate/process); set 0 to disable

export function githubSource({ owner, repo, branch = 'web_root', token, prefix = '' }) {
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github.raw+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'inkohome',
  };
  const pre = prefix.replace(/^\/+|\/+$/g, ''); // set prefix if web_root is a subdirectory of the repo
  let cache; // { at, map: Map<lowercase repo path, actual repo path> }

  // git tree index: lists the whole repo once, also gives case-insensitivity (QSL callsigns) and list()
  const tree = async () => {
    if (cache && Date.now() - cache.at < TTL) return cache.map;
    const r = await fetch(`${api}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers });
    if (!r.ok) throw new Error(`github tree: ${r.status} ${await r.text()}`);
    const map = new Map();
    for (const f of (await r.json()).tree)
      if (f.type === 'blob') map.set(f.path.toLowerCase(), f.path);
    cache = { at: Date.now(), map };
    return map;
  };

  return {
    async get(path) {
      const want = (pre + '/' + path.replace(/^\/+/, '')).replace(/^\/+/, '').toLowerCase();
      const real = (await tree()).get(want);
      if (!real) return null;
      const r = await fetch(`${api}/contents/${real}?ref=${encodeURIComponent(branch)}`, { headers });
      if (!r.ok) return null;
      return { body: await r.text(), type: mime(real) }; // note: contents API caps files at 1MB
    },

    async list(dir) {
      const base = (pre + '/' + dir.replace(/^\/+|\/+$/g, '')).replace(/^\/+/, '').toLowerCase();
      return [...(await tree()).values()]
        .filter((p) => {
          const l = p.toLowerCase();
          return l.startsWith(base ? base + '/' : '') && !l.slice(base.length + 1).includes('/');
        })
        .map((p) => '/' + (pre ? p.slice(pre.length + 1) : p));
    },
  };
}
