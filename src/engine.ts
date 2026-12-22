import type { Progress, Request } from './model'
let worker:Worker|undefined
let next=0
const pending=new Map<number,{resolve:(value:unknown)=>void;reject:(error:Error)=>void;progress?:(state:Progress)=>void}>()
export function run<T>(request:Request,progress?:(state:Progress)=>void):Promise<T>{
  if(!worker){
    worker=new Worker(new URL('./engine.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      const item=pending.get(data.id)
      if(data.progress){item?.progress?.(data.progress);return}
      pending.delete(data.id)
      if(data.error) item?.reject(new Error(data.error))
      else item?.resolve(data.data)
    }
    worker.onerror=()=>{
      pending.forEach(p=>p.reject(new Error('The local engine ran out of resources or couldn’t start. Reload Sift and try a smaller file.')))
      pending.clear()
      worker?.terminate()
      worker=undefined
    }
  }
  return new Promise((resolve,reject)=>{
    const id=++next
    pending.set(id,{resolve:resolve as (v:unknown)=>void,reject,progress})
    worker!.postMessage({id,request})
  })
}
