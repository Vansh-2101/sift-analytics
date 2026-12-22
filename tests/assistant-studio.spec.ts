import { expect, test, type Page } from '@playwright/test'
import { parseQuestion } from '../src/question-plan'
import { formulaSql } from '../src/formula'
import type { Answer } from '../src/assistant'
import type { Column,Profile,Row } from '../src/model'

const panel=(page:Page)=>page.getByRole('complementary',{name:'Sift assistant'})
const latest=(page:Page)=>panel(page).getByRole('article',{name:'Conversation turn'}).last()
async function submit(page:Page,prompt:string){
  const chat=panel(page)
  await chat.getByRole('textbox',{name:'Ask Sift',exact:true}).fill(prompt)
  await chat.getByRole('button',{name:'Send question',exact:true}).click()
}
async function reply(page:Page,prompt:string,text:RegExp){
  await submit(page,prompt)
  await expect(latest(page).locator('.reply-text')).toHaveText(text)
}
async function sample(page:Page){
  await page.getByRole('button',{name:/Retail sales/}).click()
  await expect(page.getByRole('heading',{name:'Executive summary'})).toBeVisible({timeout:30000})
}
async function sql(page:Page,sql:string):Promise<Row[]>{
  return page.evaluate(q=>(window as unknown as {siftTest:(req:unknown)=>Promise<Row[]>}).siftTest({type:'query',sql:q}),sql)
}

test('bounded question and formula plans validate fields, arithmetic, and follow-ups',()=>{
  const cols=[{name:'revenue',kind:'Number'},{name:'cost',kind:'Number'},{name:'region',kind:'Text'},{name:'order_date',kind:'Date'}] as Column[]
  const p={columns:cols} as Profile
  const first=parseQuestion('total revenue where region = "Delhi"',p)
  expect(first).toMatchObject({question:{metric:'revenue',operation:'sum',conditions:[{field:'region',literal:'Delhi',operator:'='}]}})
  if(first&&'question' in first)expect(parseQuestion('now by region',p,first.question)).toMatchObject({question:{group:'region',conditions:first.question.conditions}})
  expect(parseQuestion('top 500 regions by revenue',p)).toMatchObject({question:{limit:25,direction:'DESC'}})
  expect(parseQuestion('revenue trend by region',p)).toHaveProperty('clarify')
  expect(parseQuestion('average revenue before 2025-03-01?',p)).toHaveProperty('clarify')
  expect(formulaSql('margin','(revenue - cost) / revenue',cols)).toMatch(/nullif.*AS "margin"/)
  expect(()=>formulaSql('new','revenue; SELECT 1',cols)).toThrow()
  expect(()=>formulaSql('region','revenue - cost',cols)).toThrow()
})

test('offline chat streams, charts a follow-up, searches history and pins a result',async({page,context})=>{
  await page.goto('/')
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await sample(page)
  await submit(page,'Total revenue by region where revenue > 10')
  await expect(latest(page).locator('[data-streaming="true"]')).toBeVisible()
  await expect(latest(page).locator('.reply-text')).toContainText('Maharashtra')
  await expect(latest(page).locator('.inline-evidence canvas').first()).toBeVisible()
  await latest(page).getByRole('button',{name:'Now by product',exact:true}).click()
  await expect(latest(page).locator('.reply-text')).toContainText('Home & Living')
  if(process.env.SIFT_VISUAL_SWEEP){
    await panel(page).getByRole('button',{name:'Widen assistant',exact:true}).click()
    await expect(latest(page).locator('.inline-evidence canvas').first()).toBeVisible()
    await page.screenshot({path:'docs/screenshots/phase-c/1440-conversation.png',animations:'disabled'})
  }
  await latest(page).getByText('Show the work',{exact:true}).click()
  await expect(latest(page).locator('pre')).toContainText('"product"')
  await latest(page).getByRole('button',{name:'Pin this',exact:true}).click()
  await latest(page).getByRole('button',{name:'Pin to board',exact:true}).click()
  await expect(latest(page).getByText('Saved to Board.')).toBeVisible()
  await panel(page).getByRole('button',{name:'Search conversation',exact:true}).click()
  await panel(page).getByRole('textbox',{name:'Search conversation text'}).fill('Total revenue by region')
  await expect(panel(page).getByRole('article',{name:'Conversation turn'})).toHaveCount(1)
  await page.getByRole('navigation').getByRole('button',{name:'Board',exact:true}).click()
  await expect(page.getByRole('main').getByRole('heading',{name:'Now by product',exact:true})).toBeVisible()
  await expect(page.getByRole('main').getByText(/Scope: revenue > 10/)).toBeVisible()
})

test('confirm filters and clean actions, keep snapshots and reject stale previews',async({page})=>{
  await page.goto('/')
  await sample(page)
  await reply(page,'Filter to Delhi',/Filter the workspace to region = Delhi/)
  await expect(page.getByRole('button',{name:'Remove region: Delhi'})).toHaveCount(0)
  await latest(page).getByRole('button',{name:'Apply filter',exact:true}).click()
  await expect(page.getByRole('button',{name:'Remove region: Delhi'})).toBeVisible()
  await reply(page,'Total revenue in that region',/1\.5 L/)
  await expect(latest(page).locator('.answer-scope')).toHaveText(/region = Delhi/)
  await reply(page,'Clear filters',/Restore the full working dataset/)
  await latest(page).getByRole('button',{name:'Clear all filters',exact:true}).click()
  await expect(page.getByRole('button',{name:'Remove region: Delhi'})).toHaveCount(0)
  const file=page.getByLabel('Open spreadsheet')
  await file.setInputFiles('data/Messy orders.csv')
  await expect(page.getByRole('heading',{name:'Messy orders',exact:true})).toBeVisible()
  const count=async()=>Number((await sql(page,'SELECT count(*) AS n FROM dataset'))[0].n)
  const initial=await count()
  await reply(page,'Remove duplicates',/would affect 1 row/)
  await latest(page).getByRole('button',{name:'Dismiss',exact:true}).click()
  expect(await count()).toBe(initial)
  await reply(page,'Remove duplicates',/would affect/)
  await latest(page).getByRole('button',{name:'Remove duplicate rows',exact:true}).click()
  await expect(latest(page).getByText(/Working data updated/)).toBeVisible()
  expect(await count()).toBe(initial-1)
  await reply(page,'Undo last change',/Restore the working dataset/)
  await latest(page).getByRole('button',{name:'Undo last data change',exact:true}).click()
  await expect(latest(page).getByText('The previous working data is restored.')).toBeVisible()
  expect(await count()).toBe(initial)
  await reply(page,'Remove duplicates',/would affect/)
  await page.getByText('Filter data',{exact:true}).click()
  const menu=page.locator('.filter-menu')
  await menu.getByRole('combobox',{name:'Column',exact:true}).selectOption('product')
  await menu.getByRole('textbox',{name:'Exact value'}).fill('Desk')
  await menu.getByRole('button',{name:'Apply filter',exact:true}).click()
  await expect(page.getByRole('button',{name:'Remove product: Desk'})).toBeVisible()
  await latest(page).getByRole('button',{name:'Remove duplicate rows',exact:true}).click()
  await expect(latest(page).getByText(/workspace changed after this preview/)).toBeVisible()
})

test('calculates a column, answers about it, and assembles a board',async({page})=>{
  await page.goto('/')
  await page.getByLabel('Open spreadsheet').setInputFiles({name:'Orders.csv',mimeType:'text/csv',buffer:Buffer.from('date,region,revenue,cost\n2025-02-01,West,100,50\n2025-03-01,East,150,70\n2025-03-02,West,70,25')})
  await expect(page.getByRole('heading',{name:'Orders',level:1,exact:true})).toBeVisible({timeout:30000})
  await reply(page,'Add a profit column = revenue - cost',/^Add profit/)
  await latest(page).getByText('Show the work',{exact:true}).click()
  await expect(latest(page).locator('pre')).toContainText('AS "profit"')
  await latest(page).getByRole('button',{name:'Add profit',exact:true}).click()
  await expect(latest(page).getByText(/Column added/)).toBeVisible()
  await reply(page,'Total profit',/₹175/)
  await reply(page,'Make a dashboard for the sales team',/Add up to four current findings/)
  await latest(page).getByRole('button',{name:'Add dashboard to board',exact:true}).click()
  await expect(page.getByRole('main').getByRole('heading',{name:'Board',exact:true})).toBeVisible()
  await expect.poll(()=>page.getByRole('main').getByRole('heading',{level:3}).count()).toBeGreaterThan(1)
  await reply(page,'Undo last change',/Restore the working dataset/)
  await latest(page).getByRole('button',{name:'Undo last data change',exact:true}).click()
  await expect(latest(page).getByText('The previous working data is restored.')).toBeVisible()
  expect((await sql(page,"SELECT count(*) AS n FROM information_schema.columns WHERE table_name='dataset' AND column_name='profit'"))[0].n).toBe(0)
})

test('common comparisons, time and filter operators run exact SQL, with explicit refusals',async({page})=>{
  await page.goto('/')
  await page.evaluate(async ()=>(window as unknown as {siftTest:(r:unknown)=>Promise<unknown>}).siftTest({type:'sample',sample:'sales'}))
  async function ask(prompt:string):Promise<Answer>{
    return page.evaluate(p=>(window as unknown as {siftAnswer:(p:string)=>Promise<Answer>}).siftAnswer(p),prompt)
  }
  expect((await ask('Top 2 regions by revenue')).rows?.map(r=>r.category)).toEqual(['Maharashtra','Karnataka'])
  expect((await ask('Compare revenue between Delhi and Karnataka')).rows?.map(r=>r.value)).toEqual([221100,147400])
  expect((await ask('Total revenue in March')).rows?.[0].value).toBe(44000)
  expect((await ask('Count rows where revenue > 1000')).rows?.[0].value).toBeGreaterThan(0)
  expect((await ask('Monthly revenue')).chart?.chart).toBe('line')
  expect((await ask('Why did revenue change in December?')).rows?.[0].total_change).toBe(14000)
  expect((await ask('The March dip')).rows?.[0].total_change).toBe(-3000)
  expect((await ask('Total revenue in Atlantis')).text).toMatch(/couldn’t match/)
  expect((await ask('Total revenue for last year')).rows).toBeUndefined()
})

test('phone assistant can stop a stream and keep the composer usable',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await sample(page)
  await page.getByRole('button',{name:'Ask Sift',exact:true}).click()
  await submit(page,'How is my data kept private?')
  await expect(latest(page).locator('[data-streaming="true"]')).toBeVisible()
  await panel(page).getByRole('button',{name:'Stop reply',exact:true}).click()
  await expect(latest(page).locator('.reply-text')).toContainText('Reply stopped.')
  await reply(page,'Total revenue in Delhi',/₹1.5 L/)
  await expect(latest(page).getByRole('table')).toBeVisible()
  await latest(page).getByRole('button',{name:'Now by product',exact:true}).click()
  await expect(latest(page).locator('.reply-text')).toContainText('Home & Living')
  await expect(latest(page).locator('canvas').first()).toBeVisible()
  await expect(latest(page).locator('.answer-scope')).toHaveText('region = Delhi')
  if(process.env.SIFT_VISUAL_SWEEP)await page.screenshot({path:'docs/screenshots/phase-c/390-conversation.png',animations:'disabled'})
})

test('AI interpretation sends aggregate metadata without result values, prompts, or field names',async({page})=>{
  let payload=''
  await page.route('https://api.openai.com/v1/chat/completions',async route=>{
    payload=route.request().postData()??''
    await route.fulfill({json:{choices:[{message:{content:'Check whether the groups represent comparable periods.'}}]}})
  })
  await page.goto('/')
  await sample(page)
  await page.getByRole('button',{name:'Settings',exact:true}).click()
  await page.getByLabel('OpenAI API key',{exact:true}).fill('local-test-only')
  await page.getByRole('button',{name:'Close dialog'}).click()
  await reply(page,'Total revenue by region',/Maharashtra/)
  await latest(page).getByRole('button',{name:'AI explanation',exact:true}).click()
  await expect(latest(page).locator('.reply-text')).toHaveText('Check whether the groups represent comparable periods.')
  const metadata=JSON.parse(JSON.parse(payload).messages[0].content)
  expect(metadata.result).toEqual({operation:'sum',grouped:true,cadence:null,resultCount:4,orderedComparison:false})
  expect(payload).not.toMatch(/Maharashtra|Total revenue by region|revenue|SELECT|294800|local-test-only/)
})
