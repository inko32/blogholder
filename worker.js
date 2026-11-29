// Cloudflare Worker 入口 —— 只做配置组装，逻辑全在 src/app.js
import { createApp } from './src/app.js';
import { githubSource } from './src/source-github.js';

let app; // isolate 内复用（保留 githubSource 的 tree 缓存）
export default {
  fetch(request, env) {
    app ??= createApp({
      site: { name: env.SITE_NAME ?? 'example.com' },
      source: githubSource({
        owner: env.GH_OWNER,
        repo: env.GH_REPO,
        branch: env.GH_BRANCH ?? 'web_root',
        prefix: env.GH_PREFIX ?? '',
        token: env.GH_TOKEN, // wrangler secret put GH_TOKEN
      }),
    });
    return app.fetch(request);
  },
};
