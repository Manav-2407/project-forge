import { useEffect, useMemo, useState } from 'react'
import { makePreviewDocument } from './previewBuilder.js'
import { Eye, Monitor, Smartphone, Sparkles } from 'lucide-react'

type Props = { projectId: string; projectName: string; allowCode: boolean; onOpenPreview: () => void; onOpenCode: () => void }
type PageSettings = { title: string; subtitle: string; button: string; background: string; accent: string; alignment: 'left' | 'center' }
type Files = Record<string, string>
const defaults: PageSettings = { title: 'Build something meaningful.', subtitle: 'Start with a clear idea. Improve it one useful step at a time.', button: 'Explore the project', background: '#0b0f18', accent: '#a78bfa', alignment: 'left' }
const palettes = [{ name: 'Midnight', background: '#0b0f18', accent: '#a78bfa' }, { name: 'Ocean', background: '#071824', accent: '#5dd6d0' }, { name: 'Forest', background: '#0c1a15', accent: '#8dd7a7' }, { name: 'Light', background: '#f5f6fb', accent: '#6553d8' }]

function readFiles(projectId: string): Files {
  try {
    const raw = localStorage.getItem(`forge-project-files-v1:${projectId}`)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    }
  } catch { /* Keep the editor usable when browser storage is unavailable. */ }
  return {}
}

function readSettings(projectId: string, files: Files): PageSettings {
  try {
    const raw = localStorage.getItem(`forge-visual-settings-v1:${projectId}`)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<PageSettings>
      const palette = palettes.find(item => item.background === saved.background && item.accent === saved.accent)
      return {
        title: typeof saved.title === 'string' ? saved.title.slice(0, 100) : defaults.title,
        subtitle: typeof saved.subtitle === 'string' ? saved.subtitle.slice(0, 240) : defaults.subtitle,
        button: typeof saved.button === 'string' ? saved.button.slice(0, 32) : defaults.button,
        background: palette?.background || defaults.background,
        accent: palette?.accent || defaults.accent,
        alignment: saved.alignment === 'center' ? 'center' : 'left',
      }
    }
  } catch { /* Read the content from the actual project instead. */ }

  const html = files['index.html']
  if (!html) return defaults
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const heading = doc.querySelector('main h1, h1')
    const paragraph = heading?.nextElementSibling?.tagName === 'P'
      ? heading.nextElementSibling
      : heading?.parentElement?.querySelector('p')
    const action = heading?.parentElement?.querySelector('a.cta, a')
    return {
      ...defaults,
      title: heading?.textContent?.trim().slice(0, 100) || defaults.title,
      subtitle: paragraph?.textContent?.trim().slice(0, 240) || defaults.subtitle,
      button: action?.textContent?.trim().slice(0, 32) || defaults.button,
    }
  } catch { return defaults }
}

function applyVisualSettings(files: Files, settings: PageSettings): Files {
  const html = files['index.html']
  if (!html) return files
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const heading = doc.querySelector('main h1, h1')
    if (heading) {
      heading.textContent = settings.title
      const paragraph = heading.nextElementSibling?.tagName === 'P'
        ? heading.nextElementSibling
        : heading.parentElement?.querySelector('p')
      if (paragraph) paragraph.textContent = settings.subtitle
      const action = heading.parentElement?.querySelector('a.cta, a')
      if (action) action.textContent = settings.button
    }
    doc.title = settings.title
    let overrides = doc.getElementById('forge-visual-overrides') as HTMLStyleElement | null
    if (!overrides) {
      overrides = doc.createElement('style')
      overrides.id = 'forge-visual-overrides'
      doc.head.append(overrides)
    }
    const alignment = settings.alignment
    overrides.textContent = [
      'body{background:'+settings.background+' !important}',
      'main.hero,main.ai-main,.dashboard .topbar{text-align:'+alignment+'}',
      'main.hero,main.ai-main{align-items:'+(alignment === 'center' ? 'center' : 'flex-start')+'}',
      'main.hero h1,main.ai-main h1{color:'+(settings.background === '#f5f6fb' ? '#171827' : '#f4f2ff')+'}',
      '.eyebrow{color:'+settings.accent+' !important}',
      'a.cta,.cta{background:'+settings.accent+' !important;color:'+(settings.background === '#f5f6fb' ? '#171827' : '#11101a')+' !important}',
    ].join('\n')
    return { ...files, 'index.html': '<!doctype html>\n' + doc.documentElement.outerHTML }
  } catch {
    return files
  }
}

export default function VisualEditor({ projectId, projectName, allowCode, onOpenPreview, onOpenCode }: Props) {
  const [files, setFiles] = useState<Files>(() => readFiles(projectId))
  const [settings, setSettings] = useState<PageSettings>(() => readSettings(projectId, readFiles(projectId)))
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [saved, setSaved] = useState(true)
  const [hasEdited, setHasEdited] = useState(false)
  const editedFiles = useMemo(() => hasEdited ? applyVisualSettings(files, settings) : files, [files, settings, hasEdited])

  useEffect(() => {
    if (!hasEdited) return
    try {
      localStorage.setItem(`forge-visual-settings-v1:${projectId}`, JSON.stringify(settings))
      localStorage.setItem(`forge-project-files-v1:${projectId}`, JSON.stringify(editedFiles))
      setSaved(true)
    } catch { setSaved(false) }
  }, [projectId, settings, hasEdited, editedFiles])

  function update<K extends keyof PageSettings>(key: K, value: PageSettings[K]) {
    setHasEdited(true)
    setSettings(current => ({ ...current, [key]: value }))
  }

  const srcDoc = useMemo(() => makePreviewDocument(editedFiles), [editedFiles])
  const hasPage = Boolean(files['index.html']?.trim())
  const canEditButton = useMemo(() => {
    try {
      const doc = new DOMParser().parseFromString(files['index.html'] || '', 'text/html')
      const heading = doc.querySelector('main h1, h1')
      return Boolean(heading?.parentElement?.querySelector('a.cta, a'))
    } catch { return false }
  }, [files])

  return <div className="visual-editor">
    <div className="visual-editor-top"><div><span className="status-dot"/><strong>{projectName}</strong><small>{saved ? 'Saved to this browser' : 'Could not save locally'}</small></div><div className="visual-actions"><button className={device === 'desktop' ? 'selected' : ''} onClick={() => setDevice('desktop')} aria-label="Desktop canvas"><Monitor size={15}/></button><button className={device === 'mobile' ? 'selected' : ''} onClick={() => setDevice('mobile')} aria-label="Mobile canvas"><Smartphone size={15}/></button>{allowCode && <button className="secondary-button" onClick={onOpenCode}>Edit code</button>}<button className="primary-button" onClick={onOpenPreview}><Eye size={14}/> Open preview</button></div></div>
    {!hasPage ? <div className="empty-projects"><div className="empty-project-icon"><Sparkles size={18}/></div><h3>No page to edit yet</h3><p>Create a project from Templates or add an index.html file in Code Studio.</p>{allowCode && <button className="primary-button" onClick={onOpenCode}>Open Code Studio</button>}</div> : <div className="visual-editor-body"><aside className="visual-controls"><div className="visual-control-heading"><Sparkles size={15}/> PAGE CONTENT</div><label>Headline<input value={settings.title} maxLength={100} onChange={event => update('title', event.target.value)}/></label><label>Supporting text<textarea rows={4} value={settings.subtitle} maxLength={240} onChange={event => update('subtitle', event.target.value)}/></label>{canEditButton && <label>Button label<input value={settings.button} maxLength={32} onChange={event => update('button', event.target.value)}/></label>}<div className="visual-control-heading">LAYOUT</div><div className="visual-choice-row"><button className={settings.alignment === 'left' ? 'selected' : ''} onClick={() => update('alignment', 'left')}>Left aligned</button><button className={settings.alignment === 'center' ? 'selected' : ''} onClick={() => update('alignment', 'center')}>Centred</button></div><div className="visual-control-heading">COLOUR THEMES</div><div className="palette-grid">{palettes.map(palette => <button key={palette.name} className={settings.background === palette.background ? 'selected' : ''} onClick={() => { setHasEdited(true); setSettings(current => ({ ...current, background: palette.background, accent: palette.accent })) }}><i style={{ background: palette.background, borderColor: palette.accent }}/>{palette.name}</button>)}</div><p className="prototype-note">Edits update the existing page while preserving its other sections and local assets.</p></aside><div className="visual-canvas"><div className={`visual-frame ${device}`}><iframe title={`${projectName} visual canvas`} srcDoc={srcDoc} sandbox="allow-scripts"/></div></div></div>}
  </div>
}
