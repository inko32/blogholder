// 模板 = 普通函数：({ site, title, content, meta }) => HTML 字符串。
// 换主题：createApp({ templates: { blog: myTpl, home: myTpl2 } }) 覆盖任意一个即可。
// css/js 写相对本站的绝对路径，flattenResource 会把它们内联进 HTML。
const head = (title) => `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>`;

export const templates = {
  blog: ({ site, title, content }) => `${head(`${title} · ${site.name}`)}
<link rel="stylesheet" href="/assets/blog.css"></head>
<body><nav><a href="/">${site.name}</a> · <a href="/blog/">blog</a></nav>
<main>${content}</main></body></html>`,

  home: ({ site, content }) => `${head(site.name)}
<link rel="stylesheet" href="/assets/home.css"></head>
<body><main>${content}</main></body></html>`,

  notFound: ({ site }) => `${head(`404 · ${site.name}`)}
<link rel="stylesheet" href="/assets/blog.css"></head>
<body><main><h1>404</h1><p><a href="/">回首页</a></p></main></body></html>`,
};
