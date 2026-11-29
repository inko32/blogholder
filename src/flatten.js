// flattenResource: fetches same-origin css/js referenced by HTML and inlines them.
// Pure string processing + standard Response; works on Worker/Bun/Node.
const attr = (tag, name) =>
  tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1];

async function replaceAsync(str, re, fn) {
  const out = []; let last = 0;
  for (const m of str.matchAll(re)) {
    out.push(str.slice(last, m.index), await fn(m[0]));
    last = m.index + m[0].length;
  }
  out.push(str.slice(last));
  return out.join('');
}

export async function flattenResource(res, fetchAsset) {
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
  let html = await res.text();

  html = await replaceAsync(html, /<link\b[^>]*>/gi, async (tag) => {
    if (!/rel\s*=\s*["']stylesheet["']/i.test(tag)) return tag;
    const href = attr(tag, 'href');
    const f = href?.startsWith('/') && await fetchAsset(href);
    return f ? `<style data-href="${href}">\n${f.body}\n</style>` : tag;
  });

  html = await replaceAsync(html, /<script\b[^>]*>\s*<\/script>/gi, async (tag) => {
    const src = attr(tag, 'src');
    const f = src?.startsWith('/') && await fetchAsset(src);
    // keep other attrs (e.g. defer), only strip src
    return f ? tag.replace(/\s*src\s*=\s*["'][^"']*["']/i, '') + `\n${f.body}\n</script>` : tag;
  });

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(html, { status: res.status, headers });
}
