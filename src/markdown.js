// Minimal Markdown -> HTML + frontmatter parser (swap for marked etc. if needed)
import { esc } from './util.js';

export function parseDoc(src) {
  const meta = {};
  let body = src;
  const fm = src.match(/^---\n([\s\S]*?)\n---\s*\n?/);
  if (fm) {
    body = src.slice(fm[0].length);
    for (const l of fm[1].split('\n')) {
      const kv = l.match(/^([\w-]+):\s*(.*)$/);
      if (kv) meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  meta.title ??= body.match(/^#{1,6}\s+(.+?)\s*$/m)?.[1];
  return { meta, body };
}

export function md(src) {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)\s"]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)\s"]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)\*([^*]+)\*/g, '$1<em>$2</em>');

  const out = [];
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let i = 0, m;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if ((m = line.match(/^```(\w*)\s*$/))) {
      const buf = []; i++; // code block
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code class="lang-${m[1]}">${esc(buf.join('\n'))}</code></pre>`);
    } else if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {         // heading
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {           // hr
      out.push('<hr>'); i++;
    } else if (/^>\s?/.test(line)) {                            // quote (recursive)
      const buf = [];
      while (i < lines.length && (m = lines[i].match(/^>\s?(.*)$/))) { buf.push(m[1]); i++; }
      out.push(`<blockquote>${md(buf.join('\n'))}</blockquote>`);
    } else if (/^\s*[-*+]\s+/.test(line)) {                     // unordered list
      const buf = [];
      while (i < lines.length && (m = lines[i].match(/^\s*[-*+]\s+(.*)$/))) { buf.push(`<li>${inline(m[1])}</li>`); i++; }
      out.push(`<ul>${buf.join('')}</ul>`);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {                   // ordered list
      const buf = [];
      while (i < lines.length && (m = lines[i].match(/^\s*\d+[.)]\s+(.*)$/))) { buf.push(`<li>${inline(m[1])}</li>`); i++; }
      out.push(`<ol>${buf.join('')}</ol>`);
    } else {                                                    // paragraph
      const buf = [line]; i++;
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s|\s*\d+[.)]\s|\s*(-{3,}|\*{3,})\s*$)/.test(lines[i]))
        buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join('\n'))}</p>`);
    }
  }
  return out.join('\n');
}
