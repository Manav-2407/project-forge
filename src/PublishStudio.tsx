import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Download, Globe2, ShieldCheck } from 'lucide-react'
import { buildStandaloneSite } from './siteExporter.js'
import { readPublishChecklist } from './publishChecklist.js'

type Files = Record<string, string>
const checks = ['The home page has a clear purpose', 'The layout works on mobile', 'Links and buttons have been checked', 'No private keys or passwords are in the source', 'Images and fonts are licensed for use', 'The page has a title and description']
function readChecks(projectId: string) { return readPublishChecklist(localStorage, `forge-publish-checks-v1:${projectId}`, checks.length) }
function readFiles(projectId: string): Files { try { const raw = localStorage.getItem(`forge-project-files-v1:${projectId}`); const value: unknown = raw ? JSON.parse(raw) : {}; return value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value as Record<string, unknown>).filter((entry): entry is [string,string] => typeof entry[1] === 'string')) : {} } catch { return {} } }
function downloadSite(html: string, name: string) { const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'forge-site'}.html`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }

export default function PublishStudio({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [files, setFiles] = useState<Files>(() => readFiles(projectId))
  const [completed, setCompleted] = useState<boolean[]>(() => readChecks(projectId))
  useEffect(() => { setFiles(readFiles(projectId)); setCompleted(readChecks(projectId)) }, [projectId])
  useEffect(() => { try { localStorage.setItem(`forge-publish-checks-v1:${projectId}`, JSON.stringify(completed)) } catch { /* Checklist remains available for this session. */ } }, [projectId, completed])
  const html = useMemo(() => buildStandaloneSite(files), [files])
  const hasEntry = Boolean(files['index.html']?.trim())
  const ready = completed.length === checks.length && checks.every((_, index) => completed[index] === true)
  return <div className="publish-studio"><div className="publish-hero"><div className="publish-icon"><Globe2 size={21}/></div><div><span className="eyebrow">RELEASE CHECKLIST</span><h2>{projectName}</h2><p>Review your project and export a standalone static HTML file.</p></div></div><div className="publish-progress"><div><strong>{completed.filter(Boolean).length} of {checks.length} checks complete</strong><span>{ready ? 'Checklist complete — export available' : 'Review each item before you export'}</span></div><div className="publish-meter"><i style={{ width: `${completed.filter(Boolean).length / checks.length * 100}%` }}/></div></div><div className="publish-checks">{checks.map((item, index) => <label key={item}><input type="checkbox" checked={Boolean(completed[index])} onChange={event => setCompleted(current => current.map((value, i) => i === index ? event.target.checked : value))}/><span>{item}</span>{completed[index] && <CheckCircle2 size={15}/>}</label>)}</div><div className="publish-export"><div><Download size={17}/><div><strong>Export standalone website</strong><p>Downloads a single HTML file with local CSS and classic JavaScript included.</p></div></div><button className="primary-button" disabled={!hasEntry} onClick={() => downloadSite(html, projectName)}><Download size={14}/> Download HTML</button></div>{!hasEntry && <p className="prototype-note">Add an <code>index.html</code> file in Code Studio before exporting. Forge won't download a placeholder page as if it were your project.</p>}<p className="prototype-note"><ShieldCheck size={13}/> Forge does not host or publish this site yet. The export bundles static HTML, local CSS and classic JavaScript; framework code, module imports, server features and backend connections are not compiled.</p></div>
}
