const EMPTY_PREVIEW = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#0c1018;color:#e8eaf2;font:16px system-ui;display:grid;place-items:center;min-height:100vh"><main style="max-width:520px;padding:32px;text-align:center"><h1 style="color:#b7a1ff">No index.html found</h1><p>Create an <code>index.html</code> file in Code Studio to see your project here.</p></main></body></html>'
function escapeStyle(content) { return content.replace(/<[/]style/gi, '<' + String.fromCharCode(92) + '/style') }
function escapeScript(content) { return content.replace(/<[/]script/gi, '<' + String.fromCharCode(92) + '/script') }
function localPath(value) { const path = value.trim().replace(/^[.][/]/, '').replace(/^[/]+/, ''); if (!path || path.startsWith('../') || path.includes('://') || path.startsWith('data:') || path.startsWith('#')) return null; return path }
export function makePreviewDocument(files, bundledOutputs = [], runtimeScripts = []) {
  const html = files['index.html']
  if (typeof html !== 'string' || !html.trim()) return EMPTY_PREVIEW
  let document = html
  const inlineStyles = []
  document = document.replace(/<link\b[^>]*>/gi, tag => {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'\s>]+)/i)?.[1]?.toLowerCase()
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]
    if (rel !== 'stylesheet' || !href) return tag
    const path = localPath(href)
    if (!path || typeof files[path] !== 'string') return tag
    inlineStyles.push(files[path]); return ''
  })
  if (!inlineStyles.length) { const fallback = typeof files['styles.css'] === 'string' ? files['styles.css'] : typeof files['src/styles.css'] === 'string' ? files['src/styles.css'] : ''; if (fallback) inlineStyles.push(fallback) }
  const inlineScripts = []
  document = document.replace(/<script\b([^>]*)\bsrc\s*=\s*(["'])([^"']+)\2([^>]*)>[ \t\r\n]*<[/]script[ \t\r\n]*>/gi, (tag, before, quote, src, after) => {
    const path = localPath(src); const isModule = /\btype\s*=\s*["']module["']/i.test(before + after)
    if (!path || isModule || typeof files[path] !== 'string') return tag
    inlineScripts.push('<script' + before + after + '>' + escapeScript(files[path]) + '</script>'); return ''
  })
  const generatedStyles = bundledOutputs.filter(output => output && typeof output.path === 'string' && output.path.endsWith('.css') && typeof output.content === 'string').map(output => output.content)
  const styleTag = [...inlineStyles, ...generatedStyles].map(style => '<style>' + escapeStyle(style) + '</style>').join('\n')
  const security = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; connect-src \'none\'; media-src data: blob:">'
  const headInsert = [security, styleTag].filter(Boolean).join('\n')
  if (/<[/]head>/i.test(document)) document = document.replace(/<[/]head>/i, headInsert + '\n</head>')
  else document = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + headInsert + '</head><body>' + document + '</body></html>'
  const generatedScripts = bundledOutputs.filter(output => output && typeof output.path === 'string' && output.path.endsWith('.js') && typeof output.content === 'string').map(output => '<script>' + escapeScript(output.content) + '</script>')
  const embeddedRuntime = runtimeScripts.filter(script => typeof script === 'string' && script.length > 0).map(script => '<script>' + escapeScript(script) + '</script>')
  const scripts = [...embeddedRuntime, ...inlineScripts, ...generatedScripts].join('\n')
  if (scripts) { if (/<[/]body>/i.test(document)) document = document.replace(/<[/]body>/i, scripts + '\n</body>'); else document += scripts }
  return document
}