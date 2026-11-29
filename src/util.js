// Small utilities: runtime-agnostic
export const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const MIME = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript',
  json: 'application/json', xml: 'application/xml', txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8', svg: 'image/svg+xml', png: 'image/png',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  avif: 'image/avif', ico: 'image/x-icon', pdf: 'application/pdf',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
};
export const mime = (p) =>
  MIME[p.split(/[?#]/)[0].split('.').pop().toLowerCase()] ?? 'application/octet-stream';
