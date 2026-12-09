'use client'

// Reporte do controle financeiro: o que está em andamento, o que não começou, o que concluiu e espera o Financeiro, e
// o que saiu da conta, cruzando a situação de execução (Jira) com o status de validação. Baixa em imagem ou CSV.

import { useRef, useState } from 'react'
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react'
import { formatBRL } from '@/lib/mappers'
import { exportarImagem } from '@/lib/exportar-imagem'
import {
  NOME_SITUACAO, ORDEM_SITUACAO, ORDEM_VALIDACAO, potencialDe, statusDe, validadoDe, type ResumoBeneficios,
} from '@/lib/beneficios-resumo'
import { PilulaStatus, STATUS_CONFIG, reaisCheio, type BeneficioEpicRow } from './comum'

interface Props {
  linhas: BeneficioEpicRow[]
  resumo: ResumoBeneficios
  filtros: string | null
  onAbrir: (r: BeneficioEpicRow) => void
}

const pct = (v: number, base: number) => (base > 0 ? Math.round((v / base) * 100) : 0)
const hojeExtenso = () => new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

function baixarCsv(linhas: BeneficioEpicRow[]) {
  const cab = ['Chave', 'Experimento', 'Diretoria', 'Sponsor', 'Lab', 'Status no Jira', 'Execução', 'Validação', 'Potencial (R$)', 'Validado (R$)', 'Validado por', 'Data da validação', 'Observações']
  const cel = (v: unknown) => {
    const t = v == null ? '' : String(v)
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const corpo = linhas.map(r => [
    r.key, r.nome, r.dominio, r.sponsor, r.labResponsavel, r.status, NOME_SITUACAO[r.situacao].nome, STATUS_CONFIG[statusDe(r)].label,
    r.beneficioPotencial ?? '', statusDe(r) === 'validado' ? validadoDe(r) : '', r.validacao?.validadoPor ?? '',
    r.validacao?.dataValidacao ? r.validacao.dataValidacao.slice(0, 10) : '', r.validacao?.observacoes ?? '',
  ].map(cel).join(';'))
  // BOM + ponto e vírgula: abre direto no Excel em português.
  const blob = new Blob(['﻿' + [cab.join(';'), ...corpo].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = `beneficios-beon-${new Date().toISOString().slice(0, 10)}.csv`; a.style.display = 'none'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function Lista({ titulo, subtitulo, linhas, vazio, onAbrir, destaque, foraDaConta }: {
  titulo: string; subtitulo: string; linhas: BeneficioEpicRow[]; vazio: string; onAbrir: (r: BeneficioEpicRow) => void; destaque?: string
  /** Cancelados: soma o valor original, que não entra no potencial. */
  foraDaConta?: boolean
}) {
  const ordenadas = [...linhas].sort((a, b) => (b.beneficioPotencial ?? 0) - (a.beneficioPotencial ?? 0))
  const soma = ordenadas.reduce((s, r) => s + (foraDaConta ? Math.max(0, r.beneficioPotencial ?? 0) : potencialDe(r)), 0)
  return (
    <section className="break-inside-avoid">
      <div className="mb-2 flex items-end justify-between gap-3 border-b-2 pb-1.5" style={{ borderColor: destaque ?? '#E5E7EB' }}>
        <div>
          <h3 className="text-[14px] font-bold text-gray-900">{titulo} <span className="font-semibold text-gray-400">· {linhas.length}</span></h3>
          <p className="text-[11px] text-gray-500">{subtitulo}</p>
        </div>
        <p className="text-right text-[13px] font-bold tabular-nums text-gray-900">{formatBRL(soma)}<span className="block text-[10px] font-normal text-gray-500">{foraDaConta ? 'fora da conta' : 'potencial'}</span></p>
      </div>
      {ordenadas.length === 0 ? <p className="py-3 text-[11.5px] text-gray-400">{vazio}</p> : (
        <table className="w-full text-[11.5px]">
          <tbody className="divide-y divide-gray-100">
            {ordenadas.map(r => (
              <tr key={r.key} onClick={() => onAbrir(r)} className="cursor-pointer hover:bg-gray-50">
                <td className="py-1.5 pr-3"><span className="mr-2 font-mono text-[10.5px] text-[#CC0000]">{r.key}</span><span className="font-medium text-gray-900">{r.nome}</span></td>
                <td className="hidden max-w-[180px] truncate py-1.5 pr-3 text-gray-500 md:table-cell">{r.dominio ?? '—'}</td>
                <td className="py-1.5 pr-3"><PilulaStatus status={statusDe(r)} pequena /></td>
                <td className="whitespace-nowrap py-1.5 text-right font-semibold tabular-nums text-gray-900">{r.beneficioPotencial ? reaisCheio(r.beneficioPotencial) : '—'}</td>
                <td className="w-[110px] whitespace-nowrap py-1.5 text-right font-semibold tabular-nums text-green-700">{validadoDe(r) > 0 ? reaisCheio(validadoDe(r)) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default function BeneficiosReporte({ linhas, resumo, filtros, onAbrir }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [gerando, setGerando] = useState(false)
  const { total, porStatus, porSituacao, matriz } = resumo

  const andamento = linhas.filter(r => r.situacao === 'andamento')
  const naoIniciados = linhas.filter(r => r.situacao === 'nao_iniciado')
  const concluidos = linhas.filter(r => r.situacao === 'concluido')
  const concluidosPendentes = concluidos.filter(r => statusDe(r) === 'nao_validado' || statusDe(r) === 'em_validacao')
  const concluidosDecididos = concluidos.filter(r => statusDe(r) === 'validado' || statusDe(r) === 'rejeitado')
  const cancelados = linhas.filter(r => r.situacao === 'cancelado' && (r.beneficioPotencial ?? 0) > 0)
  const pendenteConcluidos = concluidosPendentes.reduce((s, r) => s + potencialDe(r), 0)

  async function baixarImagem() {
    if (!ref.current || gerando) return
    setGerando(true)
    try { await exportarImagem(ref.current, `reporte-beneficios-beon-${new Date().toISOString().slice(0, 10)}`) }
    catch (e) { console.error(e); alert('Erro ao gerar a imagem. Tente novamente.') }
    finally { setGerando(false) }
  }

  // Cancelados: o valor original em cinza, porque não soma no potencial nem no validado.
  const celula = (v: { qtd: number; potencial: number; validado: number; bruto: number }, coluna: string, cancelado = false) => v.qtd === 0
    ? <span className="text-gray-300">—</span>
    : cancelado
      ? <><span className="block tabular-nums text-gray-400 line-through">{formatBRL(v.bruto)}</span><span className="text-[10px] text-gray-400">{v.qtd} exp.</span></>
      : <><span className="block font-semibold tabular-nums text-gray-900">{formatBRL(coluna === 'validado' ? v.validado : v.potencial)}</span><span className="text-[10px] text-gray-500">{v.qtd} exp.</span></>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => baixarCsv(linhas)}
          className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50">
          <FileSpreadsheet size={13} aria-hidden /> Exportar CSV
        </button>
        <button type="button" onClick={baixarImagem} disabled={gerando}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60" style={{ background: '#8B0000' }}>
          {gerando ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Download size={13} aria-hidden />} {gerando ? 'Gerando…' : 'Baixar imagem'}
        </button>
      </div>

      <div ref={ref} className="flex flex-col gap-6 rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm md:p-8">
        {/* Capa */}
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-200 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CC0000]">beOn Labs · Controle financeiro</p>
            <h2 className="mt-1 text-[22px] font-bold text-gray-900">Reporte de benefícios</h2>
            <p className="text-[12px] text-gray-500">Posição de {hojeExtenso()}{filtros ? ` · filtro: ${filtros}` : ''}</p>
          </div>
          <div className="text-right">
            <p className="text-[26px] font-bold tabular-nums leading-tight text-gray-900">{formatBRL(total.potencial)}</p>
            <p className="text-[11px] text-gray-500">benefício potencial · {total.qtd} experimentos</p>
          </div>
        </header>

        {/* Sumário executivo */}
        <section className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="text-[13px] leading-relaxed text-gray-700">
            <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Sumário</h3>
            <p>
              O portfólio soma <strong>{formatBRL(total.potencial)}</strong> de benefício potencial, sem os cancelados.
              O Financeiro já validou <strong className="text-green-700">{formatBRL(total.validado)}</strong> ({resumo.taxaValidacao}% do potencial)
              em {porStatus.validado.qtd} experimento{porStatus.validado.qtd === 1 ? '' : 's'}.
            </p>
            <p className="mt-2">
              <strong>{formatBRL(resumo.pendente)}</strong> aguardam decisão ({porStatus.nao_validado.qtd} não validados e {porStatus.em_validacao.qtd} em validação).
              Desse valor, <strong>{formatBRL(pendenteConcluidos)}</strong> são de experimentos já concluídos, prontos para o Financeiro avaliar.
            </p>
            <p className="mt-2">
              Em execução agora: <strong>{porSituacao.andamento.qtd}</strong> experimentos, com {formatBRL(porSituacao.andamento.potencial)} de potencial.
              {porStatus.rejeitado.qtd > 0 && <> Rejeitados pelo Financeiro: {porStatus.rejeitado.qtd} ({formatBRL(porStatus.rejeitado.potencial)}).</>}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 self-start">
            {ORDEM_VALIDACAO.map(st => {
              const c = STATUS_CONFIG[st]
              const v = porStatus[st]
              return (
                <div key={st} className="rounded-xl border px-3 py-2.5" style={{ borderColor: c.border, background: c.bg }}>
                  <p className="text-[10.5px] font-semibold" style={{ color: c.text }}>{c.label}</p>
                  <p className="text-[17px] font-bold tabular-nums leading-tight text-gray-900">{formatBRL(st === 'validado' ? v.validado : v.potencial)}</p>
                  <p className="text-[10px] text-gray-500">{v.qtd} exp. · {pct(v.potencial, total.potencial)}% do potencial</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Matriz execução × validação */}
        <section>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Execução × validação</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11.5px]">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="py-2 pr-3 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-500">Situação no Jira</th>
                  {ORDEM_VALIDACAO.map(st => (
                    <th key={st} className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em]" style={{ color: STATUS_CONFIG[st].text }}>{STATUS_CONFIG[st].label}</th>
                  ))}
                  <th className="py-2 pl-3 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-700">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ORDEM_SITUACAO.map(sit => (
                  <tr key={sit}>
                    <td className="py-2 pr-3">
                      <p className="font-semibold text-gray-900">{NOME_SITUACAO[sit].nome}</p>
                      <p className="text-[10px] text-gray-400">{NOME_SITUACAO[sit].descricao}</p>
                    </td>
                    {ORDEM_VALIDACAO.map(st => <td key={st} className="px-3 py-2 text-right">{celula(matriz[sit][st], st, sit === 'cancelado')}</td>)}
                    <td className="py-2 pl-3 text-right">{celula(porSituacao[sit], 'total', sit === 'cancelado')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-[10px] text-gray-400">Valores: potencial do Jira; na coluna Validado, o valor confirmado pelo Financeiro. Cancelados não somam no potencial.</p>
        </section>

        {/* Listas */}
        <div className="grid gap-6 xl:grid-cols-2">
          <Lista titulo="Em andamento" subtitulo="Experimentos em refinamento, em andamento ou em validação no Jira" linhas={andamento}
            vazio="Nenhum experimento em andamento." onAbrir={onAbrir} destaque="#2563EB" />
          <Lista titulo="Concluídos aguardando o Financeiro" subtitulo="Experimentação encerrada, benefício ainda não validado" linhas={concluidosPendentes}
            vazio="Nenhum concluído pendente de validação." onAbrir={onAbrir} destaque="#F59E0B" />
          <Lista titulo="Não iniciados" subtitulo="Backlog ou pronto para execução" linhas={naoIniciados}
            vazio="Nenhum experimento aguardando início." onAbrir={onAbrir} destaque="#9CA3AF" />
          <Lista titulo="Concluídos com decisão" subtitulo="Validados ou rejeitados pelo Financeiro" linhas={concluidosDecididos}
            vazio="Nenhum concluído com decisão." onAbrir={onAbrir} destaque="#16A34A" />
        </div>
        {cancelados.length > 0 && (
          <Lista titulo="Cancelados (fora da conta)" subtitulo="Tinham benefício informado, mas não somam no potencial" linhas={cancelados}
            vazio="" onAbrir={onAbrir} destaque="#D1D5DB" foraDaConta />
        )}

        <footer className="border-t border-gray-100 pt-3 text-[10px] text-gray-400">
          Situação de execução pela regra única do app (Em andamento = Em refinamento + Em andamento + Em validação). Status de validação registrado pelo Financeiro no portal.
        </footer>
      </div>
    </div>
  )
}
