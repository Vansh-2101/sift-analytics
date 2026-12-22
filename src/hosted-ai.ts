import type { Profile } from './model'

export type InsightPlan={summary:string;priorities:{id:string;why:string}[];warnings:string[];followUps:string[];roles:{name:string;role:string}[]}
export async function hostedInsightReview(profile:Profile,signal?:AbortSignal):Promise<InsightPlan>{
  const safe=(text:string)=>text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').replace(/\b\d{10,}\b/g,'[identifier]')
  const body={rows:profile.rows,sampled:profile.sampled,columns:profile.columns.slice(0,45).map(c=>({name:safe(c.name),kind:c.kind,missing:c.missing})),findings:profile.findings.slice(0,12).map(f=>({id:f.id,title:safe(f.annotation?f.title.replaceAll(f.annotation,'[category]'):f.title),chart:f.chart,method:safe(f.method)}))}
  const response=await fetch('/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  const result=await response.json().catch(()=>({error:'AI review unavailable'}))
  if(!response.ok)throw new Error(result.error??'AI review unavailable')
  const plan=result.plan as Partial<InsightPlan>|undefined
  if(!plan||!Array.isArray(plan.priorities))throw new Error('AI returned an invalid analysis plan')
  const ids=new Set(profile.findings.map(f=>f.id))
  return {
    summary:String(plan.summary??'').slice(0,400),
    priorities:plan.priorities.filter(p=>p&&ids.has(p.id)).slice(0,5).map(p=>({id:p.id,why:String(p.why??'').slice(0,180)})),
    warnings:Array.isArray(plan.warnings)?plan.warnings.slice(0,3).map(x=>String(x).slice(0,180)):[],
    followUps:Array.isArray(plan.followUps)?plan.followUps.slice(0,3).map(x=>String(x).slice(0,140)):[],
    roles:Array.isArray(plan.roles)?plan.roles.slice(0,12).map(x=>({name:String(x.name??'').slice(0,70),role:String(x.role??'').slice(0,30)})):[],
  }
}
