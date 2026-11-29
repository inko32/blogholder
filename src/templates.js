// Templates = plain functions: ({ site, title, content, meta }) => HTML string.
// To restyle: override any of them via createApp({ templates: { blog: myTpl, home: myTpl2 } }).
// css/js use site-absolute paths; flattenResource inlines them into the HTML.
const head = (title) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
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
<body><main><h1>404</h1><p><a href="/">Home</a></p></main></body></html>`,
};
