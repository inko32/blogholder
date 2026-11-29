// Bun 入口 —— `bun run bun.js`（default export 带 fetch/port，Bun 自动起服务）。
// 设了 WEB_ROOT 就读本地目录，否则沿用 GH_* 读 GitHub 私有仓库；逻辑全在 src/app.js。
import { createApp } from './src/app.js';
import { githubSource } from './src/source-github.js';
import { fsSource } from './src/source-fs.js';

const env = typeof Bun !== 'undefined' ? Bun.env : process.env;

const source = env.WEB_ROOT
  ? fsSource(env.WEB_ROOT)
  : githubSource({
      owner: env.GH_OWNER, repo: env.GH_REPO,
      branch: env.GH_BRANCH ?? 'web_root', prefix: env.GH_PREFIX ?? '',
      token: env.GH_TOKEN,
    });

const app = createApp({ source, site: { name: env.SITE_NAME ?? 'example.com' } });

export default { port: Number(env.PORT ?? 3000), fetch: (req) => app.fetch(req) };
