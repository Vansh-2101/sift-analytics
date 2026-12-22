import { type Column, type Finding, type Profile, dateExpr, ident, label, moneyColumn, numberExpr, value } from './model'
import type { Marks } from './scope'

export type Visual = 'line'|'bar'|'pie'|'scatter'|'histogram'|'table'
export type Plan = Omit<Finding,'rows'>
type Aggregation = 'sum'|'avg'|'count'
const category = (c:Column)=>"nullif(trim("+ident(c.name)+"), '')"
export const recommendation = (x?:Column,y?:Column):{chart:Visual;reason:string}=>{
  if(x?.kind==='Date')return {chart:'line',reason:'Connected points make changes across dates easy to see.'}
  if(x?.kind==='Number'&&y?.kind==='Number')return {chart:'scatter',reason:'Points preserve the relationship between the original paired observations.'}
  if(x?.kind==='Number')return {chart:'histogram',reason:'Intervals show how densely numbers fall across the range.'}
  return {chart:'bar',reason:'Bars make differences between group totals easy to compare.'}
}
export function histogramSql(column:string){
  const v=numberExpr(column)
  return 'WITH vals AS (SELECT '+v+' AS v FROM dataset), limits AS (SELECT min(v) AS lo,max(v) AS hi FROM vals), bins AS (SELECT CASE WHEN hi=lo THEN 0 ELSE least(9,floor(10*(v-lo)/nullif(hi-lo,0))) END AS bin,lo,hi,count(*) AS records FROM vals CROSS JOIN limits WHERE v IS NOT NULL GROUP BY 1,2,3) SELECT lo+bin*(hi-lo)/10 AS bin_start,lo+(bin+1)*(hi-lo)/10 AS bin_end,records FROM bins ORDER BY bin'
}
export function visualPlan(x:Column,y:Column|undefined,agg:Aggregation,chart:Visual):Plan{
  const common={id:'custom-chart',confidence:'Descriptive'}
  const xName=label(x.name)
  if(chart==='scatter'){
    if(x.kind!=='Number'||y?.kind!=='Number'||x===y)throw new Error('A scatter plot needs two different numeric columns.')
    const xs=numberExpr(x.name),ys=numberExpr(y.name)
    return {...common,title:xName+' and '+label(y.name),description:'Each point represents an observed value pair.',method:'Plots up to 500 distinct pairs, starting with the most frequent pairs.',sql:'SELECT '+xs+' AS x,'+ys+' AS y,count(*) AS records FROM dataset WHERE '+xs+' IS NOT NULL AND '+ys+' IS NOT NULL GROUP BY 1,2 ORDER BY records DESC,x,y LIMIT 500',chart,label:'x',metric:'y',marks:{kind:'point',column:x.name,measure:y.name}}
  }
  if(chart==='histogram'){
    if(x.kind!=='Number')throw new Error('A histogram needs a numeric X field.')
    return {...common,title:'Distribution of '+xName,description:'Inspect the share of values across numeric intervals.',method:'Counts valid values in ten equal-width intervals, with the observed maximum included in the final interval.',sql:histogramSql(x.name),chart,label:'bin_start',metric:'records',marks:{kind:'range',column:x.name}}
  }
  if(chart==='line'&&x.kind!=='Date')throw new Error('A line chart needs a Date field on the X axis.')
  if(agg!=='count'&&y?.kind!=='Number')throw new Error('Use a numeric measure or select Count records.')
  const measure=agg==='count'?'count(*)':agg+'('+numberExpr(y!.name)+')'
  const dates=x.kind==='Date'
  const group=dates?"strftime(date_trunc('month', "+dateExpr(x.name)+"), '%Y-%m')": category(x)
  const limit=chart==='pie'?8:dates?120:20
  const amount=agg==='count'?'Record count':(agg==='avg'?'Average ':'Total ')+label(y!.name)
  const grouped='SELECT '+group+' AS bucket, '+measure+' AS value FROM dataset WHERE '+group+' IS NOT NULL GROUP BY 1 HAVING '+measure+' IS NOT NULL'
  const sql=chart==='pie'?'WITH totals AS ('+grouped+'), ranked AS (SELECT *, row_number() OVER (ORDER BY value DESC,bucket) AS pos,min(value) OVER () AS minimum FROM totals) SELECT bucket,value FROM ranked WHERE minimum>=0 AND value>0 AND pos<='+limit+' ORDER BY value DESC,bucket'
    :grouped+(dates?' ORDER BY bucket':' ORDER BY value DESC,bucket')+' LIMIT '+limit
  const marks:Marks=dates?{kind:'period',column:x.name}:{kind:'category',column:x.name}
  return {...common,title:amount+' by '+xName,description:chart==='pie'?'Shares are relative to the displayed groups.':'Compare the values across the displayed groups.',
    method:(dates?'Groups into calendar months. ':'Groups matching text values. ')+(chart==='pie'?'All groups must be nonnegative. Shows up to eight positive groups and computes shares over those shown.':'Displays up to '+limit+' groups.'),
    sql,chart,label:'bucket',metric:'value',format:y&&agg!=='count'&&moneyColumn(y.name)?'money':undefined,marks}
}

export function evidencePlans(profile:Profile):Plan[]{
  const plans:Plan[]=[]
  const columns=profile.columns
  const numbers=columns.filter(c=>c.kind==='Number'&&!/(^id$|_id$)/i.test(c.name)).slice(0,8)
  const group=columns.find(c=>c.kind==='Text'&&c.distinct>1&&c.distinct<80&&!/id$/i.test(c.name))
  const date=columns.find(c=>c.kind==='Date')
  const customer=columns.find(c=>/^(customer|user|member)[_ ]?id$/i.test(c.name))
  const order=columns.find(c=>/^(order|transaction)[_ ]?id$/i.test(c.name))
  const spend=numbers.find(c=>/^(revenue|amount|sales|order_total)$/i.test(c.name))
  const common={confidence:'Exploratory',format:undefined}
  if(numbers.length>=2){
    const expressions=numbers.map((c,i)=>numberExpr(c.name)+' AS n'+i)
    const groups=numbers.flatMap((a,i)=>numbers.map((b,j)=>'SELECT '+value(a.name)+' AS x,'+value(b.name)+' AS y,CASE WHEN regr_count(n'+i+',n'+j+')>=3 THEN corr(n'+i+',n'+j+') END AS value,regr_count(n'+i+',n'+j+') AS pairs FROM data'))
    const sql='WITH data AS MATERIALIZED (SELECT '+expressions.join(', ')+' FROM dataset LIMIT 50000) '+groups.join(' UNION ALL ')
    plans.push({...common,id:'correlation-matrix',title:'Correlation heatmap',description:'Values near +1 rise together. Values near −1 move in opposite directions. A relationship alone does not establish cause.',method:'Pearson correlation over pairwise-valid records from the first 50,000 rows and up to eight numeric columns. Cells with fewer than three pairs or no variation are blank. The matrix is descriptive and does not screen for significance.',sql,chart:'heatmap',label:'x',metric:'value'})
  }
  if(group){
    const g=category(group),m=spend?'sum('+numberExpr(spend.name)+')':'count(*)'
    const sql='WITH grouped AS (SELECT '+g+' AS category,'+m+' AS value FROM dataset WHERE '+g+' IS NOT NULL GROUP BY 1 HAVING '+m+' IS NOT NULL), ranked AS (SELECT *,min(value) OVER () AS minimum,100.0*sum(value) OVER (ORDER BY value DESC,category ROWS UNBOUNDED PRECEDING)/nullif(sum(value) OVER (),0) AS cumulative FROM grouped) SELECT category,value,round(cumulative,2) AS cumulative FROM ranked WHERE minimum>=0 AND cumulative IS NOT NULL ORDER BY value DESC,category LIMIT 16'
    plans.push({...common,id:'pareto',title:'Pareto breakdown',description:'The rising line shows how quickly the leading groups account for the total.',method:'Bars show the leading 16 groups. Cumulative percentage uses all groups as the denominator. The view requires nonnegative group totals.',sql,chart:'pareto',label:'category',metric:'value',format:spend?'money':undefined,marks:{kind:'category',column:group.name}})
  }
  if(date&&customer){
    const person=category(customer),time=dateExpr(date.name)
    const activity="SELECT DISTINCT "+person+" AS person,date_trunc('month', "+time+") AS month FROM dataset WHERE "+person+" IS NOT NULL AND "+time+" IS NOT NULL"
    const sql="WITH activity AS ("+activity+"), firsts AS (SELECT person,min(month) AS cohort FROM activity GROUP BY 1), sizes AS (SELECT cohort,count(*) AS cohort_size FROM firsts GROUP BY 1 ORDER BY cohort DESC LIMIT 12), observed AS (SELECT cohort,date_diff('month',cohort,month) AS age,count(*) AS active FROM firsts JOIN activity USING(person) GROUP BY 1,2), cells AS (SELECT sizes.*,range AS age FROM sizes CROSS JOIN range(0,12) WHERE cohort+range*INTERVAL 1 MONTH <= (SELECT max(month) FROM activity)) SELECT cast(cells.age AS VARCHAR) AS x,strftime(cells.cohort,'%Y-%m') AS y,round(100.0*coalesce(observed.active,0)/cohort_size,1) AS value,cohort_size,coalesce(observed.active,0) AS active FROM cells LEFT JOIN observed ON cells.cohort=observed.cohort AND cells.age=observed.age ORDER BY cells.cohort,cells.age"
    plans.push({...common,id:'cohort-grid',title:'Cohort retention heatmap',description:'Compare the share of each starting cohort that returned in each observed month.',method:'Cohorts start at each person’s first observed month. Retention uses distinct monthly activity. Unobserved future months are blank. Months within report coverage with no activity show zero.',sql,chart:'heatmap',label:'x',metric:'value',format:'percent'})
    if(order&&spend){
      const orderName=category(order),amount=numberExpr(spend.name)
      const sql="WITH rfm AS (SELECT "+person+" AS person,date_diff('day',max("+time+"),max(max("+time+")) OVER ()) AS recency,count(DISTINCT "+orderName+") AS frequency,sum("+amount+") AS spend FROM dataset WHERE "+person+" IS NOT NULL AND "+time+" IS NOT NULL GROUP BY 1 HAVING count("+amount+")>0 AND count(DISTINCT "+orderName+")>0), ranked AS (SELECT *,percent_rank() OVER (ORDER BY recency DESC) AS r,percent_rank() OVER (ORDER BY frequency) AS f,percent_rank() OVER (ORDER BY spend) AS m FROM rfm), segmented AS (SELECT *,CASE WHEN r>=.6 AND (f+m)/2>=.6 THEN 'Recent high value' WHEN r<=.3 AND (f+m)/2>=.6 THEN 'Inactive high value' WHEN r>=.6 THEN 'Recent occasional' ELSE 'Other customers' END AS segment FROM ranked) SELECT segment,count(*) AS customers,round(avg(spend),2) AS average_spend,round(avg(recency),1) AS days_since_last_order FROM segmented GROUP BY 1 ORDER BY customers DESC,segment"
      plans.push({...common,id:'rfm-segmentation',title:'Customer value segments',description:'Compare how frequently and recently groups buy, alongside how much they spend.',method:'Scores each identified customer on relative last purchase date, frequency and total spend. The percentile cutoffs are exploratory and the latest observed date sets the recency reference.',sql,chart:'bar',label:'segment',metric:'customers'})
    }
  }
  return plans
}
