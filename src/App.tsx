import { useEffect, useMemo, useState } from 'react'
import { replaceWorkspaceStorage, validateWorkspaceBackup } from './workspaceSafety.js'
import { removeProjectStorage } from './projectCleanup.js'
import CodeStudio from './CodeStudio'
import ProjectPreview from './ProjectPreview'
import VisualEditor from './VisualEditor'
import BackendStudio from './BackendStudio'
import PublishStudio from './PublishStudio'
import {
  Activity, ArrowRight, ArrowUpRight, Blocks, Bot,
  ChevronRight, CircleHelp, Clock3, Code2, Command,
  Compass, Database, FileCode2, Globe2, Layers3, LayoutDashboard,
  LifeBuoy, Menu, MoreHorizontal, Plus, Search, Settings2,
  ShieldCheck, Sparkles, WandSparkles, X, Zap,
} from 'lucide-react'

type Section = 'Overview' | 'New project' | 'Templates' | 'Forge AI' | 'Visual editor' | 'Code studio' | 'Backend studio' | 'Live preview' | 'Publish studio' | 'Settings'
type Mode = 'Easy' | 'Builder' | 'Developer'

const navigation: { label: Section; icon: typeof LayoutDashboard; group: string }[] = [
  { label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { label: 'New project', icon: Plus, group: 'WORKSPACE' },
  { label: 'Templates', icon: Blocks, group: 'WORKSPACE' },
  { label: 'Forge AI', icon: Bot, group: 'BUILD' },
  { label: 'Visual editor', icon: Layers3, group: 'BUILD' },
  { label: 'Code studio', icon: Code2, group: 'BUILD' },
  { label: 'Backend studio', icon: Database, group: 'BUILD' },
  { label: 'Live preview', icon: Globe2, group: 'RELEASE' },
  { label: 'Publish studio', icon: Zap, group: 'RELEASE' },
  { label: 'Settings', icon: Settings2, group: 'PREFERENCES' },
]

type Project = {
  id: string
  name: string
  description: string
  kind: string
  updated: string
  initials: string
  tone: string
  progress: number
}

const starterProjects: Project[] = [
  { id: 'northstar', name: 'Northstar', description: 'Personal finance dashboard', kind: 'Web app', updated: 'Edited recently', initials: 'N', tone: 'violet', progress: 72 },
  { id: 'luma-studio', name: 'Luma Studio', description: 'Creative agency landing page', kind: 'Website', updated: 'Edited recently', initials: 'L', tone: 'blue', progress: 46 },
]

const templates = [
  { title: 'SaaS dashboard', detail: 'A polished home for your product', category: 'Web app', icon: LayoutDashboard, color: 'purple' },
  { title: 'Portfolio site', detail: 'Showcase work with confidence', category: 'Website', icon: Compass, color: 'blue' },
  { title: 'AI workspace', detail: 'A focused interface for AI tools', category: 'Web app', icon: Sparkles, color: 'pink' },
  { title: 'Startup landing', detail: 'Explain your product and convert', category: 'Website', icon: Globe2, color: 'green' },
]

function App() {
  const [active, setActive] = useState<Section>('Overview')
  const [mode, setMode] = useState<Mode>(() => { try { const saved = localStorage.getItem('forge-mode-v1'); return saved === 'Easy' || saved === 'Developer' || saved === 'Builder' ? saved : 'Builder' } catch { return 'Builder' } })
  const [query, setQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'recent' | 'name' | 'progress'>('recent')
  const [showCreate, setShowCreate] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState('')
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null)
  const [projectName, setProjectName] = useState('')
  const [projectIdea, setProjectIdea] = useState('')
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem('forge-projects-v1')
      if (!saved) return starterProjects
      const parsed: unknown = JSON.parse(saved)
      if (!Array.isArray(parsed)) return starterProjects
      return parsed
        .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item))
        .map((project, index) => {
          const name = typeof project.name === 'string' ? project.name.slice(0, 120) : 'Untitled project'
          const fallbackId = `legacy-${index}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 100)
          return {
            id: typeof project.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(project.id) ? project.id : fallbackId,
            name,
            description: typeof project.description === 'string' ? project.description.slice(0, 1000) : '',
            kind: typeof project.kind === 'string' ? project.kind.slice(0, 40) : 'Web app',
            updated: typeof project.updated === 'string' ? project.updated.slice(0, 80) : 'Saved locally',
            initials: typeof project.initials === 'string' ? project.initials.slice(0, 4) : name.charAt(0).toUpperCase(),
            tone: typeof project.tone === 'string' && /^[a-z-]{1,24}$/.test(project.tone) ? project.tone : 'violet',
            progress: typeof project.progress === 'number' && Number.isFinite(project.progress) ? Math.max(0, Math.min(100, project.progress)) : 0,
          }
        })
    } catch {
      return starterProjects
    }
  })
  const [selectedProjectId, setSelectedProjectId] = useState(() => projects[0]?.id ?? 'northstar')
  const [mobileNav, setMobileNav] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<{ role: 'assistant' | 'user'; text: string }[]>([
    { role: 'assistant', text: "Welcome to Forge. Tell me what you want to build, who it is for, and what success looks like. I'll help you turn that into a clear plan." },
  ])

  useEffect(() => { try { localStorage.setItem('forge-mode-v1', mode) } catch { /* Mode remains available for this session. */ } }, [mode])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSelectedTemplate('')
        setShowCreate(true)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('forge-projects-v1', JSON.stringify(projects))
    } catch {
      // Keep the workspace usable if browser storage is unavailable or full.
    }
  }, [projects])

  const filteredProjects = useMemo(() => { const filtered = projects.filter(project => `${project.name} ${project.description}`.toLowerCase().includes(query.toLowerCase())); if (sortOrder === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name)); if (sortOrder === 'progress') filtered.sort((a, b) => b.progress - a.progress); return filtered }, [projects, query, sortOrder])

  function templateFiles(title: string, description = '') {
    const isPortfolio = title.toLowerCase().includes('portfolio')
    const isDashboard = title.toLowerCase().includes('dashboard')
    const isAi = title.toLowerCase().includes('ai')
    const heading = isPortfolio ? 'A collection of work worth sharing.' : isDashboard ? 'Your work, in one clear view.' : isAi ? 'A calmer way to work with AI.' : 'A better way to bring your idea to life.'
    const subtitle = description || (isPortfolio ? 'Selected projects, thoughtful process, and the details behind each result.' : isDashboard ? 'See what matters, understand your progress, and decide what comes next.' : isAi ? 'Bring your tools, ideas and workflows together in one focused workspace.' : 'Everything you need to get started, thoughtfully organised in one place.')
    const accent = isPortfolio ? '#60a5fa' : isDashboard ? '#a78bfa' : isAi ? '#5eead4' : '#a78bfa'
    const background = '#0b0d14'
    const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;')
    const safeSubtitle = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;')
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${safeSubtitle}" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <nav class="nav"><a class="brand" href="#">${safeTitle}</a><a href="#about">About</a><a href="#work">Explore</a></nav>
  <main class="hero">
    <span class="eyebrow">MADE WITH PROJECT FORGE</span>
    <h1>${heading}</h1>
    <p>${safeSubtitle}</p>
    <a class="cta" href="#work">Get started <span>↗</span></a>
  </main>
  <section id="work" class="features"><article><b>01</b><h2>Start with clarity</h2><p>Focus on the problem and the people you want to help.</p></article><article><b>02</b><h2>Build with purpose</h2><p>Turn the important parts into a simple, useful experience.</p></article><article><b>03</b><h2>Keep improving</h2><p>Learn from feedback and make each iteration better.</p></article></section>
  <footer id="about">A thoughtful beginning. Built with Forge.</footer>
</body>
</html>`
    const css = `:root{font-family:Inter,system-ui,sans-serif;color:#f4f2ff;background:${background};font-synthesis:none}*{box-sizing:border-box}body{margin:0}.nav{height:76px;max-width:1120px;margin:auto;padding:0 28px;display:flex;align-items:center;gap:28px;color:#aeb5c8;font-size:13px}.nav .brand{margin-right:auto;color:#fff;font-weight:700;font-size:16px}.hero{max-width:1120px;margin:auto;padding:clamp(90px,14vw,170px) 28px 110px}.eyebrow{color:${accent};font-size:11px;letter-spacing:3px;font-weight:700}.hero h1{max-width:850px;margin:24px 0;font-size:clamp(46px,8vw,92px);letter-spacing:-.06em;line-height:.98}.hero p{max-width:600px;color:#aeb5c8;font-size:clamp(17px,2vw,21px);line-height:1.7}.cta{display:inline-flex;gap:22px;align-items:center;margin-top:28px;padding:14px 20px;border-radius:8px;background:${accent};color:#11101a;font-weight:700}.features{max-width:1120px;margin:auto;padding:40px 28px 100px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.features article{padding:25px;border:1px solid #282e3c;border-radius:12px;background:#111722}.features b{color:${accent};font-size:11px}.features h2{font-size:18px;margin:28px 0 10px}.features p,footer{color:#929bad;font-size:13px;line-height:1.7}footer{border-top:1px solid #282e3c;padding:28px;text-align:center}@media(max-width:700px){.nav{gap:13px;font-size:11px}.features{grid-template-columns:1fr}.hero{padding-top:90px}}`
    return { 'index.html': html, 'styles.css': css, 'README.md': `# ${title}\n\n${subtitle}\n\nCreated with Project Forge.\n` }
  }

  function createProject() {
    const name = projectName.trim()
    if (!name) return
    if (name.length > 120) { window.alert('Project names must be 120 characters or fewer.'); return }
    if (projectIdea.length > 1000) { window.alert('Project descriptions must be 1,000 characters or fewer.'); return }
    if (projects.length >= 100) { window.alert('A workspace can contain up to 100 projects. Export a backup before removing projects to make room.'); return }
    const id = crypto.randomUUID()
    const filesKey = `forge-project-files-v1:${id}`
    const newProject: Project = {
      id,
      name,
      description: projectIdea.trim() || 'A new project, ready to take shape',
      kind: 'Web app',
      updated: 'Just created',
      initials: name.charAt(0).toUpperCase(),
      tone: 'violet',
      progress: 8,
    }
    const nextProjects = [newProject, ...projects]
    try {
      localStorage.setItem(filesKey, JSON.stringify(templateFiles(selectedTemplate || name, projectIdea.trim())))
      localStorage.setItem('forge-projects-v1', JSON.stringify(nextProjects))
    } catch {
      try { localStorage.removeItem(filesKey) } catch { /* Preserve the original save failure. */ }
      window.alert('Forge could not save this project in this browser. Your storage may be full or disabled. Free some browser storage and try again.')
      return
    }
    setProjects(nextProjects)
    setSelectedProjectId(id)
    setProjectName('')
    setProjectIdea('')
    setSelectedTemplate('')
    setShowCreate(false)
    setActive('Visual editor')
  }

  function exportWorkspace() {
    const storage: Record<string, string> = {}
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        if (key?.startsWith('forge-')) {
          const value = localStorage.getItem(key)
          if (value !== null) storage[key] = value
        }
      }
    } catch {
      window.alert('Browser storage could not be read. Try exporting individual projects from Code Studio.')
      return
    }
    const candidate = { format: 'project-forge-workspace-backup', version: 1, exportedAt: new Date().toISOString(), projects, storage }
    const validation = validateWorkspaceBackup(candidate)
    if (!validation.ok) {
      window.alert('Forge could not create a restorable backup: ' + validation.error + ' Fix the affected project data and try again.')
      return
    }
    const backup = { ...candidate, projects: validation.projects, storage: validation.storage }
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'project-forge-workspace-backup.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function importWorkspace(file: File) {
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error('This backup file is too large to import (maximum 15 MB).')
      const parsed: unknown = JSON.parse(await file.text())
      const validation = validateWorkspaceBackup(parsed)
      if (!validation.ok) throw new Error(validation.error)
      if (!window.confirm('Restore this backup? Existing Forge projects and local settings in this browser will be replaced.')) return

      const restoreResult = replaceWorkspaceStorage(localStorage, validation.storage)
      if (!restoreResult.ok) throw new Error('The backup could not fit in this browser’s storage. Your previous workspace has been restored where possible.')

      const importedProjects: Project[] = validation.projects
      setProjects(importedProjects)
      const restoredMode = validation.storage['forge-mode-v1']
      setMode(restoredMode === 'Easy' || restoredMode === 'Builder' || restoredMode === 'Developer' ? restoredMode : 'Builder')
      setSelectedProjectId(importedProjects[0]?.id || '')
      setActive('Overview')
      window.alert('Workspace backup restored.')
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not read this backup file.')
    }
  }

  function sendPrompt() {
    const idea = prompt.trim()
    if (!idea) return
    const lower = idea.toLowerCase()
    const addReply = (text: string) => {
      setMessages(current => [...current, { role: 'user', text: idea }, { role: 'assistant', text }])
      setPrompt('')
    }

    if (/^(hi|hello|hey|good morning|good afternoon|good evening|hiya|yo)[!. ]*$/i.test(idea)) {
      addReply("Hello! I'm Forge's local planning assistant. I can help shape an app or website idea into a practical first plan. What are you thinking of building?")
      return
    }

    if (/^(what can you do|help|how do you work|what is forge)[?! .]*$/i.test(idea)) {
      addReply("I can help you clarify an app or website idea, identify its audience, outline the main features and screens, and save a project brief into your selected workspace. I work locally in this browser; I am not connected to a live AI model, cloud service or external account.")
      return
    }

    const soundsLikeIdea = /\b(build|create|make|design|develop|website|web app|application|mobile app|platform|tool|dashboard|system|app)\b/i.test(idea)
    if (!soundsLikeIdea && idea.split(/\s+/).length < 7) {
      addReply("I can help with that, but I need a little more context. Are you describing an app or website you want to build? Tell me who it should help and what problem it should solve.")
      return
    }

    const audienceMatch = idea.match(/\bfor\s+([^,.!?]+)/i)
    const audience = audienceMatch?.[1]?.trim() || 'your intended users'
    const productType = /\b(mobile|android|ios)\b/i.test(idea) ? 'Mobile app' : /\bwebsite|landing page|portfolio\b/i.test(idea) ? 'Website' : 'Web application'
    const domain = /\b(student|school|study|education|learn|teacher)\b/i.test(idea) ? 'education'
      : /\b(shop|store|sell|product|ecommerce|e-commerce)\b/i.test(idea) ? 'shopping'
      : /\b(task|todo|to-do|productivity|habit|schedule|planner)\b/i.test(idea) ? 'productivity'
      : /\b(money|finance|budget|expense|saving)\b/i.test(idea) ? 'finance'
      : /\b(health|fitness|workout)\b/i.test(idea) ? 'wellness'
      : 'general'

    const featureSets: Record<string, string[]> = {
      education: ['A clear learning home with subjects or topics.', 'A focused lesson, practice or revision workflow.', 'Progress tracking with saved learning activity.', 'Helpful feedback and explanations.', 'Simple settings and data controls.'],
      shopping: ['A browsable product or service catalogue.', 'Search, filters and clear item details.', 'A basket or enquiry flow (use demo data first).', 'Order or enquiry status for the user.', 'Accessible settings and support.'],
      productivity: ['A personal dashboard showing what matters next.', 'A quick way to add, organise and complete items.', 'Useful reminders or status feedback (local first).', 'A history or progress view.', 'Simple settings and data export.'],
      finance: ['A dashboard with clear summaries.', 'A form to record sample income or expenses.', 'Categories and searchable transaction history.', 'Charts or summaries with transparent calculations.', 'Local data export and privacy controls.'],
      wellness: ['A simple personal dashboard.', 'A way to record general activities or goals.', 'Progress views that avoid judgement or pressure.', 'Clear reminders and useful feedback.', 'Privacy and data controls.'],
      general: ['A clear welcome and onboarding flow.', 'The main task users came to complete.', 'A personal workspace to review saved work.', 'Useful success, empty and error states.', 'Settings, export and data controls.'],
    }
    const features = featureSets[domain]
    const plan = [
      '# Project brief',
      '',
      `**Idea:** ${idea}`,
      `**Suggested format:** ${productType}`,
      `**Primary audience:** ${audience}`,
      '',
      '## Product objective',
      `Create a focused ${productType.toLowerCase()} that helps ${audience} with the problem described in the idea. Start with the core task and keep the first release straightforward.`,
      '',
      '## Suggested MVP features',
      ...features.map((feature, index) => `${index + 1}. ${feature}`),
      '',
      '## Suggested first screens',
      '- Home / dashboard',
      '- Main task or workflow',
      '- Details / history',
      '- Progress or overview',
      '- Settings and help',
      '',
      '## Build sequence',
      '1. Confirm the exact user and problem.',
      '2. Map the shortest useful user journey.',
      '3. Build the core workflow with sample data.',
      '4. Test keyboard, phone and tablet layouts.',
      '5. Add accounts or cloud services only if the product genuinely needs them.',
      '',
      '## Decisions to validate',
      '- What is the single most important action?',
      '- What information must be saved, and for how long?',
      '- Which features can wait until after the first useful version?',
      '',
      '> This brief was generated by Forge\'s local rules-based planner. It is not a live AI model response, and your prompt was not sent to an external service.'
    ].join('\n')
    setMessages(current => [...current, { role: 'user', text: idea }, { role: 'assistant', text: plan }])
    try {
      localStorage.setItem(`forge-project-plan-v1:${selectedProjectId}`, plan)
      const filesKey = `forge-project-files-v1:${selectedProjectId}`
      const raw = localStorage.getItem(filesKey)
      const files = raw ? JSON.parse(raw) as Record<string, string> : {}
      files['PROJECT-PLAN.md'] = plan
      localStorage.setItem(filesKey, JSON.stringify(files))
    } catch {
      // The plan remains visible in the chat even if browser storage is unavailable.
    }
    setPrompt('')
  }

  const grouped = ['WORKSPACE', 'BUILD', 'RELEASE', 'PREFERENCES']

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><span>F</span></div>
          <div className="brand-copy"><strong>forge<span>.</span></strong><small>BUILD STUDIO</small></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-switch" aria-label="Current workspace">
          <div className="workspace-avatar">M</div>
          <span><strong>My workspace</strong><small>Personal workspace</small></span>
        </div>
        <button className="create-button" onClick={() => { setSelectedTemplate(''); setShowCreate(true) }}><Plus size={17} /> Create project <span>⌘ K</span></button>
        <nav className="side-nav">
          {grouped.map(group => (
            <div className="nav-group" key={group}>
              <p className="nav-label">{group}</p>
              {navigation.filter(item => item.group === group && (mode === 'Developer' || (mode === 'Builder' && item.label !== 'Backend studio') || (mode === 'Easy' && item.label !== 'Code studio' && item.label !== 'Backend studio'))).map(item => {
                const Icon = item.icon
                return <button key={item.label} className={`nav-item ${active === item.label ? 'active' : ''}`} onClick={() => { setActive(item.label); setMobileNav(false) }}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.label === 'Forge AI' && <span className="nav-spark">✦</span>}</button>
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="usage-card">
            <div className="usage-top"><span>Workspace usage</span><span className="usage-dot" /></div>
            <div className="usage-meter"><span /></div>
            <p>Prototype workspace <strong>Local</strong></p>
            <small>No cloud usage or billing is connected.</small>
          </div>
          <a className="help-link" href="https://github.com/Manav-2407/project-forge/blob/main/README.md" target="_blank" rel="noreferrer"><CircleHelp size={16} /> Help & documentation <ArrowUpRight size={13} /></a>
          <div className="profile-row"><div className="profile-avatar">M</div><div><strong>Manav</strong><small>Workspace owner</small></div></div>
        </div>
      </aside>

      {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close menu" />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={19} /></button><span className="breadcrumb-muted">Workspace</span><ChevronRight size={14} /><strong>{active}</strong><select className="project-context-select" aria-label="Current project" value={selectedProjectId} onChange={event => setSelectedProjectId(event.target.value)}>{projects.length ? projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>) : <option value="">No projects</option>}</select></div>
          <div className="topbar-right"><div className="mode-switch" aria-label="Build mode">{(['Easy', 'Builder', 'Developer'] as Mode[]).map(item => <button key={item} className={mode === item ? 'selected' : ''} onClick={() => { setMode(item); if ((item === 'Easy' && (active === 'Code studio' || active === 'Backend studio')) || (item === 'Builder' && active === 'Backend studio')) setActive('Overview') }}>{item}</button>)}</div><a className="icon-button top-help" aria-label="Help and documentation" href="https://github.com/Manav-2407/project-forge/blob/main/README.md" target="_blank" rel="noreferrer"><LifeBuoy size={17} /></a><div className="top-avatar">M</div></div>
        </header>

        <div className="content-wrap">
          {active === 'Overview' && <section className="overview-page">
            <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR CREATIVE WORKSPACE</div><h1>Make something<br /><span>remarkable.</span></h1><p className="welcome-sub">Your next great idea starts here. What are we building today?</p></div><div className="hero-orbit" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core"><Command size={31} /></div><span className="orbit-star star-one">✦</span><span className="orbit-star star-two">✧</span><span className="orbit-star star-three">·</span></div></div>
            <div className="quick-start">
              <div className="quick-icon"><WandSparkles size={20} /></div>
              <div className="quick-copy"><strong>Start with an idea</strong><span>Describe what you have in mind. We'll help you shape the plan.</span></div>
              <button className="primary-button" onClick={() => setActive('Forge AI')}>Open Forge AI <ArrowRight size={16} /></button>
            </div>
            <div className="section-heading"><div><h2>Your projects</h2><p>Everything you're working on, in one place.</p></div><button className="text-button" onClick={() => setShowCreate(true)}><Plus size={15} /> New project</button></div>
            <div className="project-toolbar"><div className="search-box"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a project..." /></div><select className="filter-button" aria-label="Sort projects" value={sortOrder} onChange={event => setSortOrder(event.target.value as 'recent' | 'name' | 'progress')}><option value="recent">Recently updated</option><option value="name">Name A–Z</option><option value="progress">Progress</option></select></div>
            <div className="project-grid">
              {filteredProjects.map(project => <div className="project-card" key={project.id} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedProjectId(project.id); setActive('Visual editor') } }} onClick={() => { setSelectedProjectId(project.id); setActive('Code studio') }}><div className={`project-art ${project.tone}`}><div className="art-window"><div className="art-window-bar"><i /><i /><i /></div><div className="art-content"><div /><div /><div /></div></div><span className="project-type">{project.kind}</span></div><div className="project-card-body"><div className="project-title-row"><div><h3>{project.name}</h3><p>{project.description}</p></div><button className="dots-button" onClick={e => { e.stopPropagation(); setProjectMenuId(current => current === project.id ? null : project.id) }} aria-label={`More options for ${project.name}`}><MoreHorizontal size={17} /></button>{projectMenuId === project.id && <div className="project-action-menu" onClick={event => event.stopPropagation()}><button onClick={() => { const nextName = window.prompt('Rename project', project.name); if (nextName?.trim()) setProjects(current => current.map(item => item.id === project.id ? { ...item, name: nextName.trim(), initials: nextName.trim().charAt(0).toUpperCase() } : item)); setProjectMenuId(null) }}>Rename project</button><button className="delete-action" onClick={() => { if (window.confirm(`Delete ${project.name} and its local files from this browser?`)) { setProjects(current => current.filter(item => item.id !== project.id)); try { removeProjectStorage(localStorage, project.id) } catch { /* Continue removing the project from the workspace. */ } if (selectedProjectId === project.id) setSelectedProjectId(projects.find(item => item.id !== project.id)?.id || ''); } setProjectMenuId(null) }}>Delete project</button></div>}</div><div className="project-meta"><span><Clock3 size={13} /> {project.updated}</span><span className="progress-label">{project.progress}%</span></div><div className="project-progress"><span style={{ width: `${project.progress}%` }} /></div></div></div>)}
              <button className="new-project-card" onClick={() => setShowCreate(true)}><span className="new-project-icon"><Plus size={21} /></span><strong>Create a new project</strong><small>Start from an idea or a template</small></button>
            </div>
            <div className="bottom-grid"><div className="section-heading compact"><div><h2>Explore the studio</h2><p>Tools to take your idea further.</p></div></div><div className="studio-grid"><button onClick={() => setActive('Templates')}><div className="studio-icon purple"><Blocks size={18} /></div><span><strong>Template library</strong><small>Start with a foundation</small></span><ArrowUpRight size={15} /></button><button onClick={() => setActive('Code studio')}><div className="studio-icon blue"><FileCode2 size={18} /></div><span><strong>Code studio</strong><small>Explore your source files</small></span><ArrowUpRight size={15} /></button><button onClick={() => setActive('Publish studio')}><div className="studio-icon green"><Globe2 size={18} /></div><span><strong>Publish studio</strong><small>Prepare for launch</small></span><ArrowUpRight size={15} /></button></div></div>
          </section>}

          {active === 'Forge AI' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> YOUR BUILD PARTNER</div><h1>Forge <span>AI.</span></h1><p>Think it through. Shape the plan. Build with purpose.</p></div><div className="assistant-layout"><div className="chat-panel"><div className="chat-header"><div className="assistant-avatar"><Sparkles size={18} /></div><div><strong>Forge assistant</strong><small><span className="status-dot" /> Local planning mode</small></div><span className="chat-model">PROJECT PLANNER</span></div><div className="chat-messages">{messages.map((message, index) => <div className={`message-row ${message.role}`} key={index}>{message.role === 'assistant' && <div className="message-avatar"><Sparkles size={14} /></div>}<div className="message-bubble">{message.text}</div></div>)}</div><div className="chat-input-wrap"><textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendPrompt() } }} placeholder="Describe what you want to create..." rows={2} /><div className="chat-input-bottom"><span>Enter to send · Shift + Enter for a new line</span><button onClick={sendPrompt} disabled={!prompt.trim()} aria-label="Send message"><ArrowUpRight size={17} /></button></div></div><p className="prototype-note"><ShieldCheck size={13} /> Local planning helper. No AI API call or external service is connected.</p></div><aside className="plan-panel"><div className="plan-panel-icon"><Activity size={19} /></div><h3>Build with clarity.</h3><p>A strong project begins with a clear problem. Use these prompts to shape your thinking.</p><div className="prompt-suggestions">{['Who is this for, and what do they need?','What is the one thing it must do brilliantly?','What would a useful first version include?'].map(item => <button key={item} onClick={() => setPrompt(item)}>{item}<ArrowUpRight size={14} /></button>)}</div></aside></div></section>}

          {active === 'New project' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> START SOMETHING NEW</div><h1>New <span>project.</span></h1><p>Give your idea a name. The rest can evolve as you build.</p></div><div className="form-card"><label>Project name<input value={projectName} maxLength={120} onChange={e => setProjectName(e.target.value)} placeholder="e.g. My next big idea" /></label><label>What are you making?<textarea value={projectIdea} maxLength={1000} onChange={e => setProjectIdea(e.target.value)} placeholder="A short description of your app or website..." rows={4} /></label><button className="primary-button" onClick={createProject} disabled={!projectName.trim()}>Create workspace <ArrowRight size={16} /></button><p className="prototype-note"><ShieldCheck size={13} /> Saved in this browser on this device. Not synced to the cloud.</p></div></section>}

          {active === 'Backend studio' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> DATA MODEL WORKSPACE</div><h1>Backend <span>studio.</span></h1><p>Design your database tables and export a PostgreSQL schema draft.</p></div><BackendStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Publish studio' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> RELEASE WORKSPACE</div><h1>Publish <span>studio.</span></h1><p>Review launch readiness and export a standalone static website.</p></div><PublishStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Visual editor' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> VISUAL PAGE BUILDER</div><h1>Visual <span>editor.</span></h1><p>Design your page and watch the source files update as you edit.</p></div><VisualEditor key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} allowCode={mode !== 'Easy'} onOpenPreview={() => setActive('Live preview')} onOpenCode={() => setActive('Code studio')} /></section>}

          {active === 'Live preview' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> LOCAL PROJECT PREVIEW</div><h1>Live <span>preview.</span></h1><p>Preview the selected project's HTML/CSS/JavaScript or latest matching React 18 bundle in an isolated frame.</p></div><ProjectPreview key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Code studio' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> YOUR SOURCE WORKSPACE</div><h1>Code <span>studio.</span></h1><p>Edit project files, keep local changes and export your work.</p></div><CodeStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Templates' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> A HEAD START</div><h1>Template <span>library.</span></h1><p>Choose a starting point. Make it your own.</p></div><div className="template-grid">{templates.map(template => { const Icon = template.icon; return <button className="template-card" key={template.title} onClick={() => { setProjectName(template.title); setProjectIdea(template.detail); setSelectedTemplate(template.title); setShowCreate(true) }}><div className={`template-art ${template.color}`}><Icon size={27} /><div className="template-lines"><i /><i /><i /></div></div><div className="template-info"><span>{template.category}</span><h3>{template.title}</h3><p>{template.detail}</p><div>Use template <ArrowRight size={14} /></div></div></button> })}</div></section>}

          {active === 'Settings' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> WORKSPACE PREFERENCES</div><h1>Workspace <span>settings.</span></h1><p>Protect your work and manage the data stored in this browser.</p></div><div className="settings-layout"><div className="settings-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><div><h2>Local workspace backup</h2><p>Export your projects, source files, visual settings, schema drafts and release checklist into one portable JSON backup.</p><button className="primary-button" onClick={exportWorkspace}><ArrowUpRight size={15}/> Export workspace backup</button></div></div><div className="settings-card"><div className="settings-card-icon"><Database size={18}/></div><div><h2>Restore a backup</h2><p>Import a previous Forge backup. This replaces the current local Forge workspace after confirmation.</p><label className="secondary-button settings-import">Choose backup file<input type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; if (file) void importWorkspace(file); event.currentTarget.value = '' }}/></label></div></div><div className="settings-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><div><h2>Data and privacy</h2><p>Forge currently stores project data in this browser only. No Forge account, cloud database, analytics or billing service is connected.</p><div className="settings-facts"><span><b>{projects.length}</b> projects</span><span><b>{Object.keys(localStorage).filter(key => key.startsWith('forge-')).length}</b> local data entries</span><span><b>Device only</b> storage scope</span></div></div></div></div><p className="prototype-note"><ShieldCheck size={13}/> Keep a backup before clearing browser data or moving to another device.</p></section>}


        </div>
        <footer className="footer"><span>FORGE <b>●</b> EARLY FOUNDATION</span><span>From imagination to implementation.</span><a href="https://github.com/Manav-2407/project-forge" target="_blank" rel="noreferrer">Open source workspace <ArrowUpRight size={12} /></a></footer>
      </main>

      {showCreate && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) { setShowCreate(false); setSelectedTemplate('') } }}><div className="create-modal"><div className="modal-top"><div><span className="eyebrow">NEW WORKSPACE</span><h2>Let's make it real.</h2></div><button className="icon-button" onClick={() => { setShowCreate(false); setSelectedTemplate('') }} aria-label="Close dialog"><X size={18} /></button></div><label>Project name<input autoFocus value={projectName} maxLength={120} onChange={e => setProjectName(e.target.value)} placeholder="Give your project a name" onKeyDown={e => { if (e.key === 'Enter') createProject() }} /></label><label>What are you building? <span className="optional">OPTIONAL</span><textarea value={projectIdea} maxLength={1000} onChange={e => setProjectIdea(e.target.value)} placeholder="A sentence about your idea..." rows={3} /></label><div className="modal-actions"><button className="secondary-button" onClick={() => setShowCreate(false)}>Cancel</button><button className="primary-button" onClick={createProject} disabled={!projectName.trim()}>Create project <ArrowRight size={15} /></button></div><p className="prototype-note"><ShieldCheck size={13} /> Saved in this browser on this device. Not synced to the cloud.</p></div></div>}
    </div>
  )
}

export default App
