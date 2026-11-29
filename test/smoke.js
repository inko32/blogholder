// Smoke test: node test/smoke.js (or bun test/smoke.js). Uses fsSource + sample web_root, no network needed.
import { createApp } from '../src/app.js';
import { fsSource } from '../src/source-fs.js';

const root = new URL('../web_root', import.meta.url).pathname;
const app = createApp({ source: fsSource(root), site: { name: 'test' } });

const get = async (p) => {
  const r = await app.fetch(new Request('http://t' + p));
  return { s: r.status, b: await r.text() };
};

const checks = [
  ['/', 200, 'Hello'],                // home page = blog/home.md + home template
  ['/', 200, '<style'],               // flatten inlined the css
  ['/blog/', 200, 'hello-world'],     // blog list
  ['/blog/', 200, '<style'],          // blog template also flattened
  ['/blog/hello-world', 200, '<h1>Hello World</h1>'],
  ['/blog/home', 404],                // hidden page not directly accessible
  ['/qsl/', 200, 'QSL Card Lookup'],
  ['/qsl/bg6aaa', 200, 'BG6AAA'],     // case-insensitive
  ['/qsl/NOCALL', 404],               // hits qsl/404.html
  ['/assets/blog.css', 200, 'body'],  // static passthrough
  ['/index', 301],                    // server-side "redirect to home"
];

let fail = 0;
for (const [p, status, inc] of checks) {
  const { s, b } = await get(p);
  const ok = s === status && (inc === undefined || b.includes(inc));
  if (!ok) { fail++; console.log(`FAIL ${p} -> ${s}, expected ${inc}`); }
  else console.log(`ok   ${p} -> ${s}`);
}
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
