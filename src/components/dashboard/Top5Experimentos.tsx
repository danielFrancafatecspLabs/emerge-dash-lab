'use client'

// Top 5 Experimentos: os cinco experimentos com maior benefício potencial no período do filtro (sem cancelados:
// data.top5Epics vem de lib/estrategia/resultados.ts). Clicar abre o detalhe.

import { useState } from 'react'
import { ChevronRight, Trophy } from 'lucide-react'
import type { DashboardData, EpicDetail } from '@/lib/types'
import { formatBRL } from '@/lib/mappers'
import { beneficioDe, resultadosDaEstrategia } from '@/lib/estrategia/resultados'
import EpicModal, { corDoStatus } from './EpicModal'

interface Props {
  data: DashboardData
  /** Benefício potencial do período (regra do Semanal), para a participação dos cinco. */
  potencialDoPeriodo?: number
}

export default function Top5Experimentos({ data, potencialDoPeriodo: potencialInformado }: Props) {
  const [selected, setSelected] = useState<EpicDetail | null>(null)
  const top5 = data.top5Epics ?? []

  if (top5.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-center text-gray-400">
        <Trophy size={28} strokeWidth={1.25} aria-hidden />
        <p className="text-[12px]">Nenhum experimento com benefício potencial informado no período</p>
      </div>
    )
  }

  const somaTop5 = top5.reduce((s, e) => s + beneficioDe(e), 0)
  const potencialDoPeriodo = potencialInformado ?? resultadosDaEstrategia(data).beneficio
  const participacao = potencialDoPeriodo > 0 ? Math.round((somaTop5 / potencialDoPeriodo) * 100) : null
  const maior = Math.max(...top5.map(beneficioDe), 1)

  return (
    <>
      <div className="flex h-full min-h-0 flex-col gap-3">
        {/* Quanto os cinco somam e quanto isso é do potencial do período */}
        <div className="flex flex-shrink-0 items-end justify-between gap-3">
          <div className="leading-tight">
            <p className="text-[22px] font-bold tabular-nums text-gray-900">{formatBRL(somaTop5)}</p>
            <p className="text-[10.5px] text-gray-500">somados pelos {top5.length} maiores</p>
          </div>
          {participacao != null && (
            <div className="text-right leading-tight">
              <p className="text-[15px] font-bold tabular-nums text-[#CC0000]">{participacao}%</p>
              <p className="text-[10.5px] text-gray-500">do potencial do período</p>
            </div>
          )}
        </div>

        <ol className="flex min-h-0 flex-1 flex-col gap-2">
          {top5.map((e, i) => {
            const valor = beneficioDe(e)
            const largura = Math.max((valor / maior) * 100, 4)
            const cor = corDoStatus(e.status?.name ?? '')
            const onde = [e.dominio, e.timeResponsavel].filter(Boolean).join(' · ')
            return (
              <li key={e.key} className="flex min-h-0 flex-1">
                <button type="button" onClick={() => setSelected(e)} title="Ver detalhe do experimento"
                  className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors hover:border-[#CC0000]/40 hover:bg-red-50/40 ${i === 0 ? 'border-red-100 bg-red-50/50' : 'border-gray-100 bg-white'}`}>
                  <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums ${i === 0 ? 'bg-[#CC0000] text-white shadow-sm' : 'bg-red-50 text-[#CC0000] ring-1 ring-inset ring-red-100'}`}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="line-clamp-1 text-[12.5px] font-semibold text-gray-900">{e.nome}</span>
                      <span className="flex-shrink-0 text-[14px] font-bold tabular-nums text-gray-900">{formatBRL(valor)}</span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <span className="block h-full rounded-full bg-[#CC0000] transition-[width] duration-500" style={{ width: `${largura}%`, opacity: i === 0 ? 1 : 0.6 }} />
                    </span>
                    <span className="mt-1.5 flex min-w-0 items-center gap-1.5">
                      <span className="flex-shrink-0 rounded-full px-1.5 py-px text-[9.5px] font-semibold" style={{ background: cor.bg, color: cor.fg }}>{e.status?.name}</span>
                      <span className="truncate text-[10.5px] text-gray-500">{e.key}{onde ? ` · ${onde}` : ''}</span>
                    </span>
                  </span>
                  <ChevronRight size={14} className="flex-shrink-0 text-gray-300 transition-colors group-hover:text-[#CC0000]" aria-hidden />
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {selected && <EpicModal title={selected.nome} epics={[selected]} onClose={() => setSelected(null)} />}
    </>
  )
}
