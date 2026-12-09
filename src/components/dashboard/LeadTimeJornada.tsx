'use client'

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, LabelList, Cell,
} from 'recharts'

/** Lead time de experimentação saudável para o beOn Labs (a linha pontilhada). */
const CURVA_SAUDAVEL_DIAS = 45
import { LeadTimeJornada, CycleTimeEstagio } from '@/lib/types'
import { Clock, AlertTriangle, Zap, Lock, TrendingDown, TrendingUp, Calculator } from 'lucide-react'
import { useState } from 'react'
import ContaExperimentacaoModal from './ContaExperimentacaoModal'

interface Props {
  data?: LeadTimeJornada | null
  cycleTimeExperimentacao: CycleTimeEstagio[]
  cycleTimeExperimentacaoGeral?: CycleTimeEstagio | null
}

interface PontoMes { mes: string; rotulo: string; dias: number | null; valor: number; experimentos: number }

/** Tooltip do gráfico mensal: média do mês e quantos experimentos entraram nela. */
function MesTooltip({ active, payload }: { active?: boolean; payload?: { payload: PontoMes }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-[11px] shadow-lg">
      <p className="mb-1 font-semibold text-gray-900">{p.rotulo}</p>
      {p.dias == null
        ? <p className="text-gray-500">Nenhum experimento terminou a experimentação</p>
        : <p className="text-gray-600"><strong className="text-gray-900">{p.dias} dias</strong> em média · {p.experimentos} experimento{p.experimentos === 1 ? '' : 's'}</p>}
    </div>
  )
}

/** Rótulo em cima de cada barra: os dias e quantos experimentos; mês vazio diz que não houve conclusão. */
function rotuloDaBarra(pontos: PontoMes[]) {
  const Rotulo = (p: { x?: number | string; y?: number | string; width?: number | string; index?: number }) => {
    const pt = pontos[p.index ?? -1]
    if (!pt) return null
    const cx = Number(p.x) + Number(p.width) / 2
    if (pt.dias == null) {
      return <text x={cx} y={Number(p.y) - 8} textAnchor="middle" fontSize={10} fill="#9CA3AF">sem conclusões</text>
    }
    return (
      <g>
        <text x={cx} y={Number(p.y) - 20} textAnchor="middle" fontSize={14} fontWeight={700} fill="#111827">{pt.dias}d</text>
        <text x={cx} y={Number(p.y) - 7} textAnchor="middle" fontSize={9.5} fill="#6B7280">{pt.experimentos} exp.</text>
      </g>
    )
  }
  return Rotulo
}

export default function LeadTimeJornadaComponent({
  data,
  cycleTimeExperimentacao,
  cycleTimeExperimentacaoGeral,
}: Props) {
  const [verConta, setVerConta] = useState(false)
  const temDadosAuxiliares = (cycleTimeExperimentacao?.length ?? 0) > 0 || !!cycleTimeExperimentacaoGeral?.mediaDias
  const fallbackExperimentacaoDias = cycleTimeExperimentacaoGeral?.mediaDias ?? 1
  const safeData = data ?? {
    totalDias: fallbackExperimentacaoDias,
    fases: [{ fase: 'Exploração', dias: 0, pct: 0, cor: '#6366F1' }, { fase: 'Experimentação', dias: fallbackExperimentacaoDias, pct: 100, cor: '#F59E0B', destaque: true }],
    bottleneck: { fase: 'Experimentação', dias: fallbackExperimentacaoDias, pct: 100 },
    tempoExploracaoDias: 0,
    tempoGeracaoValorDias: 0,
    tempoEsperaTransicaoDias: 0,
    tempoImplantacaoEscalaDias: 0,
    blockedTimeDias: 0,
    blockedTimePct: 0,
    insights: [],
  }

  if (!data && !temDadosAuxiliares) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-gray-400">
          <p className="text-sm font-medium">Jornada de Adoção</p>
          <p className="text-xs mt-1">Dados insuficientes</p>
        </div>
      </div>
    )
  }

  const totalDias = safeData.totalDias
  const fases = safeData.fases
  const bottleneck = safeData.bottleneck

  // Filtra fases com 0 dias (ex: Piloto sem dados)
  const fasesVisiveis = fases.filter(f => f.dias > 0)
  const temDadosDeGrafico = totalDias > 0 || fasesVisiveis.length > 0 || temDadosAuxiliares

  if (!temDadosDeGrafico) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-gray-400">
          <p className="text-sm font-medium">Jornada de Adoção</p>
          <p className="text-xs mt-1">Dados insuficientes</p>
        </div>
      </div>
    )
  }

  // Usa apenas os dias da fase "Experimentação" para o sparkline
  const faseExperimentacao = fasesVisiveis.find(f => f.fase === 'Experimentação')
  const experimentacaoDias = faseExperimentacao?.dias ?? cycleTimeExperimentacaoGeral?.mediaDias ?? totalDias ?? 1

  // Últimos 3 meses (sempre os 3): média, sem bloqueio e sem outliers, dos experimentos que terminaram a experimentação
  // em cada mês. A régua usa a mesma regra sobre todos os concluídos: é a linha "Média geral".
  const serieMensal: PontoMes[] = (safeData.experimentacaoMensal ?? []).map(m => ({
    mes: m.mes, rotulo: `${m.mes}/${String(m.ano).slice(2)}`, dias: m.dias, valor: m.dias ?? 0, experimentos: m.experimentos,
  }))
  const comDado = serieMensal.filter(m => m.dias != null)
  const diferencaMesAnterior = comDado.length >= 2 ? comDado[comDado.length - 1].dias! - comDado[comDado.length - 2].dias! : null
  const experimentosNoTrimestre = serieMensal.reduce((s, m) => s + m.experimentos, 0)
  const topoDoEixo = Math.max(experimentacaoDias, CURVA_SAUDAVEL_DIAS, ...comDado.map(m => m.dias!)) * 1.3

  const detalhe = safeData.experimentacaoDetalhe ?? []

  // Peso de cada fase na barra: os dias, com piso de 14% do total para o rótulo caber.
  const larguraDaFase = (dias: number) => Math.max(dias, (totalDias || 1) * 0.14)

  return (
    <div className="flex flex-col min-w-0 overflow-hidden gap-3 h-full">

      {/* Timeline compacta */}
      <div className="flex-shrink-0">
        {/* Blocos da timeline */}
        <div className="flex rounded-full overflow-hidden" style={{ height: 22 }}>
          {(fasesVisiveis.length > 0 ? fasesVisiveis : [{ fase: 'Exploração', dias: 0, pct: 0, cor: '#6366F1' }, { fase: 'Experimentação', dias: experimentacaoDias, pct: 100, cor: '#F59E0B', destaque: true }]).map((fase, i, arr) => {
            return (
              <div
                key={fase.fase}
                role={fase.fase === 'Experimentação' && detalhe.length ? 'button' : undefined}
                tabIndex={fase.fase === 'Experimentação' && detalhe.length ? 0 : undefined}
                onClick={fase.fase === 'Experimentação' && detalhe.length ? () => setVerConta(true) : undefined}
                className={`flex items-center justify-center relative ${fase.fase === 'Experimentação' && detalhe.length ? 'cursor-pointer hover:brightness-110' : ''}`}
                style={{
                  // Largura proporcional aos dias, com um mínimo para os dias de toda fase aparecerem (ex.: Exploração curta).
                  flex: `${larguraDaFase(fase.dias)} 1 0%`,
                  background: fase.destaque
                    ? `linear-gradient(135deg, #F59E0B 0%, #F97316 100%)`
                    : fase.cor,
                  borderRight: i < arr.length - 1 ? '2px solid white' : undefined,
                }}
                title={fase.fase === 'Experimentação' && detalhe.length ? `Experimentação: ${fase.dias}d — clique para ver a conta` : `${fase.fase}: ${fase.dias}d (${fase.pct}%)`}
              >
                <span className="font-semibold truncate px-1 text-white" style={{ fontSize: 10 }}>
                  {fase.dias}d
                </span>
              </div>
            )
          })}
        </div>

        {/* Labels abaixo dos blocos */}
        <div className="flex mt-1">
          {(fasesVisiveis.length > 0 ? fasesVisiveis : [{ fase: 'Exploração', dias: 0, pct: 0, cor: '#6366F1' }, { fase: 'Experimentação', dias: experimentacaoDias, pct: 100, cor: '#F59E0B', destaque: true }]).map((fase) => {
            return (
              <div
                key={fase.fase}
                className="flex min-w-0 flex-col items-center"
                style={{ flex: `${larguraDaFase(fase.dias)} 1 0%` }}
              >
                <span className="max-w-full font-semibold truncate text-gray-500" style={{ fontSize: 9 }} title={fase.fase}>
                  {fase.fase}
                </span>
                <span className="text-gray-400" style={{ fontSize: 9 }}>
                  {fase.pct}%
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Grid inferior: 3 colunas */}
      <div className="grid gap-2 grid-cols-1 sm:grid-cols-3 min-w-0">
        {/* Cycle Time por Complexidade */}
        <div className="rounded-lg p-2.5" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
          <div className="flex items-center gap-1 mb-1.5">
            <Zap size={11} style={{ color: '#F59E0B' }} />
            <p className="font-semibold text-gray-700" style={{ fontSize: 10 }}>Cycle Time de Experimentação</p>
            {detalhe.length > 0 && (
              <button type="button" onClick={() => setVerConta(true)} className="ml-auto inline-flex items-center gap-0.5 rounded px-1 text-[9.5px] font-semibold text-amber-700 hover:bg-amber-100" title="Ver a conta experimento por experimento">
                <Calculator size={10} aria-hidden /> Ver a conta
              </button>
            )}
          </div>
          <div className="space-y-1">
            {(cycleTimeExperimentacao ?? []).slice(0, 3).map((item) => {
              const porteMatch = item.label.match(/Porte ([PMG])/)
              const porte = porteMatch ? porteMatch[1] : null
              const labelMap: Record<string, string> = { 'P': 'Baixa', 'M': 'Média', 'G': 'Alta' }
              const corMap: Record<string, string> = { 'P': '#22C55E', 'M': '#F59E0B', 'G': '#EF4444' }
              return (
                <div key={item.estagio} className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ background: porte ? corMap[porte] : '#888' }}
                    />
                    <span className="text-gray-600" style={{ fontSize: 10 }}>
                      {porte ? `${labelMap[porte]} (${porte})` : item.label}
                    </span>
                  </div>
                  <span className="font-bold text-gray-800" style={{ fontSize: 10 }}>
                    {item.mediaDias}d
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Blocked Time */}
        <div className="rounded-lg p-2.5" style={{ background: '#F3F4F6', border: '1px solid #D1D5DB' }}>
          <div className="flex items-center gap-1 mb-1.5">
            <Lock size={11} style={{ color: '#6B7280' }} />
            <p className="font-semibold text-gray-700" style={{ fontSize: 10 }}>Tempo Bloqueado</p>
          </div>
          <p className="text-gray-600" style={{ fontSize: 10, lineHeight: 1.4 }}>
            <span className="font-bold text-gray-800">{safeData.blockedTimeDias}d</span>
            {' '}em média dos experimentos concluídos
          </p>
          <div className="mt-1.5 flex items-center gap-1">
            <div className="flex-1 rounded-full h-1" style={{ background: '#E5E7EB' }}>
              <div
                className="rounded-full h-1"
                style={{
                  width: `${Math.min(safeData.blockedTimePct, 100)}%`,
                  background: 'linear-gradient(90deg, #9CA3AF, #6B7280)',
                }}
              />
            </div>
            <span className="font-bold text-gray-600" style={{ fontSize: 10 }}>{safeData.blockedTimePct}%</span>
          </div>
        </div>

        {/* Bottleneck */}
        <div className="rounded-lg p-2.5" style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <div className="flex items-center gap-1 mb-1.5">
            <AlertTriangle size={11} style={{ color: '#EF4444' }} />
            <p className="font-semibold text-gray-700" style={{ fontSize: 10 }}>Gargalo</p>
          </div>
          <p className="text-gray-600" style={{ fontSize: 10, lineHeight: 1.4 }}>
            <span className="font-bold text-red-600">{bottleneck.fase}</span>{' '}
            <span className="font-bold text-red-600">{bottleneck.dias}d</span> ({bottleneck.pct}%)
          </p>
          <div className="mt-1.5 flex items-center gap-1">
            <div className="flex-1 rounded-full h-1" style={{ background: '#E5E7EB' }}>
              <div
                className="rounded-full h-1"
                style={{ width: `${bottleneck.pct}%`, background: 'linear-gradient(90deg, #EF4444, #DC2626)' }}
              />
            </div>
            <span className="font-bold text-red-600" style={{ fontSize: 10 }}>{bottleneck.pct}%</span>
          </div>
        </div>
      </div>

      {/* Tempo de experimentação nos últimos 3 meses: ocupa o resto do card */}
      <div className="flex min-h-[200px] flex-1 flex-col rounded-xl border border-gray-200 bg-white p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[12px] font-semibold text-gray-800">Tempo de Experimentação</p>
            <p className="text-[10.5px] text-gray-500">últimos 3 meses · média dos experimentos que terminaram em cada mês</p>
          </div>
          {diferencaMesAnterior != null && (
            <span className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${diferencaMesAnterior <= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
              title="Variação entre os dois últimos meses com conclusão">
              {diferencaMesAnterior <= 0 ? <TrendingDown size={12} aria-hidden /> : <TrendingUp size={12} aria-hidden />}
              {diferencaMesAnterior <= 0 ? '−' : '+'}{Math.abs(diferencaMesAnterior)}d
            </span>
          )}
        </div>

        <div className="min-h-0 flex-1 pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serieMensal} margin={{ top: 34, right: 96, bottom: 0, left: 0 }} barCategoryGap="28%">
              <XAxis dataKey="rotulo" axisLine={{ stroke: '#E5E7EB' }} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#4B5563' }} />
              <YAxis hide domain={[0, topoDoEixo]} />
              <Tooltip content={<MesTooltip />} cursor={{ fill: '#F9FAFB' }} />
              <ReferenceLine y={experimentacaoDias} stroke="#9CA3AF" strokeDasharray="5 4" strokeWidth={1.5}
                label={{ value: `Média geral ${experimentacaoDias}d`, position: 'right', fontSize: 10, fill: '#4B5563', fontWeight: 600 }} />
              <ReferenceLine y={CURVA_SAUDAVEL_DIAS} stroke="#EF4444" strokeDasharray="4 3" strokeWidth={1.5}
                label={{ value: `Meta ${CURVA_SAUDAVEL_DIAS}d`, position: 'right', fontSize: 10, fill: '#DC2626', fontWeight: 600 }} />
              <Bar dataKey="valor" radius={[6, 6, 0, 0]} maxBarSize={64} isAnimationActive={false}>
                {serieMensal.map(m => (
                  <Cell key={m.rotulo} fill={m.dias == null ? '#F3F4F6' : m.dias > CURVA_SAUDAVEL_DIAS ? '#F59E0B' : '#22C55E'} />
                ))}
                <LabelList dataKey="valor" content={rotuloDaBarra(serieMensal)} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gray-100 pt-2 text-[10.5px] text-gray-500">
          <span><strong className="text-gray-800">{experimentacaoDias}d</strong> na régua (todos os concluídos)</span>
          <span><strong className="text-red-600">{CURVA_SAUDAVEL_DIAS}d</strong> meta</span>
          <span><strong className="text-gray-800">{experimentosNoTrimestre}</strong> experimentos nos 3 meses</span>
        </div>
      </div>

      {/* Observacao */}
      <div className="mt-auto pt-2 border-t border-gray-100">
        <p className="text-gray-400 italic" style={{ fontSize: 9, lineHeight: 1.4 }}>
          Experimentação: dias em Em andamento + Em validação − dias bloqueados, dos experimentos concluídos, sem os fora da curva{cycleTimeExperimentacaoGeral?.outliersRemovidos ? ` (${cycleTimeExperimentacaoGeral.outliersRemovidos} fora da curva)` : ''}. Transição para piloto: tempo em Aguardando piloto. Piloto: tempo em Em piloto.
        </p>
      </div>
      {verConta && <ContaExperimentacaoModal detalhe={detalhe} mediaDaRegua={experimentacaoDias} onClose={() => setVerConta(false)} />}
    </div>
  )
}