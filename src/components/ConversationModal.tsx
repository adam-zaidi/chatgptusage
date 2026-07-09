import { useEffect } from 'react'
import type { RawConversation } from '../lib/types'
import OpenAIMark from './OpenAIMark'
import MessageMarkdown from './MessageMarkdown'

interface Props {
  conv: RawConversation
  onClose: () => void
}

function fmtTime(unixSeconds: number | null, fallback: number): string {
  const t = unixSeconds ?? fallback
  if (!t) return ''
  return new Date(t * 1000).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ConversationModal({ conv, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={conv.title} onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div style={{ minWidth: 0 }}>
            <div className="modal-title">{conv.title}</div>
            <div className="modal-meta">
              {conv.create
                ? new Date(conv.create * 1000).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : ''}{' '}
              · {conv.msgs.length.toLocaleString()} messages
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close conversation">
            ✕
          </button>
        </header>
        <div className="modal-body">
          {conv.msgs.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="chat-user" title={fmtTime(m.t, conv.create)}>
                {m.text ? <MessageMarkdown text={m.text} /> : <span className="msg-empty">[image or attachment]</span>}
              </div>
            ) : (
              <div key={i} className="chat-assistant" title={fmtTime(m.t, conv.create)}>
                <div className="avatar">
                  <OpenAIMark size={18} />
                </div>
                <div className="chat-assistant-bubble">
                  {m.text ? (
                    <MessageMarkdown text={m.text} />
                  ) : (
                    <span className="msg-empty">[image or attachment]</span>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  )
}
