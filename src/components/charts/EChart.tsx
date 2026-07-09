import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

interface Props {
  option: echarts.EChartsOption
  className?: string
  /** event name -> handler, e.g. brushSelected */
  onEvents?: Record<string, (params: unknown) => void>
  /** called after every setOption — useful for dispatching actions (e.g. enabling brush cursor) */
  onReady?: (chart: echarts.ECharts) => void
}

export default function EChart({ option, className, onEvents, onReady }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const handlersRef = useRef(onEvents)
  handlersRef.current = onEvents

  useEffect(() => {
    const el = ref.current!
    const chart = echarts.init(el)
    chartRef.current = chart
    if (handlersRef.current) {
      for (const name of Object.keys(handlersRef.current)) {
        chart.on(name, (params: unknown) => handlersRef.current?.[name]?.(params))
      }
    }
    const ro = new ResizeObserver(() => chart.resize())
    ro.observe(el)
    return () => {
      ro.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.setOption(option, true)
    onReady?.(chart)
  }, [option, onReady])

  return <div ref={ref} className={className ?? 'chart-box'} />
}
