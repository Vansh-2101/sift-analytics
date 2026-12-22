import { useLayoutEffect, useRef } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChartNoAxesCombined, Check, ChevronDown, CircleMinus, DatabaseZap, Layers3, ShieldCheck, Sparkles } from 'lucide-react'
import { currency, fmt, label, type Kpi, type Profile, type Progress } from './model'
import { health } from './executive'

export function metricValue(kpi:Kpi){
  if(typeof kpi.value==='string') return kpi.value
  if(kpi.format==='money') return currency(kpi.value)
  if(kpi.format==='percent') return (kpi.id==='growth'&&kpi.value>0?'+':'')+fmt(kpi.value)+'%'
  return fmt(kpi.value,kpi.format==='count'?0:1)
}

function Sparkline({kpi,dark}:{kpi:Kpi;dark:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  const points=kpi.points.filter(p=>p.value!=null)
  useLayoutEffect(()=>{
    const node=ref.current,context=node?.getContext('2d')
    if(!node||!context||points.length<2)return
    const values=points.map(p=>p.value!)
    const low=Math.min(...values),span=Math.max(...values)-low
    const w=node.width,h=node.height
    const coords=values.map((y,i)=>[8+i*(w-16)/(values.length-1),h-8-(span?(y-low)/span*(h-16):(h-16)/2)])
    const ink=getComputedStyle(node).color
    context.clearRect(0,0,w,h)
    const fade=context.createLinearGradient(0,0,0,h)
    fade.addColorStop(0,dark?'rgba(176,149,255,.29)':'rgba(102,64,241,.20)')
    fade.addColorStop(1,'rgba(102,64,241,0)')
    context.beginPath()
    coords.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y))
    context.lineTo(coords.at(-1)![0],h);context.lineTo(coords[0][0],h);context.closePath()
    context.fillStyle=fade;context.fill()
    context.beginPath()
    coords.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y))
    context.lineWidth=4;context.lineCap='round';context.lineJoin='round';context.strokeStyle=ink;context.stroke()
    const [x,y]=coords.at(-1)!
    context.beginPath();context.arc(x,y,5,0,Math.PI*2);context.fillStyle=ink;context.fill()
  },[kpi,dark])
  return points.length>=2?<canvas ref={ref} width={240} height={55} className="kpi-spark" role="img" aria-label={kpi.title+' between '+points[0].period+' and '+points.at(-1)!.period}/>:null
}

export function HealthChip({profile,onClean}:{profile:Profile;onClean:()=>void}){
  const status=health(profile.rows,profile.columns,profile.duplicates)
  return <details className="health-popover"><summary className={'health-chip '+(status.score!==null&&status.score<95?'attention':'')} aria-label="Data health score"><ShieldCheck size={16}/><span>Health</span><strong>{status.score??'—'}</strong><ChevronDown size={13}/></summary>
    <div className="health-detail card"><h3>Data health</h3><p>{fmt(profile.rows,0)} rows across {fmt(profile.columns.length,0)} columns</p>
      <dl><div><dt>Blank cells</dt><dd>{fmt(status.blanks,0)}</dd></div><div><dt>Invalid typed values</dt><dd>{fmt(status.formats,0)}</dd></div><div><dt>Rule flags</dt><dd>{fmt(status.flags,0)}</dd></div><div><dt>Duplicate rows</dt><dd>{fmt(status.duplicates,0)}</dd></div></dl>
      <p className="health-method">Starts at 100 and subtracts the largest of the blank-cell, format-issue, rule-flag, or duplicate rates. A high score reflects only these checks.</p>
      <button className="text-button" onClick={onClean}>Inspect in Clean <ArrowRight size={14}/></button>
    </div>
  </details>
}

export function Scorecard({profile,dark,onMetric}:{profile:Profile;dark:boolean;onMetric:(k:Kpi)=>void}){
  const kpis=profile.kpis
  return <section className="scorecard" aria-labelledby="summary-title">
    <div className="section-row scorecard-heading"><h2 id="summary-title">Executive summary</h2><span className="range-note">{kpis.some(k=>k.change)?'Calendar-month comparisons':'Working dataset'}</span></div>
    {kpis.length?<div className="kpi-grid" style={{'--metric-count':Math.min(kpis.length,5)} as React.CSSProperties}>
      {kpis.map((kpi,i)=><button className="kpi-tile" key={kpi.id} onClick={()=>onMetric(kpi)} aria-label={kpi.title+', '+metricValue(kpi)+'. Show calculation.'}>
        <span className="kpi-caption">{kpi.title}<ArrowUpRight size={14}/></span>
        <strong className={kpi.format==='text'?'kpi-text':''}>{metricValue(kpi)}</strong>
        <div className="kpi-foot">
          {kpi.change?<span className={'kpi-change '+(kpi.change.delta>0?'positive':kpi.change.delta<0?'negative':'neutral')} title={kpi.change.period+' versus '+kpi.change.previous}>
            {kpi.change.delta>0?<ArrowUpRight size={13}/>:kpi.change.delta<0?<ArrowDownRight size={13}/>:<CircleMinus size={12}/>}
            {kpi.change.delta>0?'+':''}{fmt(kpi.change.delta)}{kpi.change.unit==='pp'?' pp':'%'} <span className="delta-period">vs prior</span>
          </span>:<span className="kpi-note">{kpi.note??(kpi.points.length?'No comparable month':kpi.format==='text'?'Across the dataset':'All available records')}</span>}
          <Sparkline kpi={kpi} dark={dark}/>
        </div>
      </button>)}
    </div>:<p className="muted">The current sheet has no rows to summarize.</p>}
  </section>
}

export function Discovery({events}:{events:Progress[]}){
  const schema=events.find(e=>e.phase==='schema')
  const metrics=events.find(e=>e.phase==='executive')
  const finding=events.find(e=>e.phase==='finding')
  const stages=[
    {icon:DatabaseZap,name:schema?.title??'Reading the worksheet',detail:schema?.detail,done:!!schema},
    {icon:ChartNoAxesCombined,name:metrics?.kpis?.length?'Key metrics calculated':'Calculating key metrics',detail:metrics?.kpis?.slice(0,2).map(k=>k.title+' '+metricValue(k)).join(' · '),done:!!metrics},
    {icon:Sparkles,name:finding?.title??'Finding the story',detail:finding?.detail,done:!!finding},
  ]
  return <section className="discovery" role="status" aria-live="polite">
    <div className="discovery-heading"><div className="discovery-icon"><Layers3 size={21}/></div><div><h2>Sift is reading your data</h2><p>Analysis runs on this device.</p></div></div>
    <div className="discovery-steps">{stages.map((step,i)=><div className={step.done?'ready':''} key={i}><span className="step-icon">{step.done?<Check size={16}/>:<step.icon size={16}/>}</span><div><strong>{step.name}</strong>{step.detail&&<p>{step.detail}</p>}</div></div>)}</div>
  </section>
}

export function storyOrder(profile:Profile){
  const findings=profile.findings.filter(f=>f.id!=='quality')
  const lead=findings.find(f=>f.id==='trend')??findings[0]
  const support=findings.find(f=>f.id==='segments'&&f!==lead)??findings.find(f=>f!==lead)
  return [...[lead,support].filter((f):f is NonNullable<typeof f>=>!!f),...findings.filter(f=>f!==lead&&f!==support)].slice(0,5)
}
export const storyLabel=(id:string)=>({trend:'Trend',segments:'Breakdown',anomaly:'Unusual change',comparison:'Group comparison',distribution:'Distribution',relationship:'Relationship',growth:'Growth',retention:'Retention',forecast:'Forecast'}[id]??label(id))
