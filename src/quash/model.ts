export const dimensions = [
  { key: 'workflow', label: 'Workflow complexity', weight: 25, levels: ['Static content', 'One simple task', 'Several independent tasks', 'Linked journey with confirmation', 'Stateful journey with alternatives', 'Multiple connected stateful journeys'] },
  { key: 'transaction', label: 'Transaction criticality', weight: 25, levels: ['No commit step', 'Preference change', 'Reversible account action', 'Paid order or routine booking', 'Time-sensitive booking or care access', 'Money movement, trading, or credit'] },
  { key: 'mobile', label: 'Mobile dependency', weight: 20, levels: ['No mobile surface', 'Mobile information only', 'Mobile companion', 'Core transaction on mobile and web', 'Full-featured mobile journey', 'Core journey depends on phone context'] },
  { key: 'device', label: 'Device / state complexity', weight: 15, levels: ['No state', 'Single saved state', 'Account and confirmation states', 'Location, camera, or authentication', 'Multiple checkpoints or changing live state', 'Multiple device signals across transaction boundaries'] },
  { key: 'regression', label: 'Regression surface', weight: 15, levels: ['One static surface', 'One simple flow', 'One product with variants', 'Multiple adjacent paths', 'Multiple products or platforms', 'Multiple products with divergent completion paths'] },
] as const

export type Status = 'prospect' | 'existing_quash_evidence' | 'customer' | 'unknown'
export type Account = {
  company: string
  sector: string
  status: Status
  confidence: 'High' | 'Medium'
  platforms: string
  evidence: { claim: string; url: string; source: string; date: string; type: string }[]
  scores: readonly [number, number, number, number, number]
  rationale?: readonly string[]
  persona: string
  useCase: string
  angle: string
}
export const threshold = 80
export const score = (values: Account['scores']) =>
  dimensions.reduce((total, dimension, index) => total + values[index] * dimension.weight / 5, 0)

export const scoringSql = dimensions.map(d => 'CAST(' + d.key + ' AS INTEGER) * ' + d.weight).join(' + ')
export const baseSql = `WITH scored AS (
  SELECT *, CAST((${scoringSql}) / 5 AS INTEGER) AS icp_score
  FROM dataset
)`
export const rankingSql = `${baseSql}
SELECT * FROM scored ORDER BY icp_score DESC, company ASC`
export const prioritySql = `${baseSql}
SELECT count(*) AS researched,
       count(*) FILTER (WHERE status = 'prospect') AS prospects,
       count(*) FILTER (WHERE status = 'prospect' AND icp_score >= ${threshold}) AS high_priority,
       round(avg(icp_score) FILTER (WHERE status = 'prospect'), 1) AS mean_score
FROM scored`
export const sectorSql = `${baseSql}
SELECT sector, count(*) AS prospects, round(avg(icp_score), 1) AS mean_score,
       count(*) FILTER (WHERE icp_score >= ${threshold}) AS high_priority
FROM scored
WHERE status = 'prospect'
GROUP BY sector
ORDER BY high_priority DESC, mean_score DESC, sector`
export const outboundSql = `${baseSql}
SELECT company, sector, icp_score FROM scored
WHERE status = 'prospect'
ORDER BY icp_score DESC, company ASC`

export const personaSql = `${baseSql}
SELECT persona, count(*) AS prospects, count(*) FILTER (WHERE icp_score >= ${threshold}) AS high_priority
FROM scored WHERE status = 'prospect'
GROUP BY persona ORDER BY high_priority DESC, prospects DESC, persona`

export const distributionSql = `${baseSql}
SELECT (icp_score // 10) * 10 AS band_start, count(*) AS prospects
FROM scored WHERE status = 'prospect'
GROUP BY band_start ORDER BY band_start DESC`

export function accountCsv(accounts: readonly Account[]) {
  const quote = (value: string | number) => '"' + String(value).replaceAll('"', '""') + '"'
  const lines = accounts.map(a => [a.company, a.sector, a.status, a.confidence, ...a.scores, a.persona, a.useCase].map(quote).join(','))
  return ['company,sector,status,confidence,workflow,transaction,mobile,device,regression,persona,use_case', ...lines].join('\n')
}

export function outreach(account: Account) {
  if (account.status !== 'prospect') return null
  return `Hi ${account.company} engineering team, I saw that ${account.evidence[0].claim.replace(/\.$/, '')}. Would it be useful to walk through one test for this journey on a real device, including a check of the resulting state? I can share how Quash approaches that in a short walkthrough.`
}
