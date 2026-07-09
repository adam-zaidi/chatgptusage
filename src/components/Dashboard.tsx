import { useCallback, useMemo, useState } from 'react'
import type * as echarts from 'echarts'
import type { RawConversation, Stats } from '../lib/types'
import EChart from './charts/EChart'
import {
  avgLengthOption,
  heatmapOption,
  hourHistogramOption,
  lengthHistogramOption,
  modelUsageOption,
  timelineOption,
  wordBarOption,
  type ChartColors,
  type TimelineMetric,
} from './charts/options'
import KeywordSearch from './KeywordSearch'
import ConversationBrowser from './ConversationBrowser'
import ConversationModal from './ConversationModal'
import MessageMarkdown, { plainPreview } from './MessageMarkdown'
import OpenAIMark from './OpenAIMark'
import SideNav, { type NavSection } from './SideNav'
import { downloadShareCard } from '../lib/shareCard'

const PALETTES: Record<'dark' | 'light', ChartColors> = {
  dark: { text: '#ececec', sub: '#b4b4b4', border: 'rgba(255,255,255,0.1)', surface: '#2f2f2f', accent: '#10a37f' },
  light: { text: '#0d0d0d', sub: '#5d5d5d', border: 'rgba(0,0,0,0.1)', surface: '#ececec', accent: '#10a37f' },
}

const fmt = (n: number) => Math.round(n).toLocaleString()

function fmtDate(unixSeconds: number, opts?: Intl.DateTimeFormatOptions) {
  return new Date(unixSeconds * 1000).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...opts,
  })
}

function ExpandableText({ text, limit = 600 }: { text: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false)
  if (text.length <= limit && !text.includes('```') && !text.includes('\\(')) {
    return <MessageMarkdown text={text} />
  }
  return (
    <>
      {expanded ? (
        <MessageMarkdown text={text} />
      ) : (
        <p className="md-preview">{plainPreview(text, limit)}</p>
      )}
      <button
        className="btn-ghost btn"
        style={{ padding: '2px 12px', fontSize: 13, marginTop: 8, display: 'inline-block' }}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'Show less' : 'Show more'}
      </button>
    </>
  )
}

interface Props {
  stats: Stats
  conversations: RawConversation[]
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onReset: () => void
}

interface BrushSelectedParams {
  batch?: { areas?: { coordRange?: [number, number] }[] }[]
}

export default function Dashboard({ stats, conversations, theme, onToggleTheme, onReset }: Props) {
  const c = PALETTES[theme]
  const [metric, setMetric] = useState<TimelineMetric>('messages')
  const [brushRange, setBrushRange] = useState<[number, number] | null>(null)
  const [wordView, setWordView] = useState<'cloud' | 'chart'>('cloud')
  const [openConvId, setOpenConvId] = useState<string | null>(null)

  const convById = useMemo(() => {
    const map = new Map<string, RawConversation>()
    for (const conv of conversations) map.set(conv.id, conv)
    return map
  }, [conversations])
  const openConv = openConvId ? (convById.get(openConvId) ?? null) : null

  const timelineEvents = useMemo(
    () => ({
      brushSelected: (params: unknown) => {
        const range = (params as BrushSelectedParams).batch?.[0]?.areas?.[0]?.coordRange
        setBrushRange(range ? [range[0], range[1]] : null)
      },
    }),
    [],
  )

  // keep the brush cursor active so dragging on the chart selects a period
  const onTimelineReady = useCallback((chart: echarts.ECharts) => {
    chart.dispatchAction({
      type: 'takeGlobalCursor',
      key: 'brush',
      brushOption: { brushType: 'lineX', brushMode: 'single' },
    })
  }, [])

  const selection = useMemo(() => {
    if (!brushRange) return null
    const [from, to] = brushRange
    let conversations = 0
    let messages = 0
    let words = 0
    let activeDays = 0
    for (const d of stats.daily) {
      const t = new Date(d.day + 'T12:00:00').getTime()
      if (t >= from && t <= to) {
        conversations += d.conversations
        messages += d.messages
        words += d.words
        activeDays++
      }
    }
    const totalDays = Math.max(1, Math.round((to - from) / 86400_000))
    return { from, to, conversations, messages, words, activeDays, totalDays }
  }, [brushRange, stats.daily])

  const timeline = useMemo(() => timelineOption(stats.daily, metric, c), [stats.daily, metric, c])
  const hourHist = useMemo(() => hourHistogramOption(stats.hourHistogram, c), [stats.hourHistogram, c])
  const heatmap = useMemo(() => heatmapOption(stats.dowHourHeatmap, c), [stats.dowHourHeatmap, c])
  const lengthHist = useMemo(() => lengthHistogramOption(stats.lengthHistogram, c), [stats.lengthHistogram, c])
  const modelUsage = useMemo(() => modelUsageOption(stats.monthlyModelUsage, c), [stats.monthlyModelUsage, c])
  const wordBars = useMemo(() => wordBarOption(stats.topWords, c), [stats.topWords, c])
  const avgLength = useMemo(() => avgLengthOption(stats.monthlyAvgLength, c), [stats.monthlyAvgLength, c])

  const peakHour = stats.hourHistogram.indexOf(Math.max(...stats.hourHistogram))
  const daysSinceFirst = stats.firstDate ? Math.floor((Date.now() / 1000 - stats.firstDate) / 86400) : 0
  const maxWordCount = stats.topWords[0]?.count ?? 1

  const navSections = useMemo<NavSection[]>(() => {
    const s: NavSection[] = [
      { id: 'glance', label: 'At a glance' },
      ...(stats.firstExchange ? [{ id: 'first-message', label: 'First message' }] : []),
      { id: 'timeline', label: 'Usage over time' },
      { id: 'time-of-day', label: 'When you chat' },
      { id: 'length', label: 'Conversation length' },
      { id: 'search', label: 'Search questions' },
      { id: 'browse', label: 'Browse chats' },
      { id: 'models', label: 'Models' },
      { id: 'msg-length', label: 'Message length' },
      { id: 'fun-facts', label: 'Fun facts' },
      ...(stats.topWords.length > 0 ? [{ id: 'words', label: 'Favorite words' }] : []),
    ]
    return s
  }, [stats.firstExchange, stats.topWords.length])

  return (
    <div>
      <header className="topbar">
        <div className="brand">
          <OpenAIMark />
          Your ChatGPT Stats
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="icon-btn" onClick={onToggleTheme} title="Toggle theme" aria-label="Toggle theme">
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <button className="btn btn-ghost" onClick={() => downloadShareCard(stats, peakHour)}>
            Download card
          </button>
          <button className="btn btn-ghost" onClick={onReset}>
            Start over
          </button>
        </div>
      </header>

      <SideNav sections={navSections} />

      <main className="column">
        {/* hero summary */}
        <section id="glance" className="dash-section">
          <h2>At a glance</h2>
          <p className="section-sub">
            {fmtDate(stats.firstDate)} — {fmtDate(stats.lastDate)}
          </p>
          <p className="interact-hint" style={{ margin: '0 0 16px' }}>
            Tip: <span style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>underlined</span> conversation
            titles anywhere on this page are clickable — open any of them to read the full conversation.
          </p>
          <div className="card-grid">
            <div className="stat-card">
              <div className="stat-value">{fmt(stats.totalConversations)}</div>
              <div className="stat-label">conversations</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{fmt(stats.totalMessages)}</div>
              <div className="stat-label">messages</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{fmt(stats.userWords)}</div>
              <div className="stat-label">words you wrote</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{fmt(stats.assistantWords)}</div>
              <div className="stat-label">words ChatGPT wrote</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{fmt(daysSinceFirst)}</div>
              <div className="stat-label">days since first chat</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{fmt(stats.activeDays)}</div>
              <div className="stat-label">active days</div>
            </div>
          </div>
        </section>

        {/* first message */}
        {stats.firstExchange && (
          <section id="first-message" className="dash-section">
            <h2>Where it all began</h2>
            <p className="section-sub">The very first thing you said to ChatGPT</p>
            <div className="chat-meta">
              {fmtDate(stats.firstExchange.date, { hour: '2-digit', minute: '2-digit' })} · "
              <button className="conv-link" onClick={() => setOpenConvId(stats.firstExchange!.convId)}>
                {stats.firstExchange.conversationTitle}
              </button>
              "
            </div>
            <div className="chat-exchange">
              <div className="chat-user">
                <ExpandableText text={stats.firstExchange.userText} />
              </div>
              {stats.firstExchange.assistantText && (
                <div className="chat-assistant">
                  <div className="avatar">
                    <OpenAIMark size={18} />
                  </div>
                  <div className="chat-assistant-bubble">
                    <ExpandableText text={stats.firstExchange.assistantText} />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* usage over time */}
        <section id="timeline" className="dash-section">
          <h2>Usage over time</h2>
          <p className="section-sub">
            Drag across the chart to total up a period · zoom with the scroll wheel or the slider below
          </p>
          <div className="segmented" role="tablist">
            {(['messages', 'conversations', 'words'] as TimelineMetric[]).map((m) => (
              <button key={m} className={metric === m ? 'active' : ''} onClick={() => setMetric(m)}>
                {m[0].toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
          <EChart option={timeline} className="chart-box tall" onEvents={timelineEvents} onReady={onTimelineReady} />
          <div className="selection-summary card" data-active={selection ? 'true' : 'false'}>
            {selection ? (
              <>
                <div style={{ fontWeight: 600 }}>
                  {new Date(selection.from).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  —{' '}
                  {new Date(selection.to).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  · {fmt(selection.totalDays)} days
                </div>
                <div style={{ color: c.sub, fontSize: 14, marginTop: 4 }}>
                  {fmt(selection.conversations)} conversations · {fmt(selection.messages)} messages ·{' '}
                  {fmt(selection.words)} words · active on {fmt(selection.activeDays)} of those days (
                  {selection.activeDays
                    ? `~${(selection.messages / Math.max(1, selection.activeDays)).toFixed(1)} messages per active day`
                    : 'no activity'}
                  )
                </div>
              </>
            ) : (
              <div style={{ color: c.sub, fontSize: 14 }}>
                Tip: click and drag across the chart to see your accumulated usage for that period.
              </div>
            )}
          </div>
        </section>

        {/* time of day */}
        <section id="time-of-day" className="dash-section">
          <h2>When you chat</h2>
          <p className="section-sub">
            Your favorite hour is <strong style={{ color: c.text }}>{String(peakHour).padStart(2, '0')}:00</strong> —
            {' '}{stats.nightOwlPct >= 15
              ? 'a true night owl.'
              : stats.earlyBirdPct >= 15
                ? 'an early bird.'
                : 'solidly a daytime user.'}
          </p>
          <EChart option={hourHist} className="chart-box short" />
          <div style={{ height: 24 }} />
          <EChart option={heatmap} className="chart-box heatmap" />
        </section>

        {/* conversation length */}
        <section id="length" className="dash-section">
          <h2>Conversation length</h2>
          <p className="section-sub">
            Average {stats.avgMessagesPerConversation.toFixed(1)} messages per conversation, median{' '}
            {stats.medianMessagesPerConversation}
          </p>
          <EChart option={lengthHist} className="chart-box short" />
          {stats.longestConversation && (
            <div className="card" style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600 }}>
                Longest conversation: "
                <button className="conv-link" onClick={() => setOpenConvId(stats.longestConversation!.convId)}>
                  {stats.longestConversation.title}
                </button>
                "
              </div>
              <div style={{ color: c.sub, fontSize: 14, marginTop: 4 }}>
                {fmt(stats.longestConversation.messageCount)} messages · {fmt(stats.longestConversation.wordCount)}{' '}
                words · started {fmtDate(stats.longestConversation.date)}
              </div>
            </div>
          )}
        </section>

        {/* keyword search */}
        <section id="search" className="dash-section">
          <h2>Search your questions</h2>
          <p className="section-sub">
            Find any keyword across everything you've ever asked — click a conversation title to read it in full
          </p>
          <KeywordSearch searchable={stats.searchable} colors={c} onOpenConversation={setOpenConvId} />
        </section>

        {/* conversation browser */}
        <section id="browse" className="dash-section">
          <h2>Browse conversations</h2>
          <p className="section-sub">
            {stats.totalConversations <= 10
              ? 'Click any conversation to read it in full'
              : `Your 10 most recent conversations — search by title to find any of the other ${(stats.totalConversations - 10).toLocaleString()}`}
          </p>
          <ConversationBrowser conversations={conversations} onOpen={setOpenConvId} />
        </section>

        {/* models */}
        <section id="models" className="dash-section">
          <h2>Models over time</h2>
          <p className="section-sub">Your personal history of ChatGPT, one model era at a time</p>
          <EChart option={modelUsage} className="chart-box" />
        </section>

        {/* message length trend */}
        <section id="msg-length" className="dash-section">
          <h2>Message length trend</h2>
          <p className="section-sub">Average words per message — do your prompts keep getting longer?</p>
          <EChart option={avgLength} className="chart-box short" />
        </section>

        {/* fun facts */}
        <section id="fun-facts" className="dash-section">
          <h2>Fun facts</h2>
          <div className="fun-grid">
            <div className="fun-card">
              <div className="fun-emoji">🔥</div>
              <div className="fun-title">{stats.longestStreak}-day streak</div>
              <div className="fun-desc">
                Your longest run of consecutive days
                {stats.longestStreakEnd ? `, ending ${stats.longestStreakEnd}` : ''}.
                {stats.currentStreak > 1 ? ` Currently on a ${stats.currentStreak}-day streak.` : ''}
              </div>
            </div>
            {stats.busiestDay && (
              <div className="fun-card">
                <div className="fun-emoji">📈</div>
                <div className="fun-title">Busiest day: {stats.busiestDay.day}</div>
                <div className="fun-desc">
                  {fmt(stats.busiestDay.messages)} messages in one day
                  {stats.busiestDay.topConversations.length ? (
                    <>
                      , mostly "
                      <button
                        className="conv-link"
                        onClick={() => setOpenConvId(stats.busiestDay!.topConversations[0].id)}
                      >
                        {stats.busiestDay.topConversations[0].title}
                      </button>
                      "
                    </>
                  ) : (
                    ''
                  )}
                  .
                </div>
              </div>
            )}
            <div className="fun-card">
              <div className="fun-emoji">🌙</div>
              <div className="fun-title">
                {stats.nightOwlPct.toFixed(1)}% night owl
              </div>
              <div className="fun-desc">
                Messages sent between midnight and 5am. Early-bird (5–9am) share: {stats.earlyBirdPct.toFixed(1)}%.
              </div>
            </div>
            <div className="fun-card">
              <div className="fun-emoji">🙏</div>
              <div className="fun-title">Polite {fmt(stats.pleaseCount + stats.thanksCount)} times</div>
              <div className="fun-desc">
                You said "please" {fmt(stats.pleaseCount)} times and thanked ChatGPT {fmt(stats.thanksCount)} times.
              </div>
            </div>
            <div className="fun-card">
              <div className="fun-emoji">❓</div>
              <div className="fun-title">{stats.questionRatio.toFixed(0)}% questions</div>
              <div className="fun-desc">Share of your messages containing a question mark.</div>
            </div>
            <div className="fun-card">
              <div className="fun-emoji">📚</div>
              <div className="fun-title">~{Math.max(1, Math.round(stats.assistantWords / 90000))} novels</div>
              <div className="fun-desc">
                ChatGPT wrote {fmt(stats.assistantWords)} words for you — about{' '}
                {Math.max(1, Math.round(stats.assistantWords / 90000))} full-length novels.
              </div>
            </div>
          </div>
        </section>

        {/* word cloud */}
        {stats.topWords.length > 0 && (
          <section id="words" className="dash-section">
            <h2>Your favorite words</h2>
            <p className="section-sub">Most common words in your messages (common words removed)</p>
            <div className="segmented" role="tablist">
              <button className={wordView === 'cloud' ? 'active' : ''} onClick={() => setWordView('cloud')}>
                Word cloud
              </button>
              <button className={wordView === 'chart' ? 'active' : ''} onClick={() => setWordView('chart')}>
                Chart
              </button>
            </div>
            {wordView === 'cloud' ? (
              <div className="card word-cloud">
                {stats.topWords.map(({ word, count }) => (
                  <span
                    key={word}
                    title={`${count.toLocaleString()} times`}
                    style={{ fontSize: 13 + (count / maxWordCount) * 21 }}
                  >
                    {word}
                  </span>
                ))}
              </div>
            ) : (
              <EChart option={wordBars} className="chart-box heatmap" />
            )}
          </section>
        )}

        <p className="footer-note">
          All of this was computed locally in your browser. Nothing was uploaded or stored — refresh the page and it's
          gone.
        </p>
      </main>

      {openConv && <ConversationModal conv={openConv} onClose={() => setOpenConvId(null)} />}
    </div>
  )
}
