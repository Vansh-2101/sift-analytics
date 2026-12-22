import { expect,test, type Page } from '@playwright/test'
import { fixture } from '../src/fixtures'
import { classify, infer } from '../src/model'
import * as XLSX from 'xlsx'
import { readFile } from 'node:fs/promises'

async function engine<T>(page:Page,request:unknown):Promise<T>{
  return page.evaluate(async req=>{
    const w=window as unknown as { siftTest:(detail:unknown)=>Promise<unknown> }
    return w.siftTest(req)
  },request) as Promise<T>
}
test('type inference and dataset signatures',()=>{
  expect(infer(10,9,0,0)).toBe('Number')
  expect(infer(10,0,8,0)).toBe('Date')
  expect(infer(10,0,0,10)).toBe('Boolean')
  expect(infer(10,4,0,0)).toBe('Text')
  expect(classify(['employee_id','department','salary'].map(name=>({name,kind:'Text'}))).family).toBe('HR')
})
test.beforeEach(async({page})=>{await page.goto('/?test')})
test('groups sparse multi-month orders by month',async({page})=>{
  const csv=await readFile('data/sift-insight-test.csv','utf8')
  const result=await page.evaluate(async text=>{
    const file=new File([text],'sift-insight-test.csv')
    return (window as unknown as {siftTest:(req:unknown)=>Promise<import('../src/model').Profile>}).siftTest({type:'load',file})
  },csv)
  expect(result.rows).toBe(36)
  const trend=result.findings.find(f=>f.id==='trend')
  expect(trend?.method).toContain('calendar month')
  expect(trend?.rows.map(r=>r.value)).toEqual([1305,1470,1665])
  expect(trend?.title).not.toContain('fell 50%')
})
test('uses the actual workbook header and CTC for placement insights',async({page})=>{
  const book=XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['CAMPUS PLACEMENTS - 2025-2026'],
    ['Stream','','','Computer'],
    ['Sl.no.','Recruitment Team Visited','Type','CTC(Lakhs per annum)'],
    ['','','','#ERROR!'],
    [1,'Deloitte','P',1200000],
    [2,'Fischer Jordan','P+I',2478000],
    [3,'Goldman Sachs','P+I',3000000],
  ]),'Full Stats')
  const bytes=Array.from(new Uint8Array(XLSX.write(book,{type:'array',bookType:'xlsx'})))
  const result=await page.evaluate(async data=>{
    const file=new File([new Uint8Array(data)],'Placements.xlsx')
    return (window as unknown as {siftTest:(req:unknown)=>Promise<import('../src/model').Profile>}).siftTest({type:'load',file})
  },bytes)
  expect(result.rows).toBe(3)
  expect(result.columns.map(c=>c.name)).toContain('CTC(Lakhs per annum)')
  expect(result.columns.map(c=>c.name)).not.toContain('column01')
  expect(result.kpis.map(k=>k.title)).toContain('Average CTC(Lakhs per annum)')
  expect(result.kpis.map(k=>k.title)).not.toContain('Average Sl.no.')
  const titles=result.findings.map(f=>f.title).join(' ')
  expect(titles).toMatch(/CTC/)
  expect(titles).not.toMatch(/median CAMPUS PLACEMENTS|₹3,813/)
})
test('classifies fixtures, chooses relevant analyses, and ignores planted noise',async({page})=>{
  const sales=await engine<import('../src/model').Profile>(page,{type:'sample',sample:'sales'})
  expect(sales.rows).toBe(1536)
  expect(sales.family).toBe('Sales')
  expect(sales.findings.some(f=>f.id==='trend'&&f.title.includes('17.1%'))).toBeTruthy()
  expect(sales.findings.some(f=>f.id==='segments'&&f.title.includes('Maharashtra'))).toBeTruthy()
  expect(sales.findings.some(f=>f.id==='india-map'&&f.rows.length===4)).toBeTruthy()
  expect(sales.findings.some(f=>f.id==='retention')).toBeTruthy()
  expect(sales.findings.some(f=>f.id==='clusters')).toBeTruthy()
  expect(sales.findings.map(f=>f.title).join(' ')).not.toMatch(/noise/)
  for(const [sample,family] of [['hr','HR'],['survey','Survey'],['series','Time series'],['bank','Bank statement']]){
    const p=await engine<import('../src/model').Profile>(page,{type:'sample',sample})
    expect(p.family).toBe(family)
  }
  const dirty=await engine<import('../src/model').Profile>(page,{type:'sample',sample:'messy'})
  expect(dirty.duplicates).toBe(1)
  const preview=await engine<{count:number}>(page,{type:'clean',action:'dedupe',preview:true})
  expect(preview.count).toBe(1)
  expect((await engine<import('../src/model').Profile>(page,{type:'clean',action:'dedupe'})).duplicates).toBe(0)
  expect((await engine<import('../src/model').Profile>(page,{type:'clean',action:'undo'})).duplicates).toBe(1)
})
test('benchmark uploaded CSV parse and profile',async({page},testInfo)=>{
  const times:unknown[]=[]
  for(const rows of [10_000,100_000,1_000_000]){
    const result=await page.evaluate(async n=>{
      const text='date,revenue,region\n'+Array.from({length:n},(_,i)=>'2025-'+String(1+i%12).padStart(2,'0')+'-01,'+(1+i%100)+','+['West','North','South'][i%3]).join('\n')
      const file=new File([text],'Benchmark.csv')
      let tick=performance.now(), maxGapMs=0
      const interval=window.setInterval(()=>{
        const now=performance.now()
        maxGapMs=Math.max(maxGapMs,now-tick);tick=now
      },25)
      try{
        const profile=await (window as unknown as { siftTest:(request:unknown)=>Promise<import('../src/model').Profile> }).siftTest({type:'load',file})
        return {input:n,rows:profile.rows,parseMs:profile.parseMs,profileMs:profile.profileMs,ms:profile.ms,sampled:profile.sampled,maxGapMs:Math.round(maxGapMs)}
      }finally{clearInterval(interval)}
    },rows)
    times.push(result)
    expect(result.rows).toBe(rows)
  }
  await testInfo.attach('timings.json',{body:JSON.stringify(times,null,2),contentType:'application/json'})
  console.log('CSV benchmark',JSON.stringify(times))
})
test('40 numeric chat questions against independently calculated expectations',async({page},testInfo)=>{
  const data=fixture('sales').split('\n').slice(1).map(r=>r.split(','))
  await engine(page,{type:'sample',sample:'sales'})
  const questions:{prompt:string;expected:number}[]=[
    {prompt:'How many rows are there?',expected:data.length},
    {prompt:'How many columns are there?',expected:8},
    {prompt:'Are there any duplicate rows?',expected:0},
    {prompt:'How many unique regions are there?',expected:4},
    {prompt:'Count distinct product values',expected:4},
    {prompt:'Count distinct customer_id values',expected:73},
  ]
  for(const [name,index] of [['revenue',3],['units',4],['noise',7]] as const){
    const nums=data.map(r=>Number(r[index])).sort((a,b)=>a-b)
    const sum=nums.reduce((s,v)=>s+v,0)
    for(const [op,expected] of [['average',sum/nums.length],['median',(nums[nums.length/2-1]+nums[nums.length/2])/2],['maximum',nums.at(-1)!],['minimum',nums[0]],['total',sum],['distinct',new Set(nums).size],['mean',sum/nums.length],['sum',sum]] as const) questions.push({prompt:'What is the '+op+' '+name+'?',expected})
  }
  const failures:unknown[]=[]
  let total=0
  async function check(cases:typeof questions){
    for(const {prompt,expected} of cases){
      total++
      const result=await page.evaluate(async q=>(window as unknown as { siftAnswer:(q:string)=>Promise<import('../src/assistant').Answer> }).siftAnswer(q),prompt)
      const raw=Object.values(result.rows?.[0]??{})[0]
      if(raw==null||Math.abs(Number(raw)-expected)>1e-6) failures.push({prompt,expected,actual:raw??result.text})
    }
  }
  await check(questions)
  await engine(page,{type:'sample',sample:'hr'})
  const hr=fixture('hr').split('\n').slice(1).map(r=>r.split(','))
  await check([
    {prompt:'Show employees in file',expected:new Set(hr.map(row=>row[0])).size},
    {prompt:'Show recorded attrition',expected:100*hr.filter(row=>row[4]==='Yes').length/hr.length},
    {prompt:'Show average tenure',expected:hr.reduce((sum,row)=>sum+Number(row[3]),0)/hr.length},
    {prompt:'Show average salary',expected:hr.reduce((sum,row)=>sum+Number(row[2]),0)/hr.length},
  ])
  await engine(page,{type:'sample',sample:'survey'})
  const survey=fixture('survey').split('\n').slice(1).map(r=>r.split(','))
  const ratings=survey.map(row=>Number(row[1])).sort((a,b)=>a-b)
  await check([
    {prompt:'Show respondents',expected:new Set(survey.map(r=>r[0])).size},
    {prompt:'Show median rating',expected:(ratings[89]+ratings[90])/2},
    {prompt:'Show response channels',expected:new Set(survey.map(r=>r[2])).size},
  ])
  await engine(page,{type:'sample',sample:'bank'})
  const bank=fixture('bank').split('\n').slice(1).map(r=>r.split(','))
  await check([
    {prompt:'Show statement entries',expected:bank.length},
    {prompt:'Show credits',expected:bank.reduce((sum,row)=>sum+Number(row[3]),0)},
    {prompt:'Show debits',expected:bank.reduce((sum,row)=>sum+Number(row[2]),0)},
  ])
  await testInfo.attach('chat-evaluation.json',{body:JSON.stringify({total,correct:total-failures.length,failures},null,2),contentType:'application/json'})
  expect(total).toBe(40)
  expect(failures).toEqual([])
})

test('analyst SQL limits and context-aware grouped chat',async({page})=>{
  await engine(page,{type:'sample',sample:'sales'})
  await expect(engine(page,{type:'query',sql:"SELECT * FROM read_csv('https://example.com/data.csv')"})).rejects.toThrow('File access is disabled')
  const answers=await page.evaluate(async()=>{
    const ask=(window as unknown as { siftAnswer:(q:string)=>Promise<import('../src/assistant').Answer> }).siftAnswer
    return Promise.all([ask('Total revenue by region'),ask('Total revenue in Delhi'),ask('Total revenue excluding Delhi')])
  })
  expect(answers[0].rows?.[0].category).toBe('Maharashtra')
  expect(answers[1].rows?.[0].value).toBe(147400)
  expect(answers[2].rows).toBeUndefined()
})

test('funnel respects the supplied stage order and date sequence',async({page})=>{
  const p=await page.evaluate(async()=>{
    const events=[
      'user_id,event_date,stage,stage_order',
      'A,2025-01-01,Visit,1','A,2025-01-02,Trial,2','A,2025-01-03,Purchase,3',
      'B,2025-01-01,Visit,1','B,2025-01-02,Purchase,3',
      'C,2025-01-01,Trial,2','C,2025-01-02,Visit,1','C,2025-01-03,Purchase,3',
    ].join('\n')
    return (window as unknown as { siftTest:(detail:unknown)=>Promise<import('../src/model').Profile> }).siftTest({type:'load',file:new File([events],'funnel.csv')})
  })
  expect(p.findings.find(f=>f.id==='stage-counts')?.rows.map(row=>row.people)).toEqual([3,1,1])
})
