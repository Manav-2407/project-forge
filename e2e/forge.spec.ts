import { test, expect } from '@playwright/test'

async function createProject(page, name: string) {
  await page.goto('/')
  await page.locator('.create-button').click()
  const modal = page.locator('.create-modal')
  await modal.getByLabel('Project name').fill(name)
  await modal.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Visual editor\./ })).toBeVisible()
}

test('creates a project, saves a visual edit and renders it in preview', async ({ page }) => {
  await createProject(page, 'E2E Alpha')
  await page.getByLabel('Headline').fill('Alpha Mission')
  await expect.poll(() => page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('forge-projects-v1') || '[]')
    const project = projects.find((item: { name: string }) => item.name === 'E2E Alpha')
    if (!project) return false
    const files = JSON.parse(localStorage.getItem(`forge-project-files-v1:${project.id}`) || '{}')
    return files['index.html']?.includes('Alpha Mission') === true
  })).toBe(true)

  await page.getByRole('button', { name: 'Live preview' }).click()
  await expect(page.frameLocator('iframe.preview-frame').locator('h1')).toHaveText('Alpha Mission')
})

test('imports a project only after saving a recovery checkpoint', async ({ page }) => {
  await createProject(page, 'E2E Import')
  await page.getByRole('button', { name: 'Code studio', exact: true }).click()
  page.on('dialog', dialog => dialog.accept())

  const projectExport = {
    format: 'project-forge-file-export',
    version: 1,
    files: {
      'index.html': '<!doctype html><html><head><title>Imported</title></head><body><h1>Imported page</h1></body></html>',
      'styles.css': 'body { font-family: sans-serif; }',
    },
  }
  await page.locator('.code-import input').setInputFiles({
    name: 'project-export.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(projectExport)),
  })

  await expect(page.getByLabel('Edit index.html')).toHaveValue(/Imported page/)
  await page.getByRole('button', { name: /History/ }).click()
  await expect(page.getByRole('region', { name: 'Project version history' })).toContainText('Before project import')
})

test('rejects unsafe file paths and supports the create-project shortcut', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Control+k')
  await expect(page.locator('.create-modal')).toBeVisible()
  await page.locator('.create-modal').getByRole('button', { name: 'Cancel' }).click()

  await createProject(page, 'E2E Unsafe')
  await page.getByRole('button', { name: 'Code studio', exact: true }).click()
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByLabel('File path').fill('../escape.js')
  await page.getByRole('button', { name: 'Add file' }).click()
  await expect(page.locator('.code-toolbar-status')).toContainText('valid relative path')
  await expect(page.getByRole('button', { name: 'escape.js' })).toHaveCount(0)
})

test('keeps each project editor state separate when switching projects', async ({ page }) => {
  await createProject(page, 'E2E Switch Alpha')
  await page.getByLabel('Headline').fill('Alpha only headline')
  await page.locator('.project-context-select').selectOption({ label: 'E2E Switch Alpha' })
  await expect(page.getByLabel('Headline')).toHaveValue('Alpha only headline')
  await page.locator('.create-button').click()
  const modal = page.locator('.create-modal')
  await modal.getByLabel('Project name').fill('E2E Switch Beta')
  await modal.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(page.getByLabel('Headline')).toBeVisible()
  await page.getByLabel('Headline').fill('Beta only headline')
  await page.locator('.project-context-select').selectOption({ label: 'E2E Switch Alpha' })
  await expect(page.getByLabel('Headline')).toHaveValue('Alpha only headline')
  await page.locator('.project-context-select').selectOption({ label: 'E2E Switch Beta' })
  await expect(page.getByLabel('Headline')).toHaveValue('Beta only headline')
})

test('exports and restores a complete workspace backup in the browser', async ({ page }) => {
  await createProject(page, 'Backup Northstar')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /Export workspace backup/ }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('project-forge-workspace-backup.json')
  const backupPath = await download.path()
  expect(backupPath).toBeTruthy()
  const fs = await import('node:fs/promises')
  const backup = JSON.parse(await fs.readFile(backupPath!, 'utf8'))
  expect(backup.format).toBe('project-forge-workspace-backup')
  expect(backup.projects.map((project: { name: string }) => project.name)).toContain('Backup Northstar')
  page.on('dialog', dialog => dialog.accept())
  await page.locator('.create-button').click()
  const modal = page.locator('.create-modal')
  await modal.getByLabel('Project name').fill('Temporary Project')
  await modal.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(page.locator('.project-context-select')).toContainText('Temporary Project')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('.settings-import input').setInputFiles({
    name: 'forge-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.locator('.project-context-select')).not.toContainText('Temporary Project')
  await expect(page.locator('.project-context-select')).toContainText('Backup Northstar')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forge-projects-v1') || '[]').some((project: { name: string }) => project.name === 'Temporary Project'))).toBe(false)
})

test('rejects an invalid workspace backup without changing existing projects', async ({ page }) => {
  await createProject(page, 'Existing Project')
  page.on('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('.settings-import input').setInputFiles({
    name: 'invalid-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'not-a-forge-backup', version: 99, projects: [], storage: {} })),
  })
  await expect(page.locator('.project-context-select')).toContainText('Existing Project')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forge-projects-v1') || '[]').length)).toBe(1)
})

test('previews linked local CSS and JavaScript without network access', async ({ page }) => {
  await createProject(page, 'E2E Local Preview')
  await page.evaluate(() => {
    const projectId = (document.querySelector('.project-context-select') as HTMLSelectElement).value
    const files = {
      'index.html': '<!doctype html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1 id="headline">Before script</h1><script src="app.js"></script></body></html>',
      'styles.css': '#headline { color: rgb(12, 34, 56); }',
      'app.js': "document.getElementById('headline').textContent = 'Local script ran'",
    }
    localStorage.setItem(`forge-project-files-v1:${projectId}`, JSON.stringify(files))
  })
  await page.getByRole('button', { name: 'Live preview', exact: true }).click()
  const frame = page.frameLocator('iframe.preview-frame')
  await expect(frame.locator('#headline')).toHaveText('Local script ran')
  await expect(frame.locator('#headline')).toHaveCSS('color', 'rgb(12, 34, 56)')
  const csp = await frame.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("connect-src 'none'")
})

test('exports a standalone website with its local CSS and JavaScript bundled', async ({ page }) => {
  await createProject(page, 'E2E Export')
  await page.evaluate(() => {
    const projectId = (document.querySelector('.project-context-select') as HTMLSelectElement).value
    localStorage.setItem(`forge-project-files-v1:${projectId}`, JSON.stringify({
      'index.html': '<html><head><link rel="stylesheet" href="styles.css"></head><body><h1>Export test</h1><script src="app.js"></script></body></html>',
      'styles.css': 'h1 { color: teal; }',
      'app.js': 'window.exportedApp = true',
    }))
  })
  await page.getByRole('button', { name: 'Export website', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /Download HTML/ }).click()
  const download = await downloadPromise
  const path = await download.path()
  const fs = await import('node:fs/promises')
  const html = await fs.readFile(path!, 'utf8')
  expect(html).toContain('h1 { color: teal; }')
  expect(html).toContain('window.exportedApp = true')
  expect(html).not.toContain('src="app.js"')
})

test('recovers safely when saved publish checklist data is malformed', async ({ page }) => {
  await createProject(page, 'E2E Safe Export')
  await page.evaluate(() => {
    const projectId = (document.querySelector('.project-context-select') as HTMLSelectElement).value
    localStorage.setItem(`forge-publish-checks-v1:${projectId}`, '{"unexpected":true}')
    localStorage.setItem(`forge-project-files-v1:${projectId}`, JSON.stringify({
      'index.html': '<!doctype html><html><head><title>Safe export</title></head><body><h1>Safe export</h1></body></html>',
    }))
  })
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.getByRole('button', { name: 'Export website', exact: true }).click()
  await expect(page.getByText('0 of 6 checks complete')).toBeVisible()
  await expect(page.getByRole('button', { name: /Download HTML/ })).toBeEnabled()
  expect(pageErrors).toEqual([])
})

test('dashboard template has working task interactions and visual edits preserve sections', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Templates', exact: true }).click()
  await page.getByRole('button', { name: /SaaS dashboard/ }).click()
  const modal = page.locator('.create-modal')
  await modal.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(page.getByLabel('Headline')).toHaveValue('Good work starts with clarity.')
  await page.getByLabel('Headline').fill('My working dashboard')
  await expect.poll(() => page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('forge-projects-v1') || '[]')[0]
    const files = JSON.parse(localStorage.getItem(`forge-project-files-v1:${project.id}`) || '{}')
    return files['index.html']?.includes('task-form') && files['index.html']?.includes('task-list') && files['index.html']?.includes('My working dashboard') && files['app.js']?.includes("addEventListener('submit'")
  })).toBe(true)
  const previewErrors: string[] = []
  page.on('pageerror', error => previewErrors.push(error.message))
  await page.getByRole('button', { name: 'Live preview', exact: true }).click()
  const frame = page.frameLocator('iframe.preview-frame')
  await expect(frame.locator('#task-form')).toBeVisible()
  const runtime = await frame.locator('#task-form').evaluate(() => ({
    readyState: document.readyState,
    scripts: Array.from(document.scripts).map(script => script.textContent || script.src),
    input: Boolean(document.getElementById('task-input')),
    list: Boolean(document.getElementById('task-list')),
  }))
  console.log('Dashboard preview runtime:', JSON.stringify(runtime))
  await frame.getByLabel('New task').fill('Test a real task')
  await frame.getByRole('button', { name: 'Add task' }).click()
  await expect(frame.locator('#task-list')).toContainText('Test a real task')
  expect(previewErrors).toEqual([])
})

test('compiles the starter TSX source and exports transpiled JavaScript', async ({ page }) => {
  await createProject(page, 'E2E Compiler')
  await page.getByRole('button', { name: 'Code studio', exact: true }).click()
  await page.locator('.advanced-build-tools > summary').click()
  await page.getByRole('button', { name: 'New file', exact: true }).click()
  await page.getByLabel('File path').fill('src/pages/HomePage.tsx')
  await page.getByRole('button', { name: 'Add file', exact: true }).click()
  await page.getByLabel('Edit src/pages/HomePage.tsx').fill("export default function HomePage() { return <main><h1>Forge compiler test</h1></main> }")
  await page.getByRole('button', { name: 'Transpile source', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Transpilation successful')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export build', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('e2e-compiler-build.json')
  const path = await download.path()
  const fs = await import('node:fs/promises')
  const build = JSON.parse(await fs.readFile(path!, 'utf8'))
  expect(build.format).toBe('project-forge-transpiled-build')
  expect(build.outputs.some((file: { path: string }) => file.path === 'src/pages/HomePage.js')).toBe(true)
  expect(build.outputs.find((file: { path: string }) => file.path === 'src/pages/HomePage.js').content).toContain('react/jsx-runtime')
})


test('runs React TSX apps with relative imports inside the isolated preview', async ({ page }) => {
  await createProject(page, 'E2E Browser Bundler')
  await page.getByRole('button', { name: 'Code studio', exact: true }).click()

  await page.locator('[title="index.html"]').click()
  await page.getByLabel('Edit index.html').fill('<!doctype html><html><head></head><body><div id="root"></div></body></html>')

  await page.getByRole('button', { name: 'New file', exact: true }).click()
  await page.getByLabel('File path').fill('src/main.tsx')
  await page.getByRole('button', { name: 'Add file', exact: true }).click()
  await page.getByLabel('Edit src/main.tsx').fill(`import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { answer } from './answer'
function App() {
  const [count, setCount] = useState(answer)
  return <main><h1>React works</h1><button onClick={() => setCount(value => value + 1)}>{count}</button></main>
}
createRoot(document.getElementById('root')!).render(<App />)`)

  await page.getByRole('button', { name: 'New file', exact: true }).click()
  await page.getByLabel('File path').fill('src/answer.ts')
  await page.getByRole('button', { name: 'Add file', exact: true }).click()
  await page.getByLabel('Edit src/answer.ts').fill('export const answer: number = 42')

  await page.locator('.advanced-build-tools > summary').click()
  await page.getByRole('button', { name: 'Bundle project', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Bundle generated', { timeout: 30000 })
  await page.getByRole('button', { name: 'Live preview', exact: true }).click()
  const frame = page.frameLocator('iframe[title="E2E Browser Bundler preview"]')
  await expect(frame.getByRole('heading', { name: 'React works' })).toBeVisible()
  await expect(frame.getByRole('button', { name: '42' })).toBeVisible()
  await frame.getByRole('button', { name: '42' }).click()
  await expect(frame.getByRole('button', { name: '43' })).toBeVisible()

  await page.getByRole('button', { name: 'Code studio', exact: true }).click()
  await page.locator('[title="src/answer.ts"]').click()
  await page.getByLabel('Edit src/answer.ts').fill('export const answer: number = 44')
  await page.getByRole('button', { name: 'Live preview', exact: true }).click()
  await expect(page.getByText('Build out of date')).toBeVisible()
  await expect(frame.getByRole('button', { name: '43' })).toHaveCount(0)
})
