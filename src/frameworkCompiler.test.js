import test from 'node:test'
import assert from 'node:assert/strict'
import { compileFrameworkFiles } from './frameworkCompiler.js'

test('transpiles TSX into JavaScript while preserving module imports', () => {
  const result = compileFrameworkFiles({ 'src/App.tsx': "import React from 'react'\nexport default function App() { return <h1>Hello Forge</h1> }" })
  assert.equal(result.ok, true)
  assert.equal(result.outputs.length, 1)
  assert.equal(result.outputs[0].path, 'src/App.js')
  assert.match(result.outputs[0].content, /react\/jsx-runtime/)
  assert.match(result.outputs[0].content, /Hello Forge/)
})

test('reports invalid TypeScript and JSX syntax with file location', () => {
  const result = compileFrameworkFiles({ 'src/Broken.tsx': 'export default function { return <main>Broken</main> }' })
  assert.equal(result.ok, false)
  assert.ok(result.diagnostics.some(item => item.file === 'src/Broken.tsx' && item.code.startsWith('TS')))
})

test('ignores declaration files and reports when no compilable source exists', () => {
  const result = compileFrameworkFiles({ 'src/types.d.ts': 'declare const x: string' })
  assert.equal(result.ok, false)
  assert.equal(result.diagnostics[0].code, 'NO_SOURCE')
})

test('rejects source files that would overwrite the same JavaScript output', () => {
  const result = compileFrameworkFiles({
    'src/App.tsx': 'export const App = () => <main />',
    'src/App.jsx': 'export const App = () => <section />',
  })
  assert.equal(result.ok, false)
  assert.equal(result.outputs.length, 0)
  assert.equal(result.diagnostics.length, 2)
  assert.ok(result.diagnostics.every(item => item.code === 'OUTPUT_COLLISION'))
})

test('enforces source file count and size limits', () => {
  const tooMany = Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`src/${index}.ts`, 'export const value = 1']))
  assert.equal(compileFrameworkFiles(tooMany).diagnostics[0].code, 'FILE_LIMIT')
  assert.equal(compileFrameworkFiles({ 'src/large.ts': 'x'.repeat(2 * 1024 * 1024 + 1) }).diagnostics[0].code, 'SIZE_LIMIT')
})
