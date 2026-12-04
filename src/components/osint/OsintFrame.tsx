'use client'

import { useState, useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'

export function OsintFrame() {
  const [loaded, setLoaded] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  // Fallback: se o onLoad não disparar em 8s, esconde o placeholder
  useEffect(() => {
    if (loaded) return
    const timer = setTimeout(() => setLoaded(true), 8000)
    return () => clearTimeout(timer)
  }, [loaded])

  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-slate-950">
      {!loaded ? (
        <div className="absolute inset-0 flex items-center justify-center gap-3 text-sm font-medium text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-red-500" />
          Carregando painel OSINT…
        </div>
      ) : null}
      <iframe
        ref={iframeRef}
        title="Painel OSINT de sinais"
        src="/jira/osint-app/index.html"
        onLoad={() => setLoaded(true)}
        className="block h-full w-full border-0 bg-slate-950"
      />
    </div>
  )
}
