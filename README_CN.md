# blogholder

个人网站：Cloudflare Worker 驱动，内容放 GitHub 私有仓库；核心只用标准 fetch API，可无缝迁到 Bun/Node。

## 结构

```
worker.js     Cloudflare 入口（只做配置组装）
bun.js        Bun 入口（`bun run bun.js`，自动起服务）
node.js       Node 入口（可选，复用 bun.js 的配置）
src/
  app.js          路由 + 处理器（核心，运行时无关）
  markdown.js     极简 Markdown + frontmatter（不够用可整体换成 marked）
  templates.js    模板 = 普通函数，可被 createApp({templates}) 覆盖
  flatten.js      flattenResource：把 HTML 引用的同源 css/js 内联
  source-github.js  内容源：GitHub 私有仓库（branch=web_root）
  source-fs.js      内容源：本地目录（Bun/Node 用，不进 Worker bundle）
web_root/     示例内容（本地跑就用它）
test/smoke.js 冒烟测试：`node test/smoke.js`
```

## 解耦关键：内容源接口

```js
source.get(path)  // -> { body, type } | null   大小写不敏感，path 以 / 开头
source.list(dir)  // -> [web 路径...]           一层内
```

任何存储（R2 / KV / D1 / 数据库…）实现这两个方法即可接入，`createApp({ source })` 传入。

## 部署到 Cloudflare Worker

```bash
npm i
# 编辑 wrangler.toml：GH_OWNER / GH_REPO / SITE_NAME
npx wrangler secret put GH_TOKEN   # fine-grained PAT，只要 Contents:read
npm run deploy
```

本地调试 Worker：`npm run dev`（token 放 `.dev.vars`，已 gitignore）。

## 迁移到 Bun（或 Node）

```bash
WEB_ROOT=./web_root bun run bun.js   # 读本地目录
bun run bun.js                       # 或不设 WEB_ROOT，沿用 GH_* 读 GitHub
node node.js                         # Node 也行
```

零改动：核心只依赖标准 `fetch`/`Request`/`Response`。

## 站点规则

| 路径 | 行为 |
| --- | --- |
| `/` | `blog/home.md` + **home 模板**（复用博客渲染，css/布局不同） |
| `/blog/` | `blog/index.md` + 自动文章列表（frontmatter `date` 倒序；`home`/`index` 隐藏） |
| `/blog/:slug` | `blog/:slug.md` + blog 模板；`home`/`index` 直接 404 |
| `/qsl/` | `qsl/index.html` |
| `/qsl/:呼号` | `qsl/:呼号.html`，**大小写不敏感**；找不到回 `qsl/404.html` + 404 |
| `/index`、`/index.html` | 301 到 `/`（“转发到 home”在服务端完成） |
| `/xxx` | `web_root/xxx.html` |
| 带扩展名的路径 | 静态透传（`/assets/*`、favicon…），按扩展名给 Content-Type |

所有 HTML 响应都会经过 `flattenResource`：同源 `<link rel=stylesheet>` / `<script src>` 会被内联。未写死任何缓存头；要缓存就在对应 handler 加 `cache-control`。

## 注意

- GitHub git tree 索引在单 isolate/进程内缓存 60s（`source-github.js` 顶部 `TTL`），新 push 的内容最多 60s 生效
- contents API 单文件上限 1MB；大文件（图片/卡片扫描件）建议放 R2/对象存储，在 html 里直接引用外链
- QSL 大小写不敏感由 tree 索引（GitHub）/ 目录回退匹配（fs）实现，两种源行为一致
