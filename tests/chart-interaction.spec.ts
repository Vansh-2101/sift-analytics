import { expect,test } from '@playwright/test'
import { recommendation } from '../src/chart-lab'
import { clause } from '../src/scope'
import type { Column, Profile, Row } from '../src/model'

test('chart recommendation and filter SQL use validated types and quoted values',()=>{
  const c=(name:string,kind:Column['kind']):Column=>({name,kind,distinct:4,missing:0,mixed:0})
  const category=c('office"name','Text'), date=c('open_date','Date'),measure=c('revenue','Number')
  expect(recommendation(date,measure).chart).toBe('line')
  expect(recommendation(category,measure).chart).toBe('bar')
  expect(recommendation(measure).chart).toBe('histogram')
  expect(clause({column:category.name,mode:'text',value:"King's Cross"},[category])).toBe('trim("office""name") = \'King\'\'s Cross\'')
  expect(()=>clause({column:category.name,mode:'number',value:1},[category])).toThrow()
})
test('marks filter the dashboard, drill through another category, then restore the full dataset',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:/Retail sales/}).click()
  await expect(page.getByRole('heading',{name:'Executive summary'})).toBeVisible({timeout:20000})
  const trend=page.locator('#story-trend')
  await trend.getByRole('button',{name:'Prior period',exact:true}).click()
  await expect(trend.getByText(/Dashed line shows/)).toBeVisible()
  const segments=page.locator('#story-segments')
  await expect(segments.locator('canvas')).toBeVisible()
  const box=await segments.locator('.plot-canvas').boundingBox()
  await page.mouse.click(box!.x+131,box!.y+46)
  await expect(page.getByRole('button',{name:'Remove region: Maharashtra'})).toBeVisible({timeout:15000})
  await expect(page.getByText('384 of 1,536 rows',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/Total revenue, ₹2.9 L/})).toBeVisible()
  const breakdown=page.locator('#story-segments')
  const tableButton=breakdown.getByRole('button',{name:'View as table'})
  if(await tableButton.isVisible())await tableButton.click()
  await breakdown.getByRole('button',{name:'Filter to Home & Living'}).click()
  await expect(page.getByText('96 of 1,536 rows',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Drill up'}).click()
  await expect(page.getByText('384 of 1,536 rows',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Clear all'}).click()
  await expect(page.getByRole('button',{name:/Total revenue, ₹7.4 L/})).toBeVisible()
})
test('brush zoom and keyboard-based builder render the selected DuckDB evidence',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:/Retail sales/}).click()
  await expect(page.getByRole('heading',{name:'Executive summary'})).toBeVisible({timeout:20000})
  const trend=page.locator('#story-trend')
  await trend.getByRole('button',{name:'Brush zoom',exact:true}).click()
  const rect=(await trend.locator('.plot-canvas').boundingBox())!
  await page.mouse.move(rect.x+91,rect.y+70)
  await page.mouse.down()
  await page.mouse.move(rect.x+rect.width-49,rect.y+118,{steps:10})
  await page.mouse.up()
  await expect(trend.getByRole('button',{name:'Reset zoom'})).toBeVisible()
  await trend.getByRole('button',{name:'Reset zoom'}).click()
  await expect(trend.getByRole('button',{name:'Reset zoom'})).toHaveCount(0)
  await page.getByRole('navigation').getByRole('button',{name:'Explore',exact:true}).click()
  const lab=page.locator('.chart-lab')
  await lab.getByRole('combobox',{name:'X axis'}).selectOption('region')
  await lab.getByRole('combobox',{name:'Y measure'}).selectOption('revenue')
  await expect(lab.getByText('Recommended bar.')).toBeVisible()
  await lab.getByRole('button',{name:'Build chart'}).click()
  await expect(lab.getByRole('heading',{name:'Total revenue by region'})).toBeVisible()
  await lab.getByRole('button',{name:'View as table'}).click()
  await expect(lab.getByRole('cell',{name:'2,94,800'})).toBeVisible()
  await page.getByRole('navigation').getByRole('button',{name:'Insights',exact:true}).click()
  const evidence=page.locator('.evidence-lab')
  for(const name of ['Correlation heatmap','Pareto breakdown','Cohort retention heatmap','Customer value segments']){
    await evidence.getByRole('button',{name,exact:true}).click()
    await expect(evidence.getByRole('heading',{name,exact:true})).toBeVisible()
    await expect(evidence.locator('canvas').first()).toBeVisible()
    await evidence.getByRole('button',{name:'View as table'}).click()
    await expect(evidence.getByRole('table')).toBeVisible()
  }
})
test('scope updates the query view and survives a rejected edit',async({page})=>{
  await page.goto('/?test')
  const result=await page.evaluate(async()=>{
    const req=(window as unknown as {siftTest:(detail:unknown)=>Promise<unknown>}).siftTest
    await req({type:'sample',sample:'sales'})
    const profile=await req({type:'scope',filters:[{column:'order_date',mode:'period',value:'2025-12'}]}) as Profile
    const scoped=await req({type:'query',sql:'SELECT count(*) AS rows FROM dataset'}) as Row[]
    const rejected=await req({type:'clean',action:'dedupe'}).then(()=>false,()=>true)
    await req({type:'scope',filters:[]})
    const restored=await req({type:'query',sql:'SELECT count(*) AS rows FROM dataset'}) as Row[]
    return {profile,scoped,rejected,restored}
  })
  expect(result.profile.rows).toBe(128)
  expect(result.scoped[0].rows).toBe(128)
  expect(result.rejected).toBe(true)
  expect(result.restored[0].rows).toBe(1536)
})
