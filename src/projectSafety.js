/**
 * Validate a project-relative file path before adding it to a workspace.
 * @param {string} path
 * @returns {string | null}
 */
export function validateProjectPath(path) {
  if (!path || !path.trim()) return 'Enter a file path.'
  if (path.length > 180) return 'File paths must be 180 characters or fewer.'
  if (path.indexOf(String.fromCharCode(92)) !== -1 || [...path].some(character => character.charCodeAt(0) < 32)) return 'Use forward slashes and avoid control characters.'
  if (path.startsWith('/') || path.endsWith('/') || /^[a-zA-Z]:/.test(path)) return 'Use a relative path without a leading or trailing slash or drive letter.'
  const segments = path.split('/')
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) return 'Use a valid relative path without empty, . or .. segments.'
  if (segments.some(segment => ['__proto__', 'prototype', 'constructor'].includes(segment.toLowerCase()))) return 'That file path is reserved.'
  return null
}
