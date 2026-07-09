import type { Stats } from './types'

const fmt = (n: number) => Math.round(n).toLocaleString()

/** Render a shareable summary card to a canvas and trigger a PNG download. Fully client-side. */
export function downloadShareCard(stats: Stats, peakHour: number) {
  const W = 1200
  const H = 630
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#212121'
  ctx.fillRect(0, 0, W, H)

  const font = (size: number, weight = 400) =>
    `${weight} ${size}px ui-sans-serif, -apple-system, "Segoe UI", Helvetica, sans-serif`

  // header
  ctx.fillStyle = '#ececec'
  ctx.font = font(30, 600)
  ctx.fillText('My ChatGPT Stats', 64, 88)
  ctx.fillStyle = '#b4b4b4'
  ctx.font = font(20)
  const from = new Date(stats.firstDate * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
  const to = new Date(stats.lastDate * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
  ctx.fillText(`${from} — ${to}`, 64, 122)

  // divider
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.beginPath()
  ctx.moveTo(64, 150)
  ctx.lineTo(W - 64, 150)
  ctx.stroke()

  const cells: [string, string][] = [
    [fmt(stats.totalConversations), 'conversations'],
    [fmt(stats.totalMessages), 'messages'],
    [fmt(stats.userWords), 'words written'],
    [`${stats.longestStreak} days`, 'longest streak'],
    [`${String(peakHour).padStart(2, '0')}:00`, 'favorite hour'],
    [fmt(stats.activeDays), 'active days'],
  ]
  cells.forEach(([value, label], i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const x = 64 + col * 370
    const y = 250 + row * 160
    ctx.fillStyle = '#10a37f'
    ctx.font = font(52, 600)
    ctx.fillText(value, x, y)
    ctx.fillStyle = '#b4b4b4'
    ctx.font = font(22)
    ctx.fillText(label, x, y + 38)
  })

  ctx.fillStyle = '#5d5d5d'
  ctx.font = font(18)
  ctx.fillText('Computed 100% locally — no data ever left the browser', 64, H - 48)

  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'my-chatgpt-stats.png'
  a.click()
}
