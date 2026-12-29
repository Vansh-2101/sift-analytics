import {test,expect} from '@playwright/test'

test('inspect AI plan on desktop and phone',async({page})=>{
  await page.route('**/api/insights',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({plan:{
    summary:'Monthly revenue increased across the three months. Start with the trend, then check which regions contributed.',
    priorities:[{id:'trend',why:'Shows the change over time.'},{id:'segments',why:'Compares regional revenue.'}],
    warnings:['Three months are not enough to establish seasonality.'],followUps:['Which region contributed most in March?'],roles:[],
  }})}))
  await page.goto('/')
  await page.screenshot({path:'test-results/redesign-start-desktop.png'})
  await page.getByLabel('Open spreadsheet').setInputFiles('data/sift-insight-test.csv')
  await expect(page.getByRole('heading',{name:'sift-insight-test'})).toBeVisible({timeout:30000})
  await page.screenshot({path:'test-results/redesign-overview-desktop.png'})
  await page.getByRole('button',{name:'Insights',exact:true}).click()
  await expect(page.getByText('Monthly revenue increased across the three months.')).toBeVisible()
  await page.screenshot({path:'test-results/ai-plan-desktop.png'})
  await page.setViewportSize({width:1180,height:800})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy()
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'test-results/ai-plan-phone.png'})
  await expect(page.getByRole('heading',{name:'AI analysis plan'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy()
  await page.getByRole('button',{name:'Open navigation'}).click()
  await page.getByRole('button',{name:'Overview',exact:true}).click()
  await page.screenshot({path:'test-results/redesign-overview-phone.png'})
})

test('dark theme keeps the redesigned workspace legible',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('sift-theme','dark'))
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'Find the story in your data.'})).toBeVisible()
  await page.screenshot({path:'test-results/redesign-start-dark.png'})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy()
})
