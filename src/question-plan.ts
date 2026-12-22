import { dateExpr, ident, label, numberExpr, value, type Column, type Profile, type Row } from './model'
import { clause, type Filter } from './scope'

export type Measure = 'sum'|'avg'|'median'|'min'|'max'|'count'|'distinct'
export type Constraint = {field?:string; literal:string; operator?:'='|'>'|'<'|'>='|'<='|'!='}
export type Question = {
  metric?:string; operation:Measure; group?:string; time?:'day'|'month'|'year'; conditions:Constraint[];
  compare?:[string,string]; limit?:number; direction?:'ASC'|'DESC'
}
export type AskPlan = {question:Question}|{clarify:string}
export type Query = (sql:string)=>Promise<Row[]>

export const normalizeWords=(s:string)=>s.toLowerCase().replace(/[_-]+/g,' ').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim()
const strip=(s:string)=>s.trim().replace(/[?.!]+$/,'').trim()
const unquote=(s:string)=>strip(s).replace(/^["“'](.*)["”']$/,'$1')
const monthNames=['january','february','march','april','may','june','july','august','september','october','november','december']
export const operations:Record<Measure,string>={sum:'Total',avg:'Average',median:'Median',min:'Minimum',max:'Maximum',count:'Count',distinct:'Distinct count'}

export function namedColumn(text:string,columns:Column[],exact=false){
  const target=normalizeWords(text)
  const candidates=columns.filter(c=>{
    const name=normalizeWords(c.name)
    return name && (exact?target===name||target===name+'s':(' '+target+' ').includes(' '+name+' ')||(' '+target+' ').includes(' '+name+'s '))
  }).sort((a,b)=>b.name.length-a.name.length)
  return candidates[0]
}

const operationFor=(input:string):Measure|undefined=>{
  if(/\b(distinct|unique)\b/i.test(input))return 'distinct'
  if(/\b(average|mean|avg)\b/i.test(input))return 'avg'
  if(/\bmedian\b/i.test(input))return 'median'
  if(/\b(minimum|min|lowest|smallest)\b/i.test(input))return 'min'
  if(/\b(maximum|max|highest|largest)\b/i.test(input))return 'max'
  if(/\b(count|how many)\b/i.test(input))return 'count'
  if(/\b(total|sum)\b/i.test(input))return 'sum'
}

function constraints(text:string):Constraint[]{
  // Join conditions are explicit. Keep names such as “Home & Living” intact.
  return text.split(/\s+and\s+(?=[^=<>!]+(?:[=<>]| is ))/i).map(piece=>{
    const match=/^(.+?)\s*(>=|<=|!=|=|>|<|\bis\b)\s*(.+)$/i.exec(piece.trim())
    if(!match)return {literal:unquote(piece)}
    return {field:unquote(match[1]),literal:unquote(match[3]),operator:(match[2].toLowerCase()==='is'?'=':match[2]) as Constraint['operator']}
  })
}

export function parseQuestion(prompt:string,profile:Profile,previous?:Question):AskPlan|undefined{
  const text=strip(prompt)
  const follow=/^(?:now\s+|what about\s+|and\s+)?by\s+(.+)$/i.exec(text)
  if(follow){
    if(!previous)return {clarify:'Ask for a measure first, such as “total revenue”. Then say “now by product”.'}
    if(previous.compare)return {clarify:'Your last result compares two values. Name one value in the follow-up, for example “total revenue by product in '+previous.compare[0]+'”.'}
    const result=parseQuestion(operations[previous.operation]+' '+(previous.metric??'rows')+' by '+follow[1],profile)
    if(result&&'question' in result)result.question.conditions=previous.conditions
    return result??{clarify:'Name a column to group your previous result by.'}
  }
  const apply=/^(?:what about|and)\s+(?:(?:in|for)\s+|(?=this |that ))(.+)$/i.exec(text)??/^(this (?:region|city|state|product|category|team|department|period|month)|that (?:region|city|state|product|category|team|department|period|month))$/i.exec(text)
  if(apply&&previous)return {question:{...previous,compare:undefined,conditions:constraints(apply[1])}}
  if(/\b(excluding|except|without|starting at|ending at)\b/i.test(text))
    return {clarify:'Use an explicit filter such as “where revenue > 500” or a named calendar month. I haven’t run an unfiltered calculation.'}
  const split=/\s+(where|during|in|for|on|since|before|after|between)\s+(.+)$/i.exec(text)
  const allData=split&&/^(this|the|my) (dataset|data|file|sheet|spreadsheet)$/i.test(split[2])
  const forMeasure=split&&/^for$/i.test(split[1])&&namedColumn(split[2],profile.columns,true)&&!namedColumn(text.slice(0,split.index),profile.columns)
  const scoped=split&&!allData&&!forMeasure
  const main=scoped?text.slice(0,split.index):text
  const ranking=/\b(top|bottom)\s+(\d+)\s+(.+?)\s+by\s+(.+)$/i.exec(main)
  const compare=/\bcompare\b/i.test(main)&&split&&/^(between|in|for)$/i.test(split[1])?split[2].split(/\s+(?:and|vs\.?|versus)\s+/i):undefined
  if(compare&&compare.length!==2)return {clarify:'Name two values to compare, such as “compare revenue between Delhi and Karnataka”.'}
  if(scoped&&!compare&&/^(since|before|after|between)$/i.test(split[1]))return {clarify:'Use a specific month or date, or an explicit filter such as “where revenue > 500”.'}
  const requested=ranking?.[4]??main
  const operation=operationFor(normalizeWords(requested))
  const trend=/\b(trend|monthly|daily|yearly|over time)\b/i.test(main)
  const by=ranking?.[3]??/\s+by\s+(.+)$/i.exec(main)?.[1]
  const x=by?namedColumn(by,profile.columns,true):undefined
  const unit=by&&normalizeWords(by).match(/^(?:calendar )?(day|month|year)s?$/)
  if(by&&!x&&!unit&&(operation||ranking||trend))return {clarify:'I couldn’t find the grouping field “'+by+'”. Choose a named field such as '+(profile.columns.find(c=>c.kind==='Text')?.name??'a category column')+'.'}
  const time=trend||unit||x&&x.kind==='Date'?
    /daily|\bday\b/i.test(main)?'day':/yearly|\byear\b/i.test(main)?'year':'month':undefined
  const prefix=ranking?.[4]??main.split(/\s+by\s+/i)[0]
  const metric=namedColumn(prefix,profile.columns.filter(c=>operation==='count'||operation==='distinct'||c.kind==='Number'))
  if(!metric&&!operation&&!ranking&&!trend)return
  if(!metric&&!/\b(rows|records)\b/i.test(prefix)){
    if(!ranking&&!scoped&&!trend&&!compare&&!by)return
    return {clarify:'Name the numeric measure to calculate, or ask for a count of rows.'}
  }
  if(ranking&&(!x||x.kind==='Date'))return {clarify:'Name a category and measure, for example “top 3 regions by revenue”.'}
  if(time&&x&&x.kind!=='Date')return {clarify:'Choose a date grouping for the trend, or ask for the measure by '+label(x.name)+' as a breakdown.'}
  if(time&&compare)return {clarify:'Choose a comparison between two categories or a trend over time as separate questions.'}
  if(!scoped&&!ranking&&!trend&&!compare&&!by&&!operation)return
  return {question:{metric:metric?.name,operation:operation??(metric?'sum':'count'),group:x?.name,time,conditions:scoped&&!compare?constraints(split[2]):[],compare:compare as Question['compare'],
    limit:ranking?Math.min(25,Math.max(1,Number(ranking[2]))):undefined,direction:ranking?.[1].toLowerCase()==='bottom'?'ASC':'DESC'}}
}

function isoDate(s:string){
  if(!/^\d{4}-\d\d(?:-\d\d)?$/.test(s))return false
  const day=s.length===7?s+'-01':s
  const parsed=new Date(day+'T00:00:00Z')
  return Number.isFinite(parsed.valueOf())&&parsed.toISOString().slice(0,10)===day
}
function calendarMonth(s:string){
  const m=/^([a-z]+)(?:\s+(\d{4}))?$/i.exec(s)
  if(!m)return
  const name=m[1].toLowerCase()
  const i=monthNames.findIndex(month=>month===name||month.slice(0,3)===name)
  if(i<0)return
  return {month:String(i+1).padStart(2,'0'),year:m[2]}
}
export async function resolveFilter(condition:Constraint,profile:Profile,query:Query):Promise<Filter>{
  const field=condition.field?namedColumn(condition.field,profile.columns,true):undefined
  if(condition.field&&!field)throw new Error('I couldn’t find the column “'+condition.field+'”. Use a column name from the current file.')
  const known=/^(that|this) (region|city|state|product|category|team|department|period|month)$/i.exec(condition.literal)
  if(known){
    const active=profile.filters.find(f=>field?f.column===field.name:normalizeWords(f.column)===known[2].toLowerCase()||(['month','period'].includes(known[2].toLowerCase())&&f.mode==='period'))
    if(active)return active
    throw new Error('Select a chart mark or name the '+known[2]+' you mean.')
  }
  if(field?.kind==='Number'){
    const n=Number(condition.literal.replace(/[₹,]/g,''))
    if(!condition.literal||!Number.isFinite(n))throw new Error('Use a numeric value for '+label(field.name)+'.')
    return {column:field.name,mode:'number',value:n}
  }
  const period=calendarMonth(condition.literal)
  const date=field?.kind==='Date'?field:!field?profile.columns.find(c=>c.kind==='Date'):undefined
  if(date&&(isoDate(condition.literal)||period)){
    if(!period)return {column:date.name,mode:'period',value:condition.literal}
    if(period.year)return {column:date.name,mode:'period',value:period.year+'-'+period.month}
    const d=dateExpr(date.name)
    const choices=await query("SELECT DISTINCT strftime("+d+", '%Y-%m') AS period FROM dataset WHERE strftime("+d+", '%m') = "+value(period.month)+' ORDER BY 1 LIMIT 2')
    if(choices.length!==1)throw new Error(choices.length?'That month appears in several years. Add the year, such as “March 2025”.':'No dates match that month in the current scope.')
    return {column:date.name,mode:'period',value:String(choices[0].period)}
  }
  if(field?.kind==='Date')throw new Error('Use a calendar month or an ISO date such as 2025-03 or 2025-03-15.')
  const candidates=field?[field]:profile.columns.filter(c=>c.kind==='Text'||c.kind==='Boolean').sort((a,b)=>a.distinct-b.distinct).slice(0,32)
  if(!candidates.length)throw new Error('Name the column and a value, such as “region = Delhi”.')
  if(!condition.literal || condition.literal.length>250)throw new Error('Use one exact value to filter.')
  const sought=value(condition.literal.toLowerCase())
  const sql=candidates.map(c=>"(SELECT "+value(c.name)+" AS field, min(trim("+ident(c.name)+")) AS matched FROM dataset WHERE lower(trim("+ident(c.name)+")) = "+sought+" HAVING count(DISTINCT trim("+ident(c.name)+")) = 1)").join(' UNION ALL ')
  const rows=await query('SELECT * FROM ('+sql+') AS matches')
  if(rows.length!==1)throw new Error(rows.length?'That value occurs in several columns. Name the column to use.':'I couldn’t match “'+condition.literal+'” to an exact value in this scope. Check the spelling or name the column.')
  return {column:String(rows[0].field),mode:'text',value:String(rows[0].matched)}
}

export async function resolveQuestion(question:Question,profile:Profile,query:Query){
  const resolved=await Promise.all(question.conditions.map(c=>resolveFilter(c,profile,query)))
  const predicates=resolved.map((f,i)=>{
    const operator=question.conditions[i].operator??'='
    if(operator==='=')return clause(f,profile.columns)
    if(f.mode!=='number')throw new Error('I can compare text and dates using equality. Use a numeric column for greater-than or less-than.')
    return numberExpr(f.column)+' '+operator+' '+f.value
  })
  let group=question.group
  if(question.compare){
    const a=await resolveFilter({literal:question.compare[0]},profile,query)
    const b=await resolveFilter({field:a.column,literal:question.compare[1]},profile,query)
    if(a.mode!=='text'||b.mode!=='text'||a.value===b.value)throw new Error('Choose two different categories in the same column.')
    group=a.column
    predicates.push('('+clause(a,profile.columns)+' OR '+clause(b,profile.columns)+')')
  }
  const date=question.time?profile.columns.find(c=>c.kind==='Date'&&c.name===group)??profile.columns.find(c=>c.kind==='Date'):undefined
  if(question.time&&!date)throw new Error('A trend needs a date column with recognizable dates.')
  const field=question.metric
  const metric=field?question.operation==='count'||question.operation==='distinct'?"nullif(trim("+ident(field)+"), '')":numberExpr(field):'*'
  const aggregate=question.operation==='distinct'?'count(DISTINCT '+metric+')':question.operation+'('+metric+')'
  const bucket=date?"strftime(date_trunc('"+question.time+"', "+dateExpr(date.name)+"), '"+(question.time==='day'?'%Y-%m-%d':question.time==='year'?'%Y':'%Y-%m')+"')":group?"nullif(trim("+ident(group)+"), '')":undefined
  if(bucket)predicates.push(bucket+' IS NOT NULL')
  const where=predicates.length?' WHERE '+predicates.join(' AND '):''
  const limit=question.limit??(date?120:12)
  const order=date?'category DESC':'value '+(question.direction??'DESC')+' NULLS LAST, category ASC'
  const groupSql='SELECT '+bucket+' AS category, '+aggregate+' AS value FROM dataset'+where+' GROUP BY 1 HAVING '+aggregate+' IS NOT NULL ORDER BY '+order+' LIMIT '+limit
  const sql=date?'SELECT * FROM ('+groupSql+') AS recent ORDER BY category':bucket?groupSql:'SELECT '+aggregate+' AS value FROM dataset'+where
  const method=operations[question.operation]+' of '+(field?label(field):'rows')+(date?' grouped by calendar '+question.time:group?' grouped by '+label(group):'')+'. '+(predicates.length?'Uses the shown WHERE conditions within the current workspace scope. ':'Uses the current workspace scope. ')+(bucket?'Displays up to '+limit+' groups.':'')
  const intent={...question,conditions:question.conditions.map((condition,i)=>{
    const filter=resolved[i]
    if(filter.mode==='state'||filter.mode==='range')return condition
    return {...condition,field:filter.column,literal:String(filter.value)}
  })}
  return {sql,method,group,date,intent}
}
