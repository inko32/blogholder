// Cloudflare Worker entry — only wires up config; all logic lives in src/app.js
import { createApp } from './src/app.js';
import { githubSource } from './src/source-github.js';

let app; // reused within the isolate (keeps githubSource's tree cache)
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
