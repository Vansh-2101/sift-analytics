import type { Profile } from './model'

export async function hostedInsightReview(profile:Profile,signal?:AbortSignal):Promise<string>{
  const body={rows:profile.rows,sampled:profile.sampled,columns:profile.columns.slice(0,45).map(c=>({name:c.name,kind:c.kind,missing:c.missing})),findings:profile.findings.slice(0,7).map(f=>({title:f.title,chart:f.chart,method:f.method}))}
  const response=await fetch('/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  const result=await response.json().catch(()=>({error:'AI review unavailable'}))
  if(!response.ok)throw new Error(result.error??'AI review unavailable')
  return String(result.text??'')
}
