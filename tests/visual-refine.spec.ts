import {test,expect} from '@playwright/test'

test('inspect AI plan on desktop and phone',async({page})=>{
  await page.route('**/api/insights',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({plan:{
    summary:'Monthly revenue increased across the three months. Start with the trend, then check which regions contributed.',
    priorities:[{id:'trend',why:'Shows the change over time.'},{id:'segments',why:'Compares regional revenue.'}],
    warnings:['Three months are not enough to establish seasonality.'],followUps:['Which region contributed most in March?'],roles:[],
  }})}))
  await page.goto('/')
  await page.getByLabel('Open spreadsheet').setInputFiles('data/sift-insight-test.csv')
  await expect(page.getByRole('heading',{name:'sift-insight-test'})).toBeVisible({timeout:30000})
  await page.getByRole('button',{name:'Insights',exact:true}).click()
  await expect(page.getByText('Monthly revenue increased across the three months.')).toBeVisible()
  await page.screenshot({path:'test-results/ai-plan-desktop.png'})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'test-results/ai-plan-phone.png'})
  await expect(page.getByRole('heading',{name:'AI analysis plan'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy()
})
