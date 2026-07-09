import type { EChartsOption } from 'echarts'
import type { DailyCount, MonthlyAvgLength, MonthlyModelUsage } from '../../lib/types'

export interface ChartColors {
  text: string
  sub: string
  border: string
  surface: string
  accent: string
}

export const SERIES_PALETTE = [
  '#10a37f',
  '#5b8def',
  '#e2c541',
  '#d9730d',
  '#a06ee1',
  '#e0699e',
  '#4dd0e1',
  '#9ccc65',
  '#8d8d8d',
]

function baseAxis(c: ChartColors) {
  return {
    axisLine: { lineStyle: { color: c.border } },
    axisLabel: { color: c.sub, fontSize: 11 },
    splitLine: { lineStyle: { color: c.border } },
    axisTick: { show: false },
  }
}

function baseTooltip(c: ChartColors) {
  return {
    backgroundColor: c.surface,
    borderColor: c.border,
    textStyle: { color: c.text, fontSize: 12 },
  }
}

export type TimelineMetric = 'conversations' | 'messages' | 'words'

export function timelineOption(daily: DailyCount[], metric: TimelineMetric, c: ChartColors): EChartsOption {
  const data = daily.map((d) => [d.day, d[metric]])
  return {
    grid: { left: 48, right: 16, top: 16, bottom: 70 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    toolbox: { show: false },
    brush: {
      xAxisIndex: 0,
      brushType: 'lineX',
      brushMode: 'single',
      brushStyle: { color: 'rgba(16, 163, 127, 0.12)', borderColor: c.accent, borderWidth: 1 },
      outOfBrush: { colorAlpha: 0.35 },
      throttleType: 'debounce',
      throttleDelay: 100,
      z: 100,
    },
    xAxis: { type: 'time', ...baseAxis(c), splitLine: { show: false } },
    yAxis: { type: 'value', ...baseAxis(c) },
    dataZoom: [
      // drag on the chart is reserved for brush-selecting a period; zoom with
      // the scroll wheel or the slider below
      { type: 'inside', throttle: 50, moveOnMouseMove: false, zoomOnMouseWheel: true },
      {
        type: 'slider',
        height: 28,
        bottom: 12,
        borderColor: c.border,
        backgroundColor: 'transparent',
        fillerColor: 'rgba(16, 163, 127, 0.15)',
        handleStyle: { color: c.accent },
        moveHandleStyle: { color: c.sub },
        textStyle: { color: c.sub, fontSize: 10 },
        dataBackground: { lineStyle: { color: c.border }, areaStyle: { color: c.border } },
        selectedDataBackground: { lineStyle: { color: c.accent }, areaStyle: { color: c.accent } },
      },
    ],
    series: [
      {
        type: 'bar',
        data,
        itemStyle: { color: c.accent, borderRadius: [2, 2, 0, 0] },
        barCategoryGap: '20%',
        large: true,
      },
    ],
  }
}

export function hourHistogramOption(hist: number[], c: ChartColors): EChartsOption {
  const max = Math.max(...hist)
  return {
    grid: { left: 48, right: 16, top: 16, bottom: 32 },
    tooltip: {
      trigger: 'axis',
      ...baseTooltip(c),
      formatter: (params) => {
        const p = (params as { dataIndex: number; value: number }[])[0]
        return `${String(p.dataIndex).padStart(2, '0')}:00–${String(p.dataIndex).padStart(2, '0')}:59<br/><b>${p.value.toLocaleString()}</b> messages`
      },
    },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => `${h}`),
      ...baseAxis(c),
      splitLine: { show: false },
      axisLabel: { color: c.sub, fontSize: 11, interval: 2 },
    },
    yAxis: { type: 'value', ...baseAxis(c) },
    series: [
      {
        type: 'bar',
        data: hist.map((v) => ({
          value: v,
          itemStyle: { color: v === max ? c.accent : c.sub, borderRadius: [3, 3, 0, 0], opacity: v === max ? 1 : 0.45 },
        })),
      },
    ],
  }
}

const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Weekly-calendar layout: days of the week across the top, hours of the day running down. */
export function heatmapOption(matrix: number[][], c: ChartColors): EChartsOption {
  const data: [number, number, number][] = []
  let max = 0
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      data.push([d, h, matrix[d][h]])
      max = Math.max(max, matrix[d][h])
    }
  }
  return {
    grid: { left: 52, right: 16, top: 28, bottom: 8 },
    tooltip: {
      ...baseTooltip(c),
      formatter: (p) => {
        const v = (p as unknown as { value: [number, number, number] }).value
        return `${DOW_LABELS[v[0]]} ${String(v[1]).padStart(2, '0')}:00 — <b>${v[2].toLocaleString()}</b> messages`
      },
    },
    xAxis: {
      type: 'category',
      data: DOW_LABELS,
      position: 'top',
      ...baseAxis(c),
      splitLine: { show: false },
      axisLine: { show: false },
    },
    yAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`),
      inverse: true,
      ...baseAxis(c),
      splitLine: { show: false },
      axisLine: { show: false },
      axisLabel: { color: c.sub, fontSize: 10, interval: 2 },
    },
    visualMap: {
      min: 0,
      max: Math.max(1, max),
      show: false,
      inRange: { color: [c.surface, '#10a37f'] },
    },
    series: [
      {
        type: 'heatmap',
        data,
        itemStyle: { borderColor: 'transparent', borderWidth: 2, borderRadius: 3 },
      },
    ],
  }
}

export function lengthHistogramOption(buckets: { bucket: string; count: number }[], c: ChartColors): EChartsOption {
  return {
    grid: { left: 48, right: 16, top: 16, bottom: 32 },
    tooltip: {
      trigger: 'axis',
      ...baseTooltip(c),
      formatter: (params) => {
        const p = (params as { name: string; value: number }[])[0]
        return `${p.name} messages<br/><b>${p.value.toLocaleString()}</b> conversations`
      },
    },
    xAxis: { type: 'category', data: buckets.map((b) => b.bucket), ...baseAxis(c), splitLine: { show: false } },
    yAxis: { type: 'value', ...baseAxis(c) },
    series: [
      {
        type: 'bar',
        data: buckets.map((b) => b.count),
        itemStyle: { color: c.accent, borderRadius: [3, 3, 0, 0] },
      },
    ],
  }
}

export function sparklineOption(months: string[], counts: number[], c: ChartColors): EChartsOption {
  return {
    grid: { left: 40, right: 16, top: 10, bottom: 24 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    xAxis: { type: 'category', data: months, ...baseAxis(c), splitLine: { show: false } },
    yAxis: { type: 'value', ...baseAxis(c) },
    series: [
      {
        type: 'line',
        data: counts,
        smooth: true,
        symbol: 'none',
        lineStyle: { color: c.accent, width: 2 },
        areaStyle: { color: 'rgba(16, 163, 127, 0.12)' },
      },
    ],
  }
}

export function modelUsageOption(usage: MonthlyModelUsage, c: ChartColors): EChartsOption {
  return {
    grid: { left: 48, right: 16, top: 40, bottom: 32 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { textStyle: { color: c.sub, fontSize: 11 }, top: 0, type: 'scroll', pageTextStyle: { color: c.sub } },
    xAxis: { type: 'category', data: usage.months, ...baseAxis(c), splitLine: { show: false } },
    yAxis: { type: 'value', ...baseAxis(c) },
    series: usage.models.map((model, i) => ({
      name: model,
      type: 'bar' as const,
      stack: 'models',
      data: usage.counts[i],
      itemStyle: { color: SERIES_PALETTE[i % SERIES_PALETTE.length] },
    })),
  }
}

export function wordBarOption(words: { word: string; count: number }[], c: ChartColors): EChartsOption {
  const top = words.slice(0, 20)
  return {
    grid: { left: 100, right: 56, top: 8, bottom: 28 },
    tooltip: {
      trigger: 'axis',
      ...baseTooltip(c),
      formatter: (params) => {
        const p = (params as { name: string; value: number }[])[0]
        return `"${p.name}" — <b>${p.value.toLocaleString()}</b> times`
      },
    },
    xAxis: { type: 'value', ...baseAxis(c) },
    yAxis: {
      type: 'category',
      data: top.map((w) => w.word),
      inverse: true,
      ...baseAxis(c),
      splitLine: { show: false },
      axisLabel: { color: c.text, fontSize: 13 },
    },
    series: [
      {
        type: 'bar',
        data: top.map((w) => w.count),
        itemStyle: { color: c.accent, borderRadius: [0, 3, 3, 0] },
        label: {
          show: true,
          position: 'right',
          color: c.sub,
          fontSize: 11,
          formatter: ({ value }) => (value as number).toLocaleString(),
        },
        barCategoryGap: '30%',
      },
    ],
  }
}

export function avgLengthOption(data: MonthlyAvgLength, c: ChartColors): EChartsOption {
  return {
    grid: { left: 48, right: 16, top: 40, bottom: 32 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { textStyle: { color: c.sub, fontSize: 11 }, top: 0 },
    xAxis: { type: 'category', data: data.months, ...baseAxis(c), splitLine: { show: false } },
    yAxis: { type: 'value', name: 'words/message', nameTextStyle: { color: c.sub }, ...baseAxis(c) },
    series: [
      {
        name: 'You',
        type: 'line',
        data: data.userAvgWords,
        smooth: true,
        symbol: 'none',
        lineStyle: { color: c.accent, width: 2 },
      },
      {
        name: 'ChatGPT',
        type: 'line',
        data: data.assistantAvgWords,
        smooth: true,
        symbol: 'none',
        lineStyle: { color: '#5b8def', width: 2 },
      },
    ],
  }
}
