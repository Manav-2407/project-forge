import test from 'node:test'
import assert from 'node:assert/strict'
import { validateProjectPath } from './projectSafety.js'

test('accepts normal project file paths', () => {
  assert.equal(validateProjectPath('index.html'), null)
  assert.equal(validateProjectPath('src/pages/HomePage.tsx'), null)
  assert.equal(validateProjectPath('assets/images/logo.svg'), null)
})

test('rejects empty paths', () => {
  assert.match(validateProjectPath(''), /Enter a file path/)
  assert.match(validateProjectPath('   '), /Enter a file path/)
})

test('rejects paths that are too long', () => {
  assert.match(validateProjectPath('a'.repeat(181)), /180 characters/)
})

test('rejects Windows separators and control characters', () => {
  assert.match(validateProjectPath('src\\page.tsx'), /forward slashes/)
  assert.match(validateProjectPath('src/\npage.tsx'), /control characters/)
})

test('rejects traversal and empty path segments', () => {
  assert.match(validateProjectPath('../secret.txt'), /relative path/)
  assert.match(validateProjectPath('src/../secret.txt'), /relative path/)
  assert.match(validateProjectPath('src//page.tsx'), /relative path/)
  assert.match(validateProjectPath('/absolute/file.txt'), /leading or trailing slash/)
  assert.match(validateProjectPath('folder/file.txt/'), /leading or trailing slash/)
  assert.match(validateProjectPath('C:/Users/example/file.txt'), /drive letter/)
})

test('rejects reserved object property names', () => {
  assert.match(validateProjectPath('__proto__/file.txt'), /reserved/)
  assert.match(validateProjectPath('src/constructor'), /reserved/)
})
