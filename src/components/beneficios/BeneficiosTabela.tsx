'use client'

// Tabela do controle financeiro: uma linha por experimento, com potencial, validado e a diferença, e o total no rodapé.

import { ChevronRight } from 'lucide-react'
import { formatBRL } from '@/lib/mappers'
import { potencialDe, statusDe, validadoDe } from '@/lib/beneficios-resumo'
import { PilulaSituacao, PilulaStatus, reaisCheio, type BeneficioEpicRow } from './comum'

interface Props {
  linhas: BeneficioEpicRow[]
  onAbrir: (r: BeneficioEpicRow) => void
}

export default function BeneficiosTabela({ linhas, onAbrir }: Props) {
  const totalPotencial = linhas.reduce((s, r) => s + potencialDe(r), 0)
  const totalValidado = linhas.reduce((s, r) => s + validadoDe(r), 0)
  const th = 'whitespace-nowrap px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-500'

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="border-b border-gray-200 bg-gray-50/80">
            <tr>
              <th className={`${th} text-left`}>Experimento</th>
              <th className={`${th} text-left`}>Diretoria · sponsor</th>
              <th className={`${th} text-left`}>Execução</th>
              <th className={`${th} text-left`}>Validação</th>
              <th className={`${th} text-right`}>Potencial</th>
              <th className={`${th} text-right`}>Validado</th>
              <th className={`${th} text-right`}>Diferença</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {linhas.map(r => {
              const st = statusDe(r)
              const valorProprio = r.validacao?.beneficioValidado ?? null
              const pot = r.beneficioPotencial ?? 0
              const diff = st === 'validado' && valorProprio != null && r.situacao !== 'cancelado' ? valorProprio - pot : null
              return (
                <tr key={r.key} onClick={() => onAbrir(r)} className="cursor-pointer transition-colors hover:bg-red-50/40">
                  <td className="max-w-[320px] px-4 py-2.5">
                    <p className="truncate font-semibold text-gray-900">{r.nome}</p>
                    <p className="font-mono text-[10.5px] text-gray-400">{r.key}</p>
                  </td>
                  <td className="max-w-[220px] px-4 py-2.5">
                    <p className="truncate text-gray-700">{r.dominio ?? '—'}</p>
                    <p className="truncate text-[10.5px] text-gray-400">{r.sponsor ?? 'sem sponsor'}</p>
                  </td>
                  <td className="px-4 py-2.5"><PilulaSituacao situacao={r.situacao} /></td>
                  <td className="px-4 py-2.5"><PilulaStatus status={st} pequena /></td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums ${r.situacao === 'cancelado' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                    {pot ? reaisCheio(pot) : <span className="font-normal text-gray-300">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-green-700">
                    {validadoDe(r) > 0 ? reaisCheio(validadoDe(r)) : <span className="font-normal text-gray-300">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                    {diff != null && diff !== 0
                      ? <span className={`font-semibold ${diff > 0 ? 'text-green-700' : 'text-red-600'}`}>{diff > 0 ? '+' : '−'}{formatBRL(Math.abs(diff))}</span>
                      : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="pr-3 text-gray-300"><ChevronRight size={14} aria-hidden /></td>
                </tr>
              )
            })}
            {linhas.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-400">Nenhum experimento com os filtros atuais.</td></tr>
            )}
          </tbody>
          {linhas.length > 0 && (
            <tfoot className="border-t-2 border-gray-200 bg-gray-50/80">
              <tr>
                <td className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500" colSpan={4}>
                  Total · {linhas.length} experimentos <span className="font-normal normal-case tracking-normal text-gray-400">(potencial sem cancelados)</span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums text-gray-900">{reaisCheio(totalPotencial)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums text-green-700">{reaisCheio(totalValidado)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}
