interface Props {
  stage: string
  percent: number
  detail: string
}

export default function ProcessingScreen({ stage, percent, detail }: Props) {
  return (
    <div className="screen-center">
      <div className="thinking-dot" />
      <div className="processing-stage">{stage}</div>
      <div className="processing-detail">{detail}</div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(2, percent))}%` }} />
      </div>
    </div>
  )
}
