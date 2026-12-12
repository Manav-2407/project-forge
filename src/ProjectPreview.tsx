import { useEffect, useMemo, useState } from 'react'
import { Monitor, RefreshCw, Smartphone } from 'lucide-react'
import { makePreviewDocument } from './previewBuilder.js'
type ProjectFiles = Record<string, string>
function readProjectFiles(projectId: string): ProjectFiles {
  try { const saved = localStorage.getItem(`forge-project-files-v1:${projectId}`); if (!saved) return {}; const parsed: unknown = JSON.parse(saved); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) } catch { /* Show the empty-state preview if saved data cannot be read. */ }
  return {}
}
export default function ProjectPreview({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [files, setFiles] = useState<ProjectFiles>(() => readProjectFiles(projectId))
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => { setFiles(readProjectFiles(projectId)) }, [projectId, refreshKey])
  const srcDoc = useMemo(() => makePreviewDocument(files), [files])
  const hasEntry = Boolean(files['index.html']?.trim())
  return <div className="preview-studio">
    <div className="preview-toolbar"><div><span className="status-dot" /><strong>{projectName}</strong><small>{hasEntry ? 'Local HTML preview' : 'Waiting for index.html'}</small></div><div className="preview-toolbar-actions"><button className={device === 'desktop' ? 'selected' : ''} onClick={() => setDevice('desktop')} aria-label="Desktop preview"><Monitor size={15} /></button><button className={device === 'mobile' ? 'selected' : ''} onClick={() => setDevice('mobile')} aria-label="Mobile preview"><Smartphone size={15} /></button><button onClick={() => setRefreshKey(value => value + 1)} aria-label="Refresh preview"><RefreshCw size={14} /></button></div></div>
    <div className="preview-canvas"><div className={`preview-frame-wrap ${device}`}><iframe key={`${projectId}-${refreshKey}`} title={`${projectName} preview`} className="preview-frame" srcDoc={srcDoc} sandbox="allow-scripts" referrerPolicy="no-referrer" /></div></div>
    <p className="prototype-note">Preview bundles local HTML, CSS and classic JavaScript in an isolated frame. Network access is blocked; framework files such as TSX are not compiled yet.</p>
  </div>
}