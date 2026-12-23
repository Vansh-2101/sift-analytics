import { expect,test } from '@playwright/test'

test('AI plan ranks verified findings and shows follow-up',async({page})=>{
  await page.route('**/api/insights',async route=>{
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({plan:{
      summary:'Focus on the monthly revenue change and regional contribution.',
      priorities:[{id:'segments',why:'Shows which region contributes most.'},{id:'trend',why:'Shows how revenue changed across months.'}],
      warnings:['Three months cannot establish a seasonal pattern.'],
      followUps:['How much did each region contribute in March?'],
      roles:[{name:'order_id',role:'identifier'},{name:'revenue',role:'measure'}],
    }})})
  })
  await page.goto('/')
  await page.getByLabel('Open spreadsheet').setInputFiles('data/sift-insight-test.csv')
  await expect(page.getByRole('heading',{name:'sift-insight-test'})).toBeVisible({timeout:30000})
  await page.getByRole('button',{name:'Insights',exact:true}).click()
  await expect(page.getByRole('heading',{name:'AI analysis plan'})).toBeVisible()
  await expect(page.getByText('Focus on the monthly revenue change and regional contribution.')).toBeVisible()
  await expect(page.getByText('Three months cannot establish a seasonal pattern.')).toBeVisible()
  await expect(page.getByRole('button',{name:'How much did each region contribute in March?'})).toBeVisible()
  const headings=await page.locator('article.finding h3').allTextContents()
  expect(headings.some(h=>h.includes('revenue'))).toBeTruthy()
})
