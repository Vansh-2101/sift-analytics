import { expect, test } from '@playwright/test'
import { readdir } from 'node:fs/promises'

const sweep=process.env.SIFT_VISUAL_SWEEP
test('capture all workspace screens and open every fixture',async({page})=>{
  test.skip(!sweep,'Set SIFT_VISUAL_SWEEP to a capture folder name.')
  test.setTimeout(180_000)
  const consoleErrors:string[]=[]
  page.on('pageerror',e=>consoleErrors.push(e.message))
  const file=page.getByLabel('Open spreadsheet',{exact:true})
  const mainHeading=page.getByRole('main').locator('h1').first()
  for (const name of await readdir('data')){
    await page.goto('/')
    await file.setInputFiles('data/'+name)
    await expect(mainHeading).toHaveText(name.replace(/\.csv$/,''),{timeout:30_000})
  }
  for(const name of ['People analytics','Customer feedback']){
    await page.goto('/')
    await page.getByRole('button',{name:new RegExp(name)}).click()
    await expect(mainHeading).toHaveText(name,{timeout:30_000})
  }
  for(const width of [1440,1024,390]){
    await page.setViewportSize({width,height:width===390?844:960})
    await page.goto('/')
    const screenshot=async(name:string)=>{
      await page.screenshot({path:'docs/screenshots/'+sweep+'/'+width+'-'+name+'.png',animations:'disabled'})
    }
    await expect(mainHeading).toBeVisible()
    await screenshot('start')
    await page.getByRole('button',{name:/Retail sales/}).click()
    await expect(mainHeading).toHaveText('Retail sales',{timeout:30_000})
    if(width>=1024){
      await expect(page.locator('main .plot-canvas canvas').first()).toBeVisible()
      if(sweep!=='before')await expect(page.locator('#story-segments .plot-canvas canvas').first()).toBeVisible()
    }
    await screenshot('overview')
    if(width===390&&sweep==='phase-b'){
      const story=page.locator('#story-trend')
      await story.scrollIntoViewIfNeeded()
      await expect(story.locator('canvas').first()).toBeVisible()
      await story.screenshot({path:'docs/screenshots/'+sweep+'/'+width+'-story.png',animations:'disabled',style:'.scope-bar {position:static !important}'})
    }
    for (const [name,heading] of [['Insights','Insights'],['Explore','Explore'],['Clean','Clean your data'],['Board','Board'],['Report','Report']]){
      if(width===390)await page.getByRole('button',{name:'Open navigation'}).click()
      await page.getByRole('navigation').getByRole('button',{name,exact:true}).click()
      await expect(mainHeading).toHaveText(heading)
      if(name==='Insights')await expect(page.locator('main .plot-canvas canvas').first()).toBeVisible()
      if(name==='Board'){
        const note=page.getByLabel('Board note')
        await note.fill('Review revenue by region in the next planning meeting.')
        await page.getByRole('button',{name:'Add note'}).click()
      }
      await screenshot(name.toLowerCase())
      if(sweep==='phase-b'&&name==='Insights'){
        const evidence=page.locator('.evidence-lab')
        await evidence.getByRole('button',{name:'Correlation heatmap'}).click()
        await expect(evidence.locator('canvas').first()).toBeVisible()
        await evidence.screenshot({path:'docs/screenshots/'+sweep+'/'+width+'-heatmap.png',animations:'disabled'})
      }
      if(sweep==='phase-b'&&name==='Explore'){
        const lab=page.locator('.chart-lab')
        await lab.getByRole('combobox',{name:'X axis'}).selectOption('region')
        await lab.getByRole('combobox',{name:'Y measure'}).selectOption('revenue')
        await lab.getByRole('button',{name:'Build chart'}).click()
        await expect(lab.locator('canvas').first()).toBeVisible()
        await lab.screenshot({path:'docs/screenshots/'+sweep+'/'+width+'-chart-builder.png',animations:'disabled',style:'.scope-bar {position:static !important}'})
      }
    }
    const assistant=page.getByRole('complementary',{name:'Sift assistant'})
    if(!await assistant.isVisible())await page.getByRole('button',{name:'Ask Sift',exact:true}).click()
    if(await assistant.isVisible()){
      await assistant.getByRole('textbox',{name:'Ask Sift'}).fill('What is the average revenue?')
      await assistant.getByRole('button',{name:'Send question'}).click()
      await expect(assistant.getByText(/average for revenue/i)).toBeVisible()
      await screenshot('assistant')
    }
  }
  expect(consoleErrors).toEqual([])
})
