import { type Column, type Finding, type Row, dateExpr, ident, numberExpr, value } from './model'
import { cities } from './geography'

export type Filter =
  | {column:string; mode:'text'|'period'|'state'; value:string}
  | {column:string; mode:'number'; value:number}
  | {column:string; mode:'range'; value:number; end:number; includeEnd?:boolean}

export type Marks =
  | {kind:'category'|'period'|'range'|'state'; column:string}
  | {kind:'point'; column:string; measure:string}

export function clause(filter:Filter,columns:Column[]){
  const column=columns.find(c=>c.name===filter.column)
  if(!column) throw new Error('The filter column is unavailable.')
  const name=ident(column.name)
  switch(filter.mode){
    case 'text': return 'trim('+name+') = '+value(filter.value)
    case 'state': {
      const aliases=[filter.value.toLowerCase(),...Object.entries(cities).filter(([,state])=>state===filter.value).map(([city])=>city)]
      return 'lower(trim('+name+')) IN ('+aliases.map(value).join(', ')+')'
    }
    case 'period': {
      if(column.kind!=='Date'||!/^\d{4}-\d\d(-\d\d)?$/.test(filter.value)) throw new Error('Choose a calendar month or date.')
      return 'strftime('+dateExpr(column.name)+", '"+(filter.value.length===7?'%Y-%m':'%Y-%m-%d')+"') = "+value(filter.value)
    }
    case 'number':
      if(column.kind!=='Number'||!Number.isFinite(filter.value))throw new Error('Choose a valid numeric value.')
      return numberExpr(column.name)+' = '+filter.value
    case 'range':
      if(column.kind!=='Number'||!Number.isFinite(filter.value)||!Number.isFinite(filter.end)||filter.end<filter.value)throw new Error('Choose a numeric range with a start at or below the end.')
      return '('+numberExpr(column.name)+' >= '+filter.value+' AND '+numberExpr(column.name)+(filter.includeEnd?' <= ':' < ')+filter.end+')'
  }
}

export function markFilters(finding:Finding,row:Row):Filter[]{
  const mark=finding.marks
  if(!mark) return []
  const x=row[finding.label]
  if(x==null) return []
  if(mark.kind==='period'||mark.kind==='state')return [{column:mark.column,mode:mark.kind,value:String(x)}]
  if(mark.kind==='category')return [{column:mark.column,mode:'text',value:String(x)}]
  if(mark.kind==='range'&&typeof x==='number'&&typeof row.bin_end==='number')return [{column:mark.column,mode:'range',value:x,end:row.bin_end,includeEnd:row===finding.rows.at(-1)}]
  if(mark.kind==='point'&&typeof x==='number'&&typeof row[finding.metric]==='number')return [{column:mark.column,mode:'number',value:x},{column:mark.measure,mode:'number',value:Number(row[finding.metric])}]
  return []
}
export function filterName(filter:Filter){
  return filter.mode==='range'?filter.value+'–'+filter.end:String(filter.value)
}

export function withFilters(existing:Filter[],added:Filter[]){
  const changed=new Set(added.map(f=>f.column))
  return [...existing.filter(f=>!changed.has(f.column)),...added]
}

export function priorValues(finding:Finding){
  const values=new Map(finding.rows.map(r=>[String(r[finding.label]),r[finding.metric]]))
  return finding.rows.map(r=>{
    const period=String(r[finding.label])
    const month=period.length===7
    const previous=new Date((month?period+'-01':period)+'T00:00:00Z')
    if(!Number.isFinite(previous.valueOf())) return null
    if(month)previous.setUTCMonth(previous.getUTCMonth()-1)
    else previous.setUTCDate(previous.getUTCDate()-1)
    return values.get(previous.toISOString().slice(0,period.length))??null
  })
}
