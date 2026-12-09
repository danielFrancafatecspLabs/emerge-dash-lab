'use client'

// Crescimento da Experimentação: acumulado mês a mês dentro do período, em duas leituras. Avaliados conta os
// experimentos criados (a mesma base do total do Semanal); Concluídos conta pela data de conclusão (lib/concluido.ts).

import { useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { SerieMensalComEpics } from '@/lib/types'

interface Props {
  data: SerieMensalComEpics
}

type Visao = 'avaliados' | 'concluidos'

const VISOES: { id: Visao; rotulo: string; cor: string }[] = [
  { id: 'avaliados', rotulo: 'Avaliados', cor: '#6B0E0E' },
  { id: 'concluidos', rotulo: 'Concluídos', cor: '#CC0000' },
]

export default function BurnupChart({ data }: Props) {
  const temAvaliados = !!data.avaliados?.length
  const [visao, setVisao] = useState<Visao>('concluidos')
  const atual = temAvaliados ? visao : 'concluidos'
  const cor = VISOES.find(v => v.id === atual)!.cor

  // Concluídos: o acumulado começa em zero no primeiro mês do filtro (data.anteriores fica só como referência).
  const anteriores = data.anteriores ?? 0
  const chartData = useMemo(() => {
    if (atual === 'avaliados') {
      return (data.avaliados ?? []).map(p => ({ label: `${p.mes}/${String(p.ano).slice(2)}`, Acumulado: p.valor }))
    }
    return data.realizado.map(p => ({ label: `${p.mes}/${String(p.ano).slice(2)}`, Acumulado: p.valor - anteriores }))
  }, [data, anteriores, atual])

  const totalRealizado = data.realizado[data.realizado.length - 1]?.valor ?? 0
  const noPeriodo = data.noPeriodo ?? totalRealizado - anteriores
  const avaliadosNoPeriodo = data.avaliadosNoPeriodo ?? 0
  const avaliadosTotal = avaliadosNoPeriodo + (data.avaliadosAnteriores ?? 0)

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
        <span className="text-[11px] text-gray-500">
          {atual === 'avaliados' ? (
            <><strong className="text-gray-800">{avaliadosNoPeriodo}</strong> experimentos avaliados no período
              {(data.avaliadosAnteriores ?? 0) > 0 && <> · <span title="Avaliados desde o início, até o fim do período">{avaliadosTotal} desde o início</span></>}</>
          ) : (
            <><strong className="text-gray-800">{noPeriodo}</strong> experimentos concluídos no período
              {anteriores > 0 && <> · <span title="Concluídos desde o início, até o fim do período">{totalRealizado} desde o início</span></>}</>
          )}
        </span>
        {temAvaliados && (
          <div role="tablist" aria-label="Leitura do crescimento" className="flex rounded-full bg-gray-100 p-0.5">
            {VISOES.map(v => (
              <button key={v.id} type="button" role="tab" aria-selected={atual === v.id} onClick={() => setVisao(v.id)}
                title={v.id === 'avaliados' ? 'Experimentos criados (avaliados), pela data de criação' : 'Experimentos concluídos, pela data de conclusão'}
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${atual === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                {v.rotulo}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 16, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={28} />
            <Tooltip
              contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', fontSize: 11, padding: '6px 10px' }}
              formatter={(value: number) => [String(value), atual === 'avaliados' ? 'Avaliados no período (acumulado)' : 'Concluídos no período (acumulado)']}
              labelStyle={{ fontWeight: 600, marginBottom: 2 }}
            />
            <Bar dataKey="Acumulado" fill={cor} radius={[3, 3, 0, 0]} barSize={24}
              label={{ position: 'top', fontSize: 10, fill: '#6B7280', fontWeight: 500, formatter: (value: number) => value }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
