import { useLayoutEffect,useRef,useState,type FormEvent } from 'react'
import { ArrowUpRight, Check, ChevronRight, CircleStop, Copy, Filter, PanelRightClose, Pin, Search, Send, ShieldCheck, Sparkles, X } from 'lucide-react'
import { type Answer, relatedQuestions, suggestions } from './assistant'
import { type Finding, type Profile, label } from './model'
import { type Pin as BoardPin } from './exports'
import { type Filter as DataFilter } from './scope'
import { DataTable, IconButton, Plot } from './components'

export type ChatTurn = {
  id:string; prompt:string; scope:string; revision:number;
  partial?:string; response?:Answer; target?:BoardPin;
  actionState?:'applied'|'dismissed'|'failed'; actionNote?:string;
}

type Props = {
  profile?:Profile; finding?:Finding; dark:boolean; mobile:boolean; wide:boolean;
  hidden:boolean;
  active:boolean; locked:boolean; allowAI:boolean; turns:ChatTurn[];
  pins:BoardPin[]; close:()=>void; widen:()=>void; clearFinding:()=>void;
  send:(prompt:string,source?:ChatTurn)=>void; stop:()=>void; confirm:(turn:ChatTurn)=>void;
  dismiss:(turn:ChatTurn)=>void; pin:(turn:ChatTurn)=>void; filter:(filters:DataFilter[])=>void;
  notify:(text:string)=>void;
}
export function AssistantStudio(p:Props){
  const [draft,setDraft]=useState('')
  const [search,setSearch]=useState('')
  const [showSearch,setShowSearch]=useState(false)
  const transcript=useRef<HTMLDivElement>(null)
  const follow=useRef(true)
  const searchRef=useRef<HTMLInputElement>(null)
  const needle=search.trim().toLowerCase()
  const shown=needle?p.turns.filter(m=>[m.prompt,m.response?.text,m.scope,m.actionNote].some(x=>x?.toLowerCase().includes(needle))):p.turns
  const starters=suggestions(p.profile,p.finding)
  useLayoutEffect(()=>{
    const el=transcript.current
    if(el&&follow.current&&!needle&&p.turns.length)el.scrollTop=el.scrollHeight
  },[p.turns,p.mobile,needle])
  useLayoutEffect(()=>{if(showSearch)searchRef.current?.focus()},[showSearch])
  function submit(text:string,source?:ChatTurn){
    if(p.locked||p.active||!text.trim())return
    follow.current=true
    setSearch('');setShowSearch(false);setDraft('')
    p.send(text,source)
  }
  function toggleSearch(){
    if(showSearch){setSearch('');setShowSearch(false)}
    else {follow.current=false;setShowSearch(true)}
  }
  const last=p.turns.at(-1)
  return <aside hidden={p.hidden} className={'assistant-panel studio-chat '+(p.mobile?'assistant-mobile-open':'')} aria-label="Sift assistant">
    <header className="assistant-header">
      <div className="assistant-icon"><Sparkles size={17}/></div>
      <div className="studio-identity"><strong>Sift Assistant</strong><div className="assistant-status"><i/>{p.allowAI?'AI available':'On-device'}</div></div>
      <IconButton label="Search conversation" className="chat-search-toggle" onClick={toggleSearch}><Search size={16}/></IconButton>
      <IconButton label={p.wide?'Narrow assistant':'Widen assistant'} className="chat-widen" onClick={p.widen}><PanelRightClose size={16}/></IconButton>
      <IconButton label="Close assistant" onClick={p.close}><X size={18}/></IconButton>
    </header>
    {showSearch&&<div className="studio-search"><Search size={15}/><input ref={searchRef} aria-label="Search conversation text" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a question or answer"/>{search&&<button className="text-button" onClick={()=>setSearch('')}>Clear</button>}</div>}
    {p.finding&&<div className="studio-context"><span><ChevronRight size={13}/> Looking at {label(p.finding.id)}</span><IconButton label="Clear current finding" onClick={p.clearFinding}><X size={13}/></IconButton></div>}
    <div ref={transcript} className="transcript" onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<75}}>
      {!p.turns.length&&<div className="assistant-welcome">
        <div className="assistant-orbit"><Sparkles size={22} strokeWidth={1.7}/></div>
        <h2>{p.profile?'Ask the data':'Hi, I’m Sift.'}</h2>
        <p>{p.profile?'Compare groups, follow up on a finding, or ask me to change the view.':'Open a spreadsheet or try a sample to see answers based on your data.'}</p>
      </div>}
      {needle&&!shown.length&&<p className="studio-empty">No matching questions or answers.</p>}
      {shown.map(m=><article className="chat-message" key={m.id} aria-label="Conversation turn">
        <p className="bubble user">{m.prompt}</p>
        <div className="bubble assistant studio-reply">
          <ReplyScope turn={m}/>
          {m.response?<Completed turn={m} props={p} follow={(text)=>submit(text,m)}/>:m.partial?
            <p className="reply-stream" data-streaming="true">{m.partial}<span className="stream-cursor" aria-hidden/></p>:
            <span className="query-status"><span className="query-dot"/> Checking the data…</span>}
        </div>
      </article>)}
      {!p.turns.length&&<div className="suggestion-list">
        <div className="eyebrow">{p.profile?'QUESTIONS FOR THIS DATA':'TRY ASKING'}</div>
        {starters.map(s=><button key={s} disabled={p.active||p.locked} onClick={()=>submit(s)}><span>{s}</span><ArrowUpRight size={14}/></button>)}
      </div>}
      {p.allowAI&&!needle&&<button className="text-button studio-ai" disabled={p.active||p.locked} onClick={()=>submit('Suggest a next step with AI')}><Sparkles size={14}/> Suggest a next step with AI</button>}
    </div>
    <span className="sr-only" role="status">{p.active&&!last?.response?last?.partial?'Writing a local reply':'Working on the request':last?.response?'Assistant reply ready':''}</span>
    <div className="assistant-bottom">
      <form className="composer" onSubmit={(e:FormEvent)=>{e.preventDefault();submit(draft)}}>
        <input value={draft} aria-label="Ask Sift" placeholder="Ask about your data…" onChange={e=>setDraft(e.target.value)}/>
        {p.active?<button type="button" aria-label="Stop reply" title="Stop reply" onClick={p.stop}><CircleStop size={16}/></button>:
          <button aria-label="Send question" title="Send question" disabled={!draft.trim()||p.locked}><Send size={15}/></button>}
      </form>
      <div className="assistant-foot"><ShieldCheck size={13}/>{p.allowAI?'AI shares aggregate counts when requested':'Local answers and actions'}</div>
    </div>
  </aside>
}

export function turnScope(turn:ChatTurn){
  const asked=turn.response?.intent?.conditions.map(c=>c.field?label(c.field)+' '+(c.operator??'=')+' '+c.literal:c.literal).join(', ')
  return Array.from(new Set([turn.scope,asked].filter(Boolean))).join(' · ')
}

function ReplyScope({turn}:{turn:ChatTurn}){
  const visible=turnScope(turn)
  return visible?<span className="answer-scope" title={visible}><Filter size={12}/>{visible}</span>:null
}

function Completed({turn:m,props:p,follow}:{turn:ChatTurn;props:Props;follow:(text:string)=>void}){
  const response=m.response!
  const suggestions=relatedQuestions(p.profile,response)
  const pinned=p.pins.some(pin=>pin.id===m.id)
  return <>
    <p className="reply-text">{response.text}</p>
    {response.chart?<div className="inline-evidence"><Plot finding={response.chart} dark={p.dark} onFilter={p.locked||p.active?undefined:p.filter}/></div>
      :!!response.rows?.length&&<div className="inline-evidence"><DataTable rows={response.rows} virtual={response.rows.length>12}/></div>}
    {response.action&&<div className="action-review">
      <div className="action-type">{m.actionState==='applied'?<><Check size={14}/> Applied</>:m.actionState==='dismissed'?'Dismissed':m.actionState==='failed'?'Action needs review':'Review action'}</div>
      {m.actionNote&&<p>{m.actionNote}</p>}
      {!m.actionState&&<div className="inline-actions"><button className="button primary compact" disabled={p.locked||p.active} onClick={()=>p.confirm(m)}>{response.action.title}</button><button className="button secondary compact" onClick={()=>p.dismiss(m)}>Dismiss</button></div>}
    </div>}
    {!response.action&&<div className="answer-actions">
      <button className="text-button" onClick={()=>p.pin(m)} disabled={pinned}><Pin size={13}/>{pinned?'Pinned':'Pin'}</button>
      {response.sql&&<button className="text-button" onClick={()=>void navigator.clipboard.writeText(response.sql!).then(()=>p.notify('SQL copied.')).catch(()=>p.notify('Clipboard access is unavailable.'))}><Copy size={13}/>Copy SQL</button>}
      {p.allowAI&&response.intent&&!!response.rows?.length&&<button className="text-button" disabled={p.active||p.locked} onClick={()=>follow('Explain this result with AI')}><Sparkles size={13}/>AI explanation</button>}
    </div>}
    {response.method&&<details className="work"><summary>Show the work</summary><p>{response.method}</p>{response.sql&&<pre>{response.sql}</pre>}</details>}
    {!!suggestions.length&&<div className="follow-up-chips" aria-label="Follow-up suggestions">{suggestions.map(s=><button type="button" key={s} disabled={p.locked||p.active} onClick={()=>follow(s)}>{s}<ArrowUpRight size={12}/></button>)}</div>}
  </>
}
