const MAX_PROJECTS = 100
const MAX_STORAGE_CHARS = 10 * 1024 * 1024
const PROJECT_STORAGE_PREFIXES = [
  'forge-project-files-v1:',
  'forge-project-plan-v1:',
  'forge-visual-settings-v1:',
  'forge-schema-v1:',
  'forge-publish-checks-v1:',
  'forge-history-v1:',
]
const GLOBAL_STORAGE_KEYS = new Set(['forge-mode-v1', 'forge-projects-v1', 'forge-code-files-v1'])

/**
 * Validate and normalise an imported workspace backup without changing storage.
 * @param {unknown} input
 * @returns {{ ok: true, projects: Array<{id:string,name:string,description:string,kind:string,updated:string,initials:string,tone:string,progress:number}>, storage: Record<string,string> } | { ok:false, error:string }}
 */
export function validateWorkspaceBackup(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Invalid backup file.' }
  }

  const backup = /** @type {Record<string, unknown>} */ (input)
  if (backup.format !== 'project-forge-workspace-backup' || backup.version !== 1 || !Array.isArray(backup.projects) || !backup.storage || typeof backup.storage !== 'object' || Array.isArray(backup.storage)) {
    return { ok: false, error: 'This file is not a supported Forge workspace backup.' }
  }
  if (backup.projects.length > MAX_PROJECTS) return { ok: false, error: 'This backup contains too many projects (maximum 100).' }

  const ids = new Set()
  const projects = []
  for (const item of backup.projects) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return { ok: false, error: 'A project entry is invalid.' }
    const project = /** @type {Record<string, unknown>} */ (item)
    if (typeof project.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(project.id) || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 120) {
      return { ok: false, error: 'A project has an invalid ID or name.' }
    }
    if (ids.has(project.id)) return { ok: false, error: 'This backup contains duplicate project IDs.' }
    ids.add(project.id)
    projects.push({
      id: project.id,
      name: project.name.trim(),
      description: typeof project.description === 'string' ? project.description.slice(0, 1000) : '',
      kind: typeof project.kind === 'string' ? project.kind.slice(0, 40) : 'Web app',
      updated: typeof project.updated === 'string' ? project.updated.slice(0, 80) : 'Restored backup',
      initials: typeof project.initials === 'string' ? project.initials.slice(0, 4) : project.name.trim().charAt(0).toUpperCase(),
      tone: typeof project.tone === 'string' && /^[a-z-]{1,24}$/.test(project.tone) ? project.tone : 'violet',
      progress: typeof project.progress === 'number' && Number.isFinite(project.progress) ? Math.max(0, Math.min(100, project.progress)) : 0,
    })
  }

  const rawStorage = /** @type {Record<string, unknown>} */ (backup.storage)
  const storage = {}
  let totalChars = 0
  for (const [key, value] of Object.entries(rawStorage)) {
    if (typeof value !== 'string') return { ok: false, error: 'A saved workspace entry is not valid text.' }
    const isGlobal = GLOBAL_STORAGE_KEYS.has(key)
    const prefix = PROJECT_STORAGE_PREFIXES.find(candidate => key.startsWith(candidate))
    if (!isGlobal && !prefix) return { ok: false, error: 'The backup contains an unrecognised workspace entry.' }
    if (prefix) {
      const projectId = key.slice(prefix.length)
      if (!ids.has(projectId)) return { ok: false, error: 'The backup contains data for a project that is not listed.' }
    }
    if (key === 'forge-mode-v1' && !['Easy', 'Builder', 'Developer'].includes(value)) {
      return { ok: false, error: 'The saved build mode is invalid.' }
    }
    if (prefix && !key.startsWith('forge-project-plan-v1:')) {
      try { JSON.parse(value) } catch { return { ok: false, error: 'A project data entry contains invalid JSON.' } }
    }
    totalChars += key.length + value.length
    if (totalChars > MAX_STORAGE_CHARS) return { ok: false, error: 'This backup is too large to restore safely (maximum 10 MB of stored text).' }
    storage[key] = value
  }

  storage['forge-projects-v1'] = JSON.stringify(projects)
  return { ok: true, projects, storage }
}
