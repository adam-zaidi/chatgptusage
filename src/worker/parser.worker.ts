import { Unzip, UnzipInflate } from 'fflate'
import { parseConversations } from '../lib/parse'
import { computeStats } from '../lib/stats'
import type { RawConversation, WorkerRequest, WorkerResponse } from '../lib/types'

function post(msg: WorkerResponse) {
  self.postMessage(msg)
}

const CONV_FILE_RE = /^conversations(-\d+)?\.json$/i

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((a, c) => a + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

/** Stream-unzip, extracting only conversations*.json entries (skips the huge .dat attachments). */
async function extractFromZip(file: File): Promise<{ name: string; data: Uint8Array }[]> {
  const results: { name: string; data: Uint8Array }[] = []
  const filePromises: Promise<void>[] = []

  const unzipper = new Unzip()
  unzipper.register(UnzipInflate)
  unzipper.onfile = (f) => {
    const base = f.name.split('/').pop() ?? ''
    if (!CONV_FILE_RE.test(base)) return
    const chunks: Uint8Array[] = []
    filePromises.push(
      new Promise<void>((resolve, reject) => {
        f.ondata = (err, data, final) => {
          if (err) return reject(err)
          chunks.push(data)
          if (final) {
            results.push({ name: base, data: concat(chunks) })
            resolve()
          }
        }
        f.start()
      }),
    )
  }

  const reader = file.stream().getReader()
  let read = 0
  let lastPct = -1
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    read += value.byteLength
    const pct = Math.floor((read / file.size) * 100)
    if (pct !== lastPct) {
      lastPct = pct
      post({ type: 'progress', stage: 'Reading export ZIP', percent: pct * 0.5, detail: `${pct}% of archive scanned` })
    }
    unzipper.push(value, false)
  }
  unzipper.push(new Uint8Array(0), true)
  await Promise.all(filePromises)
  return results
}

async function process(files: File[]) {
  const jsonBuffers: { name: string; data: Uint8Array }[] = []

  const zipFiles = files.filter((f) => f.name.toLowerCase().endsWith('.zip'))
  const jsonFiles = files.filter((f) => CONV_FILE_RE.test(f.name.split('/').pop() ?? ''))

  if (zipFiles.length === 0 && jsonFiles.length === 0) {
    post({
      type: 'error',
      message:
        'No conversation data found. Drop your ChatGPT export ZIP, or the conversations.json file(s) from inside it.',
    })
    return
  }

  for (const zip of zipFiles) {
    const extracted = await extractFromZip(zip)
    jsonBuffers.push(...extracted)
  }
  for (const jf of jsonFiles) {
    post({ type: 'progress', stage: 'Reading files', percent: 30, detail: jf.name })
    jsonBuffers.push({ name: jf.name, data: new Uint8Array(await jf.arrayBuffer()) })
  }

  if (jsonBuffers.length === 0) {
    post({
      type: 'error',
      message: 'The ZIP did not contain a conversations.json file. Is this a ChatGPT data export?',
    })
    return
  }

  jsonBuffers.sort((a, b) => a.name.localeCompare(b.name))

  const decoder = new TextDecoder()
  const conversations: RawConversation[] = []
  for (let i = 0; i < jsonBuffers.length; i++) {
    const { name, data } = jsonBuffers[i]
    post({
      type: 'progress',
      stage: 'Parsing conversations',
      percent: 50 + ((i + 1) / jsonBuffers.length) * 40,
      detail: `${name} (${i + 1}/${jsonBuffers.length}) — ${conversations.length.toLocaleString()} conversations so far`,
    })
    // yield to the event loop so progress messages flush
    await new Promise((r) => setTimeout(r, 0))
    let parsed: unknown
    try {
      parsed = JSON.parse(decoder.decode(data))
    } catch {
      post({ type: 'error', message: `Could not parse ${name} — the file appears to be corrupted.` })
      return
    }
    conversations.push(...parseConversations(parsed))
  }

  post({ type: 'progress', stage: 'Computing statistics', percent: 92, detail: `${conversations.length.toLocaleString()} conversations parsed` })
  await new Promise((r) => setTimeout(r, 0))

  const stats = computeStats(conversations)
  post({ type: 'progress', stage: 'Done', percent: 100 })
  // ship the full conversations too so the dashboard can open any of them
  // in the built-in reader — still all in-memory, nothing stored
  post({ type: 'done', stats, conversations })
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  if (e.data.type === 'process') {
    process(e.data.files).catch((err: unknown) => {
      post({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong while processing.' })
    })
  }
}
