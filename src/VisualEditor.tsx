import { useEffect, useState } from 'react'
import { Eye, Monitor, Smartphone, Sparkles } from 'lucide-react'

type Props = { projectId: string; projectName: string; allowCode: boolean; onOpenPreview: () => void; onOpenCode: () => void }
type PageSettings = { title: string; subtitle: string; button: string; background: string; accent: string; alignment: 'left' | 'center' }
const defaults: PageSettings = { title: 'Build something meaningful.', subtitle: 'Start with a clear idea. Improve it one useful step at a time.', button: 'Explore the project', background: '#0b0d14', accent: '#a78bfa', alignment: 'center' }
const palettes = [{ name: 'Midnight', background: '#0b0d14', accent: '#a78bfa' }, { name: 'Ocean', background: '#071824', accent: '#5dd6d0' }, { name: 'Forest', background: '#0c1a15', accent: '#8dd7a7' }, { name: 'Light', background: '#f5f6fb', accent: '#6553d8' }]

function escapeHtml(value: string) { const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }; return value.replace(/[&<>"']/g, char => entities[char] || char) }
function renderPage(settings: PageSettings) {
  const title = escapeHtml(settings.title)
  const subtitle = escapeHtml(settings.subtitle)
  const button = escapeHtml(settings.button)
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:${settings.background};color:${settings.background === '#f5f6fb' ? '#171827' : '#f4f2ff'}}main{min-height:100vh;display:flex;flex-direction:column;align-items:${settings.alignment === 'center' ? 'center' : 'flex-start'};justify-content:center;text-align:${settings.alignment};padding:clamp(28px,8vw,110px);max-width:1100px;margin:auto}.eyebrow{font-size:12px;letter-spacing:3px;color:${settings.accent};font-weight:700}h1{font-size:clamp(42px,8vw,88px);line-height:1.02;letter-spacing:-.055em;max-width:12ch;margin:24px 0}p{font-size:clamp(16px,2vw,20px);line-height:1.7;color:${settings.background === '#f5f6fb' ? '#555b6e' : '#aeb5c8'};max-width:590px}a{display:inline-flex;margin-top:28px;padding:14px 22px;border-radius:9px;background:${settings.accent};color:#11101a;text-decoration:none;font-weight:700}</style></head><body><main><span class="eyebrow">YOUR NEXT CHAPTER</span><h1>${title}</h1><p>${subtitle}</p><a href="#features">${button}</a></main></body></html>`
}

export default function VisualEditor({ projectId, projectName, allowCode, onOpenPreview, onOpenCode }: Props) {
  const [settings, setSettings] = useState<PageSettings>(() => { try { const saved = localStorage.getItem(`forge-visual-settings-v1:${projectId}`); return saved ? { ...defaults, ...JSON.parse(saved) } : defaults } catch { return defaults } })
  const [initialFiles] = useState(() => { try { const raw = localStorage.getItem(`forge-project-files-v1:${projectId}`); return raw ? JSON.parse(raw) as Record<string, string> : {} } catch { return {} } })
  const initialDocument = initialFiles['index.html'] || ''
  const initialStyles = initialFiles['styles.css'] || initialFiles['src/styles.css'] || ''
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [saved, setSaved] = useState(true)
  const [hasEdited, setHasEdited] = useState(false)
  useEffect(() => { if (!hasEdited) return; try { localStorage.setItem(`forge-visual-settings-v1:${projectId}`, JSON.stringify(settings)); const filesKey = `forge-project-files-v1:${projectId}`; const raw = localStorage.getItem(filesKey); const files = raw ? JSON.parse(raw) as Record<string,string> : {}; files['index.html'] = renderPage(settings); localStorage.setItem(filesKey, JSON.stringify(files)); setSaved(true) } catch { setSaved(false) } }, [projectId, settings, hasEdited])
  function update<K extends keyof PageSettings>(key: K, value: PageSettings[K]) { setHasEdited(true); setSettings(current => ({ ...current, [key]: value })) }
  const initialPreview = initialStyles ? initialDocument.replace('<link rel="stylesheet" href="styles.css" />', '').replace('</head>', '<style>' + initialStyles.replaceAll('</style', '<\\/style') + '</style></head>') : initialDocument
  const srcDoc = hasEdited ? renderPage(settings) : initialPreview || renderPage(settings)
  return <div className="visual-editor">
    <div className="visual-editor-top"><div><span className="status-dot"/><strong>{projectName}</strong><small>{saved ? 'Saved to this browser' : 'Could not save locally'}</small></div><div className="visual-actions"><button className={device === 'desktop' ? 'selected' : ''} onClick={() => setDevice('desktop')} aria-label="Desktop canvas"><Monitor size={15}/></button><button className={device === 'mobile' ? 'selected' : ''} onClick={() => setDevice('mobile')} aria-label="Mobile canvas"><Smartphone size={15}/></button>{allowCode && <button className="secondary-button" onClick={onOpenCode}>Edit code</button>}<button className="primary-button" onClick={onOpenPreview}><Eye size={14}/> Open preview</button></div></div>
    <div className="visual-editor-body"><aside className="visual-controls"><div className="visual-control-heading"><Sparkles size={15}/> PAGE CONTENT</div><label>Headline<input value={settings.title} maxLength={100} onChange={event => update('title', event.target.value)}/></label><label>Supporting text<textarea rows={4} value={settings.subtitle} maxLength={240} onChange={event => update('subtitle', event.target.value)}/></label><label>Button label<input value={settings.button} maxLength={32} onChange={event => update('button', event.target.value)}/></label><div className="visual-control-heading">LAYOUT</div><div className="visual-choice-row"><button className={settings.alignment === 'left' ? 'selected' : ''} onClick={() => update('alignment', 'left')}>Left aligned</button><button className={settings.alignment === 'center' ? 'selected' : ''} onClick={() => update('alignment', 'center')}>Centred</button></div><div className="visual-control-heading">COLOUR THEMES</div><div className="palette-grid">{palettes.map(palette => <button key={palette.name} className={settings.background === palette.background ? 'selected' : ''} onClick={() => { setHasEdited(true); setSettings(current => ({ ...current, background: palette.background, accent: palette.accent })) }}><i style={{ background: palette.background, borderColor: palette.accent }}/>{palette.name}</button>)}</div><p className="prototype-note">Your edits update this project's HTML and CSS files automatically.</p></aside>
    <div className="visual-canvas"><div className={`visual-frame ${device}`}><iframe title={`${projectName} visual canvas`} srcDoc={srcDoc} sandbox=""/></div></div></div>
  </div>
}
