import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseProjectEntry, createProjectFilePlugin, fingerprintProjectFiles, validateBrowserBundleInputs } from './browserBundlerCore.js'

function createPluginHarness(files) {
  const resolvers = []
  const loaders = []
  createProjectFilePlugin(files).setup({
    onResolve: (options, callback) => resolvers.push({ options, callback }),
    onLoad: (options, callback) => loaders.push({ options, callback }),
  })
  return { resolvers, loaders }
}

test('chooses a conventional TypeScript entry point', () => {
  assert.equal(chooseProjectEntry({ 'src/main.ts': 'import "./app"' }), 'src/main.ts')
  assert.equal(chooseProjectEntry({ 'index.js': 'console.log(1)' }), 'index.js')
  assert.equal(chooseProjectEntry({ 'src/App.tsx': 'export default 1' }), null)
})

test('resolves relative imports from the importing file', () => {
  const harness = createPluginHarness({ 'src/main.ts': '', 'src/lib/math.ts': 'export const answer = 42' })
  const resolver = harness.resolvers[0].callback
  const result = resolver({ kind: 'import-statement', path: './lib/math', importer: 'src/main.ts', namespace: 'forge-project' })
  assert.deepEqual(result, { path: 'src/lib/math.ts', namespace: 'forge-project' })
})

test('rejects package imports instead of accessing the network', () => {
  const harness = createPluginHarness({ 'src/main.ts': '' })
  const resolver = harness.resolvers[0].callback
  const result = resolver({ kind: 'import-statement', path: 'some-package', importer: 'src/main.ts', namespace: 'forge-project' })
  assert.match(result.errors[0].text, /Only relative project imports are allowed/)
})

test('rejects unresolved and escaping relative imports', () => {
  const harness = createPluginHarness({ 'src/main.ts': '' })
  const resolver = harness.resolvers[0].callback
  assert.match(resolver({ kind: 'import-statement', path: './missing', importer: 'src/main.ts', namespace: 'forge-project' }).errors[0].text, /Cannot resolve/)
  assert.match(resolver({ kind: 'import-statement', path: '../../../outside', importer: 'src/main.ts', namespace: 'forge-project' }).errors[0].text, /Cannot resolve/)
})

test('loads source with the correct esbuild loader', () => {
  const harness = createPluginHarness({ 'src/main.tsx': 'const answer: number = 42' })
  const tsxLoader = harness.loaders.find(item => item.options.namespace === 'forge-project').callback
  assert.deepEqual(tsxLoader({ path: 'src/main.tsx' }), { contents: 'const answer: number = 42', loader: 'tsx', resolveDir: 'src' })

  const tsHarness = createPluginHarness({ 'src/main.ts': 'const answer: number = 42' })
  const loader = tsHarness.loaders.find(item => item.options.namespace === 'forge-project').callback
  assert.deepEqual(loader({ path: 'src/main.ts' }), {
    contents: 'const answer: number = 42',
    loader: 'ts',
    resolveDir: 'src',
  })
})

test('validates file count, text contents, path safety and total size', () => {
  assert.equal(validateBrowserBundleInputs({ '../outside.ts': '' }).startsWith('Unsafe'), true)
  assert.equal(validateBrowserBundleInputs({ 'src/main.ts': 42 }), 'Project file "src/main.ts" must contain text.')
  const many = Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`src/${index}.ts`, '']))
  assert.match(validateBrowserBundleInputs(many), /100 project files/)
  assert.match(validateBrowserBundleInputs({ 'src/large.ts': 'x'.repeat(2 * 1024 * 1024 + 1) }), /2 MB/)
  assert.equal(validateBrowserBundleInputs({ 'src/main.ts': 'export const answer = 42' }), null)
})


test('fingerprints project files consistently and detects source changes', () => {
  const first = { 'src/main.ts': 'console.log(1)', 'src/lib.ts': 'export const x = 1' }
  const reordered = { 'src/lib.ts': 'export const x = 1', 'src/main.ts': 'console.log(1)' }
  assert.equal(fingerprintProjectFiles(first), fingerprintProjectFiles(reordered))
  assert.notEqual(fingerprintProjectFiles(first), fingerprintProjectFiles({ ...first, 'src/main.ts': 'console.log(2)' }))
})


test('resolves React runtime imports locally while rejecting other package imports', () => {
  const harness = createPluginHarness({ 'src/main.tsx': '' })
  const resolver = harness.resolvers[0].callback
  assert.deepEqual(resolver({ kind: 'import-statement', path: 'react/jsx-runtime', importer: 'src/main.tsx', namespace: 'forge-project' }), { path: 'react/jsx-runtime', namespace: 'forge-react-runtime' })
  assert.deepEqual(resolver({ kind: 'import-statement', path: 'react-dom/client', importer: 'src/main.tsx', namespace: 'forge-project' }), { path: 'react-dom/client', namespace: 'forge-react-runtime' })
  assert.match(resolver({ kind: 'import-statement', path: 'some-package', importer: 'src/main.tsx', namespace: 'forge-project' }).errors[0].text, /Only relative project imports are allowed/)
})

test('loads virtual React and JSX runtime modules from the isolated preview globals', () => {
  const harness = createPluginHarness({ 'src/main.tsx': '' })
  const loader = harness.loaders.find(item => item.options.namespace === 'forge-react-runtime').callback
  assert.match(loader({ path: 'react' }).contents, /globalThis.React/)
  assert.match(loader({ path: 'react-dom/client' }).contents, /createRoot/)
  assert.match(loader({ path: 'react/jsx-runtime' }).contents, /globalThis.ReactJSXRuntime/)
})
