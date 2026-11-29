// ContentSource 接口（与 source-fs.js 可互换）：
//   get(path)  -> Promise<{ body: string, type: string } | null>   path 以 / 开头，大小写不敏感
//   list(dir)  -> Promise<string[]>                                返回一层内的 web 路径（以 / 开头）
// 实现：GitHub 私有仓库（branch=web_root）。只依赖标准 fetch，Worker/Bun/Node 通用。
import { mime } from './util.js';

const TTL = 60_000; // git tree 索引的内存缓存时长（单 isolate/进程内）；要禁用设为 0

export function githubSource({ owner, repo, branch = 'web_root', token, prefix = '' }) {
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github.raw+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'inkohome',
  };
  const pre = prefix.replace(/^\/+|\/+$/g, ''); // web_root 若是仓库子目录，用 prefix 指定
  let cache; // { at, map: Map<小写 repo 路径, 实际 repo 路径> }

  // git tree 索引：一次列全仓库，顺便解决大小写不敏感（QSL 呼号）和 list()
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
      return { body: await r.text(), type: mime(real) }; // 注：contents API 单文件上限 1MB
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
