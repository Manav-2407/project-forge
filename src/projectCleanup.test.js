import test from 'node:test'
import assert from 'node:assert/strict'
import { removeProjectStorage } from './projectCleanup.js'

function createStorage(initialEntries) {
  const values = new Map(Object.entries(initialEntries))
  return {
    values,
    removeItem(key) { values.delete(key) },
  }
}

test('removes every project-scoped Forge entry, including history and browser bundles', () => {
  const storage = createStorage({
    'forge-project-files-v1:alpha': 'files',
    'forge-visual-settings-v1:alpha': 'visual',
    'forge-schema-v1:alpha': 'schema',
    'forge-publish-checks-v1:alpha': 'publish',
    'forge-project-plan-v1:alpha': 'plan',
    'forge-history-v1:alpha': 'history',
    'forge-browser-bundle-v1:alpha': 'bundle',
    'forge-project-files-v1:beta': 'other project',
    'forge-projects-v1': 'workspace metadata',
    'forge-mode-v1': 'Builder',
  })

  removeProjectStorage(storage, 'alpha')

  assert.deepEqual([...storage.values.keys()].sort(), [
    'forge-mode-v1',
    'forge-project-files-v1:beta',
    'forge-projects-v1',
  ])
})

test('rejects invalid project IDs before touching storage', () => {
  const storage = createStorage({ 'forge-project-files-v1:alpha': 'files' })

  assert.throws(() => removeProjectStorage(storage, '../alpha'), TypeError)
  assert.equal(storage.values.get('forge-project-files-v1:alpha'), 'files')
})
