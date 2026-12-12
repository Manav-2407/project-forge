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
