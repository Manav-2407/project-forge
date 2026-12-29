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
  ChevronRight, CircleHelp, Code2,
  Compass, Database, Globe2, Layers3, LayoutDashboard,
  LifeBuoy, Menu, MoreHorizontal, Plus, Search, Settings2,
  ShieldCheck, Sparkles, WandSparkles, X, Zap,
} from 'lucide-react'

type Section = 'Overview' | 'New project' | 'Templates' | 'Idea planner' | 'Visual editor' | 'Code studio' | 'Schema designer' | 'Live preview' | 'Export website' | 'Settings'
type Mode = 'Easy' | 'Builder' | 'Developer'

const navigation: { label: Section; icon: typeof LayoutDashboard; group: string }[] = [
  { label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { label: 'Templates', icon: Blocks, group: 'WORKSPACE' },
  { label: 'Idea planner', icon: Bot, group: 'BUILD' },
  { label: 'Visual editor', icon: Layers3, group: 'BUILD' },
  { label: 'Code studio', icon: Code2, group: 'BUILD' },
  { label: 'Schema designer', icon: Database, group: 'BUILD' },
  { label: 'Live preview', icon: Globe2, group: 'RELEASE' },
  { label: 'Export website', icon: Zap, group: 'RELEASE' },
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
  const [sortOrder, setSortOrder] = useState<'recent' | 'name'>('recent')
  const [showCreate, setShowCreate] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState('')
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null)
  const [projectName, setProjectName] = useState('')
  const [projectIdea, setProjectIdea] = useState('')
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem('forge-projects-v1')
      if (!saved) return []
      const parsed: unknown = JSON.parse(saved)
      if (!Array.isArray(parsed)) return []
      const isOldDemoWorkspace = parsed.length === 2 &&
        parsed.some((item: unknown) => Boolean(item && typeof item === 'object' && (item as Record<string, unknown>).id === 'northstar')) &&
        parsed.some((item: unknown) => Boolean(item && typeof item === 'object' && (item as Record<string, unknown>).id === 'luma-studio')) &&
        !localStorage.getItem('forge-code-files-v1') &&
        !localStorage.getItem('forge-project-files-v1:northstar') &&
        !localStorage.getItem('forge-project-files-v1:luma-studio') &&
        !localStorage.getItem('forge-visual-settings-v1:northstar') &&
        !localStorage.getItem('forge-visual-settings-v1:luma-studio')
      if (isOldDemoWorkspace) return []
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
      return []
    }
  })
  const [selectedProjectId, setSelectedProjectId] = useState(() => projects[0]?.id ?? '')
  const [mobileNav, setMobileNav] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [isSending, setIsSending] = useState(false)
  const forgeAiEndpoint = (import.meta.env.VITE_FORGE_AI_ENDPOINT || '').trim()
  const [messages, setMessages] = useState<{ role: 'assistant' | 'user'; text: string }[]>([
    { role: 'assistant', text: "Welcome to Forge. Tell me what you want to build, who it is for, and what success looks like. I'll help you turn that into a clear plan." },
  ])

  useEffect(() => { try { localStorage.setItem('forge-mode-v1', mode) } catch { /* Mode remains available for this session. */ } }, [mode])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSelectedTemplate('')
        setProjectName('')
        setProjectIdea('')
        setShowCreate(true)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    if (!projects.length) {
      setSelectedProjectId('')
      if (!['Overview', 'Templates', 'Settings', 'Idea planner'].includes(active)) setActive('Overview')
      return
    }
    if (!projects.some(project => project.id === selectedProjectId)) setSelectedProjectId(projects[0]?.id ?? '')
  }, [projects, selectedProjectId, active])

  useEffect(() => {
    try {
      localStorage.setItem('forge-projects-v1', JSON.stringify(projects))
    } catch {
      // Keep the workspace usable if browser storage is unavailable or full.
    }
  }, [projects])

  const filteredProjects = useMemo(() => { const filtered = projects.filter(project => `${project.name} ${project.description}`.toLowerCase().includes(query.toLowerCase())); if (sortOrder === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name)); return filtered }, [projects, query, sortOrder])

  function templateFiles(title: string, description = '') {
    const key = title.toLowerCase()
    const kind = key.includes('dashboard') ? 'dashboard' : key.includes('portfolio') ? 'portfolio' : key.includes('ai') ? 'ai' : 'landing'
    const fallback = kind === 'dashboard' ? 'A clear overview of your work, priorities and progress.'
      : kind === 'portfolio' ? 'Selected work, thoughtful process and the details behind each result.'
      : kind === 'ai' ? 'A focused workspace for turning rough ideas into useful plans.'
      : 'A clear, confident home for your next big idea.'
    const subtitle = description.trim() || fallback
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
    const safeTitle = escape(title)
    const safeSubtitle = escape(subtitle)
    let body = ''
    let css = ''
    let js = ''

    if (kind === 'dashboard') {
      body = "<div class='app-shell'><aside class='sidebar'><a class='brand' href='#'>"+safeTitle+"</a><span class='side-label'>WORKSPACE</span><a class='side-link active' href='#overview'>Overview</a><a class='side-link' href='#tasks'>My tasks</a><a class='side-link' href='#activity'>Activity</a><div class='side-bottom'>Your workspace</div></aside><main class='dashboard' id='overview'><header class='topbar'><div><span class='eyebrow'>YOUR WORKSPACE</span><h1>Good work starts with clarity.</h1><p>"+safeSubtitle+"</p></div><span class='demo-tag'>SAMPLE DATA</span><span class='avatar'>"+escape(title.charAt(0).toUpperCase())+"</span></header><section class='stats'><article><span>IN PROGRESS</span><strong>04</strong><small>Keep your momentum</small></article><article><span>COMPLETED</span><strong>12</strong><small>Work shipped</small></article><article><span>FOCUS TIME</span><strong>8.5h</strong><small>This week</small></article></section><section class='task-panel' id='tasks'><div class='section-head'><div><span class='eyebrow'>YOUR PRIORITIES</span><h2>Tasks for today</h2></div><span class='demo-tag'>INTERACTIVE DEMO</span></div><form id='task-form'><input id='task-input' maxlength='100' placeholder='Add a task...' aria-label='New task' required><button id='add-task' type='button'>Add task</button></form><ul id='task-list'><li><label><input type='checkbox'> Review the project brief</label><span>Today</span></li><li><label><input type='checkbox'> Refine the first screen</label><span>Today</span></li><li><label><input type='checkbox'> Share progress with the team</label><span>Tomorrow</span></li></ul></section><section class='bottom-note' id='activity'><strong>A useful next step</strong><p>Keep the next action small, clear and easy to finish.</p></section></main></div>"
      css = ".app-shell{min-height:100vh;display:grid;grid-template-columns:220px 1fr}.sidebar{padding:30px 20px;background:#101522;border-right:1px solid #273047;display:flex;flex-direction:column;gap:14px}.brand{font-size:19px;font-weight:700;color:#fff;margin-bottom:38px}.side-label,.eyebrow,.stats article>span{font-size:10px;letter-spacing:1.7px;color:#929db2;font-weight:700}.side-link{padding:11px 12px;border-radius:8px;color:#aab4c8;font-size:13px}.side-link.active{background:#252e47;color:#fff}.side-bottom{margin-top:auto;color:#8792a8;font-size:12px}.dashboard{padding:38px;max-width:1200px;width:100%;margin:auto}.topbar{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}.topbar h1{font-size:clamp(28px,4vw,42px);letter-spacing:-1.5px;margin:12px 0}.topbar p{color:#9ba7bd;max-width:540px;line-height:1.7}.avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#433b70;color:#fff;font-weight:700}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:30px 0}.stats article,.task-panel,.bottom-note{border:1px solid #293249;background:#151c2b;border-radius:14px;padding:20px}.stats strong{display:block;font-size:32px;margin:12px 0 5px}.stats small,.task-panel li>span,.bottom-note p{color:#9ba7bd;font-size:12px}.task-panel{max-width:760px}.section-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.section-head h2{margin:8px 0 18px}.demo-tag{font-size:9px;letter-spacing:1px;color:#a99bff;border:1px solid #554b7c;padding:6px 8px;border-radius:20px}#task-form{display:flex;gap:9px}#task-form input{flex:1;min-width:0;background:#0d1320;border:1px solid #303a52;border-radius:8px;padding:12px;color:#fff}#task-form button,.primary-cta{border:0;border-radius:8px;background:#a78bfa;color:#171326;font-weight:700;padding:11px 16px}#task-list{padding:0;list-style:none}#task-list li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 2px;border-bottom:1px solid #293249;font-size:13px}#task-list label{display:flex;align-items:center;gap:10px}#task-list input{accent-color:#a78bfa}.bottom-note{margin-top:18px;max-width:760px}.bottom-note p{margin-bottom:0}@media(max-width:760px){.app-shell{grid-template-columns:1fr}.sidebar{display:none}.dashboard{padding:22px 16px}.stats{grid-template-columns:1fr}.topbar h1{font-size:30px}}"
      js = "const form=document.getElementById('task-form');const input=document.getElementById('task-input');const list=document.getElementById('task-list');const button=document.getElementById('add-task');if(form&&input&&list){const addTask=event=>{event.preventDefault();const value=input.value.trim();if(!value)return;const item=document.createElement('li');const label=document.createElement('label');const check=document.createElement('input');check.type='checkbox';const text=document.createElement('span');text.textContent=value;label.append(check,text);const due=document.createElement('span');due.textContent='Just added';item.append(label,due);list.prepend(item);input.value='';};if(button)button.addEventListener('click',addTask);form.addEventListener('submit',addTask);input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();addTask(event);}});}"
    } else if (kind === 'portfolio') {
      body = "<nav class='nav'><a class='brand' href='#top'>"+safeTitle+"</a><a href='#work'>Work</a><a href='#about'>About</a><a href='#contact'>Contact</a></nav><main id='top' class='hero'><span class='eyebrow'>INDEPENDENT CREATOR · SELECTED WORK</span><h1>Thoughtful work.<br><em>Made with purpose.</em></h1><p>"+safeSubtitle+"</p><a class='cta' href='#work'>Explore selected work ↗</a></main><section class='work-section' id='work'><div class='section-head'><div><span class='eyebrow'>A FEW HIGHLIGHTS</span><h2>Selected projects</h2></div><span class='quiet'>A small collection of recent work</span></div><div class='work-grid'><article><div class='work-art art-one'>01</div><h3>Digital experience</h3><p>A simple, useful experience built around people.</p></article><article><div class='work-art art-two'>02</div><h3>Brand direction</h3><p>A clear visual system with room to grow.</p></article><article><div class='work-art art-three'>03</div><h3>Product concept</h3><p>From early sketch to a working first version.</p></article></div></section><section class='about' id='about'><span class='eyebrow'>THE APPROACH</span><h2>Make it useful.<br>Make it memorable.</h2><p>Good work starts by understanding the problem, respecting the details and making every decision count.</p></section><footer id='contact'>Have a project in mind? <span>Add your own contact link in Code Studio.</span></footer>"
      css = ".nav{height:76px;max-width:1120px;margin:auto;padding:0 28px;display:flex;align-items:center;gap:28px;color:#aeb5c8;font-size:13px}.brand{margin-right:auto;color:#fff;font-weight:700;font-size:17px}.hero{max-width:1120px;margin:auto;padding:clamp(90px,13vw,150px) 28px 100px}.eyebrow{color:#a78bfa;font-size:10px;letter-spacing:2px;font-weight:700}.hero h1{font-size:clamp(48px,8vw,92px);letter-spacing:-.06em;line-height:.98;margin:24px 0}.hero h1 em{font-style:normal;color:#a78bfa}.hero p,.about p{max-width:620px;color:#aeb5c8;font-size:18px;line-height:1.8}.cta{display:inline-block;margin-top:25px;padding:14px 20px;border-radius:8px;background:#a78bfa;color:#171326;font-weight:700}.work-section,.about{max-width:1120px;margin:auto;padding:50px 28px 90px}.section-head{display:flex;justify-content:space-between;align-items:end;gap:16px}.section-head h2,.about h2{font-size:34px;letter-spacing:-1.3px;margin:12px 0 24px}.quiet{font-size:12px;color:#8d97aa}.work-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.work-grid article{background:#151b29;border:1px solid #2b3346;border-radius:13px;padding:12px}.work-art{height:170px;border-radius:8px;display:grid;place-items:center;font-size:34px;font-weight:700;color:#fff}.art-one{background:linear-gradient(135deg,#54428a,#25233e)}.art-two{background:linear-gradient(135deg,#246d79,#172b3b)}.art-three{background:linear-gradient(135deg,#8b5b42,#392a32)}.work-grid h3,.work-grid p{margin:13px 5px}.work-grid p{color:#9ba6ba;font-size:13px;line-height:1.6}.about{border-top:1px solid #283044}.about h2{font-size:clamp(34px,5vw,54px)}footer{padding:28px;text-align:center;border-top:1px solid #283044;color:#9ba6ba}footer a{color:#c1afff;margin-left:8px}@media(max-width:700px){.nav{padding:0 18px;gap:14px;font-size:11px}.work-grid{grid-template-columns:1fr}.section-head{align-items:flex-start;flex-direction:column}}"
    } else if (kind === 'ai') {
      body = "<nav class='nav'><a class='brand' href='#'>"+safeTitle+"</a><span class='demo-tag'>LOCAL DEMO · NO AI CONNECTION</span></nav><main class='ai-main'><span class='eyebrow'>IDEA WORKSPACE</span><h1>Turn a rough idea<br><em>into a clear next step.</em></h1><p>"+safeSubtitle+"</p><section class='prompt-card'><label for='idea'>What are you working on?</label><textarea id='idea' rows='4' placeholder='Describe your idea in a few sentences...'></textarea><button id='outline-button' class='cta'>Create a simple outline</button><div id='outline' class='outline' aria-live='polite'>Your outline will appear here. This is a local demo, not a connected AI assistant.</div></section></main>"
      css = ".nav{height:72px;max-width:1100px;margin:auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between}.brand{font-size:18px;font-weight:700}.demo-tag{font-size:9px;letter-spacing:1px;color:#d6bd8c;border:1px solid #65583c;border-radius:20px;padding:7px 10px}.ai-main{max-width:850px;margin:auto;padding:90px 24px}.eyebrow{font-size:10px;letter-spacing:2px;color:#a78bfa;font-weight:700}.ai-main h1{font-size:clamp(42px,7vw,76px);letter-spacing:-.06em;line-height:1.02;margin:20px 0}.ai-main h1 em{font-style:normal;color:#a78bfa}.ai-main>p{color:#aeb5c8;line-height:1.7;font-size:17px}.prompt-card{margin-top:35px;padding:22px;border:1px solid #30364a;border-radius:15px;background:#151a27}.prompt-card label{display:block;font-size:13px;font-weight:700;margin-bottom:12px}.prompt-card textarea{width:100%;resize:vertical;background:#0c111c;border:1px solid #30384e;border-radius:9px;color:#fff;padding:13px;line-height:1.6}.cta{margin-top:13px;border:0;background:#a78bfa;color:#171326;border-radius:8px;padding:12px 17px;font-weight:700}.outline{margin-top:18px;padding:15px;border-radius:9px;background:#0d1320;color:#aeb8ca;font-size:13px;line-height:1.7;white-space:pre-wrap;min-height:58px}@media(max-width:600px){.ai-main{padding:55px 17px}.prompt-card{padding:15px}}"
      js = "const button=document.getElementById('outline-button');const field=document.getElementById('idea');const output=document.getElementById('outline');button.addEventListener('click',()=>{const idea=field.value.trim();if(!idea){output.textContent='Add a short description first.';return;}output.textContent='YOUR IDEA\n'+idea+'\n\nFIRST STEPS\n1. Identify the person this should help.\n2. Define the one task it must do well.\n3. Sketch the smallest useful first version.\n\nThis outline is generated locally from a fixed planning template. It is not an AI-generated answer.';});"
    } else {
      body = "<nav class='nav'><a class='brand' href='#top'>"+safeTitle+"</a><a href='#features'>Features</a><a href='#about'>About</a></nav><main class='hero' id='top'><span class='eyebrow'>A BETTER WAY FORWARD</span><h1>Bring your next<br><em>big idea to life.</em></h1><p>"+safeSubtitle+"</p><a class='cta' href='#features'>Explore the idea ↗</a></main><section class='features' id='features'><article><b>01</b><h2>Start with clarity</h2><p>Understand the problem and focus on what matters first.</p></article><article><b>02</b><h2>Build with purpose</h2><p>Create a useful experience, one thoughtful step at a time.</p></article><article><b>03</b><h2>Keep improving</h2><p>Learn from real feedback and make each release better.</p></article></section><section class='about' id='about'><span class='eyebrow'>THE NEXT STEP</span><h2>Make progress visible.</h2><p>Give your idea a clear direction, then turn that direction into something people can use.</p></section>"
      css = ".nav{height:76px;max-width:1120px;margin:auto;padding:0 28px;display:flex;align-items:center;gap:28px;color:#aeb5c8;font-size:13px}.brand{margin-right:auto;color:#fff;font-weight:700;font-size:16px}.hero{max-width:1120px;margin:auto;padding:clamp(90px,14vw,160px) 28px 105px}.eyebrow{color:#a78bfa;font-size:10px;letter-spacing:2.5px;font-weight:700}.hero h1{max-width:850px;margin:22px 0;font-size:clamp(48px,8vw,92px);letter-spacing:-.06em;line-height:.98}.hero h1 em{font-style:normal;color:#a78bfa}.hero p,.about p{max-width:600px;color:#aeb5c8;font-size:18px;line-height:1.7}.cta{display:inline-block;margin-top:25px;padding:14px 20px;border-radius:8px;background:#a78bfa;color:#171326;font-weight:700}.features{max-width:1120px;margin:auto;padding:35px 28px 90px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.features article{padding:24px;border:1px solid #2b3346;border-radius:12px;background:#151b29}.features b{color:#a78bfa;font-size:11px}.features h2{font-size:18px;margin:24px 0 9px}.features p,.about p{color:#9ba6ba;font-size:13px;line-height:1.7}.about{max-width:1120px;margin:auto;padding:45px 28px 90px;border-top:1px solid #283044}.about h2{font-size:34px;margin:12px 0}@media(max-width:700px){.nav{padding:0 18px;gap:14px;font-size:11px}.features{grid-template-columns:1fr}.hero{padding-top:75px}}"
    }

    const html = "<!doctype html>\n<html lang='en'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1'><meta name='description' content='"+safeSubtitle+"'><title>"+safeTitle+"</title><link rel='stylesheet' href='styles.css'><script src='app.js'></script></head><body>"+body+"</body></html>"
    return { 'index.html': html, 'styles.css': "*,*::before,*::after{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;min-width:320px;font-family:Inter,system-ui,sans-serif;color:#f4f2ff;background:#0b0f18}a{color:inherit;text-decoration:none}button,input,textarea{font:inherit}button,a{cursor:pointer}"+css, 'app.js': js, 'README.md': "# "+title+"\n\n"+subtitle+"\n\nCreated with Project Forge.\n\nTemplate: "+kind+"\n\nEdit index.html and styles.css to customise this project. The interactive dashboard and idea planner templates use local demo behaviour only.\n" }
  }

  function createProject() {
    const name = projectName.trim()
    const idea = projectIdea.trim()
    if (!name) { window.alert('Enter a project name to continue.'); return }
    if (name.length > 120) { window.alert('Project names must be 120 characters or fewer.'); return }
    if (idea.length > 1000) { window.alert('Project descriptions must be 1,000 characters or fewer.'); return }
    if (projects.length >= 100) { window.alert('A workspace can contain up to 100 projects. Export a backup before removing projects to make room.'); return }

    const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `forge-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
    const filesKey = `forge-project-files-v1:${id}`
    const newProject: Project = {
      id, name, description: idea || 'A new project, ready to take shape',
      kind: 'Web app', updated: 'Just created',
      initials: name.charAt(0).toUpperCase(), tone: 'violet', progress: 8,
    }
    const nextProjects = [newProject, ...projects]

    try {
      const files = templateFiles(selectedTemplate || name, idea)
      localStorage.setItem(filesKey, JSON.stringify(files))
      localStorage.setItem('forge-projects-v1', JSON.stringify(nextProjects))
    } catch (error) {
      try { localStorage.removeItem(filesKey) } catch { /* Browser storage may be unavailable. */ }
      const reason = error instanceof Error ? error.message : 'Browser storage is unavailable.'
      window.alert(`Forge couldn't create this project. ${reason} Check browser storage permissions and try again.`)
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

  async function sendPrompt() {
    const idea = prompt.trim()
    if (!idea || isSending) return
    if (!forgeAiEndpoint) { sendLocalPrompt(idea); return }

    const history = [...messages.slice(-10), { role: 'user' as const, text: idea }].map(message => ({ role: message.role, content: message.text }))
    setMessages(current => [...current, { role: 'user', text: idea }])
    setPrompt('')
    setIsSending(true)
    try {
      const response = await fetch(forgeAiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      })
      const data: unknown = await response.json()
      if (!response.ok || !data || typeof data !== 'object' || !('reply' in data) || typeof data.reply !== 'string') {
        const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : 'The AI service could not complete that request.'
        throw new Error(message)
      }
      const reply = data.reply
      setMessages(current => [...current, { role: 'assistant', text: reply }])
    } catch (error) {
      setMessages(current => [...current, { role: 'assistant', text: error instanceof Error ? `I could not reach the AI service. ${error.message}` : 'I could not reach the AI service. Please try again.' }])
    } finally {
      setIsSending(false)
    }
  }

  function sendLocalPrompt(idea: string) {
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
    const hasSelectedProject = projects.some(project => project.id === selectedProjectId)
    const reply = hasSelectedProject
      ? plan
      : `${plan}\n\n> No project is selected, so this brief is only available in this chat. Create a project and select it before generating a brief to save the plan with its files.`
    setMessages(current => [...current, { role: 'user', text: idea }, { role: 'assistant', text: reply }])
    if (hasSelectedProject) {
      try {
        localStorage.setItem(`forge-project-plan-v1:${selectedProjectId}`, plan)
        const filesKey = `forge-project-files-v1:${selectedProjectId}`
        const raw = localStorage.getItem(filesKey)
        const parsed: unknown = raw ? JSON.parse(raw) : {}
        const files = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed as Record<string, string>
          : {}
        files['PROJECT-PLAN.md'] = plan
        localStorage.setItem(filesKey, JSON.stringify(files))
      } catch {
        // The plan remains visible in the chat even if browser storage is unavailable.
      }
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
        <button className="create-button" onClick={() => { setSelectedTemplate(''); setProjectName(''); setProjectIdea(''); setShowCreate(true) }}><Plus size={17} /> Create project <span>⌘ K</span></button>
        <nav className="side-nav">
          {grouped.map(group => (
            <div className="nav-group" key={group}>
              <p className="nav-label">{group}</p>
              {navigation.filter(item => item.group === group && item.label !== 'New project' && (projects.length > 0 || ['Overview', 'Templates', 'Settings', 'Idea planner'].includes(item.label)) && (mode === 'Developer' || (mode === 'Builder' && item.label !== 'Schema designer') || (mode === 'Easy' && item.label !== 'Code studio' && item.label !== 'Schema designer'))).map(item => {
                const Icon = item.icon
                return <button key={item.label} className={`nav-item ${active === item.label ? 'active' : ''}`} onClick={() => { setActive(item.label); setMobileNav(false) }}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.label === 'Idea planner' && <span className="nav-spark">✦</span>}</button>
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="help-link" href="https://github.com/Manav-2407/project-forge/blob/main/README.md" target="_blank" rel="noreferrer"><CircleHelp size={16} /> Help & documentation <ArrowUpRight size={13} /></a>
        </div>
      </aside>

      {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close menu" />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={19} /></button><span className="breadcrumb-muted">Workspace</span><ChevronRight size={14} /><strong>{active}</strong><select className="project-context-select" aria-label="Current project" value={selectedProjectId} onChange={event => setSelectedProjectId(event.target.value)}>{projects.length ? projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>) : <option value="">No projects</option>}</select></div>
          <div className="topbar-right"><div className="mode-switch" aria-label="Build mode">{(['Easy', 'Builder', 'Developer'] as Mode[]).map(item => <button key={item} className={mode === item ? 'selected' : ''} onClick={() => { setMode(item); if ((item === 'Easy' && (active === 'Code studio' || active === 'Schema designer')) || (item === 'Builder' && active === 'Schema designer')) setActive('Overview') }}>{item}</button>)}</div><a className="icon-button top-help" aria-label="Help and documentation" href="https://github.com/Manav-2407/project-forge/blob/main/README.md" target="_blank" rel="noreferrer"><LifeBuoy size={17} /></a></div>
        </header>

        <div className="content-wrap">
          {active === 'Overview' && <section className="overview-page">
            <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR LOCAL WORKSPACE</div><h1>Make something<br /><span>remarkable.</span></h1><p className="welcome-sub">Your next great idea starts here. What are we building today?</p></div></div>
            <div className="quick-start">
              <div className="quick-icon"><WandSparkles size={20} /></div>
              <div className="quick-copy"><strong>Start with an idea</strong><span>Describe what you have in mind. We'll help you shape the plan.</span></div>
              <button className="primary-button" onClick={() => setActive('Idea planner')}>Open idea planner <ArrowRight size={16} /></button>
            </div>
            <div className="section-heading"><div><h2>Your projects</h2><p>Projects saved in this browser on this device.</p></div></div>
            <div className="project-toolbar"><div className="search-box"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a project..." /></div><select className="filter-button" aria-label="Sort projects" value={sortOrder} onChange={event => setSortOrder(event.target.value as 'recent' | 'name')}><option value="recent">Recently added</option><option value="name">Name A–Z</option></select></div>
            <div className="project-grid">
              {filteredProjects.map(project => <div className="project-card" key={project.id} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedProjectId(project.id); setActive('Visual editor') } }} onClick={() => { setSelectedProjectId(project.id); setActive('Visual editor') }}><div className={`project-art ${project.tone}`}><div className="art-window"><div className="art-window-bar"><i /><i /><i /></div><div className="art-content"><div /><div /><div /></div></div><span className="project-type">{project.kind}</span></div><div className="project-card-body"><div className="project-title-row"><div><h3>{project.name}</h3><p>{project.description}</p></div><button className="dots-button" onClick={e => { e.stopPropagation(); setProjectMenuId(current => current === project.id ? null : project.id) }} aria-label={`More options for ${project.name}`}><MoreHorizontal size={17} /></button>{projectMenuId === project.id && <div className="project-action-menu" onClick={event => event.stopPropagation()}><button onClick={() => { const nextName = window.prompt('Rename project', project.name); if (nextName?.trim()) setProjects(current => current.map(item => item.id === project.id ? { ...item, name: nextName.trim(), initials: nextName.trim().charAt(0).toUpperCase() } : item)); setProjectMenuId(null) }}>Rename project</button><button className="delete-action" onClick={() => { if (window.confirm(`Delete ${project.name} and its local files from this browser?`)) { setProjects(current => current.filter(item => item.id !== project.id)); try { removeProjectStorage(localStorage, project.id) } catch { /* Continue removing the project from the workspace. */ } if (selectedProjectId === project.id) setSelectedProjectId(projects.find(item => item.id !== project.id)?.id || ''); } setProjectMenuId(null) }}>Delete project</button></div>}</div><div className="project-meta"><span>Saved on this device</span><span className="progress-label">Open project <ArrowUpRight size={12} /></span></div></div></div>)}
              {filteredProjects.length === 0 && <div className="empty-projects"><div className="empty-project-icon"><Plus size={18}/></div><h3>{projects.length === 0 ? 'Your workspace is ready.' : 'No matching projects.'}</h3><p>{projects.length === 0 ? 'Create your first project to start designing, editing and previewing.' : 'Try another search term or clear the search.'}</p>{projects.length === 0 ? <button className="primary-button" onClick={() => { setSelectedTemplate(''); setShowCreate(true) }}>Create your first project <ArrowRight size={15}/></button> : <button className="secondary-button" onClick={() => setQuery('')}>Clear search</button>}</div>}
            </div>
          </section>}

          {active === 'Idea planner' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> LOCAL IDEA PLANNER</div><h1>Idea <span>planner.</span></h1><p>Shape the idea. Define the first useful version. Build with purpose.</p></div><div className="assistant-layout"><div className="chat-panel"><div className="chat-header"><div className="assistant-avatar"><Sparkles size={18} /></div><div><strong>{forgeAiEndpoint ? "Forge AI assistant" : "Forge idea planner"}</strong><small><span className="status-dot" /> {forgeAiEndpoint ? "Connected AI mode" : "Local planning mode"}</small></div><span className="chat-model">{forgeAiEndpoint ? "LIVE AI" : "LOCAL PLANNER"}</span></div><div className="chat-messages">{messages.map((message, index) => <div className={`message-row ${message.role}`} key={index}>{message.role === 'assistant' && <div className="message-avatar"><Sparkles size={14} /></div>}<div className="message-bubble">{message.text}</div></div>)}</div><div className="chat-input-wrap"><textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendPrompt() } }} placeholder={forgeAiEndpoint ? "Ask Forge anything..." : "Describe what you want to create..."} rows={2} disabled={isSending} /><div className="chat-input-bottom"><span>{isSending ? "Forge is thinking…" : "Enter to send · Shift + Enter for a new line"}</span><button onClick={() => void sendPrompt()} disabled={!prompt.trim() || isSending} aria-label="Send message"><ArrowUpRight size={17} /></button></div></div><p className="prototype-note"><ShieldCheck size={13} /> {forgeAiEndpoint ? "AI can make mistakes. Avoid sharing sensitive personal information. Messages are checked with safety filters." : "Local planning helper only. Live AI will activate after the secure server endpoint is configured."}</p></div><aside className="plan-panel"><div className="plan-panel-icon"><Activity size={19} /></div><h3>Build with clarity.</h3><p>A strong project begins with a clear problem. Use these prompts to shape your thinking.</p><div className="prompt-suggestions">{['Who is this for, and what do they need?','What is the one thing it must do brilliantly?','What would a useful first version include?'].map(item => <button key={item} onClick={() => setPrompt(item)}>{item}<ArrowUpRight size={14} /></button>)}</div></aside></div></section>}

          {active === 'New project' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> START SOMETHING NEW</div><h1>New <span>project.</span></h1><p>Give your idea a name. The rest can evolve as you build.</p></div><div className="form-card"><label>Project name<input value={projectName} maxLength={120} onChange={e => setProjectName(e.target.value)} placeholder="e.g. My next big idea" /></label><label>What are you making?<textarea value={projectIdea} maxLength={1000} onChange={e => setProjectIdea(e.target.value)} placeholder="A short description of your app or website..." rows={4} /></label><button className="primary-button" onClick={createProject} disabled={!projectName.trim()}>Create workspace <ArrowRight size={16} /></button><p className="prototype-note"><ShieldCheck size={13} /> Saved in this browser on this device. Not synced to the cloud.</p></div></section>}

          {active === 'Schema designer' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> DATABASE SCHEMA DESIGNER</div><h1>Database <span>schema.</span></h1><p>Design a PostgreSQL schema and export SQL. This does not create a live database.</p></div><BackendStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Export website' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> STATIC WEBSITE EXPORT</div><h1>Export <span>website.</span></h1><p>Check your files and download a standalone static HTML website.</p></div><PublishStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Visual editor' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> VISUAL PAGE BUILDER</div><h1>Visual <span>editor.</span></h1><p>Design your page and watch the source files update as you edit.</p></div><VisualEditor key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} allowCode={mode !== 'Easy'} onOpenPreview={() => setActive('Live preview')} onOpenCode={() => setActive('Code studio')} /></section>}

          {active === 'Live preview' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> LOCAL PROJECT PREVIEW</div><h1>Live <span>preview.</span></h1><p>Preview the selected project's HTML/CSS/JavaScript or latest matching React 18 bundle in an isolated frame.</p></div><ProjectPreview key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Code studio' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> YOUR SOURCE WORKSPACE</div><h1>Code <span>studio.</span></h1><p>Edit project files, keep local changes and export your work.</p></div><CodeStudio key={selectedProjectId} projectId={selectedProjectId} projectName={projects.find(project => project.id === selectedProjectId)?.name || 'Untitled project'} /></section>}

          {active === 'Templates' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> A HEAD START</div><h1>Template <span>library.</span></h1><p>Choose a starting point. Make it your own.</p></div><div className="template-grid">{templates.map(template => { const Icon = template.icon; return <button className="template-card" key={template.title} onClick={() => { setProjectName(template.title); setProjectIdea(template.detail); setSelectedTemplate(template.title); setShowCreate(true) }}><div className={`template-art ${template.color}`}><Icon size={27} /><div className="template-lines"><i /><i /><i /></div></div><div className="template-info"><span>{template.category}</span><h3>{template.title}</h3><p>{template.detail}</p><div>Use template <ArrowRight size={14} /></div></div></button> })}</div></section>}

          {active === 'Settings' && <section className="tool-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line" /> WORKSPACE PREFERENCES</div><h1>Workspace <span>settings.</span></h1><p>Protect your work and manage the data stored in this browser.</p></div><div className="settings-layout"><div className="settings-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><div><h2>Local workspace backup</h2><p>Export your projects, source files, visual settings, schema drafts and release checklist into one portable JSON backup.</p><button className="primary-button" onClick={exportWorkspace}><ArrowUpRight size={15}/> Export workspace backup</button></div></div><div className="settings-card"><div className="settings-card-icon"><Database size={18}/></div><div><h2>Restore a backup</h2><p>Import a previous Forge backup. This replaces the current local Forge workspace after confirmation.</p><label className="secondary-button settings-import">Choose backup file<input type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; if (file) void importWorkspace(file); event.currentTarget.value = '' }}/></label></div></div><div className="settings-card"><div className="settings-card-icon"><ShieldCheck size={18}/></div><div><h2>Data and privacy</h2><p>Forge currently stores project data in this browser only. No Forge account, cloud database, analytics or billing service is connected.</p><div className="settings-facts"><span><b>{projects.length}</b> projects</span><span><b>{Object.keys(localStorage).filter(key => key.startsWith('forge-')).length}</b> local data entries</span><span><b>Device only</b> storage scope</span></div></div></div></div><p className="prototype-note"><ShieldCheck size={13}/> Keep a backup before clearing browser data or moving to another device.</p></section>}


        </div>
       </main>
         {showCreate && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) { setShowCreate(false); setSelectedTemplate(''); setProjectName(''); setProjectIdea('') } }}><form className="create-modal" onSubmit={e => { e.preventDefault(); createProject() }}><div className="modal-top"><div><span className="eyebrow">NEW WORKSPACE</span><h2>Let's make it real.</h2></div><button type="button" className="icon-button" onClick={() => { setShowCreate(false); setSelectedTemplate(''); setProjectName(''); setProjectIdea('') }} aria-label="Close dialog"><X size={18} /></button></div><label>Project name<input autoFocus required value={projectName} maxLength={120} onChange={e => setProjectName(e.target.value)} placeholder="Give your project a name" /></label><label>What are you building? <span className="optional">OPTIONAL</span><textarea value={projectIdea} maxLength={1000} onChange={e => setProjectIdea(e.target.value)} placeholder="A sentence about your idea..." rows={3} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => { setShowCreate(false); setSelectedTemplate(''); setProjectName(''); setProjectIdea('') }}>Cancel</button><button type="submit" className="primary-button" disabled={!projectName.trim()}>Create project <ArrowRight size={15} /></button></div><p className="prototype-note"><ShieldCheck size={13} /> Saved in this browser on this device. Not synced to the cloud.</p></form></div>}
    </div>
  )
}

export default App
