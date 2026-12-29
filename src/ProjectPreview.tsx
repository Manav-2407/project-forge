import { useEffect, useMemo, useState } from 'react'
import { Monitor, RefreshCw, Smartphone } from 'lucide-react'
import { makePreviewDocument } from './previewBuilder.js'
import { fingerprintProjectFiles } from './browserBundlerCore.js'
import reactRuntime from 'react/umd/react.production.min.js?raw'
import reactJsxRuntime from 'react/umd/react-jsx-runtime.production.min.js?raw'
import reactDomRuntime from 'react-dom/umd/react-dom.production.min.js?raw'

type ProjectFiles = Record<string, string>
type BundleOutput = { path: string; content: string }

function readProjectFiles(projectId: string): ProjectFiles {
  try {
    const saved = localStorage.getItem(`forge-project-files-v1:${projectId}`)
    if (!saved) return {}
    const parsed: unknown = JSON.parse(saved)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    }
  } catch { /* Show the empty-state preview if saved data cannot be read. */ }
  return {}
}

function readSavedBundle(projectId: string): { sourceFingerprint: string; outputs: BundleOutput[] } | null {
  try {
    const raw = localStorage.getItem(`forge-browser-bundle-v1:${projectId}`)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const bundle = parsed as { version?: unknown; sourceFingerprint?: unknown; outputs?: unknown }
    if (bundle.version !== 1 || typeof bundle.sourceFingerprint !== 'string' || !Array.isArray(bundle.outputs)) return null
    const outputs = bundle.outputs.filter((output): output is BundleOutput =>
      Boolean(output) && typeof output === 'object' &&
      typeof (output as BundleOutput).path === 'string' &&
      typeof (output as BundleOutput).content === 'string'
    )
    return { sourceFingerprint: bundle.sourceFingerprint, outputs }
  } catch { return null }
}

export default function ProjectPreview({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [files, setFiles] = useState<ProjectFiles>(() => readProjectFiles(projectId))
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => { setFiles(readProjectFiles(projectId)) }, [projectId, refreshKey])
  const savedBundle = useMemo(() => readSavedBundle(projectId), [projectId, files, refreshKey])
  const bundleMatches = Boolean(savedBundle && savedBundle.sourceFingerprint === fingerprintProjectFiles(files))
  const bundledOutputs = bundleMatches ? savedBundle?.outputs ?? [] : []
  const usesReact = bundledOutputs.some(output => output.path.endsWith('.js') && output.content.includes('globalThis.React'))
  const runtimeScripts = usesReact ? [reactRuntime, reactJsxRuntime, reactDomRuntime] : []
  const srcDoc = useMemo(() => makePreviewDocument(files, bundledOutputs, runtimeScripts), [files, bundledOutputs, usesReact])
  const hasEntry = Boolean(files['index.html']?.trim())
  const hasBundle = bundledOutputs.some(output => output.path.endsWith('.js'))
  const hasStaleBundle = Boolean(savedBundle && !bundleMatches)
  return <div className="preview-studio">
    <div className="preview-toolbar"><div><span className="status-dot" /><strong>{projectName}</strong><small>{hasBundle ? 'Bundled project preview' : hasStaleBundle ? 'Build out of date' : hasEntry ? 'Local HTML preview' : 'Waiting for index.html'}</small></div><div className="preview-toolbar-actions"><button className={device === 'desktop' ? 'selected' : ''} onClick={() => setDevice('desktop')} aria-label="Desktop preview"><Monitor size={15} /></button><button className={device === 'mobile' ? 'selected' : ''} onClick={() => setDevice('mobile')} aria-label="Mobile preview"><Smartphone size={15} /></button><button onClick={() => setRefreshKey(value => value + 1)} aria-label="Refresh preview"><RefreshCw size={14} /></button></div></div>
    <div className="preview-canvas"><div className={`preview-frame-wrap ${device}`}><iframe key={`${projectId}-${refreshKey}`} title={`${projectName} preview`} className="preview-frame" srcDoc={srcDoc} sandbox="allow-scripts" referrerPolicy="no-referrer" /></div></div>
    <p className="prototype-note">{hasBundle ? 'Running the latest matching TypeScript/JavaScript bundle inside an isolated iframe. Network access remains blocked.' : hasStaleBundle ? 'Your source files changed after the last build. Forge has blocked the outdated bundle; rebuild in Code Studio to update this preview.' : 'Preview bundles local HTML, CSS and classic JavaScript in an isolated frame. Build supported TypeScript/JavaScript files in Code Studio to include them here. Network access is blocked.'}</p>
  </div>
}