'use client'

// "Fora da conta" do benefício potencial: todo experimento com benefício informado que não entra no potencial (regra do
// Semanal), agrupado pelo motivo — cancelado, hipótese refutada ou repetido — com o porquê de cada um. Mostra também o
// que entra na conta por regra especial (ajuste de hipótese ou ciclo que continua), para conferir.
// Serve para conferir se a regra está certa e corrigir o cadastro no Jira quando não estiver.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BadgeCheck, Ban, Copy, FlaskConicalOff, Sparkles, X, type LucideIcon } from 'lucide-react'
import { formatBRL } from '@/lib/mappers'
import { GRUPOS_DO_POTENCIAL, MOTIVOS_FORA_DO_POTENCIAL, type ItemForaDoPotencial, type ItemPorRegraEspecial, type MotivoForaDoPotencial } from '@/lib/estrategia/resultados'

const ORDEM: MotivoForaDoPotencial[] = ['validado', 'refutado', 'cancelado', 'repetido']
const ESTILO: Record<MotivoForaDoPotencial, { icone: LucideIcon; cor: string; fundo: string }> = {
  validado: { icone: BadgeCheck, cor: '#047857', fundo: '#D1FAE5' },
  refutado: { icone: FlaskConicalOff, cor: '#B45309', fundo: '#FEF3C7' },
  cancelado: { icone: Ban, cor: '#6B7280', fundo: '#F3F4F6' },
  repetido: { icone: Copy, cor: '#7C2D12', fundo: '#FFEDD5' },
}

interface Props {
  itens: ItemForaDoPotencial[]
  /** O que entra no potencial por ajuste de hipótese ou ciclo que continua. */
  especiais?: ItemPorRegraEspecial[]
  potencial: number
  inicial?: MotivoForaDoPotencial | 'todos'
  onClose: () => void
}

export default function ForaDoPotencialModal({ itens, especiais = [], potencial, inicial = 'todos', onClose }: Props) {
  const [filtro, setFiltro] = useState<MotivoForaDoPotencial | 'todos'>(inicial)
  const fechar = useRef(onClose)
  fechar.current = onClose
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar.current() }
    document.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow }
  }, [])

  const porMotivo = useMemo(() => Object.fromEntries(ORDEM.map(m => {
    const lista = itens.filter(i => i.motivo === m)
    return [m, { lista, valor: lista.reduce((s, i) => s + i.valor, 0) }]
  })) as Record<MotivoForaDoPotencial, { lista: ItemForaDoPotencial[]; valor: number }>, [itens])
  const totalFora = itens.reduce((s, i) => s + i.valor, 0)
  const cadastrado = potencial + totalFora
  const grupos = ORDEM.filter(m => (filtro === 'todos' || filtro === m) && porMotivo[m].lista.length > 0)

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="t-fora">
      <button type="button" aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-stone-950/45 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[88vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl">
        <header className="border-b border-gray-100 px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="t-fora" className="text-[18px] font-bold text-gray-900">O que ficou fora do benefício potencial</h2>
              <p className="mt-0.5 text-[12.5px] text-gray-500">
                Experimentos com benefício informado no Jira que não entram na conta, e por quê. Potencial + fora da conta = todo o benefício cadastrado.
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={18} /></button>
          </div>

          {/* A conta: cadastrado = potencial + fora */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-gray-50 px-3 py-2">
              <p className="text-[17px] font-bold tabular-nums text-gray-900">{formatBRL(cadastrado)}</p>
              <p className="text-[10.5px] text-gray-500">todo o benefício cadastrado no período</p>
            </div>
            <div className="rounded-xl bg-[#C0282D] px-3 py-2 text-white">
              <p className="text-[17px] font-bold tabular-nums">{formatBRL(potencial)}</p>
              <p className="text-[10.5px] text-red-100">no benefício potencial (regra do Semanal)</p>
            </div>
            <div className="rounded-xl bg-gray-50 px-3 py-2">
              <p className="text-[17px] font-bold tabular-nums text-gray-900">{formatBRL(totalFora)}</p>
              <p className="text-[10.5px] text-gray-500">fora da conta · {itens.length} experimento{itens.length === 1 ? '' : 's'}</p>
            </div>
          </div>

          {/* Motivos: cada um filtra a lista */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setFiltro('todos')}
              className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${filtro === 'todos' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              Todos · {itens.length}
            </button>
            {ORDEM.filter(m => porMotivo[m].lista.length).map(m => {
              const Icone = ESTILO[m].icone
              const ativo = filtro === m
              return (
                <button key={m} type="button" onClick={() => setFiltro(ativo ? 'todos' : m)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors"
                  style={ativo ? { background: ESTILO[m].cor, color: '#fff' } : { background: ESTILO[m].fundo, color: ESTILO[m].cor }}>
                  <Icone size={12} aria-hidden /> {MOTIVOS_FORA_DO_POTENCIAL[m].titulo} · {porMotivo[m].lista.length} · {formatBRL(porMotivo[m].valor)}
                </button>
              )
            })}
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {grupos.length === 0 && <p className="py-10 text-center text-[13px] text-gray-400">Nada ficou fora da conta neste período.</p>}
          {filtro === 'todos' && especiais.length > 0 && (
            <section>
              <div className="mb-2 flex items-end justify-between gap-3 border-b-2 border-emerald-100 pb-1.5">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Sparkles size={15} aria-hidden /></span>
                  <div>
                    <h3 className="text-[14px] font-bold text-gray-900">Entram na conta por regra especial <span className="font-semibold text-gray-400">· {especiais.length}</span></h3>
                    <p className="text-[11.5px] text-gray-500">Concluídos que não seriam hipótese validada pelo status da iniciativa-mãe, mas contam: ajuste confirmado pelo time ou o experimento continua em outro ciclo.</p>
                  </div>
                </div>
                <p className="flex-shrink-0 text-[14px] font-bold tabular-nums text-emerald-700">{formatBRL(especiais.reduce((s, i) => s + i.valor, 0))}</p>
              </div>
              <ul className="divide-y divide-gray-100">
                {especiais.map(i => (
                  <li key={i.epic.key} className="flex items-baseline justify-between gap-4 py-2 text-[12.5px]">
                    <span className="min-w-0">
                      <span className="mr-2 font-mono text-[11px] font-semibold text-[#C0282D]">{i.epic.key}</span>
                      <span className="font-medium text-gray-900">{i.epic.nome}</span>
                      <span className="mt-0.5 block text-[11px] text-gray-500">{GRUPOS_DO_POTENCIAL.find(g => g.id === i.grupo)?.titulo} · {i.detalhe}</span>
                    </span>
                    <span className="flex-shrink-0 font-semibold tabular-nums text-emerald-700">{formatBRL(i.valor)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {grupos.map(m => {
            const Icone = ESTILO[m].icone
            return (
              <section key={m}>
                <div className="mb-2 flex items-end justify-between gap-3 border-b-2 pb-1.5" style={{ borderColor: ESTILO[m].fundo }}>
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg" style={{ background: ESTILO[m].fundo, color: ESTILO[m].cor }}><Icone size={15} aria-hidden /></span>
                    <div>
                      <h3 className="text-[14px] font-bold text-gray-900">{MOTIVOS_FORA_DO_POTENCIAL[m].titulo} <span className="font-semibold text-gray-400">· {porMotivo[m].lista.length}</span></h3>
                      <p className="text-[11.5px] text-gray-500">{MOTIVOS_FORA_DO_POTENCIAL[m].regra}</p>
                    </div>
                  </div>
                  <p className="flex-shrink-0 text-[14px] font-bold tabular-nums text-gray-900">{formatBRL(porMotivo[m].valor)}</p>
                </div>
                <ul className="divide-y divide-gray-100">
                  {porMotivo[m].lista.map(i => (
                    <li key={i.epic.key} className="flex items-baseline justify-between gap-4 py-2 text-[12.5px]">
                      <span className="min-w-0">
                        <span className="mr-2 font-mono text-[11px] font-semibold text-[#C0282D]">{i.epic.key}</span>
                        <span className="font-medium text-gray-900">{i.epic.nome}</span>
                        <span className="mt-0.5 block text-[11px] text-gray-500">{i.detalhe}{i.epic.dominio ? ` · ${i.epic.dominio}` : ''}</span>
                      </span>
                      <span className={`flex-shrink-0 font-semibold tabular-nums ${m === 'validado' ? 'text-emerald-700' : 'text-gray-500 line-through decoration-gray-300'}`}>{formatBRL(i.valor)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </div>,
    document.body,
  )
}
