import { type Column, type Family, type Kpi, dateExpr, ident, label, moneyColumn, numberExpr, value } from './model'
import type { Query } from './planner'

type Metric = {id:string; title:string; expression:string; method:string; format:Kpi['format']; question:string}
const clean = (name:string) => "nullif(trim("+ident(name)+"), '')"
const names = (c:Column) => c.name.trim().toLowerCase().replace(/[ -]+/g,'_')

function catalog(family:Family, columns:Column[]){
  const find=(pattern:RegExp,kind?:Column['kind'])=>columns.find(c=>pattern.test(names(c)) && (!kind || c.kind===kind))
  const numeric=(pattern:RegExp)=>find(pattern,'Number')
  const specs:Metric[]=[]
  const add=(id:string,title:string,expression:string,method:string,format:Kpi['format']='number',question='Show '+title.toLowerCase())=>specs.push({id,title,expression,method,format,question})
  const byColumn=(id:string,title:string,c:Column|undefined,stat:'sum'|'avg'|'max'|'min',format:Kpi['format']='number')=>{
    if(c) add(id,title,stat+'('+numberExpr(c.name)+')','Uses '+stat.toUpperCase()+' over valid values in '+label(c.name)+'.',format)
  }
  const distinct=(id:string,title:string,c:Column|undefined)=>{
    if(c) add(id,title,'count(DISTINCT '+clean(c.name)+')','Counts unique, nonblank values in '+label(c.name)+'.','count')
  }
  const preferred={
    Sales:/^(revenue|sales|net_sales|sales_amount|amount|order_total)$/,
    HR:/^(salary|annual_salary|tenure|tenure_years)$/,
    Survey:/^(satisfaction|rating|score|recommendation_score)$/,
    'Time series':/^(visits|sessions|traffic|volume|value|count)$/,
    'Bank statement':/^(credit|debit|amount|balance)$/,
    Marketing:/^(spend|cost|impressions|clicks|conversions)$/,
    Inventory:/^(stock|inventory|stock_on_hand|quantity_on_hand|inventory_count)$/,
    Grades:/^(grade|score|marks)$/,
    Other:/$^/,
  }[family]
  const measure=numeric(preferred)
    ?? numeric(/^(ctc|package|annual_package|stipend|salary|revenue|amount)(_|\b|\()/)
    ?? columns.find(c=>c.kind==='Number'&&!/(^id$|_id$|^noise$|^sl_?no\.?$|^reg_?no\.?$|contact|phone|mobile|^column\d+$|^be_total$)/.test(names(c)))
  const date=columns.find(c=>c.kind==='Date')
  const group=find(/^(region|state|department|team|channel|merchant|category|subject|warehouse|product)$/,'Text')
    ?? columns.find(c=>c.kind==='Text' && c.distinct>=2 && c.distinct<=32 && !/id$|name$|comment|feedback/.test(names(c)))
  if(family==='Sales'){
    const revenue=numeric(/^(revenue|sales|net_sales|sales_amount|amount|order_total)$/)
    const order=find(/^(order|transaction|invoice)_?(id|number|no)$/)
    byColumn('revenue','Total revenue',revenue,'sum','money')
    distinct('orders','Orders',order)
    if(revenue&&order){
      const amount=numberExpr(revenue.name), id=clean(order.name)
      add('order-value','Average order value','sum('+amount+') FILTER (WHERE '+id+' IS NOT NULL) / nullif(count(DISTINCT '+id+') FILTER (WHERE '+amount+' IS NOT NULL),0)','Divides revenue on identified orders by the count of identified orders with a valid revenue value. Repeated line items contribute to their order total.','money')
    }
    distinct('customers','Customers',find(/^(customer|account|client)_?id$/))
    byColumn('units','Units sold',numeric(/^(units|quantity|units_sold)$/),'sum','count')
  }else if(family==='HR'){
    distinct('employees','Employees in file',find(/^(employee|staff|worker)_?id$/))
    const attrition=find(/^(attrition|left_company|is_terminated)$/)
    if(attrition){
      const flag='lower('+clean(attrition.name)+')'
      add('attrition','Recorded attrition','100.0*count(*) FILTER (WHERE '+flag+" IN ('yes','true','1','left')) / nullif(count(*) FILTER (WHERE "+flag+" IN ('yes','true','1','left','no','false','0','stayed')),0)",'Share of records with a recognized attrition flag marked as departed. This is a file share rather than an annualized rate.','percent')
    }
    byColumn('tenure','Average tenure',numeric(/^(tenure|tenure_years|years_at_company)$/),'avg')
    byColumn('salary','Average salary',numeric(/^(salary|annual_salary|base_salary)$/),'avg','money')
    distinct('teams','Departments',group)
  }else if(family==='Survey'){
    const respondent=find(/^(survey|respondent|response)_?id$/), score=numeric(preferred)
    if(respondent) distinct('respondents','Respondents',respondent)
    else add('responses','Response rows','count(*)','Counts survey rows. Repeat responses can occur.','count')
    byColumn('rating','Average rating',score,'avg')
    if(score){
      add('median-rating','Median rating','median('+numberExpr(score.name)+')','Middle valid rating after sorting the values.')
      add('rated','Rated responses','count('+numberExpr(score.name)+')','Counts records with a valid numeric rating.','count')
    }
    distinct('channels','Response channels',group)
  }else if(family==='Bank statement'){
    const credit=numeric(/^credit(s|_amount)?$/),debit=numeric(/^debit(s|_amount)?$/)
    add('transactions','Statement entries','count(*)','Counts rows in the statement.','count')
    byColumn('credits','Credits',credit,'sum','money');byColumn('debits','Debits',debit,'sum','money')
    if(credit&&debit) add('net','Net movement','sum(coalesce(abs('+numberExpr(credit.name)+'),0)-coalesce(abs('+numberExpr(debit.name)+'),0))','Subtracts debit magnitudes from credit magnitudes. Blank or invalid side values are treated as zero.','money')
    distinct('merchants','Merchants',find(/^merchant$/))
  }else if(family==='Marketing'){
    const clicks=numeric(/^clicks$/), impressions=numeric(/^impressions$/)
    byColumn('impressions','Impressions',impressions,'sum','count')
    byColumn('clicks','Clicks',clicks,'sum','count')
    byColumn('conversions','Conversions',numeric(/^conversions$/),'sum','count')
    if(clicks&&impressions) add('ctr','Click-through rate','100.0*sum('+numberExpr(clicks.name)+')/nullif(sum('+numberExpr(impressions.name)+'),0)','Clicks divided by impressions across the working data.','percent')
    byColumn('spend','Ad spend',numeric(/^(spend|cost)$/),'sum','money')
  }else if(family==='Inventory'){
    distinct('skus','Unique products',find(/^(sku|product|product_id)$/))
    byColumn('stock','Stock on hand',numeric(preferred),'sum','count')
    distinct('warehouses','Warehouses',find(/^warehouse(_id)?$/))
    if(measure) add('zero-stock','Zero-stock entries','count(*) FILTER (WHERE '+numberExpr(measure.name)+'=0)','Counts records with inventory exactly equal to zero.','count')
  }else if(family==='Grades'){
    distinct('students','Students',find(/^(student|pupil)_?id$/))
    byColumn('score','Average score',numeric(preferred),'avg')
    byColumn('top-score','Highest score',numeric(preferred),'max')
    distinct('subjects','Subjects',find(/^(subject|course)$/))
  }else if(family==='Time series' && date && measure){
    const amount=numberExpr(measure.name), day=dateExpr(date.name)
    const format=moneyColumn(measure.name)?'money':'number'
    add('observed','Observed days','count(DISTINCT '+day+') FILTER (WHERE '+amount+' IS NOT NULL)','Counts distinct days with at least one valid observation.','count')
    byColumn('series-average','Average '+label(measure.name),measure,'avg',format)
    byColumn('series-peak','Peak observation',measure,'max',format)
    add('latest','Latest observation','arg_max('+amount+', '+day+' ORDER BY '+amount+' DESC)','Selects the last dated valid observation. Ties use the larger value.',format)
  }
  if(specs.length<4){
    if(measure && !specs.some(m=>m.expression==='avg('+numberExpr(measure.name)+')'))
      byColumn('measure-mean','Average '+label(measure.name),measure,'avg',moneyColumn(measure.name)?'money':'number')
    if(group && !specs.some(m=>m.expression==='count(DISTINCT '+clean(group.name)+')'))
      distinct('groups','Unique '+label(group.name)+' values',group)
    if(specs.length<4 && !specs.some(m=>m.expression==='count(*)')) add('record-count','Records','count(*)','Counts every record in the working dataset.','count')
  }
  return {specs:specs.slice(0,5), date, group,
    groupMeasure:family==='Sales'?numeric(preferred):undefined}
}

function finite(x:unknown):number|null {return typeof x==='number'&&Number.isFinite(x)?x:null}

export async function executive(query:Query, family:Family, columns:Column[], count:number):Promise<Kpi[]>{
  if(!count) return []
  const {specs,date,group,groupMeasure}=catalog(family,columns)
  const list=specs.map((m,i)=>m.expression+' AS metric'+i).join(', ')
  const total=await query('SELECT '+list+' FROM dataset')
  const month=date?"date_trunc('month', "+dateExpr(date.name)+")":''
  const monthly=(select:string)=>"WITH buckets AS (SELECT "+month+" AS month, "+select+" FROM dataset WHERE "+month+" IS NOT NULL GROUP BY 1 ORDER BY 1 DESC LIMIT 12) SELECT strftime(month,'%Y-%m') AS period, * EXCLUDE (month) FROM buckets ORDER BY month"
  const groupKey=group?clean(group.name):''
  const groupExpression=groupMeasure?'sum('+numberExpr(groupMeasure.name)+')':'count(*)'
  const groupSql=group?'SELECT '+groupKey+' AS group_name, '+groupExpression+' AS value FROM dataset WHERE '+groupKey+' IS NOT NULL GROUP BY 1 HAVING '+groupExpression+' IS NOT NULL ORDER BY value DESC, group_name LIMIT 1':''
  const leader=groupSql?(await query(groupSql))[0]:undefined
  const leaderMonthly=groupMeasure&&typeof leader?.group_name==='string'?groupExpression+' FILTER (WHERE '+groupKey+' = '+value(leader.group_name)+')':''
  const revenueIndex=specs.findIndex(m=>m.id==='revenue')
  const compare=(source:string,measure:string)=>"WITH series AS ("+source+"), adjacent AS (SELECT *, lag(period) OVER (ORDER BY period) AS previous_month, lag("+measure+") OVER (ORDER BY period) AS previous_value FROM series) SELECT *, CASE WHEN strptime(previous_month,'%Y-%m')=strptime(period,'%Y-%m')-INTERVAL 1 MONTH THEN 100.0*("+measure+"-previous_value)/nullif(abs(previous_value),0) END AS growth FROM adjacent ORDER BY period"
  const timelineSql=date?monthly(list+(leaderMonthly?', '+leaderMonthly+' AS leader_value':'')):''
  const timeline=timelineSql?await query(revenueIndex>=0?compare(timelineSql,'metric'+revenueIndex):timelineSql):[]
  const result:Kpi[]=specs.flatMap((spec,i)=>{
    const metric='metric'+i
    const aggregate=finite(total[0]?.[metric])
    if(aggregate==null) return []
    const points=timeline.map(r=>({period:String(r.period),value:finite(r[metric])}))
    const change=changeBetween(points,spec.format==='percent')
    const sql='SELECT '+spec.expression+' AS value FROM dataset'
    const trendSql=date?monthly(spec.expression+' AS value'):undefined
    return [{id:spec.id,title:spec.title,value:aggregate,format:spec.format,method:spec.method,question:spec.question,points,change,sql,trendSql}]
  })
  if(group&&typeof leader?.group_name==='string'){
    const method='Ranks '+label(group.name)+' by '+(groupMeasure?'total '+label(groupMeasure.name):'row count')+'. Ties use the displayed name.'
    const points=leaderMonthly?timeline.map(r=>({period:String(r.period),value:finite(r.leader_value)})):[]
    result.push({id:'leader',title:'Leading '+label(group.name),value:leader.group_name,format:'text',method,question:'Which '+label(group.name)+' leads?',points,change:changeBetween(points),sql:groupSql,trendSql:points.length?monthly(leaderMonthly+' AS value'):undefined})
  }
  if(revenueIndex>=0 && timeline.length){
    const source=monthly(specs[revenueIndex].expression+' AS revenue')
    const sql='SELECT period, growth AS value FROM ('+compare(source,'revenue')+') ORDER BY period'
    const points=timeline.map(r=>({period:String(r.period),value:finite(r.growth)}))
    const latest=points.at(-1)
    if(latest?.value!=null) result.push({id:'growth',title:'Revenue growth',value:latest.value,format:'percent',method:'Compares the latest observed calendar month against the immediately preceding month. The latest month may be incomplete.',question:'How fast did revenue grow?',points,sql,change:undefined,note:latest.period+' versus prior month'})
  }
  if(family==='Sales'){
    const priority=['revenue','orders','order-value','leader','growth','customers','units']
    result.sort((a,b)=>(priority.includes(a.id)?priority.indexOf(a.id):99)-(priority.includes(b.id)?priority.indexOf(b.id):99))
  }
  return result.slice(0,5)
}

function changeBetween(points:Kpi['points'],pp=false):Kpi['change']{
  const current=points.at(-1),prior=points.at(-2)
  if(!current||!prior||current.value==null||prior.value==null) return
  const [y,m]=current.period.split('-').map(Number)
  const previous=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7)
  if(prior.period!==previous) return
  const delta=pp?current.value-prior.value:prior.value===0?null:100*(current.value-prior.value)/Math.abs(prior.value)
  if(delta==null) return
  return {period:current.period,previous,delta,unit:pp?'pp':'%'}
}

export function health(rows:number,columns:Column[],duplicates:number){
  const cells=rows*columns.length
  const blanks=columns.reduce((n,c)=>n+c.missing,0)
  const formats=columns.reduce((n,c)=>n+c.mixed,0)
  const flags=columns.reduce((n,c)=>n+(c.flags??0),0)
  const risk=cells&&rows?Math.max(blanks/cells,formats/cells,flags/cells,duplicates/rows):null
  return {blanks,formats,flags,duplicates,score:risk==null?null:Math.floor(100*(1-risk))}
}

export const nextChecks:Record<string,string>={
  trend:'Compare the same periods by a key category and check whether both periods are complete.',
  segments:'Check the group sizes, then compare the leading group with the runner-up.',
  comparison:'Break the groups down by another known factor to see if the difference persists.',
  distribution:'Inspect the extremes and check whether unusual records share a source.',
  relationship:'Check whether the relationship holds within separate groups before using it to make a decision.',
  quality:'Open Clean to preview changes to duplicates and inconsistent formats.',
  forecast:'Hold out the next observed period and compare the estimate against the actual result.',
  anomaly:'Open the source records for the flagged period and look for a change in coverage or activity.',
  retention:'Compare cohorts of similar size and check whether later months have complete coverage.',
  growth:'Review matching calendar periods with similar coverage before drawing a conclusion.',
  themes:'Read a sample of the original comments to check the meaning of the frequent terms.',
}
