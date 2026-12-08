'use client'

// Impacto entregue (Estratégia): o benefício validado pelo Financeiro, o benefício potencial do portfólio (sem os
// cancelados) e as metas estratégicas, em tamanho de leitura executiva.

import { useState } from 'react'
import { ArrowUpRight, Ban, BadgeCheck, Cog, ExternalLink, Heart, List, TrendingUp, type LucideIcon } from 'lucide-react'
import { DashboardData, EpicDetail } from '@/lib/types'
import { formatBRL } from '@/lib/mappers'
import EpicModal from './EpicModal'
import type { ResultadosEstrategia } from '@/lib/estrategia/resultados'
import { BENEFICIOS_VALIDADOS, totalValidado } from '@/lib/estrategia/validados'
import type { EstadoDaClassificacao } from '@/lib/portfolio-classifier'

interface Props { data: DashboardData; resultados: ResultadosEstrategia; jiraUrl?: string | null; classificacao?: EstadoDaClassificacao }

const META: Record<'Receita' | 'NPS' | 'EBITDA', { icone: LucideIcon; cor: string; nome: string }> = {
  Receita: { icone: TrendingUp, cor: '#15803D', nome: 'Receita' },
  NPS: { icone: Heart, cor: '#2563EB', nome: 'Experiência do Cliente' },
  EBITDA: { icone: Cog, cor: '#D97706', nome: 'Eficiência Operacional' },
}
const METAS = ['Receita', 'NPS', 'EBITDA'] as const

const rotulo = 'text-[11px] font-bold uppercase tracking-[0.14em]'

export default function ResumoExecutivo({ data, resultados, jiraUrl, classificacao }: Props) {
  const [modal, setModal] = useState<{ title: string; epics: EpicDetail[] } | null>(null)
  const validado = totalValidado()
  const potencial = resultados.beneficio
  const totalMetas = METAS.reduce((s, k) => s + data.metasAgregadas[k].valor, 0)

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)_minmax(0,1fr)]">
        {/* ── Benefício validado ── */}
        <section className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-200/80">
          <div className="bg-gradient-to-br from-[#C0282D] to-[#8F0F05] px-5 py-4 text-white">
            <p className={`${rotulo} flex items-center gap-1.5 text-red-100`}><BadgeCheck size={13} aria-hidden />Benefício validado</p>
            <p className="mt-1.5 text-[40px] font-black leading-none tracking-tight">{formatBRL(validado)}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-red-50">
              Validação do Financeiro sobre o benefício potencial informado pela área de negócio no início do experimento.
            </p>
          </div>
          <ul className="flex flex-1 flex-col divide-y divide-gray-100">
            {BENEFICIOS_VALIDADOS.map(b => (
              <li key={b.nome} className="flex items-start gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[14px] font-bold text-gray-900">
                    {b.nome}
                    {jiraUrl && b.chave && (
                      <a href={`${jiraUrl}/browse/${b.chave}`} target="_blank" rel="noopener noreferrer" title={`Abrir ${b.chave} no Jira`}
                        className="text-gray-300 hover:text-red-600"><ExternalLink size={12} aria-hidden /></a>
                    )}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-gray-500">{b.descricao}</p>
                  <p className="mt-1 text-[11.5px] text-gray-500">
                    Diretor: <b className="font-semibold text-gray-800">{b.diretor}</b> · Ponto focal: <b className="font-semibold text-gray-800">{b.pontoFocal}</b> · {b.area}
                  </p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="text-[18px] font-black leading-tight tabular-nums text-gray-900">{formatBRL(b.valor)}</p>
                  {b.periodo && <p className="text-[11px] text-gray-400">{b.periodo}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Benefício potencial ── */}
        <section className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200/80">
          <p className={`${rotulo} flex items-center gap-1.5 text-gray-500`}><TrendingUp size={13} aria-hidden />Benefício potencial</p>
          <p className="mt-1.5 text-[40px] font-black leading-none tracking-tight text-gray-900" title="Soma do Benefício Quantitativo dos experimentos do período, sem os cancelados.">
            {formatBRL(potencial)}
          </p>
          <p className="mt-2 text-[12.5px] leading-snug text-gray-500">
            Perspectiva de ganho da área de negócio, caso o problema que ela se propôs a validar se confirme na experimentação. Soma o portfólio, sem os cancelados.
          </p>
          <button type="button"
            onClick={() => setModal({ title: 'Experimentos contemplados no benefício potencial (sem cancelados)', epics: resultados.comBeneficio })}
            className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#C0282D]">
            <List size={14} className="flex-shrink-0" aria-hidden /><span className="whitespace-nowrap">Ver experimentos contemplados</span>
          </button>
          {resultados.cancelados.epics.length > 0 && (
            <button type="button"
              onClick={() => setModal({ title: 'Experimentos cancelados com benefício potencial (fora da conta)', epics: resultados.cancelados.epics })}
              className="mt-3 flex items-center gap-1.5 text-left text-[12px] text-gray-400 hover:text-gray-600"
              title="Benefício dos experimentos cancelados no período. Não entra no total.">
              <Ban size={12} className="flex-shrink-0" aria-hidden />
              Fora da conta: <b className="font-semibold text-gray-600">{formatBRL(resultados.cancelados.valor)}</b> em {resultados.cancelados.epics.length} cancelados
            </button>
          )}
          <div className="mt-auto rounded-xl bg-red-50/70 px-3.5 py-2.5 text-[12px] leading-snug text-gray-700 ring-1 ring-inset ring-red-100">
            <b className="text-[#8F0F05]">Como o potencial vira validado:</b> a área estima o ganho, o experimento comprova com dados reais e o Financeiro valida.
          </div>
        </section>

        {/* ── Metas estratégicas ── */}
        <section className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200/80">
          <p className={`${rotulo} text-gray-500`}>Metas estratégicas</p>
          <p className="mt-1 text-[12.5px] text-gray-500">Benefício potencial por direcionador (experimentos não cancelados).</p>
          <ul className="mt-3 flex flex-1 flex-col gap-2">
            {METAS.map(meta => {
              const { icone: Icone, cor, nome } = META[meta]
              const stats = data.metasAgregadas[meta]
              const pct = totalMetas > 0 ? Math.round((stats.valor / totalMetas) * 100) : 0
              const epics = data.epicsPorMeta[meta] ?? []
              return (
                <li key={meta}>
                  <button type="button" disabled={!epics.length} onClick={() => setModal({ title: nome, epics })}
                    className="group w-full rounded-xl px-3.5 py-3 text-left ring-1 ring-inset ring-gray-100 transition-colors enabled:hover:bg-gray-50">
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full" style={{ background: `${cor}14`, color: cor }}><Icone size={17} aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[14px] font-bold text-gray-900">{nome}</span>
                          <span className="flex-shrink-0 text-[16px] font-black tabular-nums" style={{ color: stats.valor ? cor : '#D1D5DB' }}>{stats.valor ? formatBRL(stats.valor) : '—'}</span>
                        </span>
                        <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-gray-100">
                          <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, stats.valor ? 3 : 0)}%`, background: cor }} />
                        </span>
                        <span className="mt-1 flex justify-between text-[11.5px] text-gray-500">
                          <span>{stats.count} {stats.count === 1 ? 'experimento' : 'experimentos'}</span>
                          <span className="font-semibold">{pct}%</span>
                        </span>
                      </span>
                      <ArrowUpRight size={14} className="flex-shrink-0 text-gray-300 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {resultados.semMeta.length > 0 && (
            <button type="button" onClick={() => setModal({ title: 'Experimentos ainda sem meta estratégica', epics: resultados.semMeta })}
              className="mt-2 text-left text-[11.5px] text-gray-400 hover:text-gray-600"
              title="A classificação em meta estratégica é feita por IA; quem ainda não foi classificado não entra em nenhuma meta.">
              {resultados.semMeta.length} {resultados.semMeta.length === 1 ? 'experimento ainda sem meta' : 'experimentos ainda sem meta'} (classificação pendente)
            </button>
          )}
          {resultados.semMeta.length > 0 && classificacao && !classificacao.iaConfigurada && (
            <p className="mt-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">
              A IA de classificação não está configurada no servidor (LLM_API_KEY e LLM_API_BASE).
            </p>
          )}
          {resultados.semMeta.length > 0 && classificacao?.iaConfigurada && classificacao.erro && (
            <p className="mt-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">A IA não classificou: {classificacao.erro}</p>
          )}
        </section>
      </div>

      {modal && <EpicModal title={modal.title} epics={modal.epics} onClose={() => setModal(null)} />}
    </>
  )
}
