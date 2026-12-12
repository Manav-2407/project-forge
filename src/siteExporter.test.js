import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStandaloneSite } from './siteExporter.js'
test('exports local linked CSS and classic JavaScript as a single HTML document', () => {
 const html = buildStandaloneSite({ 'index.html': '<html><head><link rel="stylesheet" href="src/styles.css"></head><body><script src="src/main.js"></script></body></html>', 'src/styles.css': 'body { color: purple; }', 'src/main.js': 'window.forgeReady = true' })
 assert.match(html, /body \{ color: purple; \}/); assert.match(html, /window\.forgeReady = true/); assert.doesNotMatch(html, /src="src\/main\.js"/); assert.doesNotMatch(html, /href="src\/styles\.css"/)
})
test('preserves remote resources and module scripts', () => {
 const html = buildStandaloneSite({ 'index.html': '<html><head><link rel="stylesheet" href="https://cdn.example/style.css"></head><body><script type="module" src="src/main.js"></script></body></html>', 'src/main.js': 'import x from "x"' })
 assert.match(html, /https:\/\/cdn\.example\/style\.css/); assert.match(html, /type="module" src="src\/main\.js"/)
})
test('safely escapes closing tags inside local assets', () => {
 const html = buildStandaloneSite({ 'index.html': '<html><head><link rel="stylesheet" href="styles.css"></head><body><script src="app.js"></script></body></html>', 'styles.css': '/* </style> */', 'app.js': 'const x = "</script>"' })
 assert.match(html, /<\\\/style/); assert.match(html, /<\\\/script/)
})