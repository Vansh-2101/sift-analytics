import { dateExpr, ident, label, numberExpr, value, type Finding, type Profile } from './model'
import { namedColumn, resolveFilter, type Query } from './question-plan'

export async function changePlan(prompt:string,profile:Profile,selected:Finding|undefined,query:Query){
  if(/\bwhere\b|\b(?:in|during)\b.*\b(?:in|during)\b/i.test(prompt))
    throw new Error('Apply the workspace filter first, then ask about the period change.')
  const trend=selected?.marks?.kind==='period'?selected:profile.findings.find(f=>f.id==='trend')
  const dates=profile.columns.filter(c=>c.kind==='Date')
  const date=dates.find(c=>trend?.marks?.column===c.name)??dates[0]
  const numbers=profile.columns.filter(c=>c.kind==='Number')
  const inferred=/\b(this|it|dip|drop|chart)\b/i.test(prompt)?namedColumn(trend?.title??'',numbers):undefined
  const measure=namedColumn(prompt,numbers)??inferred
  if(!date||!measure)throw new Error('To compare periods, I need a date field and a numeric measure such as revenue or visits.')
  const mentioned=/(?:\b(?:in|during|for)\s+|\bthe\s+)(\d{4}-\d\d(?:-\d\d)?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: \d{4})?)(?=\b|$)/i.exec(prompt)
  const period=mentioned?await resolveFilter({field:date.name,literal:mentioned[1]},profile,query):undefined
  const latest=period?.mode==='period'?period.value:String(trend?.rows.at(-1)?.[trend.label]??'')
  if(!/^\d{4}-\d\d(?:-\d\d)?$/.test(latest))throw new Error('Name a specific period, such as “Why did revenue change in March 2025?”')
  const calendar=latest.length===7?'month':'day'
  const stamp=calendar==='month'?latest+'-01':latest
  const key=dateExpr(date.name)
  const explicitGroup=/\bby\s+([^?.!]+)$/i.exec(prompt)?.[1]
  const group=explicitGroup?namedColumn(explicitGroup,profile.columns,true)
    :profile.columns.find(c=>c.kind==='Text'&&c.distinct>=2&&c.distinct<=30&&!/(^id$|_id$|comment|feedback)/i.test(c.name))
  if(explicitGroup&&!group)throw new Error('Name an existing category column to break down this change.')
  const segment=group?'nullif(trim('+ident(group.name)+"), '')":"'All records'"
  const amount=numberExpr(measure.name)
  const aggregate=/average/i.test(prompt)||/^Average\b/.test(trend?.title??'')?'avg':'sum'
  const current="CAST("+value(stamp)+" AS DATE)"
  const prior=current+' - INTERVAL 1 '+calendar.toUpperCase()
  const bucket="date_trunc('"+calendar+"', "+key+")"
  const select='WITH compared AS (SELECT '+segment+' AS category,'+bucket+' AS period,'+amount+' AS amount FROM dataset WHERE '+bucket+' IN ('+current+', '+prior+') AND '+amount+' IS NOT NULL), groups AS (SELECT category,count(*) FILTER (WHERE period='+prior+') AS before_rows,count(*) FILTER (WHERE period='+current+') AS after_rows,'+aggregate+'(amount) FILTER (WHERE period='+prior+') AS before_value,'+aggregate+'(amount) FILTER (WHERE period='+current+') AS after_value FROM compared GROUP BY 1), totals AS (SELECT '+aggregate+'(amount) FILTER (WHERE period='+prior+') AS prior_total,'+aggregate+'(amount) FILTER (WHERE period='+current+') AS latest_total FROM compared) '
  const change=aggregate==='avg'?'after_value-before_value':'coalesce(after_value,0)-coalesce(before_value,0)'
  const sql=select+'SELECT category,before_value,after_value,'+change+' AS change,before_rows,after_rows,prior_total,latest_total, latest_total-prior_total AS total_change FROM groups CROSS JOIN totals ORDER BY abs(change) DESC NULLS LAST, category LIMIT 12'
  const method='Compares '+latest+' with the immediately preceding calendar '+calendar+'. '+(aggregate==='sum'?'Shows each group’s contribution to the change in summed ':'Compares group averages separately from the overall average of ')+label(measure.name)+'. A missing group can reflect incomplete coverage. Observed differences cannot establish cause.'
  return {sql,method,measure,latest,group,aggregate}
}
