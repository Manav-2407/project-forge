import test from 'node:test'
import assert from 'node:assert/strict'
import { makePreviewDocument } from './previewBuilder.js'
test('inlines linked local stylesheets and classic JavaScript files', () => {
 const result = makePreviewDocument({ 'index.html': '<html><head><link rel="stylesheet" href="./src/styles.css"></head><body><script src="src/main.js"></script></body></html>', 'src/styles.css': 'h1 { color: rebeccapurple; }', 'src/main.js': 'document.body.dataset.ready = "yes"' })
 assert.match(result, /h1 \{ color: rebeccapurple; \}/); assert.match(result, /document\.body\.dataset\.ready/); assert.doesNotMatch(result, /src="src\/main\.js"/)
})
test('keeps external resources untouched but blocks network access', () => {
 const result = makePreviewDocument({ 'index.html': '<html><head><link rel="stylesheet" href="https://example.com/site.css"></head><body><script src="https://example.com/app.js"></script></body></html>' })
 assert.match(result, /https:\/\/example\.com\/site\.css/); assert.match(result, /connect-src 'none'/); assert.match(result, /default-src 'none'/)
})
test('does not inline module scripts or parent-directory paths', () => {
 const result = makePreviewDocument({ 'index.html': '<html><head></head><body><script type="module" src="src/main.js"></script><script src="../outside.js"></script></body></html>', 'src/main.js': 'window.moduleRan = true' })
 assert.match(result, /type="module" src="src\/main\.js"/); assert.match(result, /src="\.\.\/outside\.js"/); assert.doesNotMatch(result, /window\.moduleRan/)
})
test('shows a useful empty state without index.html', () => assert.match(makePreviewDocument({}), /No index\.html found/))
test('escapes closing style and script tags', () => {
 const result = makePreviewDocument({ 'index.html': '<html><head><link rel="stylesheet" href="styles.css"></head><body><script src="app.js"></script></body></html>', 'styles.css': '/* </style> */', 'app.js': 'const closing = "</script>";' })
 assert.match(result, /<\\\/style/); assert.match(result, /<\\\/script/)
})

test('injects generated bundle outputs into the isolated preview document', () => {
  const document = makePreviewDocument({
    'index.html': '<!doctype html><html><head></head><body><main id="app"></main></body></html>',
  }, [
    { path: 'forge-bundle.js', content: 'document.getElementById("app").textContent = "Bundled app";' },
    { path: 'forge-bundle.css', content: '#app { color: red; }' },
  ])
  assert.match(document, /Bundled app/)
  assert.match(document, /#app \{ color: red; \}/)
  assert.match(document, /Content-Security-Policy/)
})

test('injects the React runtime before the compiled application bundle', () => {
 const result = makePreviewDocument(
  { 'index.html': '<html><head></head><body><div id="root"></div></body></html>' },
  [{ path: 'forge-bundle.js', content: 'globalThis.React.createElement("p", null, "App")' }],
  ['globalThis.React = { createElement() {} };', 'globalThis.ReactDOM = {};', 'globalThis.ReactJSXRuntime = {};'],
 )
 assert.ok(result.indexOf('globalThis.React =') < result.indexOf('globalThis.React.createElement'))
 assert.match(result, /Content-Security-Policy/)
})
