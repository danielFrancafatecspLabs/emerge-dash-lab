'use client'

// Crescimento da Experimentação: burn-up do período. Duas linhas acumuladas mês a mês, no mesmo eixo:
// Experimentos do período (o mesmo total do Funil e do Semanal: lib/concluido.ts, dataDoExperimento) e Concluídos (pela data de conclusão,
// lib/concluido.ts). Sem a série de avaliados, mostra só os concluídos.

import { useMemo } from 'react'
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList,
} from 'recharts'
import type { SerieMensalComEpics } from '@/lib/types'

interface Props {
  data: SerieMensalComEpics
}

const COR = { avaliados: '#2F6FB3', concluidos: '#CC0000' }

interface Ponto { label: string; avaliados?: number; concluidos: number; novosAvaliados?: number; novosConcluidos: number }

/** Rótulo só no último ponto da linha, para não encher o gráfico de números. */
function rotuloFinal(total: number, cor: string) {
  const Rotulo = (p: { x?: number | string; y?: number | string; index?: number; value?: number | string }) => {
    if (p.index !== total - 1 || p.value == null) return null
    return (
      <text x={Number(p.x)} y={Number(p.y) - 10} textAnchor="end" fontSize={12} fontWeight={700} fill="#111827">
        <tspan fill={cor}>●</tspan> {p.value}
      </text>
    )
  }
  return Rotulo
}

function Dica({ active, payload, label, comAvaliados }: { active?: boolean; payload?: { payload: Ponto }[]; label?: string; comAvaliados: boolean }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const linha = (cor: string, nome: string, total: number, novos: number) => (
    <div className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ background: cor }} />
      <span className="text-gray-600">{nome}</span>
      <span className="ml-auto pl-3 font-semibold tabular-nums text-gray-900">{total}</span>
      <span className="w-9 text-right tabular-nums text-gray-400">{novos > 0 ? `+${novos}` : '—'}</span>
    </div>
  )
  return (
    <div className="min-w-[200px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-[11px] shadow-lg">
      <p className="mb-1.5 font-semibold text-gray-900">{label}</p>
      <div className="flex flex-col gap-1">
        {comAvaliados && linha(COR.avaliados, 'Experimentos', p.avaliados ?? 0, p.novosAvaliados ?? 0)}
        {linha(COR.concluidos, 'Concluídos', p.concluidos, p.novosConcluidos)}
      </div>
      <p className="mt-1.5 border-t border-gray-100 pt-1 text-[10px] text-gray-400">acumulado no período · novos no mês</p>
    </div>
  )
}

function Numero({ cor, valor, rotulo, dica }: { cor: string; valor: number; rotulo: string; dica: string }) {
  return (
    <div className="flex items-start gap-2" title={dica}>
      <span className="mt-[9px] h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: cor }} />
      <div className="leading-tight">
        <p className="text-[22px] font-bold tabular-nums text-gray-900">{valor}</p>
        <p className="text-[10.5px] text-gray-500">{rotulo}</p>
      </div>
    </div>
  )
}

export default function BurnupChart({ data }: Props) {
  const comAvaliados = !!data.avaliados?.length
  // Concluídos: o acumulado começa em zero no primeiro mês do filtro (data.anteriores fica só como referência).
  const anteriores = data.anteriores ?? 0

  const pontos = useMemo<Ponto[]>(() => data.realizado.map((p, i) => {
    const concluidos = p.valor - anteriores
    const antes = i > 0 ? data.realizado[i - 1].valor - anteriores : 0
    const av = data.avaliados?.[i]?.valor ?? 0
    const avAntes = i > 0 ? data.avaliados?.[i - 1]?.valor ?? 0 : 0
    return {
      label: `${p.mes}/${String(p.ano).slice(2)}`,
      concluidos, novosConcluidos: concluidos - antes,
      ...(comAvaliados ? { avaliados: av, novosAvaliados: av - avAntes } : {}),
    }
  }), [data, anteriores, comAvaliados])

  const totalRealizado = data.realizado[data.realizado.length - 1]?.valor ?? 0
  const concluidosNoPeriodo = data.noPeriodo ?? totalRealizado - anteriores
  const avaliadosNoPeriodo = data.avaliadosNoPeriodo ?? pontos[pontos.length - 1]?.avaliados ?? 0
  const taxa = avaliadosNoPeriodo > 0 ? Math.round((concluidosNoPeriodo / avaliadosNoPeriodo) * 100) : null

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Os números do período, que também servem de legenda das linhas */}
      <div className="flex flex-shrink-0 flex-wrap items-end gap-x-6 gap-y-2">
        {comAvaliados && (
          <Numero cor={COR.avaliados} valor={avaliadosNoPeriodo} rotulo="experimentos no período" dica="O mesmo total do Funil e do Semanal: concluídos e cancelados pela data em que terminaram; em aberto, pela criação" />
        )}
        <Numero cor={COR.concluidos} valor={concluidosNoPeriodo} rotulo="concluídos no período" dica="Experimentos concluídos no período, pela data de conclusão" />
        {comAvaliados && taxa != null && (
          <p className="ml-auto pb-0.5 text-right text-[10.5px] leading-tight text-gray-500">
            <span className="block text-[13px] font-semibold tabular-nums text-gray-800">{taxa}%</span>
            concluídos ÷ avaliados
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={pontos} margin={{ top: 24, right: 12, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="burnup-concluidos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COR.concluidos} stopOpacity={0.18} />
                <stop offset="100%" stopColor={COR.concluidos} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#F1F1F3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={{ stroke: '#E5E7EB' }} tickLine={false}
              interval="preserveStartEnd" minTickGap={12} />
            <YAxis tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={34} allowDecimals={false} />
            <Tooltip content={<Dica comAvaliados={comAvaliados} />} cursor={{ stroke: '#D1D5DB', strokeWidth: 1 }} />
            <Area type="monotone" dataKey="concluidos" name="Concluídos" stroke={COR.concluidos} strokeWidth={2}
              fill="url(#burnup-concluidos)" dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false}>
              <LabelList dataKey="concluidos" content={rotuloFinal(pontos.length, COR.concluidos)} />
            </Area>
            {comAvaliados && (
              <Line type="monotone" dataKey="avaliados" name="Avaliados" stroke={COR.avaliados} strokeWidth={2}
                dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false}>
                <LabelList dataKey="avaliados" content={rotuloFinal(pontos.length, COR.avaliados)} />
              </Line>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
