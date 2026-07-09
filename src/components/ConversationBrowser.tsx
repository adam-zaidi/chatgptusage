import { useDeferredValue, useMemo, useState } from 'react'
import type { RawConversation } from '../lib/types'

interface Props {
  conversations: RawConversation[]
  onOpen: (id: string) => void
}

const RECENT = 10

export default function ConversationBrowser({ conversations, onOpen }: Props) {
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)

  const sorted = useMemo(() => [...conversations].sort((a, b) => b.create - a.create), [conversations])

  const searching = deferred.trim().length > 0

  const results = useMemo(() => {
    const q = deferred.trim().toLowerCase()
    if (!q) return sorted.slice(0, RECENT)
    return sorted.filter((c) => c.title.toLowerCase().includes(q))
  }, [sorted, deferred])

  return (
    <div>
      <div className="composer">
        <input
          type="text"
          placeholder="Search conversations by title…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search conversations by title"
        />
        <button className="send" aria-hidden="true" tabIndex={-1}>
          ↑
        </button>
      </div>
      <div className="card">
        <div style={{ fontWeight: 600, marginBottom: 4 }}>
          {searching
            ? `${results.length.toLocaleString()} conversation${results.length === 1 ? '' : 's'} matching "${deferred.trim()}"`
            : `Your ${RECENT} most recent conversations`}
        </div>
        {results.map((c) => (
          <div className="conv-row" key={c.id || c.title + c.create}>
            <button className="conv-link" onClick={() => onOpen(c.id)}>
              {c.title}
            </button>
            <span className="meta">
              {c.create
                ? new Date(c.create * 1000).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : ''}{' '}
              · {c.msgs.length} msgs
            </span>
          </div>
        ))}
        {!searching && conversations.length > RECENT && (
          <div style={{ color: 'var(--text-secondary)', fontSize: 13, paddingTop: 12, textAlign: 'center' }}>
            Search above to find any of your {conversations.length.toLocaleString()} other conversations
          </div>
        )}
      </div>
    </div>
  )
}
