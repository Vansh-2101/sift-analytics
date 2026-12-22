import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownToLine, ArrowUpRight, ChartNoAxesCombined, FileSpreadsheet, Fingerprint, Pin, Plus, GitCompareArrows, ScanLine, Send, Sparkles, Table2 } from 'lucide-react'
import type { EChartsType } from 'echarts/core'
import { type Finding, type Row, currency, display, fmt } from './model'
import { stateTiles } from './geography'
import { nextChecks } from './executive'
import { markFilters, priorValues, type Filter } from './scope'

export function IconButton({label,children,onClick,className=''}:{label:string;children:ReactNode;onClick:()=>void;className?:string}){
  return <button className={'icon-button '+className} title={label} aria-label={label} onClick={onClick}>{children}</button>
}
export function Empty({title,text,action}:{title:string;text:string;action?:ReactNode}){
  return <div className="empty"><div className="empty-icon"><FileSpreadsheet size={25}/></div><h2>{title}</h2><p>{text}</p>{action}</div>
}
export function DataTable({rows,keys=Object.keys(rows[0]??{}),virtual=false,onRow,rowKey}:{rows:Row[];keys?:string[];virtual?:boolean;onRow?:(row:Row)=>void;rowKey?:string}){
  const [scroll,setScroll]=useState(0)
  const height=36, max=20
  const start=virtual?Math.min(Math.max(0,rows.length-max),Math.max(0,Math.floor(scroll/height)-4)):0
  const end=virtual?Math.min(rows.length,start+max):rows.length
  if(!rows.length) return <p className="small muted">No rows to show.</p>
  const count=keys.length+(onRow?1:0)
  return <div className={'table-scroll '+(virtual?'virtual':'')} tabIndex={0} aria-label="Result table" onScroll={virtual?e=>setScroll(e.currentTarget.scrollTop):undefined}><table><thead><tr>{keys.map(k=><th key={k} scope="col">{k}</th>)}{onRow&&<th scope="col">Scope</th>}</tr></thead><tbody>
    {start>0&&<tr aria-hidden><td colSpan={count} style={{height:start*height,padding:0,border:0}}/></tr>}
    {rows.slice(start,end).map((row,i)=><tr key={i}>{keys.map(k=><td key={k} title={display(row[k])}>{display(row[k])}</td>)}{onRow&&<td><button className="text-button" aria-label={'Filter to '+display(row[rowKey??keys[0]])} onClick={()=>onRow(row)}>Filter</button></td>}</tr>)}
    {end<rows.length&&<tr aria-hidden><td colSpan={count} style={{height:(rows.length-end)*height,padding:0,border:0}}/></tr>}
  </tbody></table></div>
}
export function Plot({finding:f,dark,onFilter}:{finding:Finding;dark:boolean;onFilter?:(filters:Filter[])=>void}){
  const [table,setTable]=useState(f.chart==='table')
  const [visible,setVisible]=useState(false)
  const [ready,setReady]=useState(false)
  const [compare,setCompare]=useState(false)
  const [zoom,setZoom]=useState(false)
  const [brush,setBrush]=useState(false)
  const [rangeStart,setRangeStart]=useState(0)
  const [rangeEnd,setRangeEnd]=useState(f.rows.length-1)
  const target=useRef<HTMLDivElement>(null)
  const instance=useRef<EChartsType|undefined>(undefined)
  const apply=useRef(onFilter)
  apply.current=onFilter
  const hasMarks=!!(onFilter&&f.marks)
  const compareAvailable=f.chart==='line'&&f.marks?.kind==='period'&&priorValues(f).some(x=>x!=null)
  const zoomAvailable=f.chart==='line'&&f.rows.length>=4
  useEffect(()=>{
    if(table||!target.current||visible) return
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect()}
    },{rootMargin:'50px'})
    observer.observe(target.current)
    return()=>observer.disconnect()
  },[table,visible])
  useEffect(()=>{
    if(!visible||table||!target.current||f.chart==='table'||f.chart==='map') return
    const node=target.current
    let cancelled=false
    let resize:ResizeObserver|undefined
    setReady(false)
    setZoom(false)
    setBrush(false)
    void import('./render-plot').then(({createPlot})=>{
      if(cancelled)return
      instance.current=createPlot(node,f,dark,compare,i=>{
        const row=f.rows[i]
        if(row){
          const filters=markFilters(f,row)
          if(filters.length)apply.current?.(filters)
        }
      },()=>{setZoom(true);setBrush(false)})
      resize=new ResizeObserver(()=>instance.current?.resize())
      resize.observe(node)
      setReady(true)
    })
    return()=>{cancelled=true;resize?.disconnect();instance.current?.dispose();instance.current=undefined}
  },[f,table,dark,visible,compare])
  const toggleBrush=()=>{
    const next=!brush
    instance.current?.dispatchAction({type:'takeGlobalCursor',key:'brush',brushOption:{brushType:next?'lineX':false,brushMode:'single'}})
    if(next){setRangeStart(0);setRangeEnd(f.rows.length-1)}
    setBrush(next)
  }
  const applyRange=()=>{
    instance.current?.dispatchAction({type:'dataZoom',startValue:rangeStart,endValue:rangeEnd})
    instance.current?.dispatchAction({type:'takeGlobalCursor',key:'brush',brushOption:{brushType:false}})
    setBrush(false);setZoom(true)
  }
  const reset=()=>{
    instance.current?.dispatchAction({type:'dataZoom',start:0,end:100})
    setZoom(false)
  }
  const select=(row:Row)=>{
    const filters=markFilters(f,row)
    if(filters.length)onFilter?.(filters)
  }
  return <div className="plot">
    {f.rows.length===0?<p className="muted">There are no comparable observations in this view.</p>
      :table||f.chart==='table'?<DataTable rows={f.rows} virtual={f.rows.length>18} onRow={hasMarks?select:undefined} rowKey={f.label}/>
      :f.chart==='map'?<TileMap finding={f} onPoint={hasMarks?select:undefined}/>
      :<div ref={target} className={'plot-canvas '+(f.chart==='heatmap'?'matrix-canvas':'')} role="img" aria-label={f.title} tabIndex={0}/>}
    {f.chart!=='table' && <div className="plot-tools">
      <button className="text-button table-toggle" onClick={()=>setTable(!table)}>{table?<ChartNoAxesCombined size={14}/>:<Table2 size={14}/>} {table?'View as chart':'View as table'}</button>
      {!table&&compareAvailable&&<button className="text-button" aria-pressed={compare} disabled={!ready} onClick={()=>setCompare(!compare)}><GitCompareArrows size={14}/>{compare?'Hide prior period':'Prior period'}</button>}
      {!table&&zoomAvailable&&<button className="text-button" aria-pressed={brush} disabled={!ready} onClick={toggleBrush}><ScanLine size={14}/>{brush?'Drag across chart':'Brush zoom'}</button>}
      {!table&&zoom&&<button className="text-button" onClick={reset}>Reset zoom</button>}
    </div>}
    {brush&&!table&&<div className="field-row chart-zoom-range">
      <label>Zoom start<select value={rangeStart} onChange={e=>setRangeStart(Number(e.target.value))}>{f.rows.map((r,i)=><option key={i} value={i}>{display(r[f.label])}</option>)}</select></label>
      <label>Zoom end<select value={rangeEnd} onChange={e=>setRangeEnd(Number(e.target.value))}>{f.rows.map((r,i)=><option key={i} value={i}>{display(r[f.label])}</option>)}</select></label>
      <button className="button secondary compact" onClick={applyRange} disabled={rangeStart>=rangeEnd}>Apply zoom</button>
    </div>}
    {!table&&(compare||hasMarks)&&<p className="chart-access-hint">{compare&&'Dashed line shows the preceding calendar period. '}{hasMarks&&'Select a mark to filter, or use the table.'}</p>}
  </div>
}

function TileMap({finding,onPoint}: {finding:Finding;onPoint?:(row:Row)=>void}){
  const records=new Map(finding.rows.map(row=>[row[finding.label],row]))
  const peak=Math.max(1,...finding.rows.map(row=>Math.abs(Number(row[finding.metric]))))
  return <div className="map-wrap"><div className="tile-map" role={onPoint?'group':'img'} aria-label={finding.title}>
    {stateTiles.map(([name,short,x,y])=>{
      const row=records.get(name)
      const metric=row?.[finding.metric]
      const strength=Math.round(12+68*Math.abs(Number(metric??0))/peak)
      const description=name+(row?': '+display(metric):': No matched rows')
      const style={gridColumn:x,gridRow:y,background:row?'color-mix(in srgb, var(--accent) '+strength+'%, var(--surface))':undefined}
      return row&&onPoint?<button key={short} className="map-tile matched" style={style} title={description} aria-label={'Filter to '+name} onClick={()=>onPoint(row)}><span>{short} •</span></button>
        :<span key={short} className={row?'map-tile matched':'map-tile'} title={description} style={style}><span>{short}{row?' •':''}</span></span>
    })}
  </div><p className="small muted">Schematic map · dots indicate matched locations</p></div>
}
export function FindingCard({f,dark,onPin,onAsk,onExport,onFocus,pinned,story=false,analyst=false,onFilter}:{f:Finding;dark:boolean;onPin:()=>void;onAsk:()=>void;onExport:()=>void;onFocus:()=>void;pinned:boolean;story?:boolean;analyst?:boolean;onFilter?:(filters:Filter[])=>void}){
  return <article className={'card finding '+(story?'chapter':'')} id={story?'story-'+f.id:undefined} tabIndex={story?-1:undefined} onFocus={onFocus} onClick={onFocus}>
    <div className="finding-tags"><span className="eyebrow finding-type">{f.id.replaceAll('-',' ')}</span><span className="pill">{f.confidence}</span></div>
    <h3>{f.title}</h3><Plot finding={f} dark={dark} onFilter={onFilter}/>
    <p className="finding-note">{story&&<strong>Why it matters </strong>}{f.description}</p>
    {story&&<p className="chapter-next"><strong>Next check </strong>{nextChecks[f.id]??'Open the table and check whether the pattern holds across comparable groups.'}</p>}
    <details className="work" open={analyst||undefined}><summary>See how this was calculated</summary><p>{f.method}</p><pre>{f.sql}</pre></details>
    <div className="finding-actions"><button className="text-button" onClick={onPin}><Pin size={15}/>{pinned?'Pinned':'Pin'}</button><button className="text-button" onClick={onAsk}><Sparkles size={15}/>Ask about this</button><button className="text-button" onClick={onExport}><ArrowDownToLine size={15}/>Export</button></div>
  </article>
}
export const privacyIcon=<Fingerprint size={16}/>
export const nextIcon=<ArrowUpRight size={17}/>
export const addIcon=<Plus size={17}/>
export const sendIcon=<Send size={17}/>
