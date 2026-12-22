import type { Profile } from './model'

let worker:Worker|undefined
let sequence=0
export function localInsightReview(profile:Profile):Promise<string>{
  worker??=new Worker(new URL('./local-ai.worker.ts',import.meta.url),{type:'module'})
  const id=++sequence
  const payload=JSON.stringify({rows:profile.rows,sampled:profile.sampled,columns:profile.columns.slice(0,35).map(c=>({name:c.name,kind:c.kind,missing:c.missing})),findings:profile.findings.slice(0,7).map(f=>({title:f.title,chart:f.chart,method:f.method}))})
  return new Promise((resolve,reject)=>{
    const onMessage=(event:MessageEvent<{id:number;text?:string;error?:string}>)=>{
      if(event.data.id!==id)return
      worker?.removeEventListener('message',onMessage)
      if(event.data.error)reject(new Error(event.data.error))
      else resolve(event.data.text||'No review was generated.')
    }
    worker!.addEventListener('message',onMessage)
    worker!.postMessage({id,payload})
  })
}
