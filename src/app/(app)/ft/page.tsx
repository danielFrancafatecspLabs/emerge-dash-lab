import { Telescope } from 'lucide-react'
import { FtExplorer } from '@/components/ft/FtExplorer'

export default function FtPage() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <Telescope className="h-5 w-5 shrink-0 text-red-700" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-bold tracking-[0.08em] text-slate-800">
            CATÁLOGO DE SINAIS
          </h1>
          <p className="truncate text-[10px] text-slate-500">
            Future Thinking · sinais, watchlist e notas analíticas do beOn Labs
          </p>
        </div>
      </div>
      <div className="flex-1">
        <FtExplorer />
      </div>
    </div>
  )
}
