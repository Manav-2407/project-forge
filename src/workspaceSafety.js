import { validateProjectPath } from './projectSafety.js'
import { validateSchemaDraft } from './schemaSafety.js'

const MAX_PROJECTS = 100
const MAX_STORAGE_CHARS = 10 * 1024 * 1024
const PROJECT_STORAGE_PREFIXES = [
  'forge-project-files-v1:',
  'forge-project-plan-v1:',
  'forge-visual-settings-v1:',
  'forge-schema-v1:',
  'forge-publish-checks-v1:',
  'forge-history-v1:',
  'forge-browser-bundle-v1:',
]
const GLOBAL_STORAGE_KEYS = new Set(['forge-mode-v1', 'forge-projects-v1', 'forge-code-files-v1'])

function validateFileMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'A project file collection is invalid.'
  const entries = Object.entries(value)
  if (entries.length > 500) return 'A project contains too many files (maximum 500).'
  const seen = new Set()
  let total = 0
  for (const [path, content] of entries) {
    const pathError = validateProjectPath(path)
    if (pathError) return 'A project contains an unsafe file path: ' + pathError
    if (seen.has(path.toLowerCase())) return 'A project contains duplicate file paths.'
    seen.add(path.toLowerCase())
    if (typeof content !== 'string') return 'Project file contents must be text.'
    if (content.length > 2 * 1024 * 1024) return 'A project file is too large (maximum 2 MB per file).'
    total += path.length + content.length
    if (total > 8 * 1024 * 1024) return 'A project file collection is too large (maximum 8 MB).'
  }
  return null
}

function validateStructuredEntry(key, value) {
  if (key.startsWith('forge-browser-bundle-v1:')) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'A saved browser bundle is invalid.' }
    if (value.version !== 1 || typeof value.sourceFingerprint !== 'string' || !/^[a-f0-9]{16}$/.test(value.sourceFingerprint) || !Array.isArray(value.outputs) || value.outputs.length > 10) {
      return { error: 'A saved browser bundle has an unsupported format.' }
    }
    let total = 0
    for (const output of value.outputs) {
      if (!output || typeof output !== 'object' || Array.isArray(output) || typeof output.path !== 'string' || !/^[a-zA-Z0-9._-]+\\.(js|css)$/.test(output.path) || typeof output.content !== 'string') {
        return { error: 'A saved browser bundle contains an invalid output file.' }
      }
      total += output.path.length + output.content.length
      if (total > 4 * 1024 * 1024) return { error: 'A saved browser bundle is too large to restore.' }
    }
    return { value }
  }
  if (key.startsWith('forge-project-files-v1:') || key === 'forge-code-files-v1') {
    const error = validateFileMap(value)
    return error ? { error } : { value }
  }
  if (key.startsWith('forge-history-v1:')) {
    if (!Array.isArray(value) || value.length > 15) return { error: 'Project history must contain at most 15 checkpoints.' }
    for (const checkpoint of value) {
      if (!checkpoint || typeof checkpoint !== 'object' || Array.isArray(checkpoint) || typeof checkpoint.id !== 'string' || typeof checkpoint.label !== 'string' || typeof checkpoint.createdAt !== 'string') return { error: 'A project checkpoint is invalid.' }
      const error = validateFileMap(checkpoint.files)
      if (error) return { error: 'A checkpoint contains invalid files: ' + error }
    }
    return { value }
  }
  if (key.startsWith('forge-schema-v1:')) {
    const result = validateSchemaDraft(value)
    return result.ok ? { value: result.tables } : { error: result.error }
  }
  if (key.startsWith('forge-publish-checks-v1:')) {
    if (!Array.isArray(value) || value.length !== 6 || value.some(item => typeof item !== 'boolean')) return { error: 'The publishing checklist data is invalid.' }
    return { value }
  }
  if (key.startsWith('forge-visual-settings-v1:')) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'The visual editor settings are invalid.' }
    const allowed = {
      title: item => typeof item === 'string' && item.length <= 100,
      subtitle: item => typeof item === 'string' && item.length <= 240,
      button: item => typeof item === 'string' && item.length <= 32,
      background: item => ['#0b0d14', '#071824', '#0c1a15', '#f5f6fb'].includes(item),
      accent: item => ['#a78bfa', '#5dd6d0', '#8dd7a7', '#6553d8'].includes(item),
      alignment: item => item === 'left' || item === 'center',
    }
    for (const [field, item] of Object.entries(value)) {
      if (!allowed[field] || !allowed[field](item)) return { error: 'The visual editor backup contains an unsupported setting.' }
    }
    return { value }
  }
  if (key.startsWith('forge-project-plan-v1:')) {
    if (value.length > 500000) return { error: 'A project plan is too large to restore.' }
    return { value }
  }
  return { value }
}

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
  for (const [key, rawValue] of Object.entries(rawStorage)) {
    let value = rawValue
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
      let parsed
      try { parsed = JSON.parse(value) } catch { return { ok: false, error: 'A project data entry contains invalid JSON.' } }
      const checked = validateStructuredEntry(key, parsed)
      if (checked.error) return { ok: false, error: checked.error }
      if (checked.value !== parsed) value = JSON.stringify(checked.value)
    }
    if (key === 'forge-code-files-v1') {
      let parsed
      try { parsed = JSON.parse(value) } catch { return { ok: false, error: 'Legacy project files contain invalid JSON.' } }
      const checked = validateStructuredEntry(key, parsed)
      if (checked.error) return { ok: false, error: checked.error }
      value = JSON.stringify(checked.value)
    }
    totalChars += key.length + value.length
    if (totalChars > MAX_STORAGE_CHARS) return { ok: false, error: 'This backup is too large to restore safely (maximum 10 MB of stored text).' }
    storage[key] = value
  }

  storage['forge-projects-v1'] = JSON.stringify(projects)
  return { ok: true, projects, storage }
}

/**
 * Replace Forge-owned browser storage entries and roll back if a write fails.
 * @param {{length:number,key:(index:number)=>string|null,getItem:(key:string)=>string|null,setItem:(key:string,value:string)=>void,removeItem:(key:string)=>void}} storageApi
 * @param {Record<string,string>} nextStorage
 * @returns {{ok:boolean}}
 */
export function replaceWorkspaceStorage(storageApi, nextStorage) {
  const previous = {}
  for (let index = 0; index < storageApi.length; index++) {
    const key = storageApi.key(index)
    if (key?.startsWith('forge-')) {
      const value = storageApi.getItem(key)
      if (value !== null) previous[key] = value
    }
  }

  try {
    for (const [key, value] of Object.entries(nextStorage)) storageApi.setItem(key, value)
    for (const key of Object.keys(previous)) {
      if (!Object.prototype.hasOwnProperty.call(nextStorage, key)) storageApi.removeItem(key)
    }
    return { ok: true }
  } catch {
    try {
      const currentKeys = []
      for (let index = 0; index < storageApi.length; index++) {
        const key = storageApi.key(index)
        if (key?.startsWith('forge-')) currentKeys.push(key)
      }
      for (const key of currentKeys) storageApi.removeItem(key)
      for (const [key, value] of Object.entries(previous)) storageApi.setItem(key, value)
    } catch {
      // The browser may be out of storage; report failure to the caller.
    }
    return { ok: false }
  }
}

/** Validate a portable Code Studio project export before replacing local files. */
export function validateProjectFileExport(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, error: 'Invalid project export file.' }
  const payload = /** @type {Record<string, unknown>} */ (input)
  if (payload.format !== 'project-forge-file-export' || payload.version !== 1) return { ok: false, error: 'This is not a supported Forge project export.' }
  const error = validateFileMap(payload.files)
  if (error) return { ok: false, error }
  if (Object.keys(payload.files).length < 1) return { ok: false, error: 'This project export contains no files.' }
  return { ok: true, files: payload.files }
}

/** Validate a raw project file map loaded from local storage or an import. */
export function validateProjectFiles(input) {
  const error = validateFileMap(input)
  return error ? { ok: false, error } : { ok: true, files: input }
}
