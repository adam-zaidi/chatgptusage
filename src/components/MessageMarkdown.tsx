import { Children, isValidElement, memo, type ReactElement, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'

/**
 * CommonMark treats `\(` as an escaped parenthesis, so ChatGPT's `\(...\)` math
 * never reaches remark-math. Convert to `$...$` / `$$...$$` first.
 * Only explicit `\(...\)` and `\[...\]` pairs are touched — bare "$5" is left alone.
 */
function normalizeMathDelimiters(text: string): string {
  return text
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, m: string) => `\n\n$$\n${m.trim()}\n$$\n\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m: string) => `$${m.trim()}$`)
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const child = Children.only(children)
  if (!isValidElement(child)) return <pre>{children}</pre>

  const el = child as ReactElement<{ className?: string; children?: ReactNode }>
  const lang = /language-([\w+#-]+)/.exec(el.props.className ?? '')?.[1]

  return (
    <div className="code-block">
      {lang && <div className="code-lang">{lang}</div>}
      <pre>{child}</pre>
    </div>
  )
}

const MessageMarkdown = memo(function MessageMarkdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
        rehypePlugins={[[rehypeKatex, { errorColor: 'var(--text-secondary)', strict: false, throwOnError: false }]]}
        components={{
          pre: CodeBlock,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {normalizeMathDelimiters(text)}
      </ReactMarkdown>
    </div>
  )
})

export default MessageMarkdown

/** Plain-text preview for collapsed excerpts — avoids slicing through markdown syntax. */
export function plainPreview(text: string, limit = 600): string {
  const stripped = text
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/`[^`]+`/g, (m) => m.slice(1, -1))
    .replace(/\\\[([\s\S]*?)\\\]/g, '[math]')
    .replace(/\\\((.+?)\\\)/gs, '[math]')
    .replace(/\$\$[\s\S]*?\$\$/g, '[math]')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim()
  if (stripped.length <= limit) return stripped
  return stripped.slice(0, limit).trimEnd() + '…'
}
