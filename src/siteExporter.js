function escapeStyle(value) { return value.replace(/<\/style/gi, '<\\/style') }
function escapeScript(value) { return value.replace(/<\/script/gi, '<\\/script') }
function localPath(value) { const path = value.trim().replace(/^\.\//, '').replace(/^\/+/, ''); if (!path || path.startsWith('../') || path.includes('://') || path.startsWith('data:') || path.startsWith('#')) return null; return path }
export function buildStandaloneSite(files) {
  let html = typeof files['index.html'] === 'string' && files['index.html'].trim() ? files['index.html'] : '<!doctype html><html><head><title>My Forge site</title></head><body><h1>Start building in Forge</h1></body></html>'
  const styles = []
  html = html.replace(/<link\b[^>]*>/gi, tag => { const rel = tag.match(/\brel\s*=\s*["']?([^"'\s>]+)/i)?.[1]?.toLowerCase(); const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]; if (rel !== 'stylesheet' || !href) return tag; const path = localPath(href); if (!path || typeof files[path] !== 'string') return tag; styles.push(files[path]); return '' })
  if (!styles.length) { const fallback = typeof files['styles.css'] === 'string' ? files['styles.css'] : typeof files['src/styles.css'] === 'string' ? files['src/styles.css'] : ''; if (fallback) styles.push(fallback) }
  const scripts = []
  html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*(["'])([^"']+)\2([^>]*)>\s*<\/script\s*>/gi, (tag, before, quote, src, after) => { const path = localPath(src); const isModule = /\btype\s*=\s*["']module["']/i.test(before + after); if (!path || isModule || typeof files[path] !== 'string') return tag; scripts.push('<script' + before + after + '>' + escapeScript(files[path]) + '</script>'); return '' })
  const styleTag = styles.map(value => '<style>\n' + escapeStyle(value) + '\n</style>').join('\n')
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, styleTag + '\n</head>')
  else html = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styleTag + '</head><body>' + html + '</body></html>'
  if (scripts.length) { const bundle = scripts.join('\n'); if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, bundle + '\n</body>'); else html += bundle }
  return html
}