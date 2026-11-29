// 冒烟测试：node test/smoke.js（或 bun test/smoke.js）。用 fsSource + 示例 web_root，无需网络。
import { createApp } from '../src/app.js';
import { fsSource } from '../src/source-fs.js';

const root = new URL('../web_root', import.meta.url).pathname;
const app = createApp({ source: fsSource(root), site: { name: 'test' } });

const get = async (p) => {
  const r = await app.fetch(new Request('http://t' + p));
  return { s: r.status, b: await r.text() };
};

const checks = [
  ['/', 200, '你好'],                 // 首页 = blog/home.md + home 模板
  ['/', 200, '<style'],               // flatten 把 css 内联了
  ['/blog/', 200, 'hello-world'],     // 博客列表
  ['/blog/', 200, '<style'],          // 博客模板也被 flatten
  ['/blog/hello-world', 200, '<h1>Hello World</h1>'],
  ['/blog/home', 404],                // 隐藏页不可直接访问
  ['/qsl/', 200, 'QSL 卡片查询'],
  ['/qsl/bg6aaa', 200, 'BG6AAA'],     // 大小写不敏感
  ['/qsl/NOCALL', 404],               // 命中 qsl/404.html
  ['/assets/blog.css', 200, 'body'],  // 静态透传
  ['/index', 301],                    // 服务端“转发到 home”
];

let fail = 0;
for (const [p, status, inc] of checks) {
  const { s, b } = await get(p);
  const ok = s === status && (inc === undefined || b.includes(inc));
  if (!ok) { fail++; console.log(`FAIL ${p} -> ${s}, 应含 ${inc}`); }
  else console.log(`ok   ${p} -> ${s}`);
}
console.log(fail ? `\n${fail} 项失败` : '\n全部通过');
process.exit(fail ? 1 : 0);
