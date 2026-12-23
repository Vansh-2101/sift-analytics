import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Layers3, Search, X } from 'lucide-react'
import { run } from '../engine'
import type { Row } from '../model'
import { accounts } from './accounts'
import { accountCsv, dimensions, distributionSql, personaSql, outboundSql, prioritySql, rankingSql, sectorSql, threshold, outreach, type Account } from './model'
import './quash.css'

const csv = accountCsv(accounts)
const byName = new Map(accounts.map(account => [account.company, account]))
const sectors = [...new Set(accounts.filter(a => a.status === 'prospect').map(a => a.sector))].sort()
const labels = { prospect: 'New prospect', customer: 'Published customer', existing_quash_evidence: 'Public Quash evidence', unknown: 'Relationship unknown' }
let request: Promise<Row[][]> | undefined

function loadIntelligence() {
  return request ??= run({type: 'load', file: new File([csv], 'Quash account research.csv', {type: 'text/csv'})})
    .then(() => Promise.all([rankingSql, prioritySql, sectorSql, outboundSql].map(sql => run<Row[]>({type: 'query', sql}))))
    .catch(error => { request = undefined; throw error })
}

function AccountDetail({account, score, close}: {account: Account; score: number; close: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(false)
  useEffect(() => { dialog.current?.showModal() }, [])
  const message = draft ? outreach(account) : null
  return <dialog className="q-dialog" ref={dialog} onCancel={e => { e.preventDefault(); close() }} aria-labelledby="q-account-name">
    <div className="q-detail-head">
      <div><p className="q-kicker">{account.sector} · {labels[account.status]}</p><h2 id="q-account-name">{account.company}</h2><p>{account.confidence} research confidence · {account.platforms}</p></div>
      <button className="q-icon" onClick={close} aria-label="Close account"><X size={20}/></button>
    </div>
    <section><h3>Observed flows and evidence</h3><ul className="q-sources">{account.evidence.map(e => <li key={e.claim}>
      {e.claim}<a href={e.url} target="_blank" rel="noreferrer">{e.source} <ArrowUpRight size={13}/></a><small>Reviewed {e.date}</small>
    </li>)}</ul></section>
    {account.status === 'prospect' && <>
      <section><p className="q-kicker">GTM hypothesis</p><h3>{account.useCase}</h3><p>{account.angle}</p>
        <p><strong>Likely buyer</strong> · {account.persona}</p>
        <p><strong>Quash capability</strong> · Repeat the journey on a real device and check the resulting backend state where the test environment permits.</p>
        <a href="https://quashbugs.com/fintech" target="_blank" rel="noreferrer">Quash product and case evidence <ArrowUpRight size={13}/></a>
      </section>
      <section><h3>ICP breakdown <span className="q-score">{score}/100</span></h3><ol className="q-dimensions">{dimensions.map((d, i) => <li key={d.key}>
        <b>{d.label} · {d.weight}%</b><span>{account.scores[i]}/5 · {d.levels[account.scores[i]]}</span>{account.rationale?.[i] && <small>{account.rationale[i]}</small>}
      </li>)}</ol></section>
      <section><button className="q-primary" onClick={() => setDraft(true)}>Draft outreach</button>{message && <div className="q-draft" aria-live="polite"><p>{message}</p><small>Local template using the first cited observation. Review before sending.</small></div>}</section>
    </>}
  </dialog>
}

export default function Quash() {
  const [data, setData] = useState<Row[][]>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState('')
  const [sector, setSector] = useState('')
  const [sort, setSort] = useState('score')
  const [view, setView] = useState<'prospects' | 'evidence'>('prospects')
  const [selected, setSelected] = useState<Row>()
  useEffect(() => {
    let active = true
    loadIntelligence().then(result => { if (active) setData(result) }).catch(e => { if (active) setError(String(e.message)) })
    return () => { active = false }
  }, [attempt])
  const [ranked = [], totals = [], sectorRows = [], outbound = []] = data ?? []
  const metrics = totals[0]
  const rows = (view === 'prospects' ? outbound : ranked.filter(r => r.status !== 'prospect'))
    .filter(r => (!sector || r.sector === sector) && String(r.company).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => sort === 'name' ? String(a.company).localeCompare(String(b.company)) : sort === 'low' ? Number(a.icp_score) - Number(b.icp_score) || String(a.company).localeCompare(String(b.company)) : 0)
  const active = selected && byName.get(String(selected.company))
  const csvUrl = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
  return <div className="q-app">
    <header className="q-top"><div className="q-shell"><a className="q-brand" href="./"><Layers3 size={19}/> Sift <span>/</span> Case studies</a><a href="./?dataset=quash">Explore in Sift <ArrowUpRight size={15}/></a></div></header>
    <main className="q-shell">
      <section className="q-hero"><p className="q-kicker">Independent research · India · December 2026</p><h1>Quash GTM<br/>Intelligence</h1><p className="q-lede">Which teams should Quash approach first? A shortlist based on observable product journeys, transaction stakes and fit with Quash testing capabilities.</p>
        <div className="q-hero-actions"><a className="q-primary" href="#accounts">Explore accounts <ArrowUpRight size={15}/></a><a href="#method">Read the methodology</a></div>
      </section>
      {error && <p role="alert">{error} <button onClick={() => { setError(''); setAttempt(attempt + 1) }}>Retry analysis</button></p>}
      {!data && !error && <p role="status">Running analysis in Sift DuckDB…</p>}
      {metrics && <section className="q-metrics" aria-label="Portfolio metrics">{[
        ['Accounts researched', metrics.researched, 'Includes public relationships'],
        ['New prospects', metrics.prospects, 'Eligible by public evidence'],
        ['High priority', metrics.high_priority, 'ICP score of 80 or higher'],
        ['Mean ICP score', metrics.mean_score, 'New prospects only'],
      ].map(([label, value, note]) => <div key={String(label)}><p>{label}</p><strong>{value}</strong><small>{note}</small></div>)}</section>}
      <div className="q-workspace">
        <section id="accounts" className="q-panel"><div className="q-panel-title"><div><p className="q-kicker">Account research</p><h2>Outbound shortlist</h2></div><a href={csvUrl} download="quash-accounts.csv" aria-label="Download account scores CSV"><ArrowDownToLine size={18}/></a></div>
          <div className="q-tabs"><button aria-pressed={view === 'prospects'} onClick={() => {setView('prospects'); setSector(''); setSearch(''); setSort('score')}}>New prospects</button><button aria-pressed={view === 'evidence'} onClick={() => {setView('evidence'); setSector(''); setSearch(''); setSort('score')}}>Public relationships</button></div>
          <div className="q-filters"><label><Search size={16}/><input aria-label="Search accounts" placeholder="Find an account" value={search} onChange={e => setSearch(e.target.value)}/></label>
            {view === 'prospects' && <><select aria-label="Filter by sector" value={sector} onChange={e => setSector(e.target.value)}><option value="">All sectors</option>{sectors.map(s => <option key={s}>{s}</option>)}</select>
            <select aria-label="Sort accounts" value={sort} onChange={e => setSort(e.target.value)}><option value="score">Highest score</option><option value="low">Lowest score</option><option value="name">Company A–Z</option></select></>}
          </div>
          {data && (rows.length ? <table><thead><tr><th>Company</th><th>{view === 'prospects' ? 'Sector' : 'Relationship'}</th><th>{view === 'prospects' ? 'ICP' : 'Evidence'}</th></tr></thead><tbody>{rows.map(r => <tr key={String(r.company)}>
            <td><button className="q-account" onClick={() => setSelected(r)}>{r.company} <ArrowUpRight size={13}/></button></td><td>{view === 'prospects' ? r.sector : labels[r.status as Account['status']]}</td>
            <td>{view === 'prospects' ? <span className={'q-score '+(Number(r.icp_score) >= threshold ? 'q-high' : '')}>{r.icp_score}</span> : byName.get(String(r.company))?.confidence}</td>
          </tr>)}</tbody></table> : <p className="q-empty">No accounts match your filters.</p>)}
        </section>
        <aside className="q-aside">
          <section className="q-panel q-side"><p className="q-kicker">Prioritisation</p><h2>Sector concentration</h2><p>High-priority accounts as a share of each sector's prospects.</p><div className="q-bars">{sectorRows.map(r => <div key={String(r.sector)}><div><strong>{r.sector}</strong><span>{r.high_priority} / {r.prospects}</span></div><meter aria-label={String(r.sector)} min={0} max={Number(r.prospects)} value={Number(r.high_priority)}/><small>Mean ICP {r.mean_score}</small></div>)}</div></section>
          <section className="q-panel q-side"><p className="q-kicker">Customer evidence</p><h2>Start with one critical flow</h2><p>Quash reports a collections regression run dropping from 7 hours to 55 minutes at RocketPay, using checks across the app, backend and Android devices.</p><p>Test payment confirmation with fintech teams and booking-to-status checks with travel teams.</p><a href="https://quashbugs.com/fintech" target="_blank" rel="noreferrer">Read the customer evidence <ArrowUpRight size={14}/></a></section>
        </aside>
      </div>
      <section id="method" className="q-panel q-method"><p className="q-kicker">Sift · DuckDB</p><h2>How accounts are ranked</h2><p>Each dimension is rated from 0 to 5 using public product evidence. Weighted ratings produce a score out of 100. Ties use company name. Public Quash relationships are excluded from outbound. Confirm relationship status in CRM before contacting an account.</p>
        <div className="q-rubric">{dimensions.map(d => <details key={d.key}><summary>{d.label} · {d.weight}%</summary><ol start={0}>{d.levels.map(level => <li key={level}>{level}</li>)}</ol></details>)}</div>
        <div className="q-rubric">{[['Outbound ranking', outboundSql], ['Portfolio metrics', prioritySql], ['Sector concentration', sectorSql], ['Proposed buyers', personaSql], ['Score distribution', distributionSql]].map(([name, sql]) => <details key={name}><summary>{name} SQL</summary><pre>{sql}</pre></details>)}</div>
      </section>
      <footer>Independent GTM analysis built using publicly available information. Not affiliated with Quash.</footer>
    </main>
    {active && selected && <AccountDetail key={active.company} account={active} score={Number(selected.icp_score)} close={() => setSelected(undefined)}/>}
  </div>
}
