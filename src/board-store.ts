import type { Pin } from './exports'

let database:Promise<IDBDatabase>|undefined
function openBoard(){
  return database??=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('sift-board',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('workspace')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}
export async function readBoard():Promise<Pin[]>{
  const db=await openBoard()
  return new Promise((resolve,reject)=>{
    const request=db.transaction('workspace').objectStore('workspace').get('pins')
    request.onsuccess=()=>resolve(request.result??[])
    request.onerror=()=>reject(request.error)
  })
}
export async function saveBoard(pins:Pin[]):Promise<void>{
  const db=await openBoard()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readwrite')
    tx.objectStore('workspace').put(pins,'pins')
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    tx.onerror=()=>reject(tx.error)
  })
}
