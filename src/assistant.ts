import { type Finding, type Profile, type Row, numberExpr, ident, currency, display, fmt, label, moneyColumn, value } from './model'
import { run } from './engine'
import { nextChecks } from './executive'
import { normalizeWords, namedColumn, operations, parseQuestion, resolveQuestion, type Question, type Measure } from './question-plan'
import { propose, type AssistantAction } from './assistant-actions'
import { changePlan } from './change-answer'

export type Answer = {
  text:string; method?:string; sql?:string; rows?:Row[]; chart?:Finding;
  intent?:Question; action?:AssistantAction;
}
export type AnswerContext={previous?:Question;canPin?:boolean}

export const glossary:Record<string,string>={
  correlation:'Correlation measures how closely two numeric values move together. It ranges from −1 to +1.',
  'p-value':'A p-value asks how unusual results at least as extreme as yours would be if the null hypothesis and test assumptions held.',
  median:'The median is the middle value when observations are ordered from smallest to largest.',
  outlier:'An outlier is a value unusually far from the middle of a set of observations.',
  forecast:'A forecast extends an observed pattern to estimate future values. Its quality depends on how stable the pattern is.',
  null:'A null is a missing value.',
}
const query=(sql:string)=>run<Row[]>({type:'query',sql})

export function suggestions(p?:Profile,f?:Finding){
  if(!p) return ['How do I get started?','What is a median?','How is my data kept private?']
  const numeric=p.columns.find(c=>c.kind==='Number'&&/revenue|salary|satisfaction|visits|debit|score/i.test(c.name))
    ?? p.columns.find(c=>c.kind==='Number'&&!/_id$/.test(c.name))
  const group=p.columns.find(c=>c.kind==='Text'&&c.distinct>=2&&c.distinct<=40&&!/_id$/.test(c.name))
  const groupQuestion=numeric&&group?(p.family==='Sales'?'Total ':'Average ')+label(numeric.name)+' by '+label(group.name):''
  const trend=p.findings.find(x=>x.id==='trend')
  const selected=f?['Explain this chart','What should I check next?']:[]
  const metrics=p.kpis.filter(k=>k.id==='leader'||k.id==='growth').map(k=>k.question)
  const basics=p.kpis.filter(k=>k.format!=='text').map(k=>k.question)
  return Array.from(new Set([...selected,p.duplicates?'Remove duplicates':'',groupQuestion,...metrics,trend?'What is the latest trend?':'',...basics,'Which columns have missing values?'].filter(Boolean))).slice(0,5)
}

export function relatedQuestions(p:Profile|undefined,result:Answer){
  if(result.action)return []
  if(!p)return ['What can I ask Sift?']
  const used=new Set([...p.filters.map(f=>f.column),...(result.intent?.conditions.map(c=>c.field)??[]),result.intent?.group])
  const group=result.intent&&!result.intent.compare?p.columns.find(c=>c.kind==='Text'&&c.distinct>1&&c.distinct<=30&&!used.has(c.name)&&!/id$/i.test(c.name)):undefined
  return [group?'Now by '+label(group.name):'',result.chart?'Explain this chart':'',result.rows?.length||result.chart?'Pin this':'',p.duplicates?'Remove duplicates':'', 'Which columns have missing values?'].filter(Boolean).slice(0,3)
}

async function calculated(sql:string,method:string, render:(rows:Row[])=>string):Promise<Answer>{
  const rows=await query(sql)
  return {text:render(rows),method,sql,rows}
}
function chartAnswer(chart:Finding):Answer{
  return {text:chart.title+'. '+chart.description,method:chart.method,sql:chart.sql,rows:chart.rows,chart}
}
function formatted(value:Row[string]|undefined,money=false){
  return money&&typeof value==='number'?currency(value):display(value)
}
async function planned(question:Question,p:Profile):Promise<Answer>{
  const plan=await resolveQuestion(question,p,query)
  const {sql,method,group,date,intent}=plan
  const rows=await query(sql)
  const money=!!question.metric&&question.operation!=='count'&&question.operation!=='distinct'&&moneyColumn(question.metric)
  const name=question.metric?label(question.metric):'rows'
  const operation=operations[question.operation].toLowerCase()
  if(!rows.length||rows.every(row=>row.value==null))return {text:'There are no usable values for this calculation in the current scope. Try clearing a filter or choosing another measure.',rows,sql,method,intent}
  if(!group&&!date)return {text:'The '+operation+' for '+name+' is '+formatted(rows[0].value,money)+'.',rows,sql,method,intent}
  const first=rows[0],last=rows.at(-1)!
  const title=operations[question.operation]+' '+name+' by '+(date?question.time:label(group!))
  const text=date?'The latest '+question.time+', '+last.category+', has '+formatted(last.value,money)+' in '+operation+' '+name+'.'
    :question.compare?rows.map(r=>String(r.category)+' has '+formatted(r.value,money)+'.').join(' ')
    :String(first.category)+' has the '+(question.direction==='ASC'?'lowest':'highest')+' '+operation+' '+name+', at '+formatted(first.value,money)+'.'+(question.limit?' Showing '+fmt(rows.length,0)+' groups.':'')
  const marks=date&&question.time!=='year'?{kind:'period' as const,column:date.name}:group&&!date?{kind:'category' as const,column:group}:undefined
  const chart:Finding|undefined=rows.length>1?{id:'answer-chart',title,description:'These values were calculated from the current workspace scope and any filters in the question.',sql,method,rows,chart:date?'line':'bar',confidence:'Query result',label:'category',metric:'value',marks,format:money?'money':undefined}:undefined
  return {text,sql,method,rows,chart,intent}
}

async function explainChange(prompt:string,p:Profile,f?:Finding):Promise<Answer>{
  const plan=await changePlan(prompt,p,f,query)
  const {sql,method,measure,latest,aggregate,group}=plan
  const rows=await query(sql)
  const first=rows[0]
  if(!first||first.prior_total==null||first.latest_total==null)return {text:'There is no usable comparison with the immediately preceding period. Clear date filters or choose another date with prior data.',sql,method,rows}
  const money=moneyColumn(measure.name)
  const delta=Number(first.total_change)
  const leading=first.category==null?'Unassigned records':String(first.category)
  const movement=delta>0?'rose by '+formatted(delta,money):delta<0?'fell by '+formatted(Math.abs(delta),money):'stayed unchanged'
  const text=label(measure.name)+' '+movement+' in '+latest+'.'+(group&&first.change!=null&&Number(first.change)!==0?' '+leading+' had the largest absolute '+(aggregate==='sum'?'contribution':'group change')+' shown ('+formatted(first.change,money)+').':'')+' This compares observed values and cannot establish why the change happened.'
  const chart:Finding|undefined=group&&rows.some(r=>r.change!=null)?{id:'change-contributions',title:(aggregate==='sum'?'Change contributions':'Changes in group averages')+' by '+label(group.name),description:'Change versus the immediately preceding calendar period.',sql,method,rows:rows.map(r=>({...r,category:r.category??'Unassigned'})),chart:'bar',label:'category',metric:'change',format:money?'money':undefined,confidence:'Descriptive'}:undefined
  return {text,sql,method,rows,chart}
}

export async function answer(prompt:string,p?:Profile,f?:Finding,context:AnswerContext={}):Promise<Answer>{
  const q=normalizeWords(prompt)
  const matches=(regex:RegExp)=>regex.test(q)
  try{
    const action=await propose(prompt,p,query,!!(context.canPin||f))
    if(action)return action
    if(matches(/privac|private|leave my|upload to/))return {text:'Sift reads your spreadsheet and runs DuckDB queries in this browser. The optional AI button sends summary metadata only when you request it.'}
    if(matches(/get started|how.*upload|what can i ask/))return {text:'Open a CSV, Excel file, or sample. Ask “total revenue by region”, “top 3 products by revenue”, or “filter to Delhi”. You can follow a calculation with “now by product”, and say “pin this” to save it.'}
    const column=p?namedColumn(prompt,p.columns):undefined
    const example=column?.kind==='Number'?column:p?.columns.find(c=>c.kind==='Number'&&!/_id$/.test(c.name))
    const concept=Object.keys(glossary).find(k=>q.includes(normalizeWords(k))&&/^(what (is|are|does)|define|explain)\b/.test(q))
    if(example&&matches(/\bmedian\b.*\bmean\b|\bmean\b.*\bmedian\b/)){
      const n=numberExpr(example.name)
      return calculated('SELECT median('+n+') AS median,avg('+n+') AS mean FROM dataset','Uses valid numeric values from '+label(example.name)+'.',r=>'In '+label(example.name)+', the median is '+display(r[0].median)+' and the mean is '+display(r[0].mean)+'. The median is the middle value. The mean divides the total by the number of values.')
    }
    if(concept&&(!column||concept!=='median')){
      if(concept==='median'&&example)return calculated('SELECT median('+numberExpr(example.name)+') AS middle FROM dataset','Median across valid numbers.',r=>glossary[concept]+' In this file, the median '+label(example.name)+' is '+display(r[0].middle)+'.')
      if(concept==='correlation'&&p){
        const relationship=p.findings.find(x=>x.id==='relationship')
        if(relationship)return {...chartAnswer(relationship),text:glossary[concept]+' For example, '+relationship.title+'. This is an association.'}
        const pair=p.columns.filter(c=>c.kind==='Number'&&!/(^id$|_id$)/i.test(c.name)).slice(0,2)
        if(pair.length===2){
          const [a,b]=pair.map(c=>numberExpr(c.name))
          return calculated('SELECT corr('+a+', '+b+') AS correlation,regr_count('+a+', '+b+') AS pairs FROM dataset','Pearson correlation over valid paired values. This example does not claim significance.',r=>glossary[concept]+' In this file, the correlation of '+label(pair[0].name)+' and '+label(pair[1].name)+' is '+display(r[0].correlation)+' across '+display(r[0].pairs)+' usable pairs.')
        }
      }
      if(concept==='p-value'&&p){
        const comparison=p.findings.find(x=>x.id==='comparison')
        if(comparison)return {...chartAnswer(comparison),text:glossary[concept]+' In this file, a test could compare the groups in the table. The displayed difference alone does not supply a p-value.'}
      }
      if(concept==='outlier'&&example){
        const n=numberExpr(example.name)
        const sql='WITH vals AS (SELECT '+n+' AS v FROM dataset), bounds AS (SELECT quantile_cont(v,.25) AS q1,quantile_cont(v,.75) AS q3 FROM vals) SELECT count(*) AS flagged FROM vals CROSS JOIN bounds WHERE v<q1-1.5*(q3-q1) OR v>q3+1.5*(q3-q1)'
        return calculated(sql,'Counts values outside the standard 1.5× interquartile-range fences.',r=>glossary[concept]+' In '+label(example.name)+', this rule flagged '+display(r[0].flagged)+' values.')
      }
      return {text:glossary[concept]}
    }
    if(!p)return {text:'Open a spreadsheet or a sample so I can calculate an answer. I can also explain terms such as median or p-value.'}
    if(matches(/^what should i check next/)){
      const finding=f??p.findings[0]
      if(finding)return {...chartAnswer(finding),text:nextChecks[finding.id]??'Review the source columns and compare the result with another subset.'}
    }
    const kpi=p.kpis.find(k=>normalizeWords(k.question)===q)
    if(kpi){
      const rows=await query(kpi.sql)
      const result=kpi.id==='growth'?rows.at(-1)?.value:kpi.id==='leader'?rows[0]?.group_name:rows[0]?.value
      const metric=namedColumn(kpi.title,p.columns.filter(c=>c.kind==='Number'))
      const aggregate=/^SELECT (sum|avg|median|min|max)\(/i.exec(kpi.sql)?.[1].toLowerCase() as Measure|undefined
      const intent=aggregate&&metric?{operation:aggregate,metric:metric.name,conditions:[]}:undefined
      return {text:kpi.title+' is '+formatted(result,kpi.format==='money')+(kpi.format==='percent'?'%.':'.'),sql:kpi.sql,method:kpi.method,rows,intent}
    }
    if(matches(/\bwhy did\b|\b(why|explain).*\b(drop|dip|change|rise|fall)\b/))return await explainChange(prompt,p,f)
    if(matches(/^(?:the )?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: \d{4})? (?:dip|drop|rise|change)$/))
      return await explainChange(q.startsWith('the ')?prompt:'the '+prompt,p,f)
    if(matches(/explain this|significant|^(this|that) chart$/)){
      if(f)return chartAnswer(f)
      return {text:'Select a chart or use Ask about this on an insight so I know which evidence you mean.'}
    }
    if(matches(/latest trend|forecast|what.*stand/)){
      const finding=p.findings.find(x=>x.id===(q.includes('forecast')?'forecast':q.includes('stand')?'anomaly':'trend'))
      if(finding)return chartAnswer(finding)
    }
    if(matches(/duplicat|repeated rows/))return calculated('SELECT count(*)-(SELECT count(*) FROM (SELECT DISTINCT * FROM dataset)) AS duplicates FROM dataset','Counts extra copies of identical full rows.',r=>'There are '+display(r[0].duplicates)+' exact duplicate rows.')
    if(matches(/missing|blank|empty cell/)){
      const cols=column?[column]:p.columns
      const sql=cols.map(c=>"SELECT "+value(c.name)+" AS field, count(*) FILTER (WHERE nullif(trim("+ident(c.name)+"), '') IS NULL) AS missing FROM dataset").join(' UNION ALL ')+' ORDER BY missing DESC,field'
      return calculated(sql,'Counts blank strings and NULL values.',r=>Number(r[0]?.missing)===0?'No missing values were found in '+(column?label(column.name):'these columns')+'.':label(String(r[0].field))+' has '+display(r[0].missing)+' missing values'+(column?'.':', the most of any column.'))
    }
    if(matches(/how many columns|column count/))return calculated("SELECT count(*) AS columns FROM information_schema.columns WHERE table_name='dataset'",'Counts fields in the DuckDB schema.',r=>'There are '+display(r[0].columns)+' columns.')
    const plan=parseQuestion(prompt,p,context.previous)
    if(plan)return 'clarify' in plan?{text:plan.clarify}:await planned(plan.question,p)
    if(column&&matches(/mean|type|explain|what is/))return {text:label(column.name)+' was inferred as '+column.kind.toLowerCase()+'. Check the original source for the business definition, or ask for a summary of its values.'}
    return {text:'I couldn’t turn that into a reliable calculation. Try “average '+label(example?.name??'column name')+'”, or name a measure, grouping field, and exact filter.'}
  }catch(e){return {text:(e as Error).message}}
}

export async function streamAnswer(text:string,receive:(partial:string)=>void,signal:AbortSignal){
  const pieces=text.match(/\S+\s*/g)??[]
  let shown=''
  for(let i=0;i<pieces.length;i+=2){
    if(signal.aborted)return
    shown+=pieces.slice(i,i+2).join('')
    receive(shown)
    if(i+2<pieces.length)await new Promise(resolve=>setTimeout(resolve,32))
  }
}

export async function aiExplanation(key:string, profile?:Profile, finding?:Finding, signal?:AbortSignal, evidence?:Answer):Promise<string>{
  const metadata=evidence?.intent&&evidence.rows?{
    operation:evidence.intent.operation,
    grouped:!!evidence.intent.group,
    cadence:evidence.intent.time??null,
    resultCount:evidence.rows.length,
    orderedComparison:!!evidence.intent.compare,
  }:undefined
  const payload={
    task:metadata?'Explain in at most 45 words what this aggregate analysis can and cannot establish. The result metadata contains no observation values. Do not invent findings, numbers, digits, trends, or column names.'
      :'Suggest one next analytical check in 45 words or fewer. Use the supplied types and counts as context. Keep the suggestion qualitative, without digits, causal claims, or invented column names.',
    dataset:profile?{rows:profile.rows,sampled:profile.sampled,columns:profile.columns.slice(0,40).map(({kind,missing,distinct})=>({kind,missing,distinct}))}:null,
    activeView:finding?.chart??null,
    result:metadata,
  }
  const timeout=AbortSignal.timeout(15000)
  const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',signal:signal?AbortSignal.any([signal,timeout]):timeout,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4o-mini',messages:[{role:'user',content:JSON.stringify(payload)}],max_tokens:125})})
  if(!response.ok) throw new Error('AI could not respond. Check the API key, account, and connection.')
  const data=await response.json()
  const result=data.choices?.[0]?.message?.content
  if(typeof result!=='string'||!result.trim()) throw new Error('AI returned an empty response.')
  if(/\d/.test(result)) throw new Error('AI returned a numeric claim. Ask the local assistant for a calculated result.')
  return result
}

export async function aiInsightReview(key:string, profile:Profile, signal?:AbortSignal):Promise<string>{
  const findings=profile.findings.slice(0,8).map(f=>({id:f.id,title:f.title,chart:f.chart,method:f.method,records:f.rows.length}))
  const payload={
    task:'Review these locally calculated findings as a data analyst. In 80 words or fewer, identify the most decision-useful chart, explain one important caveat, and suggest one follow-up question. Only cite titles and numbers supplied here. Never invent a result or causal explanation. If the field meanings are ambiguous, say so.',
    dataset:{rows:profile.rows,sampled:profile.sampled,sheet:profile.sheet,columns:profile.columns.map(c=>({name:c.name,kind:c.kind,missing:c.missing})),findings},
  }
  const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4o-mini',messages:[{role:'user',content:JSON.stringify(payload)}],max_tokens:180})})
  if(!response.ok)throw new Error('AI review failed. Check your key and connection.')
  const data=await response.json()
  const result=data.choices?.[0]?.message?.content
  if(typeof result!=='string'||!result.trim())throw new Error('AI returned an empty review.')
  return result.trim()
}
