/**
 * Validate a project-relative file path before adding it to a workspace.
 * @param {string} path
 * @returns {string | null}
 */
export function validateProjectPath(path) {
  if (!path) return 'Enter a file path.'
  if (path.length > 180) return 'File paths must be 180 characters or fewer.'
  if (path.includes('\\\\') || /[\\u0000-\\u001f]/.test(path)) return 'Use forward slashes and avoid control characters.'
  const segments = path.split('/')
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) return 'Use a valid relative path without empty, . or .. segments.'
  if (segments.some(segment => ['__proto__', 'prototype', 'constructor'].includes(segment.toLowerCase()))) return 'That file path is reserved.'
  return null
}
