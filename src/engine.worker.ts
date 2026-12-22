import * as duckdb from '@duckdb/duckdb-wasm'
import driver from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'
import wasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'
import type { WorkBook } from 'xlsx'
import { sampleNames, fixture } from './fixtures'
import { type Request, type Row, type Profile, type Column, type Family, type Cell, type Progress, type Kpi, ident, fmt, numberExpr, dateExpr, classify, infer } from './model'
import { plan } from './planner'
import { executive } from './executive'
import { clause } from './scope'
import { formulaSql } from './formula'

let db:duckdb.AsyncDuckDB
let connection:duckdb.AsyncDuckDBConnection
let workbook:WorkBook|undefined
let currentFile:File|undefined
let profile:Profile|undefined
let base:Profile|undefined
let undoCount=0
let requestId=0
const FILE_LIMIT=64*1024*1024
const ROW_LIMIT=200000
const COLUMN_LIMIT=240

async function init(){
  if(!connection){
    db=new duckdb.AsyncDuckDB(new duckdb.VoidLogger(),new Worker(driver))
    await db.instantiate(wasm)
    const local=await db.connect()
    try{
      await local.query("SET allowed_paths = ['input.csv']")
      await local.query('SET enable_external_access = false')
      await local.query('SET autoload_known_extensions = false')
      await local.query('SET autoinstall_known_extensions = false')
      await local.query('SET lock_configuration = true')
      connection=local
    }catch(e){
      await local.close()
      await db.terminate()
      throw e
    }
  }
}
function plain(value:unknown):Cell{
  if(value==null) return null
  if(typeof value==='bigint') return Number(value)
  if(typeof value==='number') return Number.isFinite(value)?value:null
  if(typeof value==='string'||typeof value==='boolean') return value
  if(value instanceof Date) return value.toISOString()
  return String(value)
}
async function query(sql:string):Promise<Row[]> {
  const table=await connection.query(sql)
  return table.toArray().map(row=>Object.fromEntries(table.schema.fields.map(field=>[field.name,plain(row[field.name])])))
}
function error(message:string):never {throw new Error('Sift: '+message)}
function progress(state:Progress){postMessage({id:requestId,progress:state})}
function colsQuery(cols:string[]) {return cols.map(ident).join(', ')}
const present=(name:string)=>'nullif(trim('+ident(name)+'), \'\')'
const total=(r:Row,k:string)=>Number(r[k]??0)
async function analyze(name:string,sampled:boolean,sheets:string[],sheet:string,start:number,override?:Family,schema?:Column[]){
  const profileStart=performance.now()
  progress({phase:'profile',title:'Checking column types'})
  const headers=(await query('DESCRIBE dataset')).map(r=>String(r.column_name))
  if(!headers.length) error('We couldn’t find any columns in this file.')
  const rows=Number((await query('SELECT count(*) AS n FROM dataset'))[0].n)
  const columns:Column[]=[]
  for(let offset=0;offset<headers.length;offset+=24){
    const group=headers.slice(offset,offset+24)
    const tests=group.flatMap((name,i)=>[
      'count('+present(name)+') AS filled'+i,
      'approx_count_distinct('+present(name)+') AS distinct'+i,
      'count('+numberExpr(name)+') FILTER (WHERE isfinite('+numberExpr(name)+')) AS nums'+i,
      'count('+dateExpr(name)+') AS dates'+i,
      "count(*) FILTER (WHERE lower(trim("+ident(name)+")) IN ('true','false','yes','no')) AS bools"+i,
    ])
    const result=(await query('SELECT '+tests.join(', ')+' FROM dataset'))[0]
    for(const [i,name] of group.entries()){
      const available=total(result,'filled'+i), n=total(result,'nums'+i), d=total(result,'dates'+i), b=total(result,'bools'+i)
      const kind=schema?.find(c=>c.name===name)?.kind??infer(available,n,d,b)
      columns.push({name,kind,missing:rows-available,distinct:total(result,'distinct'+i),mixed:kind==='Number'?available-n:kind==='Date'?available-d:0})
    }
  }
  const detection=classify(columns)
  const family=override??detection.family
  let partial=false
  progress({phase:'schema',title:family+' data detected',detail:fmt(columns.length,0)+' columns understood'})
  let kpis:Kpi[]=[]
  try {kpis=await executive(query,family,columns,rows)}
  catch(e){partial=true;console.warn('Executive overview could not finish',e)}
  progress({phase:'executive',title:'Key metrics calculated',kpis})
  for(const column of columns.filter(c=>c.kind==='Number')){
    const expr=numberExpr(column.name)
    const [r]=await query('WITH vals AS (SELECT '+expr+' AS v FROM dataset WHERE isfinite('+expr+')), stats AS (SELECT avg(v) AS mean, median(v) AS median, min(v) AS min, max(v) AS max, quantile_cont(v,.25) AS q1, quantile_cont(v,.75) AS q3 FROM vals) SELECT *, (SELECT count(*) FROM vals WHERE v < stats.q1-1.5*(stats.q3-stats.q1) OR v>stats.q3+1.5*(stats.q3-stats.q1)) AS outliers FROM stats')
    for(const key of ['mean','median','min','max','outliers'] as const) if(r[key]!=null) column[key]=Number(r[key])
    const semantic=column.name.toLowerCase().replace(/[_ -]+/g,' ')
    const check=/^(age|age years)$/.test(semantic)?'v<0 OR v>125':/^(quantity on hand|stock on hand|inventory count|visits|clicks|impressions)$/.test(semantic)?'v<0':''
    if(check){
      const [flags]=await query('SELECT count(*) AS n FROM (SELECT '+expr+' AS v FROM dataset) WHERE '+check)
      column.flags=total(flags,'n')
    }
  }
  const duplicates=total((await query('SELECT count(*) AS n FROM (SELECT DISTINCT * FROM dataset)'))[0],'n')
  const profileMs=Math.round(performance.now()-profileStart)
  const findings=await plan(query,columns,rows,rows-duplicates,()=>{partial=true},finding=>progress({phase:'finding',title:'First finding ready',detail:finding.title}))
  return {name,rows,columns,duplicates:rows-duplicates,family,confidence:override?100:detection.confidence,findings,kpis,sampled,sheets,sheet,ms:Math.round(performance.now()-start),parseMs:Math.round(profileStart-start),profileMs,partial,filters:[],totalRows:rows} satisfies Profile
}
async function ingest(csv:string|Uint8Array, sampled:boolean){
  if(typeof csv==='string') await db.registerFileText('input.csv',csv)
  else await db.registerFileBuffer('input.csv',csv)
  try {
    const reader="read_csv('input.csv', all_varchar=true, header=true, sample_size=20480, null_padding=true, ignore_errors="+sampled+")"
    let sql='SELECT * FROM '+reader
    if(sampled) sql+=' LIMIT '+ROW_LIMIT
    const headers=(await query('DESCRIBE '+sql)).map(r=>String(r.column_name))
    if(headers.length>COLUMN_LIMIT) error('This file has more than 240 columns. Keep the columns you need and try again.')
    await query('DROP VIEW IF EXISTS dataset')
    await query('CREATE OR REPLACE TABLE sift_source AS '+sql)
    await query('CREATE VIEW dataset AS SELECT * FROM sift_source')
  } finally {await db.dropFile('input.csv')}
}
async function resetHistory(){
  while(undoCount>0){await query('DROP TABLE IF EXISTS undo_'+undoCount);undoCount--}
}
async function load(req:Extract<Request,{type:'load'|'sample'}>){
  const start=performance.now()
  await init()
  let name=sampleNames.sales, sampled=false, sheets:string[]=[], sheet=''
  if(req.type==='sample') {
    name=sampleNames[req.sample]??sampleNames.sales
    await ingest(fixture(req.sample),false)
    workbook=undefined
    currentFile=undefined
  }else{
    const file=req.file
    name=file.name
    if(!file.size) error('This file is empty. Choose a spreadsheet with data.')
    if(/\.xlsx$/i.test(name)){
      if(file.size>24*1024*1024) error('This workbook exceeds 24 MB. Export the sheet as CSV to let Sift open a preview.')
      const {read,utils}=await import('xlsx')
      const book=workbook && currentFile?.name===file.name && req.sheet ? workbook : read(await file.arrayBuffer(),{type:'array',sheetRows:ROW_LIMIT+2})
      sheets=book.SheetNames
      sheet=req.sheet??sheets[0]
      if(!book.Sheets[sheet]?.['!ref']) error('This sheet is empty. Select a sheet with a header and data.')
      const ws=book.Sheets[sheet]
      const bounds=utils.decode_range(ws['!fullref']??ws['!ref']!)
      sampled=bounds.e.r-bounds.s.r>ROW_LIMIT
      if(bounds.e.c-bounds.s.c+1>COLUMN_LIMIT) error('This sheet has more than 240 columns.')
      const grid=utils.sheet_to_json<(string|number|null)[]>(ws,{header:1,defval:'',raw:false})
      const headerIndex=grid.slice(0,12).findIndex(row=>{
        const cells=row.map(value=>String(value??'').trim()).filter(Boolean)
        return cells.length>=3 && cells.some(value=>/^(sl\.?\s*no\.?|company name|recruitment team visited|reg\.?\s*no\.?)/i.test(value))
      })
      const csv=headerIndex>=0
        ? utils.sheet_to_csv(utils.aoa_to_sheet(grid.slice(headerIndex).filter((row,index)=>index===0||!row.some(value=>String(value).includes('#ERROR!')))),{dateNF:'yyyy-mm-dd',blankrows:false})
        : utils.sheet_to_csv(ws,{dateNF:'yyyy-mm-dd',blankrows:false})
      await ingest(csv,sampled)
      workbook=book
      currentFile=file
    }else if(/\.csv$/i.test(name)){
      sampled=file.size>FILE_LIMIT
      let bytes=new Uint8Array(await file.slice(0,sampled?FILE_LIMIT:file.size).arrayBuffer())
      if(sampled) bytes=bytes.subarray(0,bytes.lastIndexOf(10)+1)
      await ingest(bytes,sampled)
      workbook=undefined
      currentFile=file
    }else error('Choose a .csv or .xlsx file.')
  }
  await resetHistory()
  return profile=base=await analyze(name,sampled,sheets,sheet,start)
}
async function clean(req:Extract<Request,{type:'clean'}>){
  if(!profile) error('Open a dataset before cleaning.')
  if(profile.filters.length) error('Clear the active filters before changing the source data.')
  const {name,sampled,sheets,sheet,columns,family}=profile
  const start=performance.now()
  if(req.action==='undo'){
    if(!undoCount) error('There are no cleaning changes to undo.')
    await query('CREATE OR REPLACE TABLE sift_source AS SELECT * FROM undo_'+undoCount)
    await query('CREATE OR REPLACE VIEW dataset AS SELECT * FROM sift_source')
    await query('DROP TABLE undo_'+undoCount--)
  }else{
    let sql='SELECT * FROM dataset'
    let condition=''
    if(req.action==='dedupe') sql='SELECT DISTINCT * FROM dataset'
    if(req.action==='empty'){
      condition=columns.map(c=>present(c.name)+' IS NULL').join(' AND ')
      sql+=' WHERE NOT ('+condition+')'
    }
    if(req.action==='trim'){
      condition=columns.map(c=>ident(c.name)+' IS DISTINCT FROM trim('+ident(c.name)+')').join(' OR ')
      sql='SELECT '+columns.map(c=>'trim('+ident(c.name)+') AS '+ident(c.name)).join(', ')+' FROM dataset'
    }
    if(req.action==='dates'){
      const targets=columns.filter(c=>c.kind==='Date')
      if(!targets.length) error('No date columns were detected.')
      const transformed=(n:string)=>'coalesce(cast('+dateExpr(n)+' AS VARCHAR), '+ident(n)+')'
      condition=targets.map(c=>ident(c.name)+' IS DISTINCT FROM '+transformed(c.name)).join(' OR ')
      sql='SELECT '+columns.map(c=>(c.kind==='Date'?transformed(c.name):ident(c.name))+' AS '+ident(c.name)).join(', ')+' FROM dataset'
    }
    if(req.preview){
      const countSql=condition?'SELECT count(*) AS count FROM dataset WHERE '+condition:'SELECT count(*)-(SELECT count(*) FROM ('+sql+')) AS count FROM dataset'
      const [result]=await query(countSql)
      return {count:result.count,sql,rows:await query(condition?'SELECT '+colsQuery(columns.slice(0,8).map(c=>c.name))+' FROM dataset WHERE '+condition+' LIMIT 5': 'SELECT '+colsQuery(columns.slice(0,8).map(c=>c.name))+' FROM dataset GROUP BY ALL HAVING count(*)>1 LIMIT 5')}
    }
    await replaceSource(sql)
  }
  return profile=base=await analyze(name,sampled,sheets,sheet,start,family)
}
async function replaceSource(sql:string){
  await query('CREATE TABLE undo_'+(undoCount+1)+' AS SELECT * FROM dataset')
  await query('CREATE OR REPLACE TABLE sift_source AS '+sql)
  await query('CREATE OR REPLACE VIEW dataset AS SELECT * FROM sift_source')
  undoCount++
}
async function derive(req:Extract<Request,{type:'derive'}>){
  if(!profile)error('Open a dataset before adding a column.')
  if(profile.filters.length)error('Clear active filters before editing the source data.')
  let sql:string
  try{sql=formulaSql(req.name,req.formula,profile.columns)}
  catch(e){error((e as Error).message)}
  const start=performance.now()
  await replaceSource(sql)
  const {name,sampled,sheets,sheet,family}=profile
  return profile=base=await analyze(name,sampled,sheets,sheet,start,family)
}
async function applyScope(filters:Extract<Request,{type:'scope'}>['filters']){
  if(!base)error('Open a dataset before filtering.')
  const start=performance.now()
  let conditions:string[]
  try{conditions=filters.map(filter=>clause(filter,base!.columns))}
  catch(e){error((e as Error).message)}
  await query('CREATE OR REPLACE VIEW dataset AS SELECT * FROM sift_source'+(conditions.length?' WHERE '+conditions.join(' AND '):''))
  if(!filters.length) return profile=base
  const next=await analyze(base.name,base.sampled,base.sheets,base.sheet,start,base.family,base.columns)
  return profile={...next,confidence:base.confidence,filters,totalRows:base.rows}
}
async function handle(req:Request){
  if(req.type==='load'||req.type==='sample') progress({phase:'open',title:'Opening the spreadsheet on this device'})
  await init()
  if(req.type==='prepare') return null
  if(req.type==='load'||req.type==='sample'||req.type==='clean'||req.type==='scope'||req.type==='derive'){
    if(req.type==='clean'&&req.preview) return clean(req)
    const previous={profile,base,workbook,currentFile,undoCount}
    await query('BEGIN TRANSACTION')
    try{
      const result=await (req.type==='scope'?applyScope(req.filters):req.type==='clean'?clean(req):req.type==='derive'?derive(req):load(req))
      await query('COMMIT')
      return result
    }catch(error){
      await query('ROLLBACK')
      ;({profile,base,workbook,currentFile,undoCount}=previous)
      throw error
    }
  }
  if(req.type==='classify'){
    if(!profile) error('Open a dataset to set its type.')
    if(profile.filters.length)error('Clear the active filters before changing the dataset type.')
    const kpis=await executive(query,req.family,profile.columns,profile.rows)
    if(base)base={...base,family:req.family,confidence:100,kpis}
    return profile={...profile,family:req.family,confidence:100,kpis}
  }
  const sql=req.sql.trim().replace(/;\s*$/,'')
  if(!/^(select|with)\b/i.test(sql) || /\b(?:attach|copy|install|load|export|import|pragma|read_\w+|\w+_scan|glob|sqlite|httpfs|query|query_table|checkpoint|undo_\d+|sift_source)\b/i.test(sql.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g,'')) || /\b(?:from|join)\s*['"]/i.test(sql)) error('Use a SELECT query over dataset. File access is disabled in the editor.')
  const stripped=sql.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g,'')
  if(stripped.includes(';')) error('Run one query at a time.')
  return query('SELECT * FROM ('+sql+') AS sift_result LIMIT 1000')
}
let queue=Promise.resolve()
self.onmessage=({data}:{data:{id:number;request:Request}})=>{
  queue=queue.then(async()=>{
    requestId=data.id
    try {postMessage({id:data.id,data:await handle(data.request)})}
    catch(e){const msg=String((e as Error).message);postMessage({id:data.id,error:msg.startsWith('Sift: ')?msg.slice(6):data.request.type==='query'?'This query could not run. Check the column names and SQL syntax.':'Sift couldn’t complete that operation. Check the file or try a smaller worksheet.'});console.warn(e)}
  })
}
