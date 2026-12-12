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
  await expect(page.locator('.version-history')).toContainText('Before project import')
})

test('rejects unsafe file paths and supports the create-project shortcut', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Control+k')
  await expect(page.locator('.create-modal')).toBeVisible()
  await page.locator('.create-modal').getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Code studio', exact: true }).click()
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByLabel('File path').fill('../escape.js')
  await page.getByRole('button', { name: 'Add file' }).click()
  await expect(page.locator('.code-toolbar-status')).toContainText('valid relative path')
  await expect(page.getByRole('button', { name: 'escape.js' })).toHaveCount(0)
})
