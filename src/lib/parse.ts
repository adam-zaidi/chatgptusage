import type { RawConversation, RawMessage } from './types'

interface ExportMessageNode {
  message: {
    author?: { role?: string }
    content?: { content_type?: string; parts?: unknown[]; text?: string }
    create_time?: number | null
    metadata?: { model_slug?: string; is_visually_hidden_from_conversation?: boolean }
  } | null
}

interface ExportConversation {
  id?: string
  conversation_id?: string
  title?: string
  create_time?: number
  mapping?: Record<string, ExportMessageNode>
}

function extractText(content: { content_type?: string; parts?: unknown[]; text?: string } | undefined): string {
  if (!content) return ''
  if (typeof content.text === 'string') return content.text
  if (Array.isArray(content.parts)) {
    return content.parts
      .map((p) => {
        if (typeof p === 'string') return p
        // multimodal parts can be objects (image pointers, audio, etc.)
        if (p && typeof p === 'object' && 'text' in p && typeof (p as { text: unknown }).text === 'string') {
          return (p as { text: string }).text
        }
        return ''
      })
      .join(' ')
      .trim()
  }
  return ''
}

/** Parse one conversations JSON array (already JSON.parse'd) into compact conversations. */
export function parseConversations(data: unknown): RawConversation[] {
  if (!Array.isArray(data)) return []
  const out: RawConversation[] = []
  for (const conv of data as ExportConversation[]) {
    if (!conv || typeof conv !== 'object' || !conv.mapping) continue
    const create = typeof conv.create_time === 'number' ? conv.create_time : 0
    const msgs: RawMessage[] = []
    for (const node of Object.values(conv.mapping)) {
      const m = node?.message
      if (!m) continue
      const role = m.author?.role
      if (role !== 'user' && role !== 'assistant') continue
      if (m.metadata?.is_visually_hidden_from_conversation) continue
      const text = extractText(m.content)
      // skip completely empty assistant placeholder nodes
      if (!text && role === 'assistant') continue
      msgs.push({
        role,
        text,
        t: typeof m.create_time === 'number' ? m.create_time : null,
        model: role === 'assistant' ? (m.metadata?.model_slug ?? undefined) : undefined,
      })
    }
    msgs.sort((a, b) => (a.t ?? create) - (b.t ?? create))
    out.push({
      id: conv.conversation_id ?? conv.id ?? '',
      title: conv.title || 'Untitled',
      create,
      msgs,
    })
  }
  return out
}
