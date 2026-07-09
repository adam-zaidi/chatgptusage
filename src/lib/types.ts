export interface RawMessage {
  role: 'user' | 'assistant'
  text: string
  /** unix seconds, may be null for some legacy messages */
  t: number | null
  model?: string
}

export interface RawConversation {
  id: string
  title: string
  create: number
  msgs: RawMessage[]
}

export interface DailyCount {
  /** YYYY-MM-DD in local time */
  day: string
  conversations: number
  messages: number
  words: number
}

export interface MonthlyModelUsage {
  months: string[]
  models: string[]
  /** counts[modelIdx][monthIdx] */
  counts: number[][]
}

export interface MonthlyAvgLength {
  months: string[]
  userAvgWords: number[]
  assistantAvgWords: number[]
}

export interface SearchableMessage {
  /** unix seconds */
  t: number
  /** conversation title */
  title: string
  /** conversation id, for opening the full conversation */
  convId: string
  text: string
}

export interface FirstExchange {
  date: number
  conversationTitle: string
  convId: string
  userText: string
  assistantText: string | null
}

export interface LongestConversation {
  title: string
  convId: string
  messageCount: number
  wordCount: number
  date: number
}

export interface BusiestDay {
  day: string
  messages: number
  topConversations: { id: string; title: string }[]
}

export interface Stats {
  totalConversations: number
  totalMessages: number
  userMessages: number
  assistantMessages: number
  userWords: number
  assistantWords: number
  firstDate: number
  lastDate: number
  activeDays: number

  firstExchange: FirstExchange | null

  daily: DailyCount[]
  hourHistogram: number[] // 24
  dowHourHeatmap: number[][] // [7][24], 0 = Monday

  avgMessagesPerConversation: number
  medianMessagesPerConversation: number
  lengthHistogram: { bucket: string; count: number }[]
  longestConversation: LongestConversation | null

  longestStreak: number
  longestStreakEnd: string | null
  currentStreak: number
  busiestDay: BusiestDay | null

  nightOwlPct: number // 00:00–05:00
  earlyBirdPct: number // 05:00–09:00

  topWords: { word: string; count: number }[]
  pleaseCount: number
  thanksCount: number
  questionRatio: number

  monthlyModelUsage: MonthlyModelUsage
  monthlyAvgLength: MonthlyAvgLength

  /** all user messages, for keyword search on the main thread */
  searchable: SearchableMessage[]
}

export type WorkerRequest = { type: 'process'; files: File[] }

export type WorkerResponse =
  | { type: 'progress'; stage: string; percent: number; detail?: string }
  | { type: 'done'; stats: Stats; conversations: RawConversation[] }
  | { type: 'error'; message: string }
