import type { Finding, Row } from './model'
export type Pin = {id:string; title:string; text:string; finding?:Finding; sql?:string; rows?:Row[]}
export function download(name:string, content:BlobPart, type:string){
  const href=URL.createObjectURL(new Blob([content],{type}))
  const a=document.createElement('a');a.download=name;a.href=href;a.click()
  setTimeout(()=>URL.revokeObjectURL(href),2000)
}
const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const rowsOf=(p:Pin)=>p.finding?.rows??p.rows??[]
const sqlOf=(p:Pin)=>p.finding?.sql??p.sql??''
function table(rows:Row[]){
  const keys=Object.keys(rows[0]??{})
  return keys.length?'<table><thead><tr>'+keys.map(k=>'<th>'+escape(k)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+keys.map(k=>'<td>'+escape(row[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table>':''
}
export async function exportBoard(pins:Pin[],format:string,title='Sift board'){
  if(format==='sql'){download('sift.sql',pins.map(sqlOf).filter(Boolean).join(';\n\n'),'text/plain');return}
  if(format==='python'){
    const queries=pins.map(sqlOf).filter(Boolean)
    download('sift_analysis.py','import duckdb\nimport pandas as pd\n\n# Name your source CSV dataset.csv in this directory.\ndataset = pd.read_csv("dataset.csv", dtype=str)\ncon = duckdb.connect()\ncon.register("dataset", dataset)\n\nqueries = '+JSON.stringify(queries,null,2)+'\nresults = [con.execute(sql).df() for sql in queries]\n','text/plain')
    return
  }
  if(format==='xlsx'){
    const {utils,writeFile}=await import('xlsx')
    const wb=utils.book_new()
    utils.book_append_sheet(wb,utils.json_to_sheet(pins.map(p=>({Title:p.title,Notes:p.text,SQL:sqlOf(p)}))), 'Summary')
    pins.forEach((p,i)=>{const rows=rowsOf(p);if(rows.length)utils.book_append_sheet(wb,utils.json_to_sheet(rows),'Result '+(i+1))})
    writeFile(wb,'sift.xlsx');return
  }
  if(format==='png'){
    const canvas=document.createElement('canvas');canvas.width=1260
    canvas.height=Math.max(420,150+pins.length*190)
    const ctx=canvas.getContext('2d');if(!ctx)return
    ctx.fillStyle='#f8f8fd';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#241d36';ctx.font='bold 45px sans-serif';ctx.fillText(title,64,82,1120)
    pins.forEach((p,i)=>{
      const y=125+i*190
      ctx.fillStyle='white';ctx.fillRect(64,y,1132,164)
      ctx.fillStyle='#241d36';ctx.font='bold 27px sans-serif';ctx.fillText(p.title,88,y+40,1075)
      ctx.font='20px sans-serif';ctx.fillText(p.text,88,y+78,1075)
      const f=p.finding
      if(f?.rows.length){
        const values=f.rows.slice(0,15).map(r=>Number(r[f.metric])||0)
        const high=Math.max(1,...values),low=Math.min(0,...values)
        const baseline=y+148+52*low/(high-low)
        ctx.fillStyle='#7250d5'
        values.forEach((v,j)=>{const h=52*v/(high-low);ctx.fillRect(88+j*45,Math.min(baseline,baseline-h),26,Math.abs(h))})
      }
    })
    canvas.toBlob(blob=>{if(blob)download('sift.png',blob,'image/png')});return
  }
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>'+escape(title)+'</title><style>body{max-width:900px;margin:3rem auto;padding:0 1rem;font:16px system-ui;color:#211a32}section{break-inside:avoid;padding:1rem 0;border-top:1px solid #ded9e8}pre{white-space:pre-wrap}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:5px;border-bottom:1px solid #ded9e8}</style><h1>'+escape(title)+'</h1>'+pins.map(p=>'<section><h2>'+escape(p.title)+'</h2><p>'+escape(p.text)+'</p>'+table(rowsOf(p))+(sqlOf(p)?'<details><summary>SQL</summary><pre>'+escape(sqlOf(p))+'</pre></details>':'')+'</section>').join('')+'</html>'
  if(format==='pdf'){
    const url=URL.createObjectURL(new Blob([html],{type:'text/html'}))
    const tab=window.open(url)
    if(!tab) throw new Error('Allow pop-ups to print this report.')
    tab.addEventListener('load',()=>{tab.focus();tab.print()},{once:true})
    setTimeout(()=>URL.revokeObjectURL(url),60000)
  }else download('sift.html',html,'text/html')
}
