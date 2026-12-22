import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowDownToLine, CircleCheck, Code2, FileText, GripVertical, Pin as PinIcon, Play, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { type Profile, type Row, type Request, fmt, ident, numberExpr, value } from './model'
import { run } from './engine'
import { DataTable, Empty, IconButton, Plot } from './components'
import { type Pin, exportBoard } from './exports'

export function Exports({pins,title='Sift board',report}:{pins:Pin[];title?:string;report:(text:string)=>void}){
  return <details className="dropdown"><summary className="button secondary"><ArrowDownToLine size={16}/> Export</summary><div className="menu">{[['pdf','Print / Save as PDF'],['png','Image (.png)'],['html','Standalone HTML'],['xlsx','Excel workbook'],['sql','SQL queries'],['python','Python / pandas']].map(([type,text])=><button type="button" key={type} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');void exportBoard(pins,type,title).catch(err=>report(err.message))}}>{text}</button>)}</div></details>
}
export function Explore({profile,analyst,initial,alert,visual}:{profile:Profile;analyst:boolean;initial:string;alert:(text:string)=>void;visual?:ReactNode}){
  const [sql,setSql]=useState(initial||'SELECT * FROM dataset LIMIT 100')
  const [rows,setRows]=useState<Row[]>([])
  const [busy,setBusy]=useState(false)
  const [group,setGroup]=useState('')
  const [metric,setMetric]=useState('')
  const [agg,setAgg]=useState('sum')
  const [across,setAcross]=useState('')
  async function execute(query:string){
    setBusy(true)
    try{setRows(await run<Row[]>({type:'query',sql:query}))}
    catch(e){alert((e as Error).message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{void execute(initial||'SELECT * FROM dataset LIMIT 1000')},[profile,initial])
  async function pivot(){
    const expression=agg==='count'?'count(*)':agg+'('+numberExpr(metric)+')'
    if(!across){
      const s='SELECT '+ident(group)+' AS category, '+expression+' AS value FROM dataset GROUP BY 1 ORDER BY value DESC LIMIT 1000'
      setSql(s);void execute(s);return
    }
    setBusy(true)
    try{
      const categories=await run<Row[]>({type:'query',sql:'SELECT '+ident(across)+' AS bucket FROM dataset WHERE '+ident(across)+' IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC,bucket LIMIT 12'})
      if(!categories.length){alert('The Across column has no values to compare.');return}
      const columns=categories.map((r,i)=>expression+' FILTER (WHERE '+ident(across)+'='+value(String(r.bucket))+') AS '+ident(String(i+1)+'. '+r.bucket))
      const s='SELECT '+ident(group)+' AS category, '+columns.join(', ')+' FROM dataset GROUP BY 1 ORDER BY category LIMIT 1000'
      setSql(s);await execute(s)
    }catch(e){alert((e as Error).message)}
    finally{setBusy(false)}
  }
  return <>
    <div className="page-intro"><span className="eyebrow">DATA WORKSPACE</span><h1>Explore</h1><p>Inspect records, compare groups, and check how columns are interpreted.</p></div>
    {visual}
    <div className="card padded"><h3>Group and compare</h3><div className="field-row"><label>Group by<select value={group} onChange={e=>setGroup(e.target.value)}><option value="">Choose a column</option>{profile.columns.map(c=><option key={c.name}>{c.name}</option>)}</select></label><label>Calculation<select value={agg} onChange={e=>setAgg(e.target.value)}><option value="sum">Total</option><option value="avg">Mean</option><option value="count">Count</option><option value="median">Median</option></select></label>{agg!=='count'&&<label>Measure<select value={metric} onChange={e=>setMetric(e.target.value)}><option value="">Choose a measure</option>{profile.columns.filter(c=>c.kind==='Number').map(c=><option key={c.name}>{c.name}</option>)}</select></label>}{analyst&&<label>Across<select value={across} onChange={e=>setAcross(e.target.value)}><option value="">No pivot</option>{profile.columns.filter(c=>c.kind==='Text'||c.kind==='Boolean').map(c=><option key={c.name}>{c.name}</option>)}</select></label>}<button className="button primary" disabled={!group||(!metric&&agg!=='count')||busy} onClick={()=>void pivot()}>Compare</button></div>{analyst&&across&&<p className="small muted">The pivot includes the 12 most frequent values in {across}.</p>}</div>
    {analyst&&<div className="card padded"><div className="section-row"><h3><Code2 size={18}/> SQL editor</h3><button className="button primary compact" disabled={busy} onClick={()=>void execute(sql)}><Play size={14}/> Run query</button></div><textarea className="sql-input" spellCheck={false} value={sql} onChange={e=>setSql(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();void execute(sql)}}} aria-label="SQL query"/><p className="small muted">Dataset columns are stored as text. Use TRY_CAST for numeric computations. Output is limited to 1,000 rows.</p></div>}
    <div className="card padded"><div className="section-row"><h3>Query results</h3><span className="pill">{busy?'Running…':fmt(rows.length)+' shown'}</span></div><DataTable key={sql} rows={rows} virtual/></div>
    <div className="card padded"><h3>Column statistics</h3><DataTable rows={profile.columns.map(c=>({Column:c.name,Type:c.kind,Missing:c.missing,'Estimated distinct':c.distinct,'Invalid format':c.mixed,Mean:c.mean??null,Median:c.median??null,Min:c.min??null,Max:c.max??null,Outliers:c.outliers??null,'Rule flags':c.flags??null}))}/></div>
  </>
}
type Fix=Extract<Request,{type:'clean'}>['action']
type Preview={count:number;sql:string;rows:Row[]}
const fixes:{id:Fix;title:string;text:string}[]=[
  {id:'dedupe',title:'Remove exact duplicates',text:'Keep one copy of each identical row.'},
  {id:'trim',title:'Trim whitespace',text:'Remove spaces at the start and end of cells.'},
  {id:'empty',title:'Remove blank rows',text:'Remove rows containing only missing values.'},
  {id:'dates',title:'Standardise dates',text:'Convert recognised date strings to ISO dates.'},
]
export function Clean({profile,onUpdate,alert,blocked=false,onEditing}:{profile:Profile;onUpdate:(p:Profile)=>void;alert:(s:string)=>void;blocked?:boolean;onEditing?:(active:boolean)=>void}){
  const [preview,setPreview]=useState<{fix:Fix;data:Preview}>()
  const [busy,setBusy]=useState(false)
  useEffect(()=>setPreview(undefined),[profile])
  async function apply(action:Fix,dry=false){
    if(blocked||busy)return
    setBusy(true)
    onEditing?.(true)
    try{
      if(dry) setPreview({fix:action,data:await run<Preview>({type:'clean',action,preview:true})})
      else {onUpdate(await run<Profile>({type:'clean',action}));setPreview(undefined);alert(action==='undo'?'Last cleaning change undone.':'Cleaning change applied.')}
    }catch(e){alert((e as Error).message)}
    finally{setBusy(false);onEditing?.(false)}
  }
  return <><div className="page-intro"><span className="eyebrow">DATA WORKSPACE</span><h1>Clean your data</h1><p>Preview changes before applying them. Your original file stays on your device.</p></div>
    <div className="card padded"><div className="section-row"><h3>Suggested fixes</h3><button className="button secondary compact" disabled={busy||blocked} onClick={()=>void apply('undo')}><RotateCcw size={15}/> Undo</button></div>{fixes.map(f=><div className="fix-row" key={f.id}><div><b>{f.title}</b><p>{f.text}</p></div><button className="button secondary compact" disabled={busy||blocked} onClick={()=>void apply(f.id,true)}>Preview</button></div>)}</div>
    {preview&&<div className="card padded"><div className="section-row"><h3>{fmt(preview.data.count)} affected rows</h3><button className="button primary compact" disabled={busy||blocked||!preview.data.count} onClick={()=>void apply(preview.fix)}><CircleCheck size={16}/> Apply fix</button></div><DataTable rows={preview.data.rows}/><details className="work"><summary>Transformation SQL</summary><pre>{preview.data.sql}</pre></details></div>}
    <div className="card padded"><h3>Quality by column</h3><DataTable rows={profile.columns.map(c=>({Column:c.name,Missing:c.missing,'Invalid format':c.mixed,Outliers:c.outliers??null,'Rule flags':c.flags??null}))}/><p className="small muted">Rule flags apply to ages outside 0–125 and negative values in recognised stock and traffic counts.</p></div></>
}
export function Board({pins,setPins,dark,alert}:{pins:Pin[];setPins:(pins:Pin[])=>void;dark:boolean;alert:(s:string)=>void}){
  const [note,setNote]=useState('')
  function move(from:number,to:number){if(from<0||to<0||to>=pins.length||from===to)return;const next=pins.slice();next.splice(to,0,next.splice(from,1)[0]);setPins(next)}
  return <><div className="page-intro"><span className="eyebrow">YOUR COLLECTION</span><div className="section-row"><h1>Board</h1><Exports pins={pins} report={alert}/></div><p>Collect findings, answers, and notes to share a clear story. Your board is saved in this browser.</p></div>
    <form className="card padded note-form" onSubmit={e=>{e.preventDefault();if(!note.trim())return;setPins([...pins,{id:crypto.randomUUID(),title:'Note',text:note.trim()}]);setNote('')}}><label className="sr-only" htmlFor="board-note">Board note</label><input id="board-note" value={note} placeholder="Write a note for your board…" onChange={e=>setNote(e.target.value)}/><button className="button secondary" disabled={!note.trim()}><Plus size={16}/> Add note</button></form>
    {!pins.length&&<Empty title="Your board is ready" text="Pin a finding or an assistant response to keep it here."/>}
    {pins.map((p,i)=><article className="card padded" key={p.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(Number(e.dataTransfer.getData('text/plain')),i)}}><div className="section-row"><h3><PinIcon size={15}/>{p.title}</h3><div className="inline-actions"><span draggable onDragStart={e=>e.dataTransfer.setData('text/plain',String(i))} className="grip" title="Drag to arrange"><GripVertical size={17}/></span>{i>0&&<IconButton label="Move up" onClick={()=>move(i,i-1)}><ArrowUp size={15}/></IconButton>}{i<pins.length-1&&<IconButton label="Move down" onClick={()=>move(i,i+1)}><ArrowDown size={15}/></IconButton>}<IconButton label="Remove pin" onClick={()=>setPins(pins.filter(x=>x.id!==p.id))}><Trash2 size={15}/></IconButton></div></div><p>{p.text}</p>{p.finding?<Plot finding={p.finding} dark={dark}/>:p.rows&&<DataTable rows={p.rows}/>}</article>)}
  </>
}
export function Report({profile,alert}:{profile:Profile;alert:(s:string)=>void}){
  const pins=profile.findings.slice(0,4).map(f=>({id:f.id,title:f.title,text:f.description,finding:f}))
  const summary=pins.map(({finding,...pin})=>({...pin,sql:finding.sql}))
  return <><div className="page-intro"><span className="eyebrow">SHARE YOUR ANALYSIS</span><div className="section-row"><h1>Report</h1><Exports pins={summary} title={profile.name+' · Summary'} report={alert}/></div><p>A concise briefing for someone seeing this dataset for the first time.</p></div>
    <article className="card padded report"><FileText size={28}/><h2>{profile.name}</h2><p>{profile.family} · {fmt(profile.rows)} rows · {fmt(profile.columns.length)} columns{profile.sampled?' · Sampled preview':''}</p>{pins.map(p=><section key={p.id}><h3>{p.title}</h3><p>{p.text}</p></section>)}<p className="small muted">Generated locally by Sift. Review the source and reporting period before sharing.</p></article></>
}
