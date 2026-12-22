import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BarChart3, Filter as FilterIcon, GripVertical, Plus, X } from 'lucide-react'
import { type Profile, type Finding, type Row, fmt, label } from './model'
import { type Filter, clause, filterName, withFilters } from './scope'
import { type Plan, type Visual, evidencePlans, recommendation, visualPlan } from './chart-lab'
import { run } from './engine'
import { Plot } from './components'

export function ScopeBar({profile,busy,apply}:{profile:Profile;busy:boolean;apply:(filters:Filter[])=>void}){
  const [field,setField]=useState('')
  const [input,setInput]=useState('')
  const [end,setEnd]=useState('')
  const selected=profile.columns.find(c=>c.name===field)
  const items=profile.filters
  function add(){
    if(!selected||!input.trim())return
    const start=Number(input)
    const filter:Filter=selected.kind==='Date'?{column:field,mode:'period',value:input}
      :selected.kind==='Number'?end.trim()?{column:field,mode:'range',value:start,end:Number(end),includeEnd:true}:{column:field,mode:'number',value:start}
      :{column:field,mode:'text',value:input.trim()}
    apply(withFilters(items,[filter]));setInput('');setEnd('')
    document.getElementById('filter-picker')?.removeAttribute('open')
  }
  return <section className="scope-bar" aria-label="Dataset filters">
    <details id="filter-picker" className="filter-picker">
      <summary className="button secondary compact"><FilterIcon size={15}/> Filter data</summary>
      <form className="filter-menu card" onSubmit={e=>{e.preventDefault();add()}}>
        <label>Column<select value={field} onChange={e=>{setField(e.target.value);setInput('');setEnd('')}}><option value="">Choose column</option>{profile.columns.map(c=><option key={c.name} value={c.name}>{label(c.name)}</option>)}</select></label>
        {selected&&<label>{selected.kind==='Number'?'Value or range start':selected.kind==='Date'?'Calendar date':'Exact value'}<input type={selected.kind==='Date'?'date':selected.kind==='Number'?'number':'text'} step={selected.kind==='Number'?'any':undefined} value={input} onChange={e=>setInput(e.target.value)} required/></label>}
        {selected?.kind==='Number'&&<label>Range end, optional<input type="number" step="any" value={end} onChange={e=>setEnd(e.target.value)}/></label>}
        <button className="button primary compact" disabled={!selected||!input.trim()||busy}>Apply filter</button>
      </form>
    </details>
    {items.length>0&&<><button className="text-button drill-up" disabled={busy} onClick={()=>apply(items.slice(0,-1))}><ArrowLeft size={14}/> Drill up</button>
      {items.map((f,i)=><button key={f.column} className="filter-chip" disabled={busy} aria-label={'Remove '+label(f.column)+': '+filterName(f)} onClick={()=>apply(items.filter((_,ix)=>ix!==i))}><span>{label(f.column)} · <b>{filterName(f)}</b></span><X size={13}/></button>)}
      <button className="text-button" disabled={busy} onClick={()=>apply([])}>Clear all</button><span className="scope-count">{fmt(profile.rows,0)} of {fmt(profile.totalRows,0)} rows</span>
      <details className="scope-source"><summary>Filter SQL</summary><pre>{'SELECT * FROM dataset\nWHERE '+items.map(filter=>clause(filter,profile.columns)).join('\n  AND ')}</pre></details>
    </>}
    {busy&&<span className="scope-count" role="status">Updating analysis…</span>}
  </section>
}

function QueryChart({plan,profile,dark,onFilter,note}:{plan:Plan;profile:Profile;dark:boolean;onFilter:(added:Filter[])=>void;note?:string}){
  const [chart,setChart]=useState<Finding>()
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    setChart(undefined);setError('')
    void run<Row[]>({type:'query',sql:plan.sql}).then(rows=>{if(active)setChart({...plan,rows})})
      .catch(e=>{if(active)setError((e as Error).message)})
    return()=>{active=false}
  },[plan,profile])
  if(error)return <p role="alert" className="warning-banner">{error}</p>
  if(!chart)return <p className="muted" role="status">Building the chart from DuckDB results…</p>
  return <div className="lab-result"><h3>{chart.title}</h3><Plot finding={chart} dark={dark} onFilter={onFilter}/><p>{chart.description}</p>
    {note&&<p>{note}</p>}<details className="work"><summary>Chart SQL and method</summary><p>{chart.method}</p><pre>{chart.sql}</pre></details>
  </div>
}

export function VisualBuilder({profile,dark,onFilter}:{profile:Profile;dark:boolean;onFilter:(added:Filter[])=>void}){
  const [x,setX]=useState('')
  const [y,setY]=useState('')
  const [kind,setKind]=useState<Visual|'auto'>('auto')
  const [aggregation,setAggregation]=useState<'sum'|'avg'|'count'>('sum')
  const [plan,setPlan]=useState<Plan>()
  const [error,setError]=useState('')
  const xColumn=profile.columns.find(c=>c.name===x)
  const yColumn=profile.columns.find(c=>c.name===y)
  const advice=recommendation(xColumn,yColumn)
  const chartTypes:Visual[]=['line','bar','pie','scatter','histogram','table']
  const build=()=>{
    if(!xColumn)return
    setError('')
    try {setPlan(visualPlan(xColumn,yColumn,aggregation,kind==='auto'?advice.chart:kind))}
    catch(e){setError((e as Error).message)}
  }
  return <section className="card padded chart-lab">
    <div className="section-row"><h3><BarChart3 size={18}/> Chart builder</h3></div>
    <div className="lab-fields" aria-label="Draggable columns">{profile.columns.slice(0,24).map(c=><span key={c.name} title={c.kind} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',c.name)}><GripVertical size={12}/>{label(c.name)}</span>)}</div>
    <form className="field-row chart-input" onSubmit={e=>{e.preventDefault();build()}}>
      <label data-axis="x" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const name=e.dataTransfer.getData('text/plain');if(profile.columns.some(c=>c.name===name))setX(name)}}>X axis<select value={x} onChange={e=>setX(e.target.value)}><option value="">Choose or drop</option>{profile.columns.map(c=><option key={c.name} value={c.name}>{label(c.name)}</option>)}</select></label>
      <label data-axis="y" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const name=e.dataTransfer.getData('text/plain');if(profile.columns.some(c=>c.name===name&&c.kind==='Number'))setY(name)}}>Y measure<select value={y} onChange={e=>setY(e.target.value)}><option value="">Choose or drop</option>{profile.columns.filter(c=>c.kind==='Number').map(c=><option key={c.name} value={c.name}>{label(c.name)}</option>)}</select></label>
      <label>Aggregation<select value={aggregation} onChange={e=>setAggregation(e.target.value as typeof aggregation)}><option value="sum">Total</option><option value="avg">Average</option><option value="count">Count records</option></select></label>
      <label>Chart type<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="auto">Recommend</option>{chartTypes.map(c=><option key={c}>{c}</option>)}</select></label>
      <button className="button primary compact" disabled={!xColumn}><Plus size={15}/> Build chart</button>
    </form>
    {xColumn&&<p className="builder-reason"><b>Recommended {advice.chart}.</b> {advice.reason}</p>}
    {error&&<p role="alert" className="warning-banner">{error}</p>}
    {plan&&<QueryChart plan={plan} profile={profile} dark={dark} onFilter={onFilter}/>}
  </section>
}

export function EvidenceLab({profile,dark,onFilter}:{profile:Profile;dark:boolean;onFilter:(added:Filter[])=>void}){
  const [selection,setSelection]=useState('')
  const choices=useMemo(()=>evidencePlans(profile),[profile])
  const plan=choices.find(item=>item.id===selection)
  if(!choices.length)return null
  return <section className="card padded evidence-lab">
    <h3>Explore the evidence</h3>
    <div className="evidence-tabs" aria-label="Evidence chart">{choices.map(c=><button className={c.id===selection?'button primary compact':'button secondary compact'} aria-pressed={c.id===selection} key={c.id} onClick={()=>setSelection(c.id)}>{c.title}</button>)}</div>
    {plan&&<QueryChart plan={plan} profile={profile} dark={dark} onFilter={onFilter}/>}
  </section>
}
