import { type Column, type Finding, dateExpr, fmt, ident, label, numberExpr, value } from './model'
import type { Query } from './planner'
import { cities, stateTiles } from './geography'

export async function supplemental(query:Query, columns:Column[], primary?:Column, group?:Column, time?:Column):Promise<Finding[]>{
  const findings:Finding[]=[]
  const pick=(pattern:RegExp)=>columns.find(c=>pattern.test(c.name.toLowerCase()))
  const measure=primary?numberExpr(primary.name):'1'
  const location=pick(/^(state|province|region|city|location)$/)
  if(location?.kind==='Text'){
    const variants=[...stateTiles.map(([name])=>[name.toLowerCase(),name]),...Object.entries(cities)]
    const lookup=variants.map(([alias,name])=>'('+value(alias)+','+value(name)+')').join(',')
    const key=ident(location.name)
    const sql='WITH places(alias,state) AS (VALUES '+lookup+') SELECT state, count(*) AS records, round(sum('+measure+'),2) AS value FROM dataset JOIN places ON lower(trim('+key+'))=places.alias GROUP BY 1 ORDER BY value DESC NULLS LAST,state'
    const rows=await query(sql)
    if(rows.length>=2) findings.push({id:'india-map',title:String(rows[0].state)+' leads among '+fmt(rows.length)+' matched Indian states and territories',description:'Recognised city names are grouped by their state. Open the table for exact values.',method:'Matches known state names and a limited list of city names against the location column. Unmatched spellings and unknown locations are left out. The map is schematic.',sql,rows,chart:'map',confidence:'Matched locations',label:'state',metric:'value',marks:{kind:'state',column:location.name}})
  }
  if(group && primary){
    const key=ident(group.name)
    const sql='SELECT trim('+key+') AS category, round(avg('+measure+'),2) AS value, count('+measure+') AS n, var_samp('+measure+') AS variance FROM dataset WHERE '+key+' IS NOT NULL AND isfinite('+measure+') GROUP BY 1 HAVING count(*)>=30 ORDER BY n DESC, category LIMIT 2'
    const rows=await query(sql)
    if(rows.length===2){
      const [a,b]=rows
      const difference=Number(a.value)-Number(b.value)
      const varianceA=Number(a.variance),varianceB=Number(b.variance)
      const error=Math.sqrt(varianceA/Number(a.n)+varianceB/Number(b.n))
      const effect=difference/Math.sqrt((varianceA+varianceB)/2)
      if(error>0&&Math.abs(effect)>=.35&&Math.abs(difference/error)>=2.58){
        findings.push({id:'comparison',title:'Average '+label(primary.name)+' differs by '+fmt(Math.abs(difference))+' between '+a.category+' and '+b.category,description:'The two largest groups have a measurable difference. Investigate whether other factors explain it.',method:'Large-sample Welch comparison between the two largest groups, at least 30 valid values each. Requires |z|≥2.58 and an absolute standardized mean difference ≥0.35. Observations should be independent. Standardized mean difference: '+fmt(effect,2)+'.',rows,sql,chart:'bar',confidence:'Screened difference',label:'category',metric:'value'})
      }
    }
    const bottom='SELECT trim('+key+') AS category, round(sum('+measure+'),2) AS value FROM dataset WHERE nullif(trim('+key+'), \'\') IS NOT NULL AND isfinite('+measure+') GROUP BY 1 ORDER BY value, category LIMIT 5'
    const low=await query(bottom)
    if(low.length>2) findings.push({id:'bottom',title:String(low[0].category)+' has the lowest total '+label(primary.name)+' at '+fmt(Number(low[0].value)),description:'Check whether these groups also have fewer records.',method:'Sums valid values within each group and shows the five smallest totals.',rows:low,sql:bottom,chart:'bar',confidence:'Descriptive',label:'category',metric:'value'})
  }
  if(time){
    const date=dateExpr(time.name)
    const monthly="WITH buckets AS (SELECT date_trunc('month', "+date+") AS month, sum("+measure+") AS total FROM dataset WHERE "+date+" IS NOT NULL AND isfinite("+measure+") GROUP BY 1) SELECT strftime(a.month,'%Y-%m') AS period, round(a.total,2) AS total, round(100*(a.total-b.total)/nullif(abs(b.total),0),2) AS mom_pct, round(100*(a.total-c.total)/nullif(abs(c.total),0),2) AS yoy_pct FROM buckets a LEFT JOIN buckets b ON b.month=a.month-INTERVAL 1 MONTH LEFT JOIN buckets c ON c.month=a.month-INTERVAL 1 YEAR ORDER BY a.month DESC LIMIT 24"
    const growth=await query(monthly)
    if(growth.length>=3 && growth[0].mom_pct!=null) findings.push({id:'growth',title:'The latest calendar month changed by '+fmt(Number(growth[0].mom_pct))+'% month over month',description:'Check whether each period covers the same amount of time before comparing it.',method:'Compares sums against the previous calendar month and the same month one year earlier. Missing comparisons and zero denominators are blank.',rows:growth,sql:monthly,chart:'table',confidence:'Descriptive',label:'period',metric:'mom_pct'})
    const season="WITH daily AS (SELECT "+date+" AS day, sum("+measure+") AS total FROM dataset WHERE "+date+" IS NOT NULL AND isfinite("+measure+") GROUP BY 1) SELECT dayname(day) AS weekday, round(avg(total),2) AS value,count(*) AS days FROM daily GROUP BY 1 HAVING count(*)>=5 ORDER BY value DESC"
    const weekdays=await query(season)
    if(weekdays.length===7) findings.push({id:'seasonality',title:String(weekdays[0].weekday)+' has the highest typical daily total at '+fmt(Number(weekdays[0].value)),description:'Check the weekly pattern across separate date ranges before relying on it.',method:'Computes the mean observed daily total by weekday. Requires at least five observed days per weekday.',rows:weekdays,sql:season,chart:'bar',confidence:'Exploratory',label:'weekday',metric:'value'})
  }
  const customer=pick(/^(customer|user|member)[_ ]?id$/)
  const order=pick(/^(order|basket|transaction)[_ ]?id$/)
  const product=pick(/^(product|item|sku)$/)
  const money=pick(/^(revenue|amount|sales|order_total)$/)
  const stage=pick(/^(stage|step|event_name)$/)
  const stageOrder=pick(/^(stage|step)[_ ]?(order|number|index)$/)
  if(customer&&time){
    const customerId=ident(customer.name), date=dateExpr(time.name)
    const activity="SELECT DISTINCT "+customerId+" AS customer, date_trunc('month', "+date+") AS month FROM dataset WHERE "+customerId+" IS NOT NULL AND "+date+" IS NOT NULL"
    const cohort='WITH activity AS ('+activity+'), cohorts AS (SELECT customer,min(month) AS cohort FROM activity GROUP BY 1), totals AS (SELECT cohort,count(*) AS cohort_size FROM cohorts GROUP BY 1), kept AS (SELECT cohort,count(*) AS retained FROM cohorts JOIN activity USING(customer) WHERE activity.month=cohort+INTERVAL 1 MONTH GROUP BY 1) SELECT strftime(totals.cohort,\'%Y-%m\') AS cohort, cohort_size, coalesce(retained,0) AS retained, round(100.0*coalesce(retained,0)/cohort_size,1) AS retention FROM totals LEFT JOIN kept USING(cohort) WHERE totals.cohort < (SELECT max(month) FROM activity) ORDER BY totals.cohort DESC LIMIT 12'
    const rows=await query(cohort)
    if(rows.length) findings.push({id:'retention',title:fmt(Number(rows[0].retention))+'% of the '+rows[0].cohort+' cohort returned the next month',description:'Use the cohort size to judge how stable this percentage may be.',method:'First observed activity month defines membership. Retention is observed activity in the immediately following month; the newest incomplete cohort is excluded.',rows,sql:cohort,chart:'bar',confidence:Number(rows[0].cohort_size)>=30?'Descriptive':'Small sample',label:'cohort',metric:'retention',format:'percent'})
    if(money&&order){
      const orderId=ident(order.name)
      const rfm='WITH scored AS (SELECT '+customerId+' AS customer, date_diff(\'day\', max('+date+'),max(max('+date+')) OVER ()) AS days_since_last, count(DISTINCT '+orderId+') AS orders, round(sum('+numberExpr(money.name)+'),2) AS spend FROM dataset WHERE '+customerId+' IS NOT NULL AND '+date+' IS NOT NULL GROUP BY 1) SELECT * FROM scored WHERE spend IS NOT NULL ORDER BY spend DESC,customer LIMIT 10'
      const customers=await query(rfm)
      if(customers.length) findings.push({id:'rfm',title:'The highest-spending customer recorded '+fmt(Number(customers[0].orders))+' orders',description:'Use recent activity, order frequency, and spending together to review customer groups.',method:'Recency is measured relative to the latest observed date. Frequency counts distinct orders. Monetary value sums the amount column over customer rows.',rows:customers,sql:rfm,chart:'table',confidence:'Descriptive',label:'customer',metric:'spend'})
    }
  }
  if(order&&product){
    const o=ident(order.name), p=ident(product.name)
    const orderCheck=await query('SELECT count(*) AS baskets FROM (SELECT '+o+' FROM dataset WHERE '+o+' IS NOT NULL AND '+p+' IS NOT NULL GROUP BY 1 HAVING count(DISTINCT '+p+') BETWEEN 2 AND 50)')
    if(Number(orderCheck[0].baskets)>=5){
      const sql='WITH valid AS (SELECT '+o+' AS basket FROM dataset WHERE '+o+' IS NOT NULL AND '+p+' IS NOT NULL GROUP BY 1 HAVING count(DISTINCT '+p+') BETWEEN 2 AND 50), items AS (SELECT DISTINCT '+o+' AS basket, '+p+' AS item FROM dataset JOIN valid ON '+o+'=valid.basket WHERE '+p+' IS NOT NULL) SELECT a.item AS item_a,b.item AS item_b,count(*) AS baskets FROM items a JOIN items b ON a.basket=b.basket AND a.item<b.item GROUP BY 1,2 HAVING count(*)>=3 ORDER BY baskets DESC,item_a,item_b LIMIT 10'
      const rows=await query(sql)
      if(rows.length) findings.push({id:'basket',title:String(rows[0].item_a)+' and '+rows[0].item_b+' appeared together in '+fmt(Number(rows[0].baskets))+' baskets',description:'Frequent pairs are candidates for merchandising or a follow-up lift calculation.',method:'Counts distinct baskets containing each pair. Includes baskets with 2–50 different products and pairs seen at least three times.',rows,sql,chart:'table',confidence:'Descriptive',label:'item_a',metric:'baskets'})
    }
  }
  if(stage&&customer){
    const event=ident(stage.name), person=ident(customer.name)
    const ordered=time&&stageOrder?.kind==='Number'
    const sql=ordered
      ? 'WITH RECURSIVE records AS (SELECT '+person+' AS person, '+event+' AS stage, '+numberExpr(stageOrder.name)+' AS sequence, '+dateExpr(time.name)+' AS day FROM dataset), valid AS (SELECT * FROM records WHERE person IS NOT NULL AND stage IS NOT NULL AND sequence IS NOT NULL AND day IS NOT NULL), stages AS (SELECT sequence,min(stage) AS stage,row_number() OVER (ORDER BY sequence) AS step FROM valid GROUP BY 1 HAVING count(DISTINCT stage)=1), path(person, step, reached) AS (SELECT person,stages.step,min(day) FROM valid JOIN stages USING(sequence) WHERE step=1 GROUP BY 1,2 UNION ALL SELECT previous.person,next_stage.step,min(valid.day) FROM path previous JOIN stages next_stage ON next_stage.step=previous.step+1 JOIN valid ON valid.person=previous.person AND valid.sequence=next_stage.sequence AND valid.day>=previous.reached GROUP BY 1,2) SELECT stages.stage,stages.step,count(path.person) AS people FROM stages LEFT JOIN path USING(step) GROUP BY 1,2 ORDER BY step LIMIT 20'
      : 'SELECT '+event+' AS stage, count(DISTINCT '+person+') AS people FROM dataset WHERE '+event+' IS NOT NULL GROUP BY 1 ORDER BY people DESC LIMIT 12'
    const rows=await query(sql)
    if(rows.length>=2) findings.push({
      id:'stage-counts',
      title:ordered?fmt(Number(rows.at(-1)?.people))+' people completed the first '+fmt(rows.length)+' ordered stages':fmt(Number(rows[0].people))+' people reached '+rows[0].stage,
      description:ordered?'Use each bar to see how far people progressed. Events on the same date can count together.':'Confirm stage order and event timing before interpreting conversion.',
      method:ordered?'Uses the numeric stage order and the earliest eligible date at each successive stage. A person must have reached every earlier stage. Stage numbers assigned to multiple names are omitted. Shows up to 20 stages.':'Counts distinct people per stage independently. Stage membership does not require a person to pass through earlier stages.',
      rows,sql,chart:'bar',confidence:'Descriptive',label:'stage',metric:'people',
    })
  }
  const text=pick(/feedback|comment|review_text|description/)
  if(text?.kind==='Text'){
    const key=ident(text.name)
    const sql="WITH words AS (SELECT unnest(regexp_extract_all(lower("+key+"), '[a-z]{4,}')) AS word FROM dataset WHERE "+key+" IS NOT NULL) SELECT word, count(*) AS mentions, CASE WHEN word IN ('great','helpful','easy','excellent','friendly','fair') THEN 'positive keyword' WHEN word IN ('slow','poor','broken','worst','difficult','late') THEN 'negative keyword' ELSE 'unlabelled' END AS tone FROM words WHERE word NOT IN ('that','this','have','with','from','were','very','they','there','about','would','which','when','been','their','what','your') GROUP BY 1 ORDER BY mentions DESC,word LIMIT 12"
    const rows=await query(sql)
    if(rows.length) findings.push({id:'themes',title:'“'+rows[0].word+'” appears '+fmt(Number(rows[0].mentions))+' times in '+label(text.name),description:'Review the source text to understand what people meant by frequent words.',method:'Tokenizes English words of four letters or more and removes common stop words. Fixed dictionary labels mark some words for review and cannot account for context or negation.',rows,sql,chart:'bar',confidence:'Exploratory',label:'word',metric:'mentions'})
  }
  const secondary=columns.find(c=>c.kind==='Number'&&c!==primary&&!/id$|noise/i.test(c.name)&&c.distinct>=5)
  if(primary && secondary && primary.distinct>=5){
    const x=numberExpr(primary.name), y=numberExpr(secondary.name)
    const ctes=[
      'source AS (SELECT '+x+' AS x, '+y+' AS y FROM dataset WHERE '+x+' IS NOT NULL AND '+y+' IS NOT NULL LIMIT 20000)',
      'stats AS (SELECT avg(x) AS mx, avg(y) AS my, stddev_samp(x) AS sx, stddev_samp(y) AS sy, count(*) AS n FROM source)',
      'points AS (SELECT row_number() OVER () AS id, (x-mx)/sx AS zx, (y-my)/sy AS zy,x,y FROM source CROSS JOIN stats WHERE n>=90 AND sx>0 AND sy>0)',
      'center0 AS (SELECT 1 AS cluster,quantile_cont(zx,.2) AS cx,quantile_cont(zy,.2) AS cy FROM points UNION ALL SELECT 2,median(zx),median(zy) FROM points UNION ALL SELECT 3,quantile_cont(zx,.8),quantile_cont(zy,.8) FROM points)',
    ]
    for(let i=0;i<5;i++){
      ctes.push('assign'+i+' AS (SELECT points.*,cluster FROM points CROSS JOIN center'+i+' QUALIFY row_number() OVER (PARTITION BY id ORDER BY pow(zx-cx,2)+pow(zy-cy,2),cluster)=1)')
      if(i<4) ctes.push('center'+(i+1)+' AS (SELECT cluster,avg(zx) AS cx,avg(zy) AS cy FROM assign'+i+' GROUP BY 1)')
    }
    const sql='WITH '+ctes.join(', ')+' SELECT cluster, count(*) AS records, round(avg(x),2) AS first_mean, round(avg(y),2) AS second_mean FROM assign4 GROUP BY 1 ORDER BY records DESC, cluster'
    const rows=await query(sql)
    if(rows.length===3) findings.push({id:'clusters',title:'The largest of three exploratory groups contains '+fmt(Number(rows[0].records))+' records',description:'Compare the group averages to see whether these segments are meaningful.',method:'Standardizes '+label(primary.name)+' and '+label(secondary.name)+' and runs five nearest-centroid assignment passes with deterministic quantile seeds. Uses the first 20,000 valid pairs and requires 90. Choosing three groups is an assumption.',sql,rows,chart:'table',confidence:'Exploratory',label:'cluster',metric:'records'})
  }
  return findings
}
