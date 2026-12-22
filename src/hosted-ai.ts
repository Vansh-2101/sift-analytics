import type { Profile } from './model'

export async function hostedInsightReview(profile:Profile,signal?:AbortSignal):Promise<string>{
  const safe=(text:string)=>text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').replace(/\b\d{10,}\b/g,'[identifier]')
  const body={rows:profile.rows,sampled:profile.sampled,columns:profile.columns.slice(0,45).map(c=>({name:safe(c.name),kind:c.kind,missing:c.missing})),findings:profile.findings.slice(0,7).map(f=>({title:safe(f.annotation?f.title.replaceAll(f.annotation,'[category]'):f.title),chart:f.chart,method:safe(f.method)}))}
  const response=await fetch('/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  const result=await response.json().catch(()=>({error:'AI review unavailable'}))
  if(!response.ok)throw new Error(result.error??'AI review unavailable')
  return String(result.text??'')
}
