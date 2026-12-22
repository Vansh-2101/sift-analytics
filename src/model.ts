import type { Filter, Marks } from './scope'

export type Cell = string | number | boolean | null
export type Row = Record<string, Cell>
export type Kind = 'Number' | 'Date' | 'Text' | 'Boolean'
export type Column = {name:string; kind:Kind; missing:number; distinct:number; mixed:number; mean?:number; median?:number; min?:number; max?:number; outliers?:number; flags?:number}
export const families = ['Sales','Time series','Survey','HR','Bank statement','Marketing','Inventory','Grades','Other'] as const
export type Family = typeof families[number]
export type Finding = {id:string; title:string; description:string; method:string; sql:string; rows:Row[]; chart:'line'|'bar'|'histogram'|'scatter'|'table'|'range'|'map'|'pie'|'heatmap'|'pareto'; confidence:string; label:string; metric:string; format?:'money'|'percent'; annotation?:string; marks?:Marks}
export type Kpi = {
  id:string; title:string; value:number|string; format:'count'|'money'|'percent'|'number'|'text';
  points:{period:string;value:number|null}[];
  change?:{period:string;previous:string;delta:number;unit:'%'|'pp'};
  sql:string; trendSql?:string; method:string; question:string; note?:string;
}
export type Progress = {phase:'open'|'profile'|'schema'|'executive'|'finding';title:string;detail?:string;kpis?:Kpi[]}
export type Profile = {name:string; rows:number; columns:Column[]; duplicates:number; family:Family; confidence:number; sampled:boolean; sheets:string[]; sheet:string; findings:Finding[]; kpis:Kpi[]; ms:number; parseMs:number; profileMs:number; partial:boolean; filters:Filter[]; totalRows:number}
export type Request =
  | {type:'prepare'}
  | {type:'load'; file:File; sheet?:string}
  | {type:'sample'; sample:string}
  | {type:'query'; sql:string}
  | {type:'scope'; filters:Filter[]}
  | {type:'clean'; action:'trim'|'dedupe'|'empty'|'dates'|'undo'; preview?:boolean}
  | {type:'derive'; name:string; formula:string}
  | {type:'classify'; family:Family}
export const ident = (name:string) => '"' + name.replaceAll('"','""') + '"'
export const value = (text:string) => "'" + text.replaceAll("'","''") + "'"
export const fmt = (n:number, digits=1) => new Intl.NumberFormat('en-IN',{maximumFractionDigits:digits}).format(n)
export function display(input:Cell|undefined):string {
  if (input == null) return '—'
  if (typeof input === 'number') return fmt(input,4)
  if (typeof input === 'string' && /^\d{4}-\d\d-\d\d$/.test(input)) return input.split('-').reverse().join('/')
  return String(input)
}
export const currency = (n:number) => '₹' + (Math.abs(n)>=1e7 ? fmt(n/1e7)+' Cr' : Math.abs(n)>=1e5 ? fmt(n/1e5)+' L' : fmt(n))
export const moneyColumn = (s:string) => /revenue|salary|sales|price|cost|amount|balance|profit|income|spend|ctc|package|stipend/i.test(s)
export const label = (s:string) => s.replaceAll('_',' ')
const castNumber = (s:string) => "try_cast(replace(replace(trim("+ident(s)+"), '₹', ''), ',', '') AS DOUBLE)"
export const numberExpr = (s:string) => 'CASE WHEN isfinite('+castNumber(s)+') THEN '+castNumber(s)+' END'
export const dateExpr = (s:string) => "CAST(try_strptime(trim("+ident(s)+"), ['%Y-%m-%d','%d/%m/%Y','%d-%m-%Y','%Y/%m/%d','%Y-%m-%d %H:%M:%S','%Y-%m-%dT%H:%M:%S']) AS DATE)"
export function classify(columns:Pick<Column,'name'|'kind'>[]):{family:Family; confidence:number} {
  const signatures: [Family,RegExp[]][] = [
    ['Sales', [/revenue|sales|profit/, /order|product|sku/, /customer|region|unit/]],
    ['HR', [/employee|staff/, /department|team/, /salary|tenure|attrition/]],
    ['Survey', [/respondent|survey/, /rating|satisfaction|recommend/, /feedback|comment/]],
    ['Bank statement', [/balance/,/debit|credit|transaction/, /account|merchant/]],
    ['Marketing', [/campaign|ad_group/,/click|impression/, /conversion|spend/]],
    ['Inventory', [/stock|inventory/, /sku|product/, /warehouse|reorder/]],
    ['Grades', [/student|pupil/, /grade|score/, /subject|course/]],
  ]
  const names = columns.map(c=>c.name.toLowerCase())
  const ranked = signatures.map(([family,tests])=>({family,score:tests.filter(r=>names.some(n=>r.test(n))).length})).sort((a,b)=>b.score-a.score)
  if(ranked[0].score>=2) return {family:ranked[0].family,confidence:ranked[0].score===3 && ranked[1].score<3 ? 90 : 66}
  return columns.some(c=>c.kind==='Date') && columns.some(c=>c.kind==='Number') ? {family:'Time series',confidence:65} : {family:'Other',confidence:50}
}
export function infer(available:number, numeric:number, dates:number, bools:number):Kind {
  if (!available) return 'Text'
  if (bools === available) return 'Boolean'
  if (dates / available >= .8) return 'Date'
  if (numeric / available >= .8) return 'Number'
  return 'Text'
}
