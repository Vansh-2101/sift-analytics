import { type Column, type Finding, type Row, dateExpr, numberExpr, ident, fmt, currency, moneyColumn, label } from './model'

import { supplemental } from './advanced'
import { histogramSql } from './chart-lab'

export type Query = (sql:string)=>Promise<Row[]>
const numeric = (x:unknown) => Number(x ?? 0)
const formatFor = (column:Column) => moneyColumn(column.name) ? 'money' as const : undefined
const looksLikeId = (c:Column) => /(^id$|_id$|\bid\b|^index$|^sl\.?\s*no\.?$|^reg\.?\s*no\.?$|contact|phone|mobile)/i.test(c.name)

export async function plan(query:Query, columns:Column[], count:number, duplicates:number, onPartial:()=>void=()=>{}, onFinding?:(finding:Finding)=>void):Promise<Finding[]> {
  const results:Finding[]=[]
  if(!count) return results
  const numbers = columns.filter(c=>c.kind==='Number' && !looksLikeId(c))
  const primary = numbers.find(c=>/revenue|salary|visits|debit|satisfaction|score|sales|stock|ctc|package|stipend/i.test(c.name)) ?? numbers.find(c=>!/^(column\d+|be total)$/i.test(c.name))
  const date = columns.find(c=>c.kind==='Date')
  const category = columns.find(c=>c.kind==='Text' && c.distinct>=2 && c.distinct<=50 && !looksLikeId(c))
  const amount = primary ? numberExpr(primary.name) : '1'
  const unit = primary ? label(primary.name) : 'rows'
  const format = primary && formatFor(primary)
  const show = format==='money' ? currency : fmt
  const aggregate = primary && /salary|rating|satisfaction|score|ctc|package|stipend|price/i.test(primary.name) ? 'avg' : 'sum'
  const summary = aggregate==='avg' ? 'Average' : 'Total'
  const descriptive = count>=30 ? 'Descriptive' : 'Small sample'
  if(date){
    const ts = dateExpr(date.name)
    const grainRows = await query('SELECT date_diff(\'day\', min('+ts+'), max('+ts+')) AS days, count(DISTINCT '+ts+') AS active_days FROM dataset')
    const span = numeric(grainRows[0]?.days)
    const coverage = numeric(grainRows[0]?.active_days)/(span+1)
    const grain = span>=90 && (coverage<.75 || span>730) ? 'month' : 'day'
    const sql = "SELECT strftime(date_trunc('"+grain+"', "+ts+"), '"+(grain==='month'?'%Y-%m':'%Y-%m-%d')+"') AS period, round("+aggregate+"("+amount+"), 2) AS value FROM dataset WHERE "+ts+" IS NOT NULL AND "+amount+" IS NOT NULL GROUP BY 1 ORDER BY 1 LIMIT 1000"
    const rows = await query(sql)
    const last = rows.at(-1)
    const previous = rows.at(-2)
    if (last){
      const delta = previous && numeric(previous.value) !== 0 ? 100*(numeric(last.value)-numeric(previous.value))/Math.abs(numeric(previous.value)) : null
      results.push({id:'trend',title:delta==null ? summary+' '+unit+' was '+show(numeric(last.value))+' in '+last.period : summary+' '+unit+' '+(delta>=0?'rose ':'fell ')+fmt(Math.abs(delta))+'% in the latest '+grain,description:'Compare the last observed periods before attributing a change to demand. The newest period may be incomplete.',method:'Groups valid dates by calendar '+grain+' and compares the last two observed periods when the earlier value is nonzero. Missing periods are not filled.',sql,rows,chart:'line',label:'period',metric:'value',format,confidence:descriptive,annotation:String(last.period),marks:{kind:'period',column:date.name}})
    }
    if(rows.length>=12){
      const fsql = 'WITH series AS ('+sql+'), indexed AS (SELECT period, value, row_number() OVER (ORDER BY period) AS step FROM series), recent AS (SELECT value, step FROM indexed QUALIFY step > max(step) OVER () - 12), model AS (SELECT max(step) AS last_step, regr_slope(value,step) AS slope, regr_intercept(value,step) AS intercept, stddev_samp(value) AS spread FROM recent), steps AS (SELECT unnest([1,2,3]) AS horizon) SELECT horizon, round(intercept+slope*(last_step+horizon),2) AS estimate, round(intercept+slope*(last_step+horizon)-2*spread,2) AS low, round(intercept+slope*(last_step+horizon)+2*spread,2) AS high FROM steps CROSS JOIN model'
      const future=await query(fsql)
      if(future[0]?.estimate!=null) results.push({id:'forecast',title:'The trend projects '+show(numeric(future[0].estimate))+' for the next observation',description:'Use the band for a rough sense of variability. A change in conditions can shift the result.',method:'Fits a straight line to the latest 12 observed periods and projects three steps. The visual band is ±2 sample standard deviations of those values and has no calibrated coverage guarantee.',sql:fsql,rows:future,chart:'range',label:'horizon',metric:'estimate',format,confidence:'Exploratory'})
      const asql='WITH series AS ('+sql+'), baseline AS (SELECT median(value) AS midpoint FROM series), distances AS (SELECT period,value,abs(value-midpoint) AS distance,midpoint FROM series CROSS JOIN baseline), scores AS (SELECT *, median(distance) OVER () AS mad FROM distances) SELECT period,value,midpoint,round(0.67449*distance/nullif(mad,0),2) AS score FROM scores WHERE 0.67449*distance/nullif(mad,0) > 4 ORDER BY score DESC LIMIT 5'
      const spikes=await query(asql)
      if(spikes.length) results.splice(1,0,{id:'anomaly',title:String(spikes[0].period)+' stood out at '+show(numeric(spikes[0].value)),description:'Review records in this period for context. The series alone cannot tell what caused the departure.',method:'Compares each period with the series median using median absolute deviation. Scores above 4 are flagged for review. Trend and seasonality can produce flags.',sql:asql,rows:spikes,chart:'table',label:'period',metric:'value',format,confidence:'Exploratory'})
    }
  }
  if(category || columns.some(c=>c.kind==='Text')){
    const group = (category ?? columns.find(c=>c.kind==='Text'))!
    const key = ident(group.name)
    const sql = 'WITH grouped AS (SELECT trim('+key+') AS category, round('+aggregate+'('+amount+'), 2) AS value, count('+amount+') AS records FROM dataset WHERE nullif(trim('+key+'), \'\') IS NOT NULL AND '+amount+' IS NOT NULL GROUP BY 1) SELECT *, CASE WHEN min(value) OVER () >= 0 THEN round(100.0 * sum(value) OVER (ORDER BY value DESC, category ROWS UNBOUNDED PRECEDING) / nullif(sum(value) OVER (),0),2) END AS cumulative_pct FROM grouped ORDER BY value DESC, category LIMIT 12'
    const rows = await query(sql)
    if(rows.length) results.push({id:'segments',title:String(rows[0].category)+' leads with '+show(numeric(rows[0].value))+(primary?' in '+unit:' rows'),description:'See which groups contribute the most. Check the record counts before comparing averages.',method:(aggregate==='avg'?'Averages':'Sums')+' valid '+unit+' for each '+label(group.name)+'. Shows the top 12. Cumulative share is meaningful for nonnegative totals.',sql,rows,chart:'bar',label:'category',metric:'value',format,confidence:descriptive,annotation:String(rows[0].category),marks:{kind:'category',column:group.name}})
  }
  if(primary){
    const sql = histogramSql(primary.name)
    const rows = await query(sql)
    if(rows.length) results.push({id:'distribution',title:'The median '+unit+' is '+show(primary.median ?? 0),description:'The distribution shows what is typical and where unusually high or low values sit.',method:'Median uses all valid values. The histogram groups values into ten equal-width intervals across the observed range.',sql:'SELECT median('+amount+') AS median FROM dataset;\n'+sql,rows,chart:'histogram',label:'bin_start',metric:'records',confidence:descriptive,marks:{kind:'range',column:primary.name}})
  }
  if(primary && numbers.length>1){
    const others=numbers.filter(c=>c!==primary).slice(0,18)
    const sql=others.map(c=>"SELECT '"+c.name.replaceAll("'","''")+"' AS feature, corr("+amount+", "+numberExpr(c.name)+") AS correlation, regr_count("+amount+", "+numberExpr(c.name)+") AS pairs FROM dataset").join(' UNION ALL ')
    const adjustedThreshold = Math.sqrt(2*Math.log(2*others.length/.05))
    const eligible=(await query(sql)).filter(r=>numeric(r.pairs)>=30 && r.correlation!=null && Math.abs(numeric(r.correlation))>=.35 && Math.atanh(Math.min(.999999,Math.abs(numeric(r.correlation))))*Math.sqrt(numeric(r.pairs)-3)>adjustedThreshold).sort((a,b)=>Math.abs(numeric(b.correlation))-Math.abs(numeric(a.correlation)))
    const top=eligible[0]
    if(top){
      const other=numberExpr(String(top.feature))
      const scatter='SELECT '+other+' AS x, '+amount+' AS y, count(*) AS records FROM dataset WHERE '+other+' IS NOT NULL AND '+amount+' IS NOT NULL GROUP BY 1,2 ORDER BY records DESC, x, y LIMIT 400'
      results.push({id:'relationship',title:label(String(top.feature))+' and '+unit+' move '+(numeric(top.correlation)>0?'together':'in opposite directions')+' (r = '+fmt(numeric(top.correlation),2)+')',description:'A relationship can help guide follow-up. Correlation does not establish causation.',method:'Pearson correlation with ≥30 valid pairs, |r| ≥0.35 and a conservative approximate Bonferroni threshold on Fisher-transformed correlations. The plot shows up to 400 distinct pairs with the highest frequencies.',sql:sql+';\n'+scatter,rows:await query(scatter),chart:'scatter',label:'x',metric:'y',confidence:'Screened association',marks:{kind:'point',column:String(top.feature),measure:primary.name}})
    }
  }
  if(results[0]) onFinding?.(results[0])
  const missing=columns.reduce((s,c)=>s+c.missing,0)
  const qualitySql='SELECT * FROM ('+columns.map(c=>"SELECT '"+c.name.replaceAll("'","''")+"' AS column_name, count(*) FILTER (WHERE nullif(trim("+ident(c.name)+"), '') IS NULL) AS empty_cells FROM dataset").join(' UNION ALL ')+') ORDER BY empty_cells DESC LIMIT 12'
  results.push({id:'quality',title:missing ? fmt(missing)+' empty '+(missing===1?'cell':'cells')+' across the dataset' : duplicates ? fmt(duplicates)+' repeated '+(duplicates===1?'row':'rows') : 'Every column is filled in',description:duplicates ? fmt(duplicates)+' exact duplicate rows are available for review in Clean.' : 'Check formats and outliers before sharing conclusions.',method:'Counts blank or NULL cells in each column and counts exact duplicate rows. The chart shows the first 12 columns ranked by blank cells.',sql:qualitySql+';\nSELECT count(*)-(SELECT count(*) FROM (SELECT DISTINCT * FROM dataset)) AS duplicates FROM dataset',rows:await query(qualitySql),chart:missing?'bar':'table',label:'column_name',metric:'empty_cells',confidence:'Verified count'})
  try { results.push(...await supplemental(query,columns,primary,category,date)) }
  catch (err) { onPartial(); console.warn('Could not complete supplemental analyses',err) }
  const order=['trend','anomaly','comparison','segments','distribution','relationship','quality','growth','retention','india-map','seasonality','forecast','themes','stage-counts','basket','rfm','bottom','clusters']
  const priority=(f:Finding)=>f.id==='quality'&&(missing||duplicates)?1.5:order.indexOf(f.id)
  return results.sort((a,b)=>priority(a)-priority(b))
}
