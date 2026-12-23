import { expect, test } from '@playwright/test'
import { accounts } from '../src/quash/accounts'
import { dimensions, distributionSql, personaSql, outreach, score } from '../src/quash/model'

test('research snapshot has valid evidence, deterministic scores and relationship exclusions', () => {
  expect(accounts).toHaveLength(35)
  expect(new Set(accounts.map(a => a.company.toLowerCase())).size).toBe(accounts.length)
  expect(dimensions.reduce((total, d) => total + d.weight, 0)).toBe(100)
  expect(score([0, 0, 0, 0, 0])).toBe(0)
  expect(score([5, 5, 5, 5, 5])).toBe(100)
  for (const account of accounts) {
    expect(account.scores).toHaveLength(5)
    expect(account.scores.every(x => Number.isInteger(x) && x >= 0 && x <= 5)).toBe(true)
    expect(account.evidence.length).toBeGreaterThan(0)
    for (const item of account.evidence) {
      expect(item.claim.trim()).not.toBe('')
      expect(new URL(item.url).protocol).toBe('https:')
      expect(new Date(item.date).toISOString().slice(0, 10)).toBe(item.date)
    }
    if (['RocketPay', 'Navadhan Capital', 'Sunfox', 'Yuna', 'Dezerv', 'Simplify Money'].includes(account.company)) {
      expect(account.status).not.toBe('prospect')
      expect(outreach(account)).toBeNull()
    } else {
      expect(account.status).toBe('prospect')
      expect(outreach(account)).toContain(account.evidence[0].claim.replace(/\.$/, ''))
    }
  }
})

test('DuckDB ranking, filters, account evidence, outreach and exclusions', async ({page}) => {
  await page.goto('/?case=quash')
  await expect(page.getByRole('button', {name:'Navi', exact:true})).toBeVisible({timeout:30000})
  const metrics = page.getByRole('region', {name:'Portfolio metrics'})
  await expect(metrics).toContainText('35')
  await expect(metrics).toContainText('29')
  await expect(metrics).toContainText('16')
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(29)
  for (const sql of [personaSql, distributionSql]) {
    const groups = await page.evaluate(async sql => {
      const {siftTest} = window as unknown as {siftTest: (request: {type: 'query'; sql: string}) => Promise<{prospects: number}[]>}
      return siftTest({type: 'query', sql})
    }, sql)
    expect(groups.reduce((total, group) => total + group.prospects, 0)).toBe(29)
  }
  await expect(rows.first()).toContainText('Navi')
  await expect(rows.first()).toContainText('94')
  for (const row of await rows.all()) {
    const company = await row.getByRole('button').innerText()
    const account = accounts.find(a => a.company === company.trim())!
    await expect(row.locator('td').last()).toHaveText(String(score(account.scores)))
  }
  await page.getByLabel('Sort accounts').selectOption('low')
  await expect(rows.first()).toContainText('HealthifyMe')
  await page.getByLabel('Filter by sector').selectOption('Travel')
  await expect(rows).toHaveCount(5)
  await page.getByLabel('Search accounts').fill('no such company')
  await expect(page.getByText('No accounts match your filters.')).toBeVisible()
  await page.getByLabel('Search accounts').fill('ixigo')
  await page.getByRole('button', {name:'ixigo', exact:true}).click()
  const detail = page.getByRole('dialog', {name:'ixigo'})
  await expect(detail.getByText('Reviewed 2026-12-23').first()).toBeVisible()
  await expect(detail.getByRole('link', {name:'Developer listing on Google Play'})).toHaveAttribute('href', /play\.google\.com/)
  await detail.getByRole('button', {name:'Draft outreach'}).click()
  await expect(detail.getByText(/I saw that ixigo supports train booking/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail).toHaveCount(0)
  await page.getByRole('button', {name:'Public relationships'}).click()
  await expect(rows).toHaveCount(6)
  await page.getByRole('button', {name:'RocketPay', exact:true}).click()
  await expect(page.getByRole('dialog')).toContainText('7 hours to 55 minutes')
  await expect(page.getByRole('button', {name:'Draft outreach'})).toHaveCount(0)
})

test('mobile layout and Sift dataset handoff', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/?case=quash')
  await expect(page.getByRole('button', {name:'Navi', exact:true})).toBeVisible({timeout:30000})
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', {name:'Navi', exact:true}).click()
  await expect(page.getByRole('dialog', {name:'Navi'})).toBeVisible()
  await page.getByRole('button', {name:'Close account'}).click()
  await page.getByRole('link', {name:'Explore in Sift'}).click()
  await expect(page.getByRole('heading', {name:'Quash account research', exact:true})).toBeVisible({timeout:30000})
})
