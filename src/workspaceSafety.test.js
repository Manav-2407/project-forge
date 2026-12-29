import test from 'node:test'
import assert from 'node:assert/strict'
import { validateWorkspaceBackup } from './workspaceSafety.js'

const project = { id: 'project_1', name: 'Northstar', description: 'A dashboard', kind: 'Web app', progress: 42 }
const validBackup = (overrides = {}) => ({
  format: 'project-forge-workspace-backup',
  version: 1,
  projects: [project],
  storage: {
    'forge-mode-v1': 'Builder',
    'forge-project-files-v1:project_1': JSON.stringify({ 'index.html': '<h1>Hello</h1>' }),
    'forge-project-plan-v1:project_1': '# Plan',
  },
  ...overrides,
})

test('accepts and normalises a valid workspace backup', () => {
  const result = validateWorkspaceBackup(validBackup())
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.projects[0].id, 'project_1')
    assert.equal(result.storage['forge-projects-v1'].includes('Northstar'), true)
  }
})

test('rejects unsupported backup formats and versions', () => {
  assert.equal(validateWorkspaceBackup({ ...validBackup(), version: 2 }).ok, false)
  assert.equal(validateWorkspaceBackup({ ...validBackup(), format: 'other' }).ok, false)
})

test('rejects duplicate or malformed project IDs', () => {
  assert.match(validateWorkspaceBackup(validBackup({ projects: [project, project] })).error, /duplicate/)
  assert.equal(validateWorkspaceBackup(validBackup({ projects: [{ ...project, id: '../bad' }] })).ok, false)
})

test('rejects unrecognised storage keys and orphaned project data', () => {
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-untrusted-key': 'x' } })).error, /unrecognised/)
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-schema-v1:missing': '{}' } })).error, /not listed/)
})

test('rejects invalid JSON in structured project data', () => {
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-project-files-v1:project_1': '{broken' } })).error, /invalid JSON/)
})

test('rejects non-text storage values and oversized backups', () => {
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-mode-v1': 7 } })).error, /not valid text/)
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-project-plan-v1:project_1': 'x'.repeat(10 * 1024 * 1024 + 1) } })).error, /too large/)
})

test('clamps progress and limits imported display fields', () => {
  const result = validateWorkspaceBackup(validBackup({ projects: [{ ...project, progress: 140, description: 'd'.repeat(1200) }] }))
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.projects[0].progress, 100)
    assert.equal(result.projects[0].description.length, 1000)
  }
})

function makeStorage(initial = {}, failValue = '') {
  const values = new Map(Object.entries(initial))
  return {
    get length() { return values.size },
    key(index) { return [...values.keys()][index] ?? null },
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) {
      if (value === failValue) throw new Error('Storage quota exceeded')
      values.set(key, value)
    },
    removeItem(key) { values.delete(key) },
    snapshot() { return Object.fromEntries(values) },
  }
}

test('replaces Forge storage entries and preserves unrelated browser data', async () => {
  const { replaceWorkspaceStorage } = await import('./workspaceSafety.js')
  const storage = makeStorage({ theme: 'dark', 'forge-old': 'remove-me', 'forge-mode-v1': 'Easy' })
  const result = replaceWorkspaceStorage(storage, { 'forge-mode-v1': 'Developer', 'forge-projects-v1': '[]' })
  assert.equal(result.ok, true)
  assert.deepEqual(storage.snapshot(), { theme: 'dark', 'forge-mode-v1': 'Developer', 'forge-projects-v1': '[]' })
})

test('rolls back the previous Forge workspace when a storage write fails', async () => {
  const { replaceWorkspaceStorage } = await import('./workspaceSafety.js')
  const original = { theme: 'dark', 'forge-projects-v1': '[old]', 'forge-mode-v1': 'Builder' }
  const storage = makeStorage(original, 'force-failure')
  const result = replaceWorkspaceStorage(storage, { 'forge-projects-v1': '[new]', 'forge-extra': 'force-failure' })
  assert.equal(result.ok, false)
  assert.deepEqual(storage.snapshot(), original)
})

test('rejects unsafe project file paths and oversized file collections', () => {
  const unsafe = { '../escape.html': '<h1>no</h1>' }
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-project-files-v1:project_1': JSON.stringify(unsafe) } })).error, /unsafe file path/)
  const huge = { 'index.html': 'x'.repeat(2 * 1024 * 1024 + 1) }
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-project-files-v1:project_1': JSON.stringify(huge) } })).error, /too large/)
})

test('rejects malformed SQL schema and visual settings in backups', () => {
  const badSchema = [{ id: 't', name: 'users', columns: [] }]
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-schema-v1:project_1': JSON.stringify(badSchema) } })).error, /columns/)
  const badVisual = { title: 'Hello', background: 'red; background-image:url(https://example.invalid)' }
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-visual-settings-v1:project_1': JSON.stringify(badVisual) } })).error, /visual editor/)
})

test('rejects malformed history and publish checklist data', () => {
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-history-v1:project_1': JSON.stringify([{ id: '1', label: 'bad', createdAt: 'now', files: { '../bad': 'x' } }]) } })).error, /checkpoint contains invalid files/)
  assert.match(validateWorkspaceBackup(validBackup({ storage: { 'forge-publish-checks-v1:project_1': '[true,false]' } })).error, /checklist/)
})

test('accepts valid project exports and rejects unsupported or unsafe exports', async () => {
  const { validateProjectFileExport } = await import('./workspaceSafety.js')
  const valid = { format: 'project-forge-file-export', version: 1, files: { 'index.html': '<h1>Hi</h1>', 'styles.css': 'body{}' } }
  assert.equal(validateProjectFileExport(valid).ok, true)
  assert.match(validateProjectFileExport({ ...valid, version: 2 }).error, /supported Forge project export/)
  assert.match(validateProjectFileExport({ ...valid, files: { '../private.txt': 'x' } }).error, /unsafe file path/)
  assert.match(validateProjectFileExport({ ...valid, files: {} }).error, /contains no files/)
})

test('validates raw project file maps before local restore', async () => {
  const { validateProjectFiles } = await import('./workspaceSafety.js')
  assert.equal(validateProjectFiles({ 'index.html': '<h1>Safe</h1>' }).ok, true)
  assert.match(validateProjectFiles({ '../outside.html': 'x' }).error, /unsafe file path/)
  assert.match(validateProjectFiles({ 'Page.tsx': 'a', 'page.tsx': 'b' }).error, /duplicate file paths/)
})


test('accepts valid saved browser bundles and rejects unsafe output paths', () => {
  const bundle = {
    version: 1,
    sourceFingerprint: '0123456789abcdef',
    outputs: [{ path: 'forge-bundle.js', content: 'document.body.textContent = "ok"' }],
  }
  const valid = validBackup({ storage: { 'forge-browser-bundle-v1:project_1': JSON.stringify(bundle) } })
  assert.equal(validateWorkspaceBackup(valid).ok, true)
  const invalid = validBackup({ storage: { 'forge-browser-bundle-v1:project_1': JSON.stringify({ ...bundle, outputs: [{ path: '../escape.js', content: 'x' }] }) } })
  assert.match(validateWorkspaceBackup(invalid).error, /invalid output file/)
})
