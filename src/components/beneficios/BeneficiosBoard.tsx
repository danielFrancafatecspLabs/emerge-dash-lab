'use client'

// Board do controle financeiro: da esquerda para a direita, Não validado → Em validação → Validado → Rejeitado.
// Financeiro e admin arrastam o cartão para mudar o status (fica no histórico); os demais só consultam.

import { useState } from 'react'
import { GripVertical } from 'lucide-react'
import { formatBRL } from '@/lib/mappers'
import type { StatusValidacao } from '@/lib/beneficios'
import { ORDEM_VALIDACAO, potencialDe, statusDe, validadoDe } from '@/lib/beneficios-resumo'
import { PilulaSituacao, STATUS_CONFIG, type BeneficioEpicRow } from './comum'

interface Props {
  linhas: BeneficioEpicRow[]
  podeEditar: boolean
  potencialTotal: number
  onAbrir: (r: BeneficioEpicRow) => void
  onMover: (r: BeneficioEpicRow, para: StatusValidacao) => void
}

export default function BeneficiosBoard({ linhas, podeEditar, potencialTotal, onAbrir, onMover }: Props) {
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<StatusValidacao | null>(null)

  return (
    <div className="grid min-h-[520px] grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {ORDEM_VALIDACAO.map(st => {
        const cfg = STATUS_CONFIG[st]
        const Icone = cfg.icon
        const cards = linhas.filter(r => statusDe(r) === st)
        const potencial = cards.reduce((s, r) => s + potencialDe(r), 0)
        const validado = cards.reduce((s, r) => s + validadoDe(r), 0)
        const valorDaColuna = st === 'validado' ? validado : potencial
        const share = potencialTotal > 0 ? Math.round((potencial / potencialTotal) * 100) : 0
        const alvo = sobre === st && arrastando !== null
        return (
          <section key={st}
            onDragOver={e => { if (podeEditar && arrastando) { e.preventDefault(); setSobre(st) } }}
            onDragLeave={() => setSobre(s => (s === st ? null : s))}
            onDrop={e => {
              e.preventDefault(); setSobre(null)
              const r = linhas.find(x => x.key === arrastando)
              setArrastando(null)
              if (r && statusDe(r) !== st) onMover(r, st)
            }}
            className={`flex min-h-0 flex-col rounded-2xl border bg-gray-50/70 transition-colors ${alvo ? 'border-dashed' : 'border-gray-200/80'}`}
            style={alvo ? { borderColor: cfg.barra, background: cfg.bg } : undefined}
            aria-label={`${cfg.label}: ${cards.length} experimentos`}
          >
            {/* Cabeçalho da coluna: quantos, quanto e que fatia do potencial */}
            <header className="rounded-t-2xl border-t-4 bg-white px-3.5 pb-3 pt-3" style={{ borderTopColor: cfg.barra }}>
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-900">
                  <Icone size={14} style={{ color: cfg.barra }} aria-hidden /> {cfg.label}
                </p>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-600">{cards.length}</span>
              </div>
              <p className="mt-1.5 text-[20px] font-bold tabular-nums leading-tight text-gray-900">{formatBRL(valorDaColuna)}</p>
              <p className="text-[10.5px] text-gray-500">{st === 'validado' ? 'confirmados pelo Financeiro' : `${share}% do potencial`}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full" style={{ width: `${Math.max(share, cards.length ? 2 : 0)}%`, background: cfg.barra }} />
              </div>
            </header>

            {/* Cartões */}
            <div className="flex max-h-[680px] min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2.5">
              {cards.length === 0 && (
                <p className="m-auto px-4 py-8 text-center text-[11px] text-gray-400">
                  {podeEditar ? 'Arraste um experimento para cá' : 'Nenhum experimento'}
                </p>
              )}
              {cards.map(r => {
                const pot = potencialDe(r)
                const val = validadoDe(r)
                const temValorProprio = st === 'validado' && r.validacao?.beneficioValidado != null
                const delta = temValorProprio && pot > 0 ? Math.round(((val - pot) / pot) * 100) : null
                return (
                  <article key={r.key}
                    draggable={podeEditar}
                    onDragStart={e => { setArrastando(r.key); e.dataTransfer.effectAllowed = 'move' }}
                    onDragEnd={() => { setArrastando(null); setSobre(null) }}
                    onClick={() => onAbrir(r)}
                    onKeyDown={e => { if (e.key === 'Enter') onAbrir(r) }}
                    tabIndex={0}
                    className={`group cursor-pointer rounded-xl border border-gray-200/80 bg-white p-3 shadow-sm transition-all hover:-translate-y-px hover:border-gray-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CC0000]/40 ${arrastando === r.key ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#CC0000]">{r.key}</span>
                      <span className="flex items-center gap-1">
                        <PilulaSituacao situacao={r.situacao} />
                        {podeEditar && <GripVertical size={13} className="text-gray-300 group-hover:text-gray-400" aria-hidden />}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[12.5px] font-semibold leading-snug text-gray-900">{r.nome}</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-gray-500">{[r.dominio, r.sponsor].filter(Boolean).join(' · ') || '—'}</p>
                    <dl className="mt-2.5 space-y-1 border-t border-gray-100 pt-2 text-[11px]">
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-gray-500">Potencial</dt>
                        <dd className={`font-semibold tabular-nums ${r.situacao === 'cancelado' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                          {r.beneficioPotencial ? formatBRL(r.beneficioPotencial) : '—'}
                        </dd>
                      </div>
                      {st === 'validado' && r.situacao === 'cancelado' && (
                        <p className="text-[10.5px] text-gray-400">Cancelado: fora da conta do validado</p>
                      )}
                      {st === 'validado' && r.situacao !== 'cancelado' && (
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-gray-500">Validado</dt>
                          <dd className="font-bold tabular-nums text-green-700">
                            {formatBRL(val)}
                            {delta != null && delta !== 0 && <span className={`ml-1 text-[10px] font-semibold ${delta > 0 ? 'text-green-600' : 'text-red-600'}`}>{delta > 0 ? '+' : ''}{delta}%</span>}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
