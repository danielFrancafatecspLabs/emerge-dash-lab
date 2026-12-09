'use client'

// "Ver a conta" da régua da Jornada: o tempo de experimentação experimento por experimento, para conferir o número.
// Regra: dias em Em andamento + dias em Em validação − dias bloqueados (board de Experimentação), só concluídos, sem
// os fora da curva (Tukey sobre todos os concluídos). A média dos que ficam na conta é o número da régua.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Calculator, X } from 'lucide-react'
import type { ExperimentacaoDetalhe } from '@/lib/types'

interface Props {
  detalhe: ExperimentacaoDetalhe[]
  mediaDaRegua: number
  onClose: () => void
}

const PORTE: Record<string, string> = { P: 'Baixa', M: 'Média', G: 'Alta' }

export default function ContaExperimentacaoModal({ detalhe, mediaDaRegua, onClose }: Props) {
  const [filtro, setFiltro] = useState<'todos' | 'conta' | 'fora'>('todos')
  const fechar = useRef(onClose)
  fechar.current = onClose
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar.current() }
    document.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow }
  }, [])

  const naConta = useMemo(() => detalhe.filter(d => !d.outlier), [detalhe])
  const fora = detalhe.length - naConta.length
  const soma = naConta.reduce((s, d) => s + d.dias, 0)
  const somaAndamento = naConta.reduce((s, d) => s + d.andamento, 0)
  const somaValidacao = naConta.reduce((s, d) => s + d.validacao, 0)
  const somaBloqueado = naConta.reduce((s, d) => s + d.bloqueado, 0)
  const media = naConta.length ? Math.round(soma / naConta.length) : 0
  const lista = filtro === 'conta' ? naConta : filtro === 'fora' ? detalhe.filter(d => d.outlier) : detalhe

  if (typeof document === 'undefined') return null
  const th = 'px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-500'

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="t-conta-exp">
      <button type="button" aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-stone-950/45 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[88vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl">
        <header className="border-b border-gray-100 px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Calculator size={20} aria-hidden /></span>
              <div>
                <h2 id="t-conta-exp" className="text-[18px] font-bold text-gray-900">Como chegamos a {mediaDaRegua} dias de experimentação</h2>
                <p className="mt-0.5 text-[12.5px] text-gray-500">
                  Board de Experimentação: dias em <strong>Em andamento</strong> + dias em <strong>Em validação</strong> − dias <strong>bloqueados</strong>,
                  dos experimentos concluídos. Os fora da curva ficam de fora da média.
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={18} /></button>
          </div>

          {/* A conta em uma linha */}
          <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-5">
            {([
              [`${somaAndamento}d`, 'em andamento (soma)', 'text-gray-900'],
              [`+ ${somaValidacao}d`, 'em validação (soma)', 'text-gray-900'],
              [`− ${somaBloqueado}d`, 'bloqueados (soma)', 'text-red-700'],
              [`÷ ${naConta.length}`, `experimentos na conta${fora ? ` (${fora} fora da curva)` : ''}`, 'text-gray-900'],
              [`= ${media}d`, 'média de experimentação', 'text-amber-700'],
            ] as const).map(([v, r, cor]) => (
              <div key={r} className="rounded-xl bg-gray-50 px-3 py-2">
                <p className={`text-[17px] font-bold tabular-nums leading-tight ${cor}`}>{v}</p>
                <p className="text-[10.5px] text-gray-500">{r}</p>
              </div>
            ))}
          </div>
        </header>

        <div className="flex items-center gap-1.5 px-6 pt-3">
          {([['todos', `Todos · ${detalhe.length}`], ['conta', `Na conta · ${naConta.length}`], ['fora', `Fora da curva · ${fora}`]] as const).map(([id, rotulo]) => (
            <button key={id} type="button" onClick={() => setFiltro(id)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${filtro === id ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {rotulo}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-6 pb-5 pt-2">
          <table className="w-full text-[12px]">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-gray-200">
                <th className={`${th} text-left`}>Experimento</th>
                <th className={`${th} text-left`}>Complexidade</th>
                <th className={`${th} text-right`}>Em andamento</th>
                <th className={`${th} text-right`}>Em validação</th>
                <th className={`${th} text-right`}>Bloqueado</th>
                <th className={`${th} text-right`}>Experimentação</th>
                <th className={`${th} text-right`}>Terminou</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {lista.map(d => (
                <tr key={d.key} className={d.outlier ? 'bg-gray-50/70 text-gray-400' : ''}>
                  <td className="max-w-[360px] px-3 py-2">
                    <span className="mr-2 font-mono text-[10.5px] text-[#CC0000]">{d.key}</span>
                    <span className={d.outlier ? '' : 'font-medium text-gray-900'}>{d.nome}</span>
                    {d.outlier && <span className="ml-2 rounded-full bg-gray-200 px-1.5 py-px text-[9.5px] font-semibold text-gray-600">fora da curva</span>}
                  </td>
                  <td className="px-3 py-2">{PORTE[d.porte] ?? 'Sem complexidade'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.andamento}d</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.validacao}d</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${d.bloqueado && !d.outlier ? 'text-red-700' : ''}`}>{d.bloqueado ? `− ${d.bloqueado}d` : '—'}</td>
                  <td className={`px-3 py-2 text-right font-bold tabular-nums ${d.outlier ? 'line-through' : 'text-gray-900'}`}>{d.dias}d</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{new Date(d.fim).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })}</td>
                </tr>
              ))}
              {lista.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-gray-400">Nenhum experimento.</td></tr>}
            </tbody>
          </table>
          <p className="mt-3 text-[10.5px] text-gray-400">
            Fora da curva: regra de Tukey sobre todos os concluídos (acima do 3º quartil + 1,5× o intervalo interquartil, ou abaixo do 1º quartil − 1,5×). A média por complexidade usa os mesmos experimentos.
            Bloqueado: flag de impedimento, Motivo de Bloqueio, Tipo de Impedimento ou status de bloqueio, enquanto o experimento estava em andamento ou em validação.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
