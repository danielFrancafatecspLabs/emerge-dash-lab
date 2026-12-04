import { Radar } from 'lucide-react'
import { OsintFrame } from '@/components/osint/OsintFrame'
import { VersaoDoOsint } from '@/components/osint/VersaoDoOsint'

export default function OsintPage() {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <Radar className="h-5 w-5 shrink-0 text-red-700" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-bold tracking-[0.08em] text-slate-800">
            OSINT
          </h1>
          <p className="truncate text-[10px] text-slate-500">
            Mapa estratégico de sinais e inteligência de fontes abertas
          </p>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <VersaoDoOsint />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <OsintFrame />
      </div>
    </div>
  )
}
