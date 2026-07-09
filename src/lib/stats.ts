import type {
  BusiestDay,
  DailyCount,
  FirstExchange,
  LongestConversation,
  MonthlyAvgLength,
  MonthlyModelUsage,
  RawConversation,
  SearchableMessage,
  Stats,
} from './types'

function countWords(text: string): number {
  if (!text) return 0
  return text.split(/\s+/).filter(Boolean).length
}

function dayKey(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function monthKey(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const STOPWORDS = new Set(
  `a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just like me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves im ive dont cant wont didnt doesnt isnt arent wasnt id ill youre theyre weve whats lets us get got make want need use using would may might must shall
please thanks thank hey chatgpt gpt ok okay yes yeah`.split(/\s+/),
)

/** Longest run of consecutive days in a sorted list of YYYY-MM-DD keys. */
function computeStreaks(sortedDays: string[]): { longest: number; longestEnd: string | null; current: number } {
  if (sortedDays.length === 0) return { longest: 0, longestEnd: null, current: 0 }
  const ONE_DAY = 86400_000
  let longest = 1
  let longestEnd = sortedDays[0]
  let run = 1
  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(sortedDays[i - 1] + 'T00:00:00').getTime()
    const cur = new Date(sortedDays[i] + 'T00:00:00').getTime()
    if (cur - prev === ONE_DAY) {
      run++
    } else {
      run = 1
    }
    if (run >= longest) {
      longest = run
      longestEnd = sortedDays[i]
    }
  }
  // current streak: consecutive days ending today or yesterday
  const today = dayKey(Date.now() / 1000)
  const yesterday = dayKey(Date.now() / 1000 - 86400)
  const last = sortedDays[sortedDays.length - 1]
  let current = 0
  if (last === today || last === yesterday) {
    current = 1
    for (let i = sortedDays.length - 1; i > 0; i--) {
      const prev = new Date(sortedDays[i - 1] + 'T00:00:00').getTime()
      const cur = new Date(sortedDays[i] + 'T00:00:00').getTime()
      if (cur - prev === ONE_DAY) current++
      else break
    }
  }
  return { longest, longestEnd, current }
}

export function computeStats(conversations: RawConversation[]): Stats {
  const convs = conversations.filter((c) => c.create > 0 || c.msgs.length > 0)

  let userMessages = 0
  let assistantMessages = 0
  let userWords = 0
  let assistantWords = 0
  let firstDate = Infinity
  let lastDate = 0

  const dailyMap = new Map<string, { conversations: number; messages: number; words: number }>()
  const hourHistogram = new Array<number>(24).fill(0)
  const dowHourHeatmap: number[][] = Array.from({ length: 7 }, () => new Array<number>(24).fill(0))

  const wordCounts = new Map<string, number>()
  let pleaseCount = 0
  let thanksCount = 0
  let questionMessages = 0

  const modelMonth = new Map<string, Map<string, number>>() // model -> month -> count
  const monthLen = new Map<string, { uw: number; um: number; aw: number; am: number }>()

  const searchable: SearchableMessage[] = []
  const lengths: number[] = []
  let longestConversation: LongestConversation | null = null

  // first exchange: find conversation with earliest create time that has a user message
  let firstConv: RawConversation | null = null

  for (const conv of convs) {
    const convTime = conv.create || conv.msgs.find((m) => m.t)?.t || 0
    if (convTime > 0) {
      if (convTime < firstDate && conv.msgs.some((m) => m.role === 'user')) {
        if (!firstConv || convTime < (firstConv.create || Infinity)) firstConv = conv
      }
      firstDate = Math.min(firstDate, convTime)
      lastDate = Math.max(lastDate, convTime)
      const dk = dayKey(convTime)
      const entry = dailyMap.get(dk) ?? { conversations: 0, messages: 0, words: 0 }
      entry.conversations++
      dailyMap.set(dk, entry)
    }

    lengths.push(conv.msgs.length)
    let convWords = 0

    for (const m of conv.msgs) {
      const words = countWords(m.text)
      convWords += words
      const t = m.t ?? convTime
      if (t > 0) {
        firstDate = Math.min(firstDate, t)
        lastDate = Math.max(lastDate, t)
        const dk = dayKey(t)
        const entry = dailyMap.get(dk) ?? { conversations: 0, messages: 0, words: 0 }
        entry.messages++
        entry.words += words
        dailyMap.set(dk, entry)

        const d = new Date(t * 1000)
        hourHistogram[d.getHours()]++
        // 0 = Monday … 6 = Sunday
        dowHourHeatmap[(d.getDay() + 6) % 7][d.getHours()]++
      }

      const mk = t > 0 ? monthKey(t) : null
      if (m.role === 'user') {
        userMessages++
        userWords += words
        if (m.text.includes('?')) questionMessages++
        const lower = m.text.toLowerCase()
        pleaseCount += (lower.match(/\bplease\b/g) ?? []).length
        thanksCount += (lower.match(/\bthanks?\b|\bthank you\b/g) ?? []).length
        for (const token of lower.split(/[^a-z']+/)) {
          const w = token.replace(/'/g, '')
          if (w.length < 3 || STOPWORDS.has(w) || /^\d+$/.test(w)) continue
          wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1)
        }
        if (t > 0 && m.text) {
          searchable.push({ t, title: conv.title, convId: conv.id, text: m.text })
        }
        if (mk) {
          const e = monthLen.get(mk) ?? { uw: 0, um: 0, aw: 0, am: 0 }
          e.uw += words
          e.um++
          monthLen.set(mk, e)
        }
      } else {
        assistantMessages++
        assistantWords += words
        const model = m.model || 'unknown'
        if (mk) {
          const mm = modelMonth.get(model) ?? new Map<string, number>()
          mm.set(mk, (mm.get(mk) ?? 0) + 1)
          modelMonth.set(model, mm)
          const e = monthLen.get(mk) ?? { uw: 0, um: 0, aw: 0, am: 0 }
          e.aw += words
          e.am++
          monthLen.set(mk, e)
        }
      }
    }

    if (!longestConversation || conv.msgs.length > longestConversation.messageCount) {
      longestConversation = {
        title: conv.title,
        convId: conv.id,
        messageCount: conv.msgs.length,
        wordCount: convWords,
        date: convTime,
      }
    }
  }

  // first exchange details
  let firstExchange: FirstExchange | null = null
  if (firstConv) {
    const firstUser = firstConv.msgs.find((m) => m.role === 'user')
    if (firstUser) {
      const idx = firstConv.msgs.indexOf(firstUser)
      // long replies in old exports are split across consecutive assistant
      // messages ("continue generating") — stitch them back together
      const replyParts: string[] = []
      for (let i = idx + 1; i < firstConv.msgs.length; i++) {
        const m = firstConv.msgs[i]
        if (m.role !== 'assistant') break
        if (m.text) replyParts.push(m.text)
      }
      firstExchange = {
        date: firstUser.t ?? firstConv.create,
        conversationTitle: firstConv.title,
        convId: firstConv.id,
        userText: firstUser.text,
        assistantText: replyParts.length ? replyParts.join('\n\n') : null,
      }
    }
  }

  // daily series, sorted
  const sortedDays = [...dailyMap.keys()].sort()
  const daily: DailyCount[] = sortedDays.map((day) => ({ day, ...dailyMap.get(day)! }))

  // conversation length distribution
  lengths.sort((a, b) => a - b)
  const totalMsgs = userMessages + assistantMessages
  const avgMessagesPerConversation = convs.length ? totalMsgs / convs.length : 0
  const medianMessagesPerConversation = lengths.length
    ? lengths.length % 2
      ? lengths[(lengths.length - 1) / 2]
      : (lengths[lengths.length / 2 - 1] + lengths[lengths.length / 2]) / 2
    : 0
  const buckets: [string, (n: number) => boolean][] = [
    ['1–2', (n) => n <= 2],
    ['3–4', (n) => n <= 4],
    ['5–8', (n) => n <= 8],
    ['9–16', (n) => n <= 16],
    ['17–32', (n) => n <= 32],
    ['33–64', (n) => n <= 64],
    ['65+', () => true],
  ]
  const lengthHistogram = buckets.map(([bucket]) => ({ bucket, count: 0 }))
  for (const n of lengths) {
    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i][1](n)) {
        lengthHistogram[i].count++
        break
      }
    }
  }

  // streaks + busiest day
  const streaks = computeStreaks(sortedDays)
  let busiestDay: BusiestDay | null = null
  for (const d of daily) {
    if (!busiestDay || d.messages > busiestDay.messages) {
      busiestDay = { day: d.day, messages: d.messages, topConversations: [] }
    }
  }
  if (busiestDay) {
    const perConv = new Map<string, { title: string; count: number }>()
    for (const conv of convs) {
      for (const m of conv.msgs) {
        const t = m.t ?? conv.create
        if (t > 0 && dayKey(t) === busiestDay.day) {
          const e = perConv.get(conv.id) ?? { title: conv.title, count: 0 }
          e.count++
          perConv.set(conv.id, e)
        }
      }
    }
    busiestDay.topConversations = [...perConv.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3)
      .map(([id, e]) => ({ id, title: e.title }))
  }

  // time-of-day shares
  const hourTotal = hourHistogram.reduce((a, b) => a + b, 0)
  const nightOwlPct = hourTotal ? (hourHistogram.slice(0, 5).reduce((a, b) => a + b, 0) / hourTotal) * 100 : 0
  const earlyBirdPct = hourTotal ? (hourHistogram.slice(5, 9).reduce((a, b) => a + b, 0) / hourTotal) * 100 : 0

  // top words
  const topWords = [...wordCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([word, count]) => ({ word, count }))

  // monthly model usage: top 8 models + Other
  const allMonths = [...new Set([...monthLen.keys()])].sort()
  const modelTotals = [...modelMonth.entries()]
    .map(([model, mm]) => ({ model, total: [...mm.values()].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
  const topModels = modelTotals.slice(0, 8).map((m) => m.model)
  const hasOther = modelTotals.length > 8
  const models = hasOther ? [...topModels, 'other'] : topModels
  const counts = models.map(() => allMonths.map(() => 0))
  for (const [model, mm] of modelMonth) {
    const row = topModels.includes(model) ? models.indexOf(model) : hasOther ? models.length - 1 : -1
    if (row < 0) continue
    for (const [mk, c] of mm) {
      const col = allMonths.indexOf(mk)
      if (col >= 0) counts[row][col] += c
    }
  }
  const monthlyModelUsage: MonthlyModelUsage = { months: allMonths, models, counts }

  const monthlyAvgLength: MonthlyAvgLength = {
    months: allMonths,
    userAvgWords: allMonths.map((mk) => {
      const e = monthLen.get(mk)
      return e && e.um ? +(e.uw / e.um).toFixed(1) : 0
    }),
    assistantAvgWords: allMonths.map((mk) => {
      const e = monthLen.get(mk)
      return e && e.am ? +(e.aw / e.am).toFixed(1) : 0
    }),
  }

  searchable.sort((a, b) => a.t - b.t)

  return {
    totalConversations: convs.length,
    totalMessages: totalMsgs,
    userMessages,
    assistantMessages,
    userWords,
    assistantWords,
    firstDate: firstDate === Infinity ? 0 : firstDate,
    lastDate,
    activeDays: sortedDays.length,
    firstExchange,
    daily,
    hourHistogram,
    dowHourHeatmap,
    avgMessagesPerConversation,
    medianMessagesPerConversation,
    lengthHistogram,
    longestConversation,
    longestStreak: streaks.longest,
    longestStreakEnd: streaks.longestEnd,
    currentStreak: streaks.current,
    busiestDay,
    nightOwlPct,
    earlyBirdPct,
    topWords,
    pleaseCount,
    thanksCount,
    questionRatio: userMessages ? (questionMessages / userMessages) * 100 : 0,
    monthlyModelUsage,
    monthlyAvgLength,
    searchable,
  }
}
