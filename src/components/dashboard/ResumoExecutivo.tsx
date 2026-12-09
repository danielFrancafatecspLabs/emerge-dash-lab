'use client'

// Impacto entregue (Estratégia): o benefício validado pelo Financeiro, o benefício potencial do portfólio (sem os
// cancelados) e as metas estratégicas, em tamanho de leitura executiva.

import { useState } from 'react'
import { ArrowUpRight, Ban, BadgeCheck, Cog, ExternalLink, Heart, List, TrendingUp, type LucideIcon } from 'lucide-react'
import { DashboardData, EpicDetail } from '@/lib/types'
import { formatBRL } from '@/lib/mappers'
import EpicModal from './EpicModal'
import { MOTIVOS_FORA_DO_POTENCIAL, type MotivoForaDoPotencial, type ResultadosEstrategia } from '@/lib/estrategia/resultados'
import ForaDoPotencialModal from './ForaDoPotencialModal'
import { BENEFICIOS_VALIDADOS } from '@/lib/estrategia/validados'
import type { EstadoDaClassificacao } from '@/lib/portfolio-classifier'

interface Props { data: DashboardData; resultados: ResultadosEstrategia; jiraUrl?: string | null; classificacao?: EstadoDaClassificacao }

const META: Record<'Receita' | 'NPS' | 'EBITDA', { icone: LucideIcon; cor: string; nome: string }> = {
  Receita: { icone: TrendingUp, cor: '#15803D', nome: 'Receita' },
  NPS: { icone: Heart, cor: '#2563EB', nome: 'Experiência do Cliente' },
  EBITDA: { icone: Cog, cor: '#D97706', nome: 'Eficiência Operacional' },
}
const METAS = ['Receita', 'NPS', 'EBITDA'] as const

const rotulo = 'text-[10px] font-bold uppercase tracking-[0.14em]'

export default function ResumoExecutivo({ data, resultados, jiraUrl }: Props) {
  const [fora, setFora] = useState<MotivoForaDoPotencial | 'todos' | null>(null)
  const [modal, setModal] = useState<{ title: string; epics: EpicDetail[]; repetidos?: EpicDetail[] } | null>(null)
  // Benefício repetido (ciclos/cópias): fora da soma do potencial, mostrado à parte (lib/metricas/beneficio-repetido.ts).
  const repetidos = (data.allEpics ?? []).filter(e => e.beneficioRepetidoDe && !/cancel|descontinu/i.test(e.status?.name ?? ''))
  // Validado no período (a validação vale a partir do ano em que aconteceu) e potencial = o que ainda não foi validado.
  const validado = resultados.validado.total
  const potencial = resultados.beneficio
  const totalMetas = METAS.reduce((s, k) => s + data.metasAgregadas[k].valor, 0)
  const doJira = new Map(data.allEpics?.map(e => [e.key, e]) ?? [])
  const epicsValidados = resultados.validado.itens.map(b => ({
    ...(b.chave ? doJira.get(b.chave) : undefined),
    key: b.chave ?? b.nome, nome: b.nome, status: (b.chave && doJira.get(b.chave)?.status) || { id: '', name: 'Validado' },
    sponsor: b.diretor, dominio: b.area, beneficioQuantitativo: b.valor,
  }) as EpicDetail)
  const botao = (onClick: () => void, claro?: boolean) => (
    <button type="button" onClick={onClick}
      className={`mt-auto inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${claro
        ? 'bg-white text-[#8F0F05] hover:bg-red-50'
        : 'bg-white text-gray-700 ring-1 ring-inset ring-gray-200 hover:bg-gray-100'}`}>
      <List size={11} aria-hidden />Experimentos contemplados
    </button>
  )

  return (
    <>
      <div className="flex h-full flex-col gap-3">
        {/* ── Potencial (esquerda) x validado (direita): do estimado ao confirmado ── */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col rounded-xl bg-gray-50 px-3.5 py-3 ring-1 ring-inset ring-gray-100"
            title="Perspectiva de ganho da área de negócio, caso o problema se confirme na experimentação. Soma do portfólio, sem os cancelados.">
            <p className={`${rotulo} flex items-center gap-1 text-gray-500`}><TrendingUp size={12} aria-hidden />Potencial</p>
            <p className="mt-1 text-[26px] font-black leading-none tracking-tight text-gray-900">{formatBRL(potencial)}</p>
            <p className="mb-2.5 mt-1.5 text-[10.5px] leading-snug text-gray-500">estimado pelas áreas · ainda não validado (em aberto e hipóteses validadas){repetidos.length ? ' · sem repetidos' : ''}</p>
            {botao(() => setModal({ title: 'Experimentos contemplados no benefício potencial (regra do Semanal)', epics: resultados.comBeneficio, repetidos }))}
          </div>
          <div className="flex flex-col rounded-xl bg-gradient-to-br from-[#C0282D] to-[#8F0F05] px-3.5 py-3 text-white"
            title="Benefício confirmado pelas áreas de negócio depois que o experimento comprovou o resultado.">
            <p className={`${rotulo} flex items-center gap-1 text-red-100`}><BadgeCheck size={12} aria-hidden />Validado</p>
            <p className="mt-1 text-[26px] font-black leading-none tracking-tight">{formatBRL(validado)}</p>
            <p className="mb-2.5 mt-1.5 text-[10.5px] leading-snug text-red-100">confirmado pelas áreas de negócio</p>
            {botao(() => setModal({ title: 'Experimentos contemplados no benefício validado', epics: epicsValidados }), true)}
          </div>
        </div>

        {/* ── Iniciativas com benefício validado ── */}
        <div>
          <p className={`${rotulo} mb-1 text-gray-400`}>Benefício validado</p>
          <ul className="divide-y divide-gray-100 rounded-xl ring-1 ring-inset ring-gray-100">
            {resultados.validado.itens.length === 0 && (
              <li className="px-3 py-2 text-[12px] text-gray-500">Nada validado até o fim deste período: as validações do Financeiro são de {Math.min(...BENEFICIOS_VALIDADOS.map(v => v.anoDaValidacao))}. Aqui, o benefício ainda conta como potencial.</li>
            )}
            {resultados.validado.itens.map(b => (
              <li key={b.nome} className="flex items-center gap-2 px-3 py-2" title={b.descricao}>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-[13px] font-bold text-gray-900">
                    {b.nome}
                    {jiraUrl && b.chave && (
                      <a href={`${jiraUrl}/browse/${b.chave}`} target="_blank" rel="noopener noreferrer" title={`Abrir ${b.chave} no Jira`}
                        className="text-gray-300 hover:text-red-600"><ExternalLink size={11} aria-hidden /></a>
                    )}
                  </p>
                  <p className="truncate text-[10.5px] text-gray-500">{b.diretor} · {b.pontoFocal} · {b.area}</p>
                </div>
                <p className="flex-shrink-0 text-right text-[14px] font-black tabular-nums text-gray-900">
                  {formatBRL(b.valor)}{b.periodo && <span className="block text-[9.5px] font-medium text-gray-400">{b.periodo}</span>}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* ── O que ficou fora do potencial, por motivo (clique abre a lista com o porquê de cada um) ── */}
        {resultados.foraDoPotencial.length > 0 && (() => {
          const fora = resultados.foraDoPotencial
          const total = fora.reduce((s, i) => s + i.valor, 0)
          const porMotivo = (m: MotivoForaDoPotencial) => fora.filter(i => i.motivo === m)
          return (
            <div className="rounded-xl border border-dashed border-gray-200 px-3 py-2">
              <button type="button" onClick={() => setFora('todos')} className="flex w-full items-baseline justify-between gap-2 text-left">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-gray-600"><Ban size={11} aria-hidden /> Fora do potencial</span>
                <span className="text-[11px] text-gray-500"><b className="tabular-nums text-gray-800">{formatBRL(total)}</b> em {fora.length} exp. · <span className="text-[#C0282D] underline-offset-2 hover:underline">ver por quê</span></span>
              </button>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {(['validado', 'refutado', 'cancelado', 'repetido'] as const).filter(m => porMotivo(m).length).map(m => (
                  <button key={m} type="button" onClick={() => setFora(m)}
                    className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600 transition-colors hover:bg-gray-200"
                    title={MOTIVOS_FORA_DO_POTENCIAL[m].regra}>
                    {MOTIVOS_FORA_DO_POTENCIAL[m].titulo}: <b className="tabular-nums">{formatBRL(porMotivo(m).reduce((s, i) => s + i.valor, 0))}</b>
                  </button>
                ))}
                {resultados.porRegraEspecial.length > 0 && (
                  <button type="button" onClick={() => setFora('todos')}
                    className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700 transition-colors hover:bg-emerald-100"
                    title="Concluídos que contam por ajuste de hipótese ou porque o experimento continua em outro ciclo">
                    Na conta por regra especial: <b className="tabular-nums">{formatBRL(resultados.porRegraEspecial.reduce((s, i) => s + i.valor, 0))}</b>
                  </button>
                )}
              </div>
            </div>
          )
        })()}

        {/* ── Metas estratégicas ── */}
        <div className="flex flex-1 flex-col">
          <p className={`${rotulo} mb-1 text-gray-400`}>Metas estratégicas</p>
          <ul className="flex flex-1 flex-col justify-between gap-1">
            {METAS.map(meta => {
              const { icone: Icone, cor, nome } = META[meta]
              const stats = data.metasAgregadas[meta]
              const pct = totalMetas > 0 ? Math.round((stats.valor / totalMetas) * 100) : 0
              const epics = data.epicsPorMeta[meta] ?? []
              return (
                <li key={meta}>
                  <button type="button" onClick={() => setModal({ title: `Experimentos classificados como ${nome}`, epics })}
                    title={`Ver os experimentos classificados como ${nome}`}
                    className="group flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-gray-50">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full" style={{ background: `${cor}14`, color: cor }}><Icone size={15} aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-bold text-gray-900">{nome}</span>
                        <span className="flex-shrink-0 text-[14px] font-black tabular-nums" style={{ color: stats.valor ? cor : '#D1D5DB' }}>{stats.valor ? formatBRL(stats.valor) : '—'}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-gray-100">
                        <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, stats.valor ? 3 : 0)}%`, background: cor }} />
                      </span>
                      <span className="mt-0.5 flex justify-between text-[10.5px] text-gray-500">
                        <span>{stats.count} {stats.count === 1 ? 'experimento' : 'experimentos'}</span><span className="font-semibold">{pct}%</span>
                      </span>
                    </span>
                    <ArrowUpRight size={13} className="flex-shrink-0 text-gray-300 transition-colors group-hover:text-gray-600" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          {resultados.semMeta.length > 0 && (
            <button type="button" onClick={() => setModal({ title: 'Experimentos ainda sem meta estratégica', epics: resultados.semMeta })}
              className="mt-1 text-left text-[10.5px] text-gray-400 hover:text-gray-600"
              title="A meta vem do campo Meta Estratégica do Jira (no experimento ou, se vazio, na iniciativa-mãe). Quem não tem o campo preenchido não entra em nenhuma meta.">
              {resultados.semMeta.length} {resultados.semMeta.length === 1 ? 'experimento ainda sem meta' : 'experimentos ainda sem meta'} (campo Meta Estratégica vazio)
            </button>
          )}
        </div>
      </div>

      {fora && <ForaDoPotencialModal itens={resultados.foraDoPotencial} especiais={resultados.porRegraEspecial} potencial={resultados.beneficio} inicial={fora} onClose={() => setFora(null)} />}
      {modal && <EpicModal title={modal.title} epics={modal.epics} repetidos={modal.repetidos} onClose={() => setModal(null)} />}
    </>
  )
}
