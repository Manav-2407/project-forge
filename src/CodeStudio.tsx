import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { validateProjectPath } from './projectSafety.js'
import { compileFrameworkFiles, type FrameworkCompileResult } from './frameworkCompiler.js'
import { bundleBrowserProject } from './browserBundler.js'
import { fingerprintProjectFiles } from './browserBundlerCore.js'
import type { BrowserBundleResult } from './browserBundler.js'
import { validateProjectFileExport, validateProjectFiles } from './workspaceSafety.js'
import { Download, FileCode2, FilePlus2, FileText, Folder, History, RotateCcw, Save, Trash2, Upload } from 'lucide-react'

type ProjectFiles = Record<string, string>
type Checkpoint = { id: string; label: string; createdAt: string; files: ProjectFiles }

function readCheckpoints(projectId: string): Checkpoint[] {
  try {
    const raw = localStorage.getItem(`forge-history-v1:${projectId}`)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((item): Checkpoint[] => {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.label !== 'string' || typeof item.createdAt !== 'string' || !item.files || typeof item.files !== 'object' || Array.isArray(item.files)) return []
      const validation = validateProjectFiles(item.files)
      if (!validation.ok || !Object.keys(validation.files).length) return []
      return [{ id: item.id, label: item.label.slice(0, 60), createdAt: item.createdAt, files: validation.files }]
    }).slice(0, 15)
  } catch { return [] }
}

const starterFiles: ProjectFiles = {
  'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My Forge Project</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="home-page">
      <p class="eyebrow">YOUR NEXT CHAPTER</p>
      <h1>Build something <span>meaningful.</span></h1>
      <p>Start with a clear idea. Improve it one useful step at a time.</p>
      <a class="start-link" href="#features">Explore the project</a>
    </main>
  </body>
</html>
`,

  'src/pages/HomePage.tsx': `export default function HomePage() {
  return (
    <main className="home-page">
      <p className="eyebrow">YOUR NEXT CHAPTER</p>
      <h1>Build something <span>meaningful.</span></h1>
      <p>Start with a clear idea. Improve it one useful step at a time.</p>
      <button type="button">Get started</button>
    </main>
  )
}
`,
  'src/styles.css': `.home-page {
  min-height: 100vh;
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 1rem;
  padding: 3rem;
  background: #0b0d14;
  color: #f4f2ff;
}

.home-page h1 {
  max-width: 12ch;
  font-size: clamp(2.5rem, 7vw, 5rem);
  line-height: 1;
}

.home-page h1 span {
  color: #a78bfa;
}
`,
  'package.json': `{
  "name": "my-forge-project",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  }
}
`,
  'README.md': `# My Forge Project

Created in Project Forge.

## Getting started

Describe your project, edit the source files, and export your work when you're ready.
`,
}

function readSavedFiles(projectId: string): ProjectFiles {
  try {
    const saved = localStorage.getItem(`forge-project-files-v1:${projectId}`)
    if (!saved) {
      const legacy = projectId === 'northstar' ? localStorage.getItem('forge-code-files-v1') : null
      if (legacy) {
        const parsedLegacy: unknown = JSON.parse(legacy)
        if (parsedLegacy && typeof parsedLegacy === 'object' && !Array.isArray(parsedLegacy)) {
          const validation = validateProjectFiles(parsedLegacy)
          if (validation.ok && Object.keys(validation.files).length) return { ...starterFiles, ...validation.files }
        }
      }
      return starterFiles
    }
    const parsed: unknown = JSON.parse(saved)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const validation = validateProjectFiles(parsed)
      if (validation.ok && Object.keys(validation.files).length) return validation.files
    }
  } catch {
    // Fall back to the starter workspace if saved data cannot be read.
  }
  return starterFiles
}

function downloadText(filename: string, content: string, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename.split('/').pop() || 'forge-file.txt'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function languageFor(path: string) {
  const extension = path.split('.').pop()?.toLowerCase()
  const labels: Record<string, string> = {
    tsx: 'TypeScript React', ts: 'TypeScript', jsx: 'JavaScript React',
    js: 'JavaScript', css: 'CSS', html: 'HTML', json: 'JSON', md: 'Markdown',
  }
  return labels[extension || ''] || 'Plain text'
}

export default function CodeStudio({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [files, setFiles] = useState<ProjectFiles>(() => readSavedFiles(projectId))
  const [activeFile, setActiveFile] = useState('src/pages/HomePage.tsx')
  const [newPath, setNewPath] = useState('')
  const [showNewFile, setShowNewFile] = useState(false)
  const [notice, setNotice] = useState('All changes are saved locally in this browser.')
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(() => readCheckpoints(projectId))
  const [showHistory, setShowHistory] = useState(false)
  const [checkpointLabel, setCheckpointLabel] = useState('')
  const [buildResult, setBuildResult] = useState<FrameworkCompileResult | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)
  const [bundleEntry, setBundleEntry] = useState('')
  const [bundleResult, setBundleResult] = useState<BrowserBundleResult | null>(null)
  const [isBundling, setIsBundling] = useState(false)

  useEffect(() => {
    const nextFiles = readSavedFiles(projectId)
    setFiles(nextFiles)
    setActiveFile(nextFiles['index.html'] ? 'index.html' : Object.keys(nextFiles)[0] || '')
    setCheckpoints(readCheckpoints(projectId))
    setShowHistory(false)
    setCheckpointLabel('')
  }, [projectId])

  useEffect(() => {
    try {
      localStorage.setItem(`forge-history-v1:${projectId}`, JSON.stringify(checkpoints))
    } catch { setNotice('History could not be saved — browser storage may be full.') }
  }, [checkpoints, projectId])

  useEffect(() => {
    try {
      localStorage.setItem(`forge-project-files-v1:${projectId}`, JSON.stringify(files))
      setNotice('Saved locally')
    } catch {
      setNotice('Browser storage is unavailable — export your work to keep a copy.')
    }
  }, [files, projectId])

  useEffect(() => {
    if (!Object.prototype.hasOwnProperty.call(files, activeFile)) setActiveFile(Object.keys(files)[0] || '')
  }, [files, activeFile])

  const paths = useMemo(() => Object.keys(files).sort((a, b) => a.localeCompare(b)), [files])
  const content = files[activeFile] ?? ''
  const lineCount = content ? content.split('\n').length : 1

  function addFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const path = newPath.trim()
    const pathError = validateProjectPath(path)
    if (pathError) { setNotice(pathError); return }
    if (Object.prototype.hasOwnProperty.call(files, path)) { setNotice('A file already exists at that path.'); return }
    if (Object.keys(files).some(existing => existing.toLowerCase() === path.toLowerCase())) { setNotice('A file with that path already exists (paths are case-insensitive for portability).'); return }
    setFiles(current => ({ ...current, [path]: '' }))
    setActiveFile(path)
    setNewPath('')
    setShowNewFile(false)
  }

  function deleteActiveFile() {
    if (!activeFile || paths.length <= 1) return
    if (!window.confirm(`Delete ${activeFile}? Forge will save a recovery checkpoint first.`)) return
    const safetySnapshot: Checkpoint = {
      id: crypto.randomUUID(),
      label: `Before deleting ${activeFile}`.slice(0, 60),
      createdAt: new Date().toISOString(),
      files: { ...files },
    }
    const nextCheckpoints = [safetySnapshot, ...checkpoints].slice(0, 15)
    try {
      localStorage.setItem(`forge-history-v1:${projectId}`, JSON.stringify(nextCheckpoints))
    } catch {
      setNotice('Could not save a recovery checkpoint. File deletion was cancelled.')
      return
    }
    setCheckpoints(nextCheckpoints)
    const remaining = { ...files }
    delete remaining[activeFile]
    setFiles(remaining)
    setActiveFile(Object.keys(remaining)[0] || '')
  }

  function createCheckpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const label = checkpointLabel.trim() || `Checkpoint ${checkpoints.length + 1}`
    const snapshot: Checkpoint = { id: crypto.randomUUID(), label: label.slice(0, 60), createdAt: new Date().toISOString(), files: { ...files } }
    setCheckpoints(current => [snapshot, ...current].slice(0, 15))
    setCheckpointLabel('')
    setShowHistory(true)
  }

  function restoreCheckpoint(checkpoint: Checkpoint) {
    if (!window.confirm(`Restore “${checkpoint.label}”? Forge will first save your current files as a safety checkpoint.`)) return
    const restoredValidation = validateProjectFiles(checkpoint.files)
    if (!restoredValidation.ok || !Object.keys(restoredValidation.files).length) {
      setNotice('This checkpoint contains invalid project files and cannot be restored.')
      return
    }
    const safetySnapshot: Checkpoint = { id: crypto.randomUUID(), label: `Before restore — ${checkpoint.label}`.slice(0, 60), createdAt: new Date().toISOString(), files: { ...files } }
    const nextCheckpoints = [safetySnapshot, ...checkpoints].slice(0, 15)
    try {
      localStorage.setItem(`forge-history-v1:${projectId}`, JSON.stringify(nextCheckpoints))
    } catch {
      setNotice('Could not save a recovery checkpoint. Restore was cancelled.')
      return
    }
    setCheckpoints(nextCheckpoints)
    const restored = restoredValidation.files
    setFiles(restored)
    setActiveFile(restored['index.html'] ? 'index.html' : Object.keys(restored)[0] || '')
    setNotice(`Restored: ${checkpoint.label}`)
  }

  function compileProject() {
    setIsCompiling(true)
    try {
      const result = compileFrameworkFiles(files)
      setBuildResult(result)
      setNotice(result.ok ? `Compiled ${result.outputs.length} framework file(s).` : `Compilation found ${result.diagnostics.length} error(s).`)
    } catch (error) {
      setBuildResult(null)
      setNotice(error instanceof Error ? error.message : 'Compilation could not be completed.')
    } finally {
      setIsCompiling(false)
    }
  }

  function exportBuild() {
    if (!buildResult?.ok) return
    downloadText(`${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'forge'}-build.json`, JSON.stringify({ format: 'project-forge-transpiled-build', version: 1, projectName, compiler: buildResult.compilerVersion, outputs: buildResult.outputs }, null, 2), 'application/json')
  }

  async function bundleProject() {
    setIsBundling(true)
    setBundleResult(null)
    try {
      const result = await bundleBrowserProject(files, bundleEntry.trim() || undefined)
      setBundleResult(result)
      if (result.ok) {
        try {
          localStorage.setItem(`forge-browser-bundle-v1:${projectId}`, JSON.stringify({ version: 1, sourceFingerprint: fingerprintProjectFiles(files), outputs: result.outputs }))
          setNotice(`Bundled ${result.outputs.length} output file(s). Open Live Preview to run this build.`)
        } catch {
          setNotice('Bundle generated, but browser storage is full. Export the bundle to keep it.')
        }
      } else {
        try { localStorage.removeItem(`forge-browser-bundle-v1:${projectId}`) } catch { /* Keep the build diagnostics visible. */ }
        setNotice(`Bundling needs attention: ${result.diagnostics.length} diagnostic(s).`)
      }
    } catch (error) {
      try { localStorage.removeItem(`forge-browser-bundle-v1:${projectId}`) } catch { /* Keep the build error visible. */ }
      setBundleResult({ ok: false, version: 'unknown', outputs: [], diagnostics: [{ text: error instanceof Error ? error.message : 'The browser bundler could not complete this build.' }] })
    } finally {
      setIsBundling(false)
    }
  }

  function exportBrowserBundle() {
    if (!bundleResult?.ok) return
    downloadText(`${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'forge'}-browser-bundle.json`, JSON.stringify({ format: 'project-forge-browser-bundle', version: 1, projectName, bundler: `esbuild ${bundleResult.version}`, outputs: bundleResult.outputs }, null, 2), 'application/json')
  }

  function exportProject() {
    downloadText('forge-project-export.json', JSON.stringify({
      format: 'project-forge-file-export',
      projectId,
      projectName,
      version: 1,
      exportedAt: new Date().toISOString(),
      files,
    }, null, 2), 'application/json')
  }

  async function importProject(file: File) {
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error('This project export is too large to import (maximum 15 MB).')
      const parsed: unknown = JSON.parse(await file.text())
      const validation = validateProjectFileExport(parsed)
      if (!validation.ok) throw new Error(validation.error)
      if (!window.confirm('Import these files into the current project? Forge will save your current files as a safety checkpoint first.')) return
      const safetySnapshot: Checkpoint = {
        id: crypto.randomUUID(),
        label: 'Before project import',
        createdAt: new Date().toISOString(),
        files: { ...files },
      }
      const nextCheckpoints = [safetySnapshot, ...checkpoints].slice(0, 15)
      try {
        localStorage.setItem(`forge-history-v1:${projectId}`, JSON.stringify(nextCheckpoints))
      } catch {
        throw new Error('Forge could not save a recovery checkpoint. Free some browser storage before importing this project.')
      }
      setCheckpoints(nextCheckpoints)
      setFiles(validation.files)
      setActiveFile(validation.files['index.html'] ? 'index.html' : Object.keys(validation.files)[0] || '')
      setNotice('Project files imported. A safety checkpoint was saved.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import this project file.')
    }
  }

  return (
    <div className="code-studio">
      <div className="code-toolbar">
        <div className="code-toolbar-status"><span className="status-dot" /> {projectName} <span className="code-status-divider">/</span> Local workspace <span className="code-status-divider">/</span> {notice}</div>
        <div className="code-toolbar-actions">
          <button className="secondary-button" onClick={() => setShowHistory(value => !value)}><History size={14} /> History ({checkpoints.length})</button>
          <button className="secondary-button" onClick={() => setShowNewFile(value => !value)}><FilePlus2 size={14} /> New file</button>
          <label className="secondary-button code-import"><Upload size={14} /> Import project<input type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; if (file) void importProject(file); event.currentTarget.value = '' }} /></label>
          <button className="primary-button" onClick={exportProject}><Download size={14} /> Export project</button>
        </div>
      </div>
      {showHistory && <section className="version-history" aria-label="Project version history">
        <div className="version-history-heading"><div><History size={15} /><strong>PROJECT CHECKPOINTS</strong><span>{checkpoints.length}/15 saved</span></div><form onSubmit={createCheckpoint}><input aria-label="Checkpoint name" value={checkpointLabel} onChange={event => setCheckpointLabel(event.target.value)} placeholder="Name this version (optional)" maxLength={60} /><button className="primary-button" type="submit"><Save size={13} /> Save checkpoint</button></form></div>
        {checkpoints.length ? <div className="version-history-list">{checkpoints.map(checkpoint => <article className="version-history-item" key={checkpoint.id}><div><strong>{checkpoint.label}</strong><small>{new Date(checkpoint.createdAt).toLocaleString()} · {Object.keys(checkpoint.files).length} files</small></div><button className="secondary-button" onClick={() => restoreCheckpoint(checkpoint)}><RotateCcw size={13} /> Restore</button></article>)}</div> : <p className="version-history-empty">No checkpoints yet. Save one before making a big change.</p>}
        <p className="version-history-note">Checkpoints are stored in this browser only. The newest 15 are kept per project.</p>
      </section>}
      {showNewFile && <form className="new-file-form" onSubmit={addFile}>
        <label htmlFor="new-forge-file">File path</label>
        <input id="new-forge-file" value={newPath} onChange={event => setNewPath(event.target.value)} placeholder="e.g. src/components/Header.tsx" autoFocus />
        <button className="primary-button" type="submit" disabled={!newPath.trim() || Boolean(files[newPath.trim()])}>Add file</button>
        <button className="secondary-button" type="button" onClick={() => { setShowNewFile(false); setNewPath('') }}>Cancel</button>
      </form>}
      <div className="code-workspace">
        <aside className="file-explorer">
          <div className="file-explorer-heading"><Folder size={14} /> EXPLORER <span>{paths.length} FILES</span></div>
          <div className="file-list">
            {paths.map(path => {
              const filename = path.split('/').pop() || path
              const isFolder = path.includes('/')
              return <button key={path} className={`file-row ${activeFile === path ? 'selected' : ''}`} onClick={() => setActiveFile(path)} title={path}>
                {isFolder ? <FileCode2 size={14} /> : <FileText size={14} />}
                <span>{filename}</span>
              </button>
            })}
          </div>
          <div className="file-explorer-foot">Changes stay on this device.</div>
        </aside>
        <section className="editor-pane">
          <div className="editor-tab"><FileCode2 size={14} /><span>{activeFile || 'No file selected'}</span><span className="editor-tab-lang">{languageFor(activeFile)}</span></div>
          <div className="editor-meta"><span>{languageFor(activeFile)}</span><span>{lineCount} lines</span></div>
          <textarea
            className="code-textarea"
            aria-label={`Edit ${activeFile}`}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={content}
            onChange={event => setFiles(current => ({ ...current, [activeFile]: event.target.value }))}
            placeholder="Start writing your code..."
          />
          <div className="editor-footer"><span><Save size={13} /> {notice}</span><span>UTF-8 <i /> LF</span></div>
        </section>
      </div>
      <details className="advanced-build-tools"><summary><span><strong>Advanced build tools</strong><small>Optional · transpile TypeScript and bundle supported React projects</small></span><span className="advanced-chevron">+</span></summary>
      <section className="version-history" aria-label="Framework compilation">
        <div className="version-history-heading"><div><FileCode2 size={15} /><strong>SOURCE TRANSPILER</strong><span>TypeScript / TSX / JSX syntax</span></div><div className="preview-toolbar-actions"><button className="secondary-button" onClick={compileProject} disabled={isCompiling}>{isCompiling ? 'Transpiling…' : 'Transpile source'}</button><button className="primary-button" onClick={exportBuild} disabled={!buildResult?.ok}><Download size={13} /> Export build</button></div></div>
        <p className="version-history-note">This standalone action converts TypeScript and JSX syntax into JavaScript. It does not type-check, resolve packages or bundle dependencies; use Browser Bundler below for supported local imports and React 18 preview.</p>
        {buildResult && <div className="version-history-list" role="status"><article className="version-history-item"><div><strong>{buildResult.ok ? 'Transpilation successful' : 'Transpilation needs fixes'}</strong><small>{buildResult.outputs.length} output files · TypeScript {buildResult.compilerVersion}</small></div><span>{buildResult.diagnostics.length} diagnostic(s)</span></article>{buildResult.diagnostics.slice(0, 8).map((diagnostic, index) => <article className="version-history-item" key={`${diagnostic.file}-${diagnostic.line}-${index}`}><div><strong>{diagnostic.file}{diagnostic.line ? `:${diagnostic.line}` : ''}</strong><small>{diagnostic.message}</small></div><span>{diagnostic.code}</span></article>)}</div>}
      </section>
      <section className="version-history" aria-label="Browser dependency bundling">
        <div className="version-history-heading"><div><FileCode2 size={15} /><strong>BROWSER BUNDLER</strong><span>esbuild WebAssembly · local</span></div><div className="preview-toolbar-actions"><input aria-label="Bundle entry file" value={bundleEntry} onChange={event => setBundleEntry(event.target.value)} placeholder="Auto-detect entry (TSX supported)" /><button className="secondary-button" onClick={() => void bundleProject()} disabled={isBundling}>{isBundling ? 'Bundling…' : 'Bundle project'}</button><button className="primary-button" onClick={exportBrowserBundle} disabled={!bundleResult?.ok}><Download size={13} /> Export bundle</button></div></div>
        <p className="version-history-note">Bundles .ts, .tsx, .js and .jsx entry files with supported relative .ts, .tsx, .js, .jsx, .json and .css imports. React 18 apps can render with hooks inside the isolated Live Preview. Maximum 100 files / 2 MB; no network or arbitrary npm package resolution.</p>
        {bundleResult && <div className="version-history-list" role="status"><article className="version-history-item"><div><strong>{bundleResult.ok ? 'Bundle generated' : 'Bundle needs fixes'}</strong><small>{bundleResult.outputs.length} output file(s) · esbuild {bundleResult.version}</small></div><span>{bundleResult.diagnostics.length} diagnostic(s)</span></article>{bundleResult.outputs.map(output => <article className="version-history-item" key={output.path}><div><strong>{output.path}</strong><small>{output.content.length.toLocaleString()} characters</small></div><button className="secondary-button" onClick={() => downloadText(output.path, output.content, output.path.endsWith('.css') ? 'text/css' : 'text/javascript')}><Download size={13} /> Download</button></article>)}{bundleResult.diagnostics.slice(0, 8).map((diagnostic, index) => <article className="version-history-item" key={`bundle-${index}`}><div><strong>{diagnostic.file || 'Build diagnostic'}{diagnostic.line ? `:${diagnostic.line}` : ''}</strong><small>{diagnostic.text}</small></div></article>)}</div>}
      </section>
      </details>
      <div className="code-bottom-actions">
        <p><strong>Local workspace:</strong> edits persist in this browser. The standalone transpiler does not type-check. Browser Bundler supports local imports and React 18 preview, but not arbitrary npm packages or a full Vite/Next.js production build pipeline.</p>
        <div>
          <button className="secondary-button" onClick={() => downloadText(activeFile || 'forge-file.txt', content)} disabled={!activeFile}><Download size={13} /> Download file</button>
          <button className="danger-button" onClick={deleteActiveFile} disabled={!activeFile || paths.length <= 1}><Trash2 size={13} /> Delete file</button>
        </div>
      </div>
    </div>
  )
}
