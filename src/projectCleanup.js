const PROJECT_STORAGE_PREFIXES = [
  'forge-project-files-v1:',
  'forge-visual-settings-v1:',
  'forge-schema-v1:',
  'forge-publish-checks-v1:',
  'forge-project-plan-v1:',
  'forge-history-v1:',
  'forge-browser-bundle-v1:',
]

const PROJECT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/

/**
 * Remove only the Forge-owned storage entries belonging to one project.
 * Workspace-wide preferences and other projects are deliberately preserved.
 */
export function removeProjectStorage(storage, projectId) {
  if (typeof projectId !== 'string' || !PROJECT_ID_PATTERN.test(projectId)) {
    throw new TypeError('A valid project ID is required.')
  }

  for (const prefix of PROJECT_STORAGE_PREFIXES) {
    storage.removeItem(prefix + projectId)
  }
}
