'use client'

// Lista de experimentos aberta pelos painéis (benefício, metas, top 5, pipeline…): resumo no topo, busca, ordenação
// e uma linha limpa por experimento, com o benefício em destaque. Clicar na linha abre o detalhe do Jira (descrição,
// diretoria, sponsor, BO, laboratório…). Esc ou clique fora fecham.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownWideNarrow, ChevronDown, FlaskConical, Search, X } from 'lucide-react'
import { EpicDetail } from '@/lib/types'
import { formatBRL } from '@/lib/mappers'

interface Props {
  title: string
  epics: EpicDetail[]
  onClose: () => void
  /** Épicos com benefício repetido de outro (ciclos/cópias), que ficaram fora da soma: aparecem num aviso à parte. */
  repetidos?: EpicDetail[]
  /** Como a lista é contada (aparece embaixo do título). */
  regra?: string
  /** Nome dos itens: ['experimento', 'experimentos'] (padrão) ou ['iniciativa', 'iniciativas']. */
  unidade?: [string, string]
  /** Camada (z-index), para abrir por cima do modo apresentação. */
  camada?: number
}

/** Os campos do Jira no detalhe de um item. */
function Detalhe({ e }: { e: EpicDetail }) {
  const campos: [string, string | null | undefined][] = [
    ['Iniciativa-mãe', e.parentKey],
    ['Diretoria', e.diretoria],
    ['Domínio / área', e.dominio],
    ['Sponsor (diretor)', e.sponsor],
    ['BO (ponto focal)', e.bo],
    ['Laboratório', e.timeResponsavel],
    ['Segmento', e.segmento],
    ['Complexidade', e.complexidade],
    ['Tecnologia', e.tecnologia],
    ['Custo estimado', e.custoEstimado ? formatBRL(e.custoEstimado) : null],
    ['Previsão', e.duedate ? e.duedate.slice(0, 10).split('-').reverse().join('/') : null],
    ['Benefício qualitativo', e.beneficioQualitativo],
  ]
  const preenchidos = campos.filter(([, v]) => v)
  return (
    <div className="mx-4 mb-3 mt-1 rounded-2xl bg-gray-50 px-4 py-3">
      {e.descricao && <p className="mb-3 whitespace-pre-line text-[12.5px] leading-relaxed text-gray-700">{e.descricao}</p>}
      {preenchidos.length > 0 ? (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-3">
          {preenchidos.map(([rotulo, v]) => (
            <div key={rotulo} className="min-w-0">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-400">{rotulo}</dt>
              <dd className="break-words text-[12.5px] font-medium text-gray-800">{v}</dd>
            </div>
          ))}
        </dl>
      ) : !e.descricao && <p className="text-[12px] text-gray-400">Sem mais informações no Jira.</p>}
    </div>
  )
}

type Ordem = 'beneficio' | 'nome'

const META_NOME: Record<string, { nome: string; cor: string }> = {
  Receita: { nome: 'Receita', cor: '#15803D' },
  NPS: { nome: 'Experiência do Cliente', cor: '#2563EB' },
  EBITDA: { nome: 'Eficiência Operacional', cor: '#D97706' },
}

/** Cor do selo de status, pelo nome do status no Jira. */
export function corDoStatus(nome: string): { bg: string; fg: string } {
  const n = nome.toLowerCase()
  if (n.includes('cancel')) return { bg: '#F3F4F6', fg: '#6B7280' }
  if (n.includes('valid')) return n.includes('em ') ? { bg: '#FEF3C7', fg: '#92400E' } : { bg: '#FDE8E8', fg: '#B3261E' }
  if (n.includes('conclu') || n.includes('finaliz') || n.includes('done')) return { bg: '#DCFCE7', fg: '#166534' }
  if (n.includes('andamento') || n.includes('refin') || n.includes('experiment') || n.includes('piloto')) return { bg: '#DBEAFE', fg: '#1E40AF' }
  return { bg: '#F3F4F6', fg: '#4B5563' }
}

export default function EpicModal({ title, epics, onClose, repetidos = [], regra, unidade = ['experimento', 'experimentos'], camada }: Props) {
  const [verRepetidos, setVerRepetidos] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('beneficio')
  const [visivel, setVisivel] = useState(false)

  // Quem abre costuma passar uma função nova a cada render: guarda a última para o efeito rodar uma vez só.
  const fechar = useRef(onClose)
  fechar.current = onClose
  useEffect(() => {
    const t = setTimeout(() => setVisivel(true), 10)
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar.current() }
    document.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { clearTimeout(t); document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow }
  }, [])

  const total = useMemo(() => epics.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0), [epics])
  const comBeneficio = useMemo(() => epics.filter(e => (e.beneficioQuantitativo ?? 0) > 0).length, [epics])
  const maior = useMemo(() => Math.max(1, ...epics.map(e => e.beneficioQuantitativo ?? 0)), [epics])

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const filtrados = epics.filter(e => !q || [e.key, e.nome, e.sponsor, e.dominio, e.timeResponsavel, e.status?.name, e.diretoria]
      .filter(Boolean).join(' ').toLowerCase().includes(q))
    return [...filtrados].sort((a, b) => (ordem === 'nome'
      ? a.nome.localeCompare(b.nome)
      : (b.beneficioQuantitativo ?? 0) - (a.beneficioQuantitativo ?? 0) || a.nome.localeCompare(b.nome)))
  }, [epics, busca, ordem])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={camada ? { zIndex: camada } : undefined} role="dialog" aria-modal="true" aria-labelledby="t-epic-modal">
      <button type="button" aria-label="Fechar" onClick={onClose}
        className={`absolute inset-0 bg-stone-950/45 backdrop-blur-[2px] transition-opacity duration-200 ${visivel ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`relative flex max-h-[86vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl transition-all duration-200 ${visivel ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
        {/* Cabeçalho */}
        <header className="border-b border-gray-100 px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-50 text-[#C0282D]"><FlaskConical size={18} aria-hidden /></span>
              <div className="min-w-0">
                <h2 id="t-epic-modal" className="text-[18px] font-extrabold leading-tight tracking-tight text-gray-900">{title}</h2>
                <p className="mt-0.5 text-[12.5px] text-gray-500">{regra ?? 'Clique num item para ver o detalhe. Clique fora ou pressione Esc para fechar.'}</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar"
              className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"><X size={18} aria-hidden /></button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { v: String(epics.length), l: epics.length === 1 ? unidade[0] : unidade[1] },
              { v: total ? formatBRL(total) : '—', l: 'benefício somado', destaque: true },
              { v: String(comBeneficio), l: 'com benefício informado' },
            ].map(k => (
              <div key={k.l} className={`rounded-2xl px-4 py-2.5 ${k.destaque ? 'bg-[#C0282D] text-white' : 'bg-gray-50 ring-1 ring-inset ring-gray-100'}`}>
                <p className={`text-[22px] font-black leading-none tracking-tight tabular-nums ${k.destaque ? '' : 'text-gray-900'}`}>{k.v}</p>
                <p className={`mt-1 text-[11.5px] ${k.destaque ? 'text-red-100' : 'text-gray-500'}`}>{k.l}</p>
              </div>
            ))}
          </div>

          {repetidos.length > 0 && (() => {
            const nomeDe = new Map(epics.map(e => [e.key, e.nome]))
            const valor = repetidos.reduce((s, e) => s + (e.beneficioInformado ?? 0), 0)
            return (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5">
                <button type="button" onClick={() => setVerRepetidos(v => !v)} className="flex w-full items-center justify-between gap-3 text-left">
                  <span className="text-[12.5px] text-amber-900">
                    <strong>{repetidos.length} experimento{repetidos.length === 1 ? ' repetido ficou' : 's repetidos ficaram'} fora da soma</strong> ({formatBRL(valor)}):
                    o mesmo experimento em mais de um épico (ciclos ou cópias) conta uma vez só.
                  </span>
                  <span className="flex-shrink-0 text-[11.5px] font-semibold text-amber-800">{verRepetidos ? 'Ocultar' : 'Ver quais'}</span>
                </button>
                {verRepetidos && (
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto border-t border-amber-200 pt-2 text-[12px]">
                    {repetidos.map(e => (
                      <li key={e.key} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 text-amber-950">
                          <span className="mr-1.5 font-mono text-[11px] font-semibold text-[#C0282D]">{e.key}</span>{e.nome}
                          <span className="text-amber-800"> · repete {e.beneficioRepetidoDe}{e.beneficioRepetidoDe && nomeDe.get(e.beneficioRepetidoDe) ? ` (${nomeDe.get(e.beneficioRepetidoDe)})` : ''}</span>
                        </span>
                        <span className="flex-shrink-0 tabular-nums text-amber-700 line-through">{formatBRL(e.beneficioInformado ?? 0)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })()}

          <div className="mt-3 flex flex-wrap gap-2">
            <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-full bg-gray-100 px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-red-200">
              <Search size={15} className="flex-shrink-0 text-gray-400" aria-hidden />
              <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por experimento, chave, sponsor, área ou status"
                aria-label="Buscar experimentos" className="w-full bg-transparent text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none" />
            </label>
            <div role="tablist" aria-label="Ordenar" className="flex items-center gap-0.5 rounded-full bg-gray-100 p-1">
              <ArrowDownWideNarrow size={14} className="ml-2 mr-1 text-gray-400" aria-hidden />
              {(['beneficio', 'nome'] as const).map(o => (
                <button key={o} type="button" role="tab" aria-selected={ordem === o} onClick={() => setOrdem(o)}
                  className={`h-8 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${ordem === o ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                  {o === 'beneficio' ? 'Benefício' : 'A–Z'}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {lista.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400"><FlaskConical size={20} aria-hidden /></span>
              <p className="mt-3 text-[14px] font-bold text-gray-800">{busca ? 'Nada encontrado' : 'Nenhum experimento aqui ainda'}</p>
              <p className="mt-1 max-w-sm text-[12.5px] text-gray-500">
                {busca ? `Nenhum experimento corresponde a “${busca}”.` : 'Quando houver experimentos nesta categoria, eles aparecem nesta lista.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {lista.map((e, i) => {
                const status = e.status?.name ?? '—'
                const cor = corDoStatus(status)
                const meta = e.metaCategoria ? META_NOME[e.metaCategoria] : null
                const valor = e.beneficioQuantitativo ?? 0
                const detalhes = [e.dominio || e.diretoria, e.timeResponsavel].filter(Boolean) as string[]
                const expandido = aberto === e.key
                return (
                  <li key={e.key} className={`rounded-2xl ring-1 ring-inset transition-colors ${expandido ? 'bg-white ring-red-200' : 'ring-gray-100 hover:bg-gray-50 hover:ring-gray-200'}`}>
                  <button type="button" onClick={() => setAberto(expandido ? null : e.key)} aria-expanded={expandido}
                    className="group flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left">
                    <span className="w-6 flex-shrink-0 text-right text-[12px] font-bold tabular-nums text-gray-300">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-red-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#C0282D]">{e.key}</span>
                        <span className="rounded-full px-2 py-0.5 text-[10.5px] font-bold" style={{ background: cor.bg, color: cor.fg }}>{status}</span>
                        {meta && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-gray-600 ring-1 ring-inset ring-gray-200">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.cor }} aria-hidden />{meta.nome}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-[14px] font-bold text-gray-900" title={e.nome}>{e.nome}</p>
                      <p className="mt-0.5 truncate text-[12px] text-gray-500">
                        {e.sponsor ? <>Sponsor: <b className="font-semibold text-gray-700">{e.sponsor}</b></> : <span className="text-gray-400">Sponsor não informado</span>}
                        {detalhes.length > 0 && <> · {detalhes.join(' · ')}</>}
                      </p>
                    </div>
                    <div className="w-[150px] flex-shrink-0 text-right">
                      <p className={`text-[16px] font-black tabular-nums ${valor ? 'text-gray-900' : 'text-gray-300'}`}>{valor ? formatBRL(valor) : '—'}</p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                        <div className="ml-auto h-full rounded-full bg-gradient-to-l from-[#C0282D] to-[#E86B5F]" style={{ width: `${valor ? Math.max(4, (valor / maior) * 100) : 0}%` }} />
                      </div>
                    </div>
                    <ChevronDown size={16} className={`flex-shrink-0 text-gray-300 transition-transform ${expandido ? 'rotate-180 text-[#C0282D]' : 'group-hover:text-gray-500'}`} aria-hidden />
                  </button>
                  {expandido && <Detalhe e={e} />}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
