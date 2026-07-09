import { useCallback, useRef, useState } from 'react'

interface Props {
  onFiles: (files: File[]) => void
  error: string | null
}

export default function UploadScreen({ onFiles, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragover, setDragover] = useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragover(false)
      const files = Array.from(e.dataTransfer.files)
      if (files.length) onFiles(files)
    },
    [onFiles],
  )

  return (
    <div className="screen-center">
      <h1 className="hero-title">What did you ask ChatGPT?</h1>
      <p className="hero-sub">Upload your ChatGPT data export and explore your usage — right here in your browser.</p>

      <div
        className={`dropzone${dragover ? ' dragover' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragover(true)
        }}
        onDragLeave={() => setDragover(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
      >
        <div className="dz-icon">↑</div>
        <div className="dz-main">Drop your export here</div>
        <div className="dz-hint">
          The ZIP from ChatGPT works as-is — or the conversations.json file(s) from inside it
        </div>
        <button className="btn" type="button" onClick={(e) => { e.stopPropagation(); inputRef.current?.click() }}>
          Choose files
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".zip,.json,application/zip,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            if (files.length) onFiles(files)
            e.target.value = ''
          }}
        />
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="privacy-note">
        <span aria-hidden="true">🔒</span>
        <div>
          <strong>Your data never leaves your device.</strong> Everything is processed locally in your browser.
          Nothing is uploaded, stored, or tracked — no servers, no databases, no cookies, no personal information
          collected. Close the tab and it's all gone.
        </div>
      </div>

      <p className="howto">
        Don't have your export yet? In ChatGPT go to <strong>Settings → Data controls → Export data</strong>, then
        download the ZIP from the email you receive.
      </p>
    </div>
  )
}
