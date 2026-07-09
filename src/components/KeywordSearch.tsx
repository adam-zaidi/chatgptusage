import { useDeferredValue, useMemo, useState } from 'react'
import type { SearchableMessage } from '../lib/types'
import EChart from './charts/EChart'
import { sparklineOption, type ChartColors } from './charts/options'

interface Props {
  searchable: SearchableMessage[]
  colors: ChartColors
  onOpenConversation: (id: string) => void
}

const PAGE = 25

function snippet(text: string, query: string, radius = 90): { before: string; match: string; after: string } {
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx < 0) return { before: text.slice(0, radius * 2), match: '', after: '' }
  const start = Math.max(0, idx - radius)
  const end = Math.min(text.length, idx + query.length + radius)
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, idx),
    match: text.slice(idx, idx + query.length),
    after: text.slice(idx + query.length, end) + (end < text.length ? '…' : ''),
  }
}

export default function KeywordSearch({ searchable, colors, onOpenConversation }: Props) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const deferred = useDeferredValue(query)

  const results = useMemo(() => {
    const q = deferred.trim().toLowerCase()
    if (q.length < 2) return null
    return searchable.filter((m) => m.text.toLowerCase().includes(q))
  }, [searchable, deferred])

  const spark = useMemo(() => {
    if (!results || results.length === 0) return null
    const byMonth = new Map<string, number>()
    for (const m of results) {
      const d = new Date(m.t * 1000)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      byMonth.set(key, (byMonth.get(key) ?? 0) + 1)
    }
    // fill month gaps between first and last occurrence
    const keys = [...byMonth.keys()].sort()
    const months: string[] = []
    const counts: number[] = []
    const [fy, fm] = keys[0].split('-').map(Number)
    const [ly, lm] = keys[keys.length - 1].split('-').map(Number)
    for (let y = fy, m = fm; y < ly || (y === ly && m <= lm); m === 12 ? (y++, (m = 1)) : m++) {
      const key = `${y}-${String(m).padStart(2, '0')}`
      months.push(key)
      counts.push(byMonth.get(key) ?? 0)
    }
    return { months, counts }
  }, [results])

  return (
    <div>
      <div className="composer">
        <input
          type="text"
          placeholder="Search everything you've asked…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(PAGE)
          }}
          aria-label="Search your messages"
        />
        <button className="send" aria-hidden="true" tabIndex={-1}>
          ↑
        </button>
      </div>

      {results && (
        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {results.length.toLocaleString()} message{results.length === 1 ? '' : 's'} mention "{deferred.trim()}"
          </div>
          {spark && results.length > 0 && (
            <EChart option={sparklineOption(spark.months, spark.counts, colors)} className="chart-box short" />
          )}
          {results.slice(0, limit).map((m, i) => {
            const s = snippet(m.text, deferred.trim())
            return (
              <div className="search-result" key={`${m.t}-${i}`}>
                <div className="sr-meta">
                  {new Date(m.t * 1000).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  · "
                  <button className="conv-link" onClick={() => onOpenConversation(m.convId)}>
                    {m.title}
                  </button>
                  "
                </div>
                <div>
                  {s.before}
                  <mark>{s.match}</mark>
                  {s.after}
                </div>
              </div>
            )
          })}
          {results.length > limit && (
            <div style={{ textAlign: 'center', paddingTop: 12 }}>
              <button className="btn btn-ghost" onClick={() => setLimit((l) => l + PAGE * 2)}>
                Show more ({(results.length - limit).toLocaleString()} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
