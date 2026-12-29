import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, ChartNoAxesCombined, ChartNoAxesColumnIncreasing, ChevronRight, CircleHelp, CloudUpload, Command, Compass, Database, FileSpreadsheet, FileText, FlaskConical, Layers3, LayoutDashboard, LockKeyhole, Menu, MessageSquare, Moon, PanelLeftClose, Pin, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, Table2, Users, WandSparkles, X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import './styles.css'
import './studio.css'
import { run } from './engine'
import { type Profile, type Finding, type Request, type Kpi, type Progress, families, fmt, label } from './model'
import { answer, glossary, streamAnswer } from './assistant'
import { hostedInsightReview, type InsightPlan } from './hosted-ai'
import { type Question } from './question-plan'
import { AssistantStudio, turnScope, type ChatTurn } from './assistant-studio'
import { Empty, FindingCard, IconButton } from './components'
import { Board, Clean, Explore, Exports, Report } from './workspace'
import { exportBoard, type Pin as BoardPin } from './exports'
import { readBoard, saveBoard } from './board-store'
import { Discovery, HealthChip, Scorecard, metricValue, storyLabel, storyOrder } from './overview'
import { EvidenceLab, ScopeBar, VisualBuilder } from './analysis-tools'
import { type Filter, filterName, withFilters } from './scope'

const nav=[
  {title:'Overview',icon:LayoutDashboard}, {title:'Insights',icon:Sparkles}, {title:'Explore',icon:Compass}, {title:'Clean',icon:WandSparkles}, {title:'Board',icon:Pin}, {title:'Report',icon:FileText},
] as const
type Page=typeof nav[number]['title']
const samples=[
  {id:'sales',title:'Retail sales',description:'Revenue, products & regions',icon:ChartNoAxesColumnIncreasing,style:'violet'},
  {id:'hr',title:'People analytics',description:'Teams, salaries & tenure',icon:Users,style:'mint'},
  {id:'survey',title:'Customer feedback',description:'Ratings, channels & comments',icon:MessageSquare,style:'peach'},
]
function Logo(){return <div className="wordmark"><div className="brand-icon"><Layers3 size={22} strokeWidth={2.1}/></div><span>sift<span className="brand-period">.</span></span></div>}
function Modal({title,children,onClose}:{title:string;children:React.ReactNode;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog ref={ref} className="modal" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.currentTarget===e.target)onClose()}}><div className="modal-inner"><div className="section-row"><h2>{title}</h2><IconButton label="Close dialog" onClick={onClose}><X size={20}/></IconButton></div>{children}</div></dialog>
}

function App(){
  const [page,setPage]=useState<Page>('Overview')
  const [profile,setProfile]=useState<Profile>()
  const [file,setFile]=useState<File>()
  const [current,setCurrent]=useState<Finding>()
  const [busy,setBusy]=useState('')
  const [discoveries,setDiscoveries]=useState<Progress[]>([])
  const [scopeBusy,setScopeBusy]=useState(false)
  const [metric,setMetric]=useState<Kpi>()
  const [error,setError]=useState('')
  const [toast,setToast]=useState('')
  const [analyst,setAnalyst]=useState(false)
  const [dark,setDark]=useState(()=>localStorage.getItem('sift-theme')==='dark')
  const [collapsed,setCollapsed]=useState(false)
  const [mobileMenu,setMobileMenu]=useState(false)
  const [chat,setChat]=useState(true)
  const [chatWide,setChatWide]=useState(false)
  const [mobileChat,setMobileChat]=useState(false)
  const [dragging,setDragging]=useState(false)
  const [dialog,setDialog]=useState<'commands'|'guide'|'settings'|null>(null)
  const [guide,setGuide]=useState(0)
  const [command,setCommand]=useState('')
  const [aiReview,setAiReview]=useState('')
  const [aiPlan,setAiPlan]=useState<InsightPlan>()
  const [aiReviewBusy,setAiReviewBusy]=useState(false)
  const [aiReviewError,setAiReviewError]=useState('')
  const [pins,setPins]=useState<BoardPin[]>([])
  const [boardReady,setBoardReady]=useState(false)
  const [messages,setMessages]=useState<ChatTurn[]>([])
  const [chatBusy,setChatBusy]=useState(false)
  const [editBusy,setEditBusy]=useState(false)
  const [streamId,setStreamId]=useState('')
  const [exploreSql,setExploreSql]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const stream=useRef<AbortController|null>(null)
  const previous=useRef<Question|undefined>(undefined)
  const revision=useRef(0)
  const stage=useRef<HTMLElement>(null)
  const loading=useRef(false)
  const asking=useRef(false)
  const hasData=!!profile
  useEffect(()=>{
    if(!profile)return
    let active=true
    const controller=new AbortController()
    setAiReview('');setAiPlan(undefined);setAiReviewError('');setAiReviewBusy(true)
    void hostedInsightReview(profile,controller.signal).then(result=>{if(active){setAiPlan(result);setAiReview(result.summary)}}).catch(error=>{if(active)setAiReviewError(String(error).slice(0,240))}).finally(()=>{if(active)setAiReviewBusy(false)})
    return()=>{active=false;controller.abort()}
  },[profile?.name,profile?.sheet,profile?.rows,profile?.filters])
  useEffect(()=>{localStorage.setItem('sift-theme',dark?'dark':'light');document.documentElement.dataset.theme=dark?'dark':'light'},[dark])
  useEffect(()=>{
    void run({type:'prepare'}).catch(()=>{})
  },[])
  useEffect(()=>{
    void readBoard().then(saved=>{
      setPins(added=>[...saved,...added.filter(pin=>!saved.some(existing=>existing.id===pin.id))])
      setBoardReady(true)
    }).catch(()=>setToast('Board storage is unavailable. Pins will stay in this tab.'))
  },[])
  useEffect(()=>{
    if(boardReady) void saveBoard(pins).catch(()=>setToast('This browser could not save the board. It is still available in this tab.'))
  },[pins,boardReady])
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(timer)},[toast])
  useEffect(()=>{
    function hotkey(e:KeyboardEvent){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setCommand('');setDialog('commands')}}
    document.addEventListener('keydown',hotkey)
    return()=>document.removeEventListener('keydown',hotkey)
  },[])
  function navigate(p:Page){
    setPage(p)
    setMobileMenu(false)
    if(p!=='Explore') setExploreSql('')
    stage.current?.scrollTo(0,0)
  }
  function notify(s:string){setToast(s)}
  function openChat(){setChat(true);setMobileChat(true)}
  function updateProfile(next:Profile){
    revision.current++
    setProfile(next)
    setCurrent(undefined)
  }
  function editing(active:boolean){
    loading.current=active
    setEditBusy(active)
  }
  async function changeScope(filters:Filter[]){
    if(!profile||loading.current||asking.current)return
    loading.current=true;setScopeBusy(true)
    try{
      updateProfile(await run<Profile>({type:'scope',filters}))
    }catch(e){notify((e as Error).message)}
    finally{setScopeBusy(false);loading.current=false}
  }
  function filterMarks(added:Filter[]){
    if(profile)void changeScope(withFilters(profile.filters,added))
  }
  async function load(request:Extract<Request,{type:'load'|'sample'}>){
    if(loading.current||asking.current)return
    loading.current=true;setBusy('Starting the local analysis');setError('');setDiscoveries([])
    performance.clearMarks('sift-first-metric')
    performance.mark('sift-analysis-start')
    try{
      const next=await run<Profile>(request,state=>{
        if(state.phase==='executive'&&state.kpis?.length) performance.mark('sift-first-metric')
        setBusy(state.title)
        setDiscoveries(events=>[...events.filter(event=>event.phase!==state.phase),state])
      })
      setFile(request.type==='load'?request.file:undefined)
      updateProfile(next);previous.current=undefined;setMessages([]);navigate('Overview')
    }catch(e){setError((e as Error).message)}
    finally{setBusy('');setDiscoveries([]);loading.current=false}
  }
  async function send(prompt:string,f=current,source?:ChatTurn){
    if(!prompt.trim()||asking.current||loading.current)return
    asking.current=true
    const id=crypto.randomUUID()
    const controller=new AbortController()
    stream.current=controller
    const last=source??messages.slice().reverse().find(turn=>turn.response&&!turn.response.action)
    const target=/pin .*chart/i.test(prompt)&&f?pinFor(f):last?.response?pinFromTurn(last):f?pinFor(f):undefined
    const explainsSnapshot=source&&/^explain this (?:chart|result with AI)$/i.test(prompt)
    const scope=explainsSnapshot?turnScope(source):scopeCaption??''
    setChatBusy(true);setStreamId(id);openChat();setMessages(m=>[...m,{id,prompt,scope,revision:revision.current,target}])
    try{
      const response=await answer(prompt,profile,f,{previous:source?.response?.intent??previous.current,canPin:!!target})
      await streamAnswer(response.text,partial=>setMessages(m=>m.map(x=>x.id===id?{...x,partial}:x)),controller.signal)
      if(!controller.signal.aborted){
        if('intent' in response&&response.intent)previous.current=response.intent
        setMessages(m=>m.map(x=>x.id===id?{...x,partial:undefined,response}:x))
      }
    }catch(e){if(!controller.signal.aborted)setMessages(m=>m.map(x=>x.id===id?{...x,response:{text:(e as Error).message}}:x))}
    finally{
      if(controller.signal.aborted)setMessages(m=>m.map(x=>x.id===id?{...x,partial:undefined,response:{text:x.partial?x.partial.trimEnd()+' … Reply stopped.':'Reply stopped.'}}:x))
      setChatBusy(false);setStreamId('');stream.current=null;asking.current=false
    }
  }
  function pin(item:BoardPin){setPins(prev=>prev.some(p=>p.id===item.id)?prev:[...prev,item]);notify('Saved to your board.')}
  function pinFromTurn(turn:ChatTurn):BoardPin{
    const r=turn.response!
    const scope=turnScope(turn)
    return {id:turn.id,title:turn.prompt,text:r.text+(scope?' Scope: '+scope+'.':''),finding:r.chart,rows:r.rows,sql:r.sql}
  }
  function finishAction(id:string,state:ChatTurn['actionState'],actionNote?:string){
    setMessages(turns=>turns.map(turn=>turn.id===id?{...turn,actionState:state,actionNote}:turn))
  }
  async function confirmAction(turn:ChatTurn){
    const action=turn.response?.action
    if(!action||turn.actionState||asking.current||loading.current)return
    if(action.kind!=='pin'&&turn.revision!==revision.current){
      finishAction(turn.id,'failed','The workspace changed after this preview. Ask again to review the current result.')
      return
    }
    asking.current=true;setChatBusy(true)
    try{
      let message=''
      if(action.kind==='pin'){
        if(!turn.target)throw new Error('There is no answer or chart to pin.')
        pin(turn.target);message='Saved to Board.'
      }else if(action.kind==='scope'){
        const next=await run<Profile>({type:'scope',filters:action.filters})
        updateProfile(next)
        message=fmt(next.rows,0)+' rows in the current scope.'
      }else if(action.kind==='clean'||action.kind==='derive'){
        const req:Request=action.kind==='clean'?{type:'clean',action:action.action}:{type:'derive',name:action.name,formula:action.formula}
        const next=await run<Profile>(req)
        updateProfile(next);previous.current=undefined
        message=action.kind==='derive'?'Column added. Say “undo last change” to restore the previous data.'
          :action.action==='undo'?'The previous working data is restored.':'Working data updated. Say “undo last change” to restore it.'
      }else{
        const planned=allFindings.slice(0,4)
        setPins(existing=>[...existing,...planned.filter(item=>!existing.some(old=>item.id===old.id))])
        navigate('Board');setMobileChat(false)
        message='Dashboard findings are ready on Board.'
      }
      finishAction(turn.id,'applied',message)
    }catch(e){finishAction(turn.id,'failed',(e as Error).message)}
    finally{setChatBusy(false);asking.current=false}
  }
  const scopeCaption=profile?.filters.map(filter=>label(filter.column)+' = '+filterName(filter)).join(', ')
  const pinFor=(f:Finding):BoardPin=>({id:(profile?.name??'sift')+'/'+(profile?.sheet??'')+'/'+JSON.stringify(profile?.filters??[])+'/'+f.id+'/'+f.title,title:f.title,text:f.description+(scopeCaption?' Scope: '+scopeCaption+'.':''),finding:f})
  const allFindings=profile?.findings.map(pinFor)??[]
  const pickFile=(files:FileList|null)=>{if(files?.[0]) void load({type:'load',file:files[0]})}
  const candidates=page==='Overview'&&profile?storyOrder(profile):profile?.findings
  const shown=aiPlan?.priorities.length&&candidates?[...candidates].sort((a,b)=>{
    const ax=aiPlan.priorities.findIndex(p=>p.id===a.id),bx=aiPlan.priorities.findIndex(p=>p.id===b.id)
    return (ax<0?999:ax)-(bx<0?999:bx)
  }):candidates
  const exportPins=page==='Board'?pins:allFindings
  const cards=shown?.map(f=><FindingCard key={f.id} f={f} dark={dark} story={page==='Overview'} analyst={analyst} onFocus={()=>setCurrent(f)} onFilter={scopeBusy?undefined:filterMarks} pinned={pins.some(p=>p.id===pinFor(f).id)} onPin={()=>pin(pinFor(f))} onAsk={()=>{setCurrent(f);void send('Explain this chart',f)}} onExport={()=>void exportBoard([pinFor(f)],'xlsx').catch(e=>notify(e.message))}/>)
  const commandItems=[...nav.map(n=>({title:'Go to '+n.title,icon:n.icon,run:()=>navigate(n.title)})),{title:'Open a spreadsheet',icon:CloudUpload,run:()=>input.current?.click()},{title:'Toggle '+(analyst?'Simple':'Analyst')+' mode',icon:FlaskConical,run:()=>setAnalyst(!analyst)},{title:'Open assistant',icon:Sparkles,run:openChat}]
  const tips=[
    {title:'Open a spreadsheet',text:'Drop a .csv or .xlsx file into Sift. You can also try Retail sales to explore without uploading a file.',icon:CloudUpload},
    {title:'Follow a finding',text:'Sift surfaces patterns and quality checks. Open the calculation to see the SQL and how to interpret the result.',icon:ChartNoAxesCombined},
    {title:'Ask and save',text:'Use the assistant to understand a chart, then pin the answer or chart to your board.',icon:Pin},
  ]
  return <div className={'shell '+(collapsed?'rail-collapsed ':'')+(!chat?'chat-collapsed':chatWide?'assistant-wide':'')}>
    <a className="skip-link" href="#main">Skip to main content</a>
    <input ref={input} type="file" accept=".csv,.xlsx" className="sr-only" tabIndex={-1} aria-label="Open spreadsheet" onChange={e=>{pickFile(e.target.files);e.target.value=''}}/>
    <aside className={'sidebar '+(mobileMenu?'mobile-open':'')} aria-label="Workspace navigation">
      <div className="brand-row"><button className="logo-button" onClick={()=>navigate('Overview')} aria-label="Sift overview"><Logo/></button><IconButton className="rail-toggle" label={collapsed?'Expand sidebar':'Collapse sidebar'} onClick={()=>setCollapsed(!collapsed)}><PanelLeftClose size={16}/></IconButton><IconButton className="mobile-only" label="Close navigation" onClick={()=>setMobileMenu(false)}><X size={19}/></IconButton></div>
      <div className="sidebar-body"><p className="eyebrow side-label">WORKSPACE</p><nav>{nav.map(n=><button title={n.title} aria-current={page===n.title?'page':undefined} key={n.title} className={'nav-item '+(page===n.title?'active':'')} onClick={()=>navigate(n.title)}><n.icon size={18} strokeWidth={1.8}/><span>{n.title}</span>{page===n.title&&<span className="active-dot"/>}</button>)}</nav>
      <div className="sidebar-data"><p className="eyebrow side-label">DATASET</p>{profile?<button className="dataset-chip" onClick={()=>input.current?.click()} title="Replace dataset"><div className="dataset-icon"><FileSpreadsheet size={16}/></div><span>{profile.name}<small>{fmt(profile.rows)} rows</small></span><Plus size={15}/></button>:<button className="dataset-chip no-data" onClick={()=>input.current?.click()} title="Open spreadsheet"><Database size={15}/><span>No dataset loaded</span></button>}</div></div>
      <div className="sidebar-footer"><button className="nav-item" onClick={()=>{setGuide(0);setDialog('guide')}} title="Quick tour"><CircleHelp size={18}/><span>Quick tour</span></button><button className="nav-item" onClick={()=>setDialog('settings')} title="Settings"><Settings2 size={18}/><span>Settings</span></button><div className="local-status"><i/> <span>Local workspace</span><ShieldCheck size={15}/></div></div>
    </aside>
    <header className="topbar">
      <div className="breadcrumbs"><IconButton className="mobile-only" label="Open navigation" onClick={()=>setMobileMenu(true)}><Menu size={21}/></IconButton><span className="crumb-root">Workspace</span><ChevronRight className="crumb-root" size={15}/><b>{page}</b>{profile&&<><ChevronRight className="crumb-file" size={14}/><span className="crumb-file filename">{profile.name}</span></>}</div>
      <div className="top-actions"><button className="button secondary command-button" title="Command palette" onClick={()=>{setCommand('');setDialog('commands')}}><Search size={16}/><kbd><Command size={12}/> K</kbd></button><div className="segmented" aria-label="Analysis mode"><button aria-pressed={!analyst} className={!analyst?'selected':''} onClick={()=>setAnalyst(false)}>Simple</button><button aria-pressed={analyst} className={analyst?'selected':''} onClick={()=>setAnalyst(true)}>Analyst</button></div>{exportPins.length>0?<Exports pins={exportPins} report={notify}/>:<button className="button secondary top-export" title="Open a dataset to export an analysis" onClick={()=>notify('Open a spreadsheet or sample to export your analysis.')}><ArrowDownToLine size={16}/><span>Export</span></button>}{!chat&&<IconButton label="Open assistant" onClick={openChat}><Sparkles size={19}/></IconButton>}</div>
    </header>
    <main id="main" className="stage" ref={stage} tabIndex={-1}>
      <div className="content">
        {busy&&<Discovery events={discoveries}/>}
        {error&&<div className="error-banner" role="alert"><span>{error}</span><IconButton label="Dismiss error" onClick={()=>setError('')}><X size={16}/></IconButton></div>}
        {profile&&page!=='Board'&&<ScopeBar profile={profile} busy={scopeBusy||!!busy} apply={filters=>void changeScope(filters)}/>}
        {!hasData&&page==='Overview'&&<>
          <div className="entry-hero">
          <div className="page-intro landing-intro"><div className="eyebrow welcome"><span/> PRIVATE ANALYTICS</div><h1>Find the story in your data.</h1><p>Turn a spreadsheet into a business summary, charts, and answers you can check against the source.</p><div className="entry-privacy"><LockKeyhole size={15}/> Files stay on your device</div></div>
          <section className={'upload-zone '+(dragging?'is-dragging ':'')+(busy?'upload-busy':'')} aria-label="Upload a spreadsheet" onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDragging(false)}} onDrop={e=>{e.preventDefault();setDragging(false);pickFile(e.dataTransfer.files)}}>
            <div className="upload-decoration rings-left"/><div className="upload-decoration rings-right"/>
            <div className="upload-icon"><CloudUpload size={28} strokeWidth={1.65}/></div><h2>Drop your spreadsheet here</h2><p>CSV or Excel (.xlsx)</p>
            <button className="button primary upload-button" onClick={()=>input.current?.click()} disabled={!!busy}><Plus size={17}/> Choose a file</button>
          </section>
          </div>
          <section className="samples-section"><div className="section-row"><h2>Start with a sample</h2><span className="small muted">No upload needed</span></div><div className="sample-grid">{samples.map(s=><button className="card sample" key={s.id} disabled={!!busy} onClick={()=>void load({type:'sample',sample:s.id})}><div className="sample-top"><div className={'sample-icon '+s.style}><s.icon size={19} strokeWidth={1.8}/></div><ArrowUpRight size={17} className="sample-arrow"/></div><h3>{s.title}</h3><p>{s.description}</p></button>)}</div></section>
          <section className="workflow"><div className="section-row"><h2>How Sift works</h2><button className="text-button tour-link" onClick={()=>{setGuide(0);setDialog('guide')}}>Take the quick tour <ArrowRight size={14}/></button></div><div className="workflow-grid">{[{icon:Table2,title:'Open your data',text:'Sift checks columns and formats.'},{icon:AudioLines,title:'Explore what stands out',text:'See findings backed by charts.'},{icon:Pin,title:'Save what matters',text:'Pin findings and share a report.'}].map(t=><div className="workflow-item" key={t.title}><t.icon size={18}/><div><h3>{t.title}</h3><p>{t.text}</p></div></div>)}</div></section>
        </>}
        {!hasData&&page!=='Overview'&&page!=='Board'&&<Empty title={'Open a dataset to use '+page} text="Choose a CSV or Excel workbook, or start with a sample on the Overview page." action={<button className="button primary" onClick={()=>navigate('Overview')}><ArrowLeft size={16}/> Back to overview</button>}/>}
        {profile&&(page==='Overview'||page==='Insights')&&<>
          <div className={'page-intro '+(page==='Overview'?'overview-intro':'')}><span className="eyebrow welcome"><span/> {profile.family.toUpperCase()} DATASET</span><div className="section-row profile-heading"><h1>{page==='Overview'?profile.name.replace(/\.(csv|xlsx)$/i,''):'Insights'}</h1><div className="inline-actions">{page==='Overview'&&<HealthChip profile={profile} onClean={()=>navigate('Clean')}/>}<button className="button secondary compact" onClick={()=>input.current?.click()} disabled={!!busy}><Plus size={16}/> Open file</button></div></div>{page==='Insights'&&<p>Review each finding and the evidence behind it.</p>}</div>
          {profile.sampled&&<div className="warning-banner">Preview only. This analysis uses up to the first 2,00,000 readable rows from the loaded portion of your file.</div>}
          {profile.partial&&<div className="warning-banner">Some optional analyses could not finish. The findings below use the analyses that completed.</div>}
          {page==='Insights'&&<section className="card ai-plan" aria-labelledby="ai-plan-title">
            <div className="ai-plan-head"><div className="ai-plan-mark"><Sparkles size={20}/></div><div><h3 id="ai-plan-title">AI analysis plan</h3><p>Where to look first in this dataset</p></div><span className={'ai-plan-status '+(aiReviewError?'is-error':'')}>{aiReviewBusy?'Reviewing':aiPlan?'Ready':aiReviewError?'Unavailable':'Available'}</span></div>
            <p className="ai-plan-summary" aria-live="polite">{aiReviewBusy?'Reviewing fields and verified findings…':aiReview||'Sift calculates the findings first, then AI helps you decide what to inspect.'}</p>
            {aiPlan&&<div className="ai-plan-grid"><div className="ai-plan-priorities"><h4>Start with these findings</h4><ol>{aiPlan.priorities.map((item,index)=><li key={item.id}><button onClick={()=>document.querySelectorAll('article.finding')[index]?.scrollIntoView({behavior:'smooth',block:'start'})}><span className="ai-plan-rank">{index+1}</span><span><strong>{profile.findings.find(f=>f.id===item.id)?.title}</strong><small>{item.why}</small></span><ArrowRight size={16}/></button></li>)}</ol></div><div className="ai-plan-side"><div><h4>Check before concluding</h4>{aiPlan.warnings.length?aiPlan.warnings.map((warning,i)=><p key={i}>{warning}</p>):<p>No extra caveats from this review.</p>}</div><div><h4>Explore next</h4>{aiPlan.followUps.map((question,i)=><button className="ai-plan-question" key={i} onClick={()=>void send(question)}>{question}<ArrowRight size={15}/></button>)}</div></div></div>}
            {aiReviewError&&<p className="ai-plan-error">{aiReviewError}</p>}
            <div className="ai-plan-foot"><span>AI reviews column names and redacted findings via Groq. Raw rows and calculations stay local.</span>{aiPlan&&aiPlan.roles.length>0&&<details><summary>Field interpretation</summary><p>{aiPlan.roles.map(item=>item.name+' → '+item.role).join(' · ')}</p></details>}</div>
          </section>}
          {page==='Overview'&&<>
            <div className="data-controls"><label>Dataset type <select value={profile.family} disabled={!!busy||scopeBusy||!!profile.filters.length} onChange={e=>void run<Profile>({type:'classify',family:e.target.value as Profile['family']}).then(updateProfile).catch(err=>notify(err.message))}>{families.map(f=><option key={f}>{f}</option>)}</select></label><span className="small muted">{profile.confidence===100?'Set by you':'Detected from columns'}</span>{profile.sheets.length>0&&file&&<label>Sheet <select value={profile.sheet} disabled={!!busy||scopeBusy} onChange={e=>void load({type:'load',file,sheet:e.target.value})}>{profile.sheets.map(s=><option key={s}>{s}</option>)}</select></label>}</div>
            <Scorecard profile={profile} dark={dark} onMetric={setMetric}/>
          </>}
          <div className="section-row finding-header story-heading"><h2>{page==='Overview'?'Story mode':'Findings'}</h2>{page==='Overview'&&<button className="text-button" onClick={()=>navigate('Insights')}>All insights <ArrowRight size={15}/></button>}</div>
          {page==='Overview'&&!!cards?.length&&<div className="story-controls"><div className="segmented story-modes" aria-label="Story detail"><button aria-pressed={!analyst} className={!analyst?'selected':''} onClick={()=>setAnalyst(false)}>Explain like I’m new</button><button aria-pressed={analyst} className={analyst?'selected':''} onClick={()=>setAnalyst(true)}>Analyst detail</button></div><div className="story-links" aria-label="Story chapters">{shown?.map(f=><button key={f.id} className="text-button" onClick={()=>{const chapter=document.getElementById('story-'+f.id);chapter?.scrollIntoView({block:'start'});chapter?.focus({preventScroll:true})}}>{storyLabel(f.id)}</button>)}</div></div>}
          {page==='Insights'&&<EvidenceLab profile={profile} dark={dark} onFilter={filterMarks}/>}
          {!cards?.length&&<Empty title="No findings yet" text={profile.rows?'This sheet does not have enough comparable fields to tell a story. Open Insights to review data quality.':'This sheet contains a header without usable data. Try another worksheet or file.'}/>}
          <div className={page==='Overview'?'story-grid':''}>{cards}</div>
          {profile&&page==='Insights'&&analyst&&<div className="card padded"><h3>Run the generated queries</h3>{shown?.map(f=><button key={f.id} className="button secondary compact query-link" onClick={()=>{navigate('Explore');setExploreSql(f.sql.split(';\n').at(-1)!)}}>{f.id.replaceAll('-',' ')}</button>)}</div>}
        </>}
        {page==='Board'&&<Board pins={pins} setPins={setPins} dark={dark} alert={notify}/>}
        {profile&&page==='Explore'&&<Explore profile={profile} analyst={analyst} initial={exploreSql} alert={notify} visual={<VisualBuilder profile={profile} dark={dark} onFilter={filterMarks}/>}/>}
        {profile&&page==='Clean'&&(profile.filters.length?<Empty title="Clear filters to edit the source" text="Cleaning applies to the full dataset. Clear the scope before previewing a change." action={<button className="button primary" onClick={()=>void changeScope([])}>Clear all filters</button>}/>:<Clean profile={profile} onUpdate={p=>{updateProfile(p);previous.current=undefined}} blocked={chatBusy||scopeBusy||!!busy} onEditing={editing} alert={notify}/>)}
        {profile&&page==='Report'&&<Report profile={profile} alert={notify}/>}
      </div>
    </main>
    <AssistantStudio hidden={!chat} profile={profile} finding={current} dark={dark} mobile={mobileChat} wide={chatWide}
      active={!!streamId} locked={chatBusy||!!busy||scopeBusy||editBusy} allowAI={false} turns={messages} pins={pins}
      close={()=>{setChat(false);setMobileChat(false)}} widen={()=>setChatWide(!chatWide)} clearFinding={()=>setCurrent(undefined)}
      send={(prompt,source)=>void send(prompt,source?.response?.chart??current,source)} stop={()=>stream.current?.abort()}
      confirm={turn=>void confirmAction(turn)} dismiss={turn=>finishAction(turn.id,'dismissed')} pin={turn=>pin(pinFromTurn(turn))}
      filter={filterMarks} notify={notify}/>

    <div className={'mobile-dock '+(mobileChat?'is-open':'')}><button className="button primary mobile-chat" onClick={()=>{if(mobileChat)setMobileChat(false);else openChat()}}>{mobileChat?<X size={18}/>:<Sparkles size={18}/>} {mobileChat?'Close':'Ask Sift'}</button></div>
    {toast&&<div role="status" className="toast">{toast}</div>}
    {metric&&<Modal title={metric.title} onClose={()=>setMetric(undefined)}><div className="metric-inspector"><strong>{metricValue(metric)}</strong><p>{metric.method}</p>{metric.change&&<p>Change compares {metric.change.period} with {metric.change.previous}. The latest month may be incomplete.</p>}<details className="work" open><summary>DuckDB SQL</summary><pre>{[metric.sql,metric.trendSql].filter(Boolean).join(';\n\n')}</pre></details><button className="button secondary" onClick={()=>{setMetric(undefined);void send(metric.question)}}><Sparkles size={15}/> Ask about this metric</button></div></Modal>}
    {dialog==='commands'&&<Modal title="Command palette" onClose={()=>setDialog(null)}><label className="command-search"><Search size={18}/><input autoFocus value={command} placeholder="Find an action…" onChange={e=>setCommand(e.target.value)} onKeyDown={e=>{const first=commandItems.find(c=>c.title.toLowerCase().includes(command.toLowerCase()));if(e.key==='Enter'&&first){setDialog(null);first.run()}}}/></label><div className="command-list">{commandItems.filter(c=>c.title.toLowerCase().includes(command.toLowerCase())).map(c=><button key={c.title} onClick={()=>{setDialog(null);c.run()}}><c.icon size={17}/>{c.title}<ChevronRight size={16}/></button>)}</div></Modal>}
    {dialog==='guide'&&<Modal title="Quick tour" onClose={()=>setDialog(null)}><div className="guide"><div className="upload-icon">{(() => {const Icon=tips[guide].icon;return <Icon size={26}/>})()}</div><h3>{tips[guide].title}</h3><p>{tips[guide].text}</p><div className="section-row"><span className="small muted">Step {guide+1} of {tips.length}</span><div className="inline-actions"><button className="button secondary" onClick={()=>setDialog(null)}>Skip</button><button className="button primary" onClick={()=>guide===2?setDialog(null):setGuide(guide+1)}>{guide===2?'Done':'Next'}<ArrowRight size={16}/></button></div></div></div></Modal>}
    {dialog==='settings'&&<Modal title="Settings" onClose={()=>setDialog(null)}><div className="settings-section section-row"><div><b>Appearance</b><p className="small muted">Choose your workspace theme.</p></div><button className="button secondary" onClick={()=>setDark(!dark)}>{dark?<Sun size={17}/>:<Moon size={17}/>} {dark?'Light':'Dark'} mode</button></div><div className="settings-section"><b>AI insight review</b><p className="small muted">Sift reviews verified findings automatically. The project owner configures Groq on the server; visitors do not need a key.</p></div><details className="work"><summary>Analytics glossary</summary>{Object.entries(glossary).map(([term,text])=><p key={term}><b>{term}</b> — {text}</p>)}</details></Modal>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
if(import.meta.env.PROD && 'serviceWorker' in navigator){
  window.addEventListener('load',()=>void navigator.serviceWorker.register('./offline-worker.js').catch(()=>{}),{once:true})
}
if(import.meta.env.MODE==='test'){
  let testProfile:Profile|undefined
  Object.assign(window,{
    siftTest:async (request:Request)=>{
      const result=await run(request)
      if(result && typeof result==='object' && 'findings' in result) testProfile=result as Profile
      return result
    },
    siftAnswer:(prompt:string)=>answer(prompt,testProfile),
  })
}
