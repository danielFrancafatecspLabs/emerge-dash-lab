'use client'

// Diretorias por Experimentos: ranking das diretorias (domínio do experimento; sem ele, o da iniciativa-mãe) por
// volume de experimentos ou por benefício potencial, sempre dentro do período filtrado. Clicar abre os experimentos.

import { useMemo, useState } from 'react'
import { formatBRL } from '@/lib/mappers'
import { beneficioDe } from '@/lib/estrategia/resultados'
import type { EpicDetail } from '@/lib/types'
import { Building2, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react'
import EpicModal from './EpicModal'

interface Props {
  epics: EpicDetail[]
  /** Domínio usado quando o experimento não tem o dele (ex.: o da iniciativa-mãe). A contagem é sempre por experimento. */
  dominioReserva?: (e: EpicDetail) => string | null | undefined
}

interface Diretoria { nome: string; epics: EpicDetail[]; qtd: number; beneficio: number }
type Ordem = 'qtd' | 'beneficio'

const SEM_DOMINIO = 'Sem diretoria'
const VISIVEIS = 7
const VERMELHO = '#CC0000'

export default function MapaDiretorias({ epics, dominioReserva }: Props) {
  const [ordem, setOrdem] = useState<Ordem>('qtd')
  const [todas, setTodas] = useState(false)
  const [aberta, setAberta] = useState<Diretoria | null>(null)

  const { linhas, totalQtd, totalBeneficio } = useMemo(() => {
    const mapa = new Map<string, Diretoria>()
    for (const e of epics) {
      const nome = e.dominio?.trim() || dominioReserva?.(e)?.trim() || SEM_DOMINIO
      const d = mapa.get(nome) ?? { nome, epics: [], qtd: 0, beneficio: 0 }
      d.epics.push(e); d.qtd++; d.beneficio += beneficioDe(e)
      mapa.set(nome, d)
    }
    const valor = (d: Diretoria) => (ordem === 'qtd' ? d.qtd : d.beneficio)
    // "Sem diretoria" vai sempre para o fim: é um alerta de cadastro, não uma diretoria.
    const lista = [...mapa.values()].sort((a, b) =>
      Number(a.nome === SEM_DOMINIO) - Number(b.nome === SEM_DOMINIO) || valor(b) - valor(a) || b.qtd - a.qtd || a.nome.localeCompare(b.nome))
    return {
      linhas: lista,
      totalQtd: lista.reduce((s, d) => s + d.qtd, 0),
      totalBeneficio: lista.reduce((s, d) => s + d.beneficio, 0),
    }
  }, [epics, dominioReserva, ordem])

  if (!epics.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-gray-400">
        <Building2 size={28} strokeWidth={1.25} aria-hidden />
        <p className="text-[12px]">Nenhum experimento no período</p>
      </div>
    )
  }

  const diretorias = linhas.filter(d => d.nome !== SEM_DOMINIO).length
  const valor = (d: Diretoria) => (ordem === 'qtd' ? d.qtd : d.beneficio)
  const maximo = Math.max(...linhas.map(valor), 1)
  const total = ordem === 'qtd' ? totalQtd : totalBeneficio
  const visiveis = todas ? linhas : linhas.slice(0, VISIVEIS)

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Resumo do período + ordenação */}
      <div className="flex flex-shrink-0 items-end justify-between gap-3">
        <div className="flex items-end gap-5">
          <div className="leading-tight">
            <p className="text-[22px] font-bold tabular-nums text-gray-900">{diretorias}</p>
            <p className="text-[10.5px] text-gray-500">diretorias</p>
          </div>
          <div className="leading-tight">
            <p className="text-[22px] font-bold tabular-nums text-gray-900">{totalQtd}</p>
            <p className="text-[10.5px] text-gray-500">experimentos</p>
          </div>
          <div className="leading-tight">
            <p className="whitespace-nowrap text-[15px] font-bold tabular-nums text-gray-900">{formatBRL(totalBeneficio)}</p>
            <p className="whitespace-nowrap text-[10.5px] text-gray-500">potencial</p>
          </div>
        </div>
        <div role="tablist" aria-label="Ordenar diretorias" className="flex flex-shrink-0 rounded-full bg-gray-100 p-0.5">
          {([['qtd', 'Experimentos'], ['beneficio', 'Benefício']] as const).map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={ordem === id} onClick={() => setOrdem(id)}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${ordem === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {/* Ranking */}
      <ol className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto">
        {visiveis.map((d, i) => {
          const sem = d.nome === SEM_DOMINIO
          const largura = Math.max((valor(d) / maximo) * 100, 2)
          const share = total > 0 ? Math.round((valor(d) / total) * 100) : 0
          return (
            <li key={d.nome}>
              <button type="button" onClick={() => setAberta(d)}
                title={`${d.nome}: ${d.qtd} experimento${d.qtd === 1 ? '' : 's'} · ${formatBRL(d.beneficio)} de benefício potencial`}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-[7px] text-left transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CC0000]/40">
                <span className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${sem ? 'bg-gray-100 text-gray-400' : i < 3 ? 'bg-[#CC0000] text-white' : 'bg-red-50 text-[#CC0000]'}`}>
                  {sem ? '?' : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`truncate text-[12px] font-semibold ${sem ? 'italic text-gray-400' : 'text-gray-800'}`}>{d.nome}</span>
                    <span className="flex-shrink-0 text-[11px] tabular-nums text-gray-500">
                      {ordem === 'qtd'
                        ? <><strong className="text-[12px] text-gray-900">{d.qtd}</strong> exp · {formatBRL(d.beneficio)}</>
                        : <><strong className="text-[12px] text-gray-900">{formatBRL(d.beneficio)}</strong> · {d.qtd} exp</>}
                    </span>
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <span className="block h-full rounded-full transition-[width] duration-500"
                        style={{ width: `${largura}%`, background: sem ? '#D1D5DB' : VERMELHO, opacity: sem ? 1 : i < 3 ? 1 : 0.55 }} />
                    </span>
                    <span className="w-8 flex-shrink-0 text-right text-[10px] tabular-nums text-gray-400">{share}%</span>
                  </span>
                </span>
                <ChevronRight size={14} className="flex-shrink-0 text-gray-300 transition-colors group-hover:text-[#CC0000]" aria-hidden />
              </button>
            </li>
          )
        })}
      </ol>

      {linhas.length > VISIVEIS && (
        <button type="button" onClick={() => setTodas(v => !v)}
          className="flex flex-shrink-0 items-center justify-center gap-1 rounded-lg border border-gray-200 py-1.5 text-[11px] font-semibold text-gray-600 transition-colors hover:border-[#CC0000]/40 hover:text-[#CC0000]">
          {todas ? <><ChevronUp size={13} aria-hidden /> Mostrar menos</> : <><ChevronDown size={13} aria-hidden /> Ver todas as {linhas.length} diretorias</>}
        </button>
      )}

      {aberta && <EpicModal title={`Experimentos de ${aberta.nome}`} epics={aberta.epics} onClose={() => setAberta(null)} />}
    </div>
  )
}
