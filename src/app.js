// 核心 app：路由 + 处理器。只用标准 fetch API（Request/Response），Worker/Bun/Node 通用。
// 可扩展点：
//   - 加页面：往 routes 数组加一行
//   - 换主题：createApp({ templates: {...} }) 覆盖默认模板
//   - 换存储：createApp({ source: 你的Source })（实现 get/list 接口即可）
import { md, parseDoc } from './markdown.js';
import { flattenResource } from './flatten.js';
import { templates as defaultTemplates } from './templates.js';

const html = (body, init = {}) =>
  new Response(body, {
    ...init,
    headers: { 'content-type': 'text/html; charset=utf-8', ...init.headers },
  });

export function createApp({ source, site = { name: 'example.com' }, templates = {} }) {
  const T = { ...defaultTemplates, ...templates };
  const flatten = (res) => flattenResource(res, (p) => source.get(p));
  const hidden = new Set(['home', 'index']); // 在博客中隐藏（不出现在列表、/blog/:slug 直接 404）

  // ---- 处理器：都返回 Response 或 null（null 则继续匹配下一条路由）----
  const mdPage = async (file, tpl) => {
    const f = await source.get(file);
    if (!f) return null;
    const { meta, body } = parseDoc(f.body);
    return html(T[tpl]({ site, title: meta.title ?? site.name, content: md(body), meta }));
  };

  const blogIndex = async () => {
    const files = (await source.list('/blog'))
      .filter((p) => /\.md$/i.test(p) &&
        !hidden.has(p.split('/').pop().replace(/\.md$/i, '').toLowerCase()));
    const posts = await Promise.all(files.map(async (p) => {
      const { meta } = parseDoc((await source.get(p)).body);
      return { slug: p.split('/').pop().replace(/\.md$/i, ''),
               title: meta.title ?? p, date: meta.date ?? '' };
    }));
    posts.sort((a, b) => b.date.localeCompare(a.date));
    const list = `<ul class="posts">${posts.map((p) =>
      `<li><time>${p.date}</time> <a href="/blog/${p.slug}">${p.title}</a></li>`).join('')}</ul>`;

    const f = await source.get('/blog/index.md');
    const { meta, body } = f ? parseDoc(f.body) : { meta: {}, body: '' };
    return html(T.blog({ site, title: meta.title ?? 'blog', content: md(body) + list, meta }));
  };

  const qsl = async (call) => {
    const f = await source.get(call ? `/qsl/${call}.html` : '/qsl/index.html');
    if (f) return html(f.body);
    const nf = await source.get('/qsl/404.html');
    return html(nf?.body ?? '<h1>QSL card not found</h1>', { status: 404 });
  };

  const redirect = (to) => () =>
    new Response(null, { status: 301, headers: { location: to } });

  // ---- 路由表（按顺序匹配；':name' 捕获一个路径段；'/blog' 与 '/blog/' 等价）----
  const routes = [
    ['/', () => mdPage('/blog/home.md', 'home')],  // 首页复用博客 home.md，换 home 模板
    ['/index', redirect('/')],                      // “index 转发到 home”在服务端处理
    ['/index.html', redirect('/')],
    ['/blog/', blogIndex],
    ['/blog/:slug', ({ slug }) =>
      hidden.has(slug.toLowerCase()) ? null : mdPage(`/blog/${slug}.md`, 'blog')],
    ['/qsl/', () => qsl()],
    ['/qsl/:call', ({ call }) => qsl(call)],
    ['/:page', async ({ page }) => {                // web_root/xxx.html
      const f = await source.get(`/${page}.html`);
      return f && html(f.body);
    }],
  ];

  const match = (pattern, path) => {
    const pp = pattern.split('/').filter(Boolean), sp = path.split('/').filter(Boolean);
    if (pp.length !== sp.length) return null;
    const params = {};
    for (let i = 0; i < pp.length; i++) {
      if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(sp[i]);
      else if (pp[i].toLowerCase() !== sp[i].toLowerCase()) return null;
    }
    return params;
  };

  return {
    async fetch(req) {
      try {
        if (req.method !== 'GET' && req.method !== 'HEAD')
          return new Response('method not allowed', { status: 405 });
        const { pathname } = new URL(req.url);
        for (const [pattern, handler] of routes) {
          const params = match(pattern, pathname);
          if (!params) continue;
          const res = await handler(params, req);
          if (res) return flatten(res);
        }
        if (/\.\w{1,10}$/.test(pathname)) { // 带扩展名的路径：静态文件透传（/assets/*、favicon…）
          const f = await source.get(pathname);
          if (f) return new Response(f.body, { headers: { 'content-type': f.type } });
        }
        return flatten(html(T.notFound({ site }), { status: 404 }));
      } catch (e) {
        return new Response(`500: ${e.message}`, { status: 500 });
      }
    },
  };
}
