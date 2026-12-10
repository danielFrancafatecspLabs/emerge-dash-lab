'use client'

import { convertidos } from '@/lib/hipoteses'
import { useState, useMemo } from 'react'
import {
  MousePointer2, FlaskConical, CheckCircle2, Clock, Ban, FileSearch, Rocket, Target, AlertCircle, Layers,
} from 'lucide-react'
import { DashboardData, EpicDetail, Iniciativa } from '@/lib/types'
import ExperimentoModal from './ExperimentoModal'
import IniciativaModal from './IniciativaModal'
import { ehExperimentoConcluido } from '@/lib/concluido'
import { contagensDoFunil, ehCancelado, gruposDoFunil, type ResultadosEstrategia } from '@/lib/estrategia/resultados'

interface Props { data: DashboardData; resultados: ResultadosEstrategia }

// ── Ícones e metadados visuais para cada camada ──
const CAMADA_META: Record<string, { icon: React.ReactNode; desc: string }> = {
  'Total de Experimentos':   { icon: <Layers size={11} />, desc: 'Todos os experimentos do período' },
  'Em Andamento':            { icon: <FlaskConical size={11} />, desc: 'Experimentos em refinamento, em andamento ou em validação' },
  'Concluídos':              { icon: <CheckCircle2 size={11} />, desc: 'Experimentos finalizados' },
  'Cancelados':              { icon: <Ban size={11} />, desc: 'Experimentos cancelados' },
  'Em Validação':            { icon: <FileSearch size={11} />, desc: 'Experimentos em validação de resultados' },
  'Hipóteses validadas':     { icon: <CheckCircle2 size={11} />, desc: 'Experimentos concluídos com a iniciativa em aguardando piloto, piloto ou escala' },
  'Hipóteses refutadas':     { icon: <AlertCircle size={11} />, desc: 'Experimentos concluídos com a iniciativa fora de piloto e escala' },
  'Em Piloto':               { icon: <Target size={11} />, desc: 'Iniciativas validadas em piloto' },
  'Aguardando Piloto':       { icon: <Clock size={11} />, desc: 'Iniciativas prontas para iniciar piloto' },
  'Pilotos Executados':      { icon: <Target size={11} />, desc: 'Iniciativas em fase de piloto' },
  'Pilotos':                 { icon: <Target size={11} />, desc: 'Iniciativas em fase de piloto' },
  'Em Escala':               { icon: <Rocket size={11} />, desc: 'Iniciativas implementadas em escala' },
  'Escala':                  { icon: <Rocket size={11} />, desc: 'Iniciativas implementadas em escala' },
}

export default function FunilExperimentos({ data, resultados }: Props) {
  const [visaoSimplificada, setVisaoSimplificada] = useState(true)
  const [modalEpics, setModalEpics] = useState<EpicDetail[] | null>(null)
  const [modalIniciativas, setModalIniciativas] = useState<Iniciativa[] | null>(null)
  const [modalTitulo, setModalTitulo] = useState('')
  const [selectedEpic, setSelectedEpic] = useState<EpicDetail | null>(null)
  const [hoveredCamada, setHoveredCamada] = useState<string | null>(null)

  // ── Board de Experimentação (2735) — Epics ──
  // As mesmas contagens que o agente de analytics confere (lib/estrategia/resultados.ts → contagensDoFunil).
  const { total: totalExperimentos, emValidacao, concluidos, cancelados, emAndamento } = contagensDoFunil(data.allEpics)
  const emAndamentoTotal = emAndamento + emValidacao

  // ── Hipóteses: sempre em épicos (lib/hipoteses.ts). As etapas de piloto e escala contam iniciativas, como no Semanal ──
  const h = resultados.hipoteses
  const validadas = h.validadas.length
  const refutadas = h.refutadas.length
  const decididas = validadas + refutadas
  const aguardandoPiloto = h.porEtapa['AGUARDANDO PILOTO'].length
  const emPiloto = h.porEtapa['EM PILOTO'].length
  const emEscala = h.porEtapa['EM ESCALA'].length
  // Conversão em épicos (lib/hipoteses.ts, convertidos): concluídos com a iniciativa em piloto (aguardando, em piloto,
  // em escala) e em escala, sobre o total de experimentos — a mesma conta do Semanal.
  const statusDaMae = new Map(data.iniciativas.map(i => [i.key, i.status]))
  const conv = convertidos(data.allEpics, e => (e.parentKey ? statusDaMae.get(e.parentKey) : null))
  const chegouAPiloto = conv.piloto.length
  const iniciativasPorCamada: Record<string, Iniciativa[]> = {
    aguardando: h.porEtapa['AGUARDANDO PILOTO'], piloto: h.porEtapa['EM PILOTO'], escala: h.porEtapa['EM ESCALA'],
  }

  // ── Epics filtrados por status (para camadas clicáveis de Epic) ──
  const epicsPorStatus = useMemo(() => {
    // Em andamento (regra única em lib/metricas/regras.ts): Em refinamento + Em andamento; Em validação à parte.
    const { emAndamento: emAndamentoList, emValidacao: emValidacaoList } = gruposDoFunil(data.allEpics)
    // Mesma regra do report Semanal e do burnup (lib/concluido.ts)
    const concluidosList = data.allEpics.filter(ehExperimentoConcluido)
    const canceladosList = data.allEpics.filter(ehCancelado)
    const emAndamentoCompletoList = [...emAndamentoList, ...emValidacaoList]
    return {
      emAndamentoList, emAndamentoCompletoList, concluidosList, canceladosList, emValidacaoList,
      validadasList: resultados.hipoteses.validadas, refutadasList: resultados.hipoteses.refutadas,
    }
  }, [data.allEpics, resultados.hipoteses])

  // ── Percentuais: experimentos sobre o total; hipóteses sobre as decididas; etapas sobre as validadas ──
  const pctDe = (v: number, base: number) => base > 0 ? Math.round((v / base) * 100) : 0
  const pct = (v: number) => pctDe(v, totalExperimentos)

  // ── Definição das camadas ──
  // ── Paleta de vermelhos ──
  // Do mais escuro (base do funil) ao mais claro (topo)
  const RED_900 = '#7F1D1D'
  const RED_800 = '#991B1B'
  const RED_700 = '#B91C1C'
  const RED_600 = '#DC2626'
  const RED_500 = '#EF4444'
  const RED_400 = '#F87171'
  const RED_300 = '#FCA5A5'
  const RED_200 = '#FECACA'
  const RED_100 = '#FEE2E2'
  const RED_50  = '#FEF2F2'

  const camadasSimplificadas = [
    { id: 'total',        label: 'Total de Experimentos', valor: totalExperimentos, pct: 100, cor: RED_600, grad: 'from-red-600 to-red-700', chave: null as string | null, isIniciativa: false, epicFilter: null as string | null },
    { id: 'andamento',    label: 'Em Andamento',          valor: emAndamentoTotal,  pct: pct(emAndamentoTotal), cor: RED_500, grad: 'from-red-500 to-red-600', chave: 'emAndamentoCompletoList', isIniciativa: false, epicFilter: 'emAndamentoCompletoList', nota: `${emAndamento} em andamento + ${emValidacao} em validação` },
    { id: 'concluidos',   label: 'Concluídos',            valor: concluidos,        pct: pct(concluidos), cor: RED_400, grad: 'from-red-400 to-red-500', chave: 'concluidosList', isIniciativa: false, epicFilter: 'concluidosList' },
    { id: 'validadas',    label: 'Hipóteses validadas',   valor: validadas,         pct: pctDe(validadas, decididas), cor: RED_700, grad: 'from-red-700 to-red-800', chave: 'validadasList', isIniciativa: false, epicFilter: 'validadasList' },
    { id: 'aguardando',   label: 'Aguardando Piloto',     valor: aguardandoPiloto,  pct: pct(aguardandoPiloto), cor: RED_300, grad: 'from-red-300 to-red-400', chave: 'aguardando', isIniciativa: true, epicFilter: null },
    { id: 'piloto',       label: 'Em Piloto',             valor: emPiloto,          pct: pct(emPiloto), cor: RED_700, grad: 'from-red-700 to-red-800', chave: 'piloto', isIniciativa: true, epicFilter: null },
    { id: 'escala',       label: 'Em Escala',             valor: emEscala,          pct: pct(emEscala), cor: RED_800, grad: 'from-red-800 to-red-900', chave: 'escala', isIniciativa: true, epicFilter: null },
  ]

  const camadasDetalhadas = [
    { id: 'total',        label: 'Total de Experimentos', valor: totalExperimentos, pct: 100, cor: RED_600, grad: 'from-red-600 to-red-700', chave: null as string | null, isIniciativa: false, epicFilter: null as string | null },
    { id: 'cancelados',   label: 'Cancelados',            valor: cancelados,        pct: pct(cancelados), cor: RED_900, grad: 'from-red-900 to-red-950', chave: 'canceladosList', isIniciativa: false, epicFilter: 'canceladosList' },
    { id: 'andamento',    label: 'Em Andamento',          valor: emAndamento,       pct: pct(emAndamento), cor: RED_500, grad: 'from-red-500 to-red-600', chave: 'emAndamentoList', isIniciativa: false, epicFilter: 'emAndamentoList', nota: 'em refinamento ou em andamento' },
    { id: 'validacao',    label: 'Em Validação',          valor: emValidacao,       pct: pct(emValidacao), cor: RED_300, grad: 'from-red-300 to-red-400', chave: 'emValidacaoList', isIniciativa: false, epicFilter: 'emValidacaoList' },
    { id: 'concluidos',   label: 'Concluídos',            valor: concluidos,        pct: pct(concluidos), cor: RED_400, grad: 'from-red-400 to-red-500', chave: 'concluidosList', isIniciativa: false, epicFilter: 'concluidosList' },
    { id: 'validadas',    label: 'Hipóteses validadas',   valor: validadas,         pct: pctDe(validadas, decididas), cor: RED_700, grad: 'from-red-700 to-red-800', chave: 'validadasList', isIniciativa: false, epicFilter: 'validadasList' },
    { id: 'refutadas',    label: 'Hipóteses refutadas',   valor: refutadas,         pct: pctDe(refutadas, decididas), cor: RED_200, grad: 'from-red-200 to-red-300', chave: 'refutadasList', isIniciativa: false, epicFilter: 'refutadasList' },
    { id: 'aguardando',   label: 'Aguardando Piloto',     valor: aguardandoPiloto,  pct: pct(aguardandoPiloto), cor: RED_300, grad: 'from-red-300 to-red-400', chave: 'aguardando', isIniciativa: true, epicFilter: null },
    { id: 'piloto',       label: 'Em Piloto',             valor: emPiloto,          pct: pct(emPiloto), cor: RED_700, grad: 'from-red-700 to-red-800', chave: 'piloto', isIniciativa: true, epicFilter: null },
    { id: 'escala',       label: 'Em Escala',             valor: emEscala,          pct: pct(emEscala), cor: RED_800, grad: 'from-red-800 to-red-900', chave: 'escala', isIniciativa: true, epicFilter: null },
  ]

  const camadas = visaoSimplificada ? camadasSimplificadas : camadasDetalhadas
  const maxValor = Math.max(...camadas.map(c => c.valor), 1)

  function abrirModal(camada: typeof camadas[number]) {
    if (camada.isIniciativa && camada.chave) {
      const iniciativas = iniciativasPorCamada[camada.chave]
      if (!iniciativas || iniciativas.length === 0) return
      setModalTitulo(camada.label)
      setModalIniciativas(iniciativas)
    } else if (camada.epicFilter) {
      const epics = epicsPorStatus[camada.epicFilter as keyof typeof epicsPorStatus]
      if (!epics || epics.length === 0) return
      setModalTitulo(camada.label)
      setModalEpics(epics)
    }
  }

  function temDetalhes(camada: typeof camadas[number]): boolean {
    if (camada.isIniciativa && camada.chave) {
      return (iniciativasPorCamada[camada.chave]?.length ?? 0) > 0
    }
    if (camada.epicFilter) {
      return (epicsPorStatus[camada.epicFilter as keyof typeof epicsPorStatus]?.length ?? 0) > 0
    }
    return false
  }

  const experimentosDaVisao = camadas.filter(c => !c.isIniciativa)
  const iniciativasDaVisao = camadas.filter(c => c.isIniciativa)

  const linha = (camada: typeof camadas[number], i: number) => {
    const largura = maxValor > 0 ? (camada.valor / maxValor) * 100 : 0
    const temClick = temDetalhes(camada)
    const meta = CAMADA_META[camada.label]
    const base = camada.id === 'total' ? null
      : camada.isIniciativa ? 'do total'
      : camada.id === 'validadas' || camada.id === 'refutadas' ? 'dos concluídos'
      : 'do total'
    return (
      <button
        key={camada.id}
        type="button"
        disabled={!temClick}
        onClick={() => abrirModal(camada)}
        onMouseEnter={() => setHoveredCamada(camada.id)}
        onMouseLeave={() => setHoveredCamada(null)}
        title={temClick ? `Ver ${camada.isIniciativa ? 'iniciativas' : 'experimentos'} — ${meta?.desc ?? camada.label}` : meta?.desc}
        className="group grid min-h-[34px] flex-1 grid-cols-[minmax(0,148px)_1fr_78px] items-center gap-3 rounded-lg px-1 text-left transition-colors enabled:hover:bg-gray-50 disabled:cursor-default"
      >
        <span className="flex min-w-0 items-center justify-end gap-1.5 text-right text-[11.5px] font-medium leading-tight text-gray-700">
          <span className="flex-shrink-0 text-gray-400">{meta?.icon}</span>
          <span>
            {camada.label}
            {'nota' in camada && camada.nota && <span className="block text-[9px] font-normal text-gray-400">{camada.nota}</span>}
          </span>
        </span>
        <span className="relative flex h-full max-h-[38px] min-h-[28px] items-center">
          <span className="absolute inset-0 rounded-lg bg-gray-50" />
          <span
            className="absolute inset-y-0 left-1/2 flex -translate-x-1/2 items-center justify-center rounded-lg shadow-sm transition-[width,filter] duration-500 group-enabled:group-hover:brightness-110"
            style={{ width: `${Math.max(largura, 9)}%`, background: `linear-gradient(135deg, ${camada.cor}, ${camada.cor}e6)`, opacity: hoveredCamada && hoveredCamada !== camada.id ? 0.7 : 1 }}
          >
            <span className="text-[13px] font-bold tabular-nums text-white drop-shadow-sm">{camada.valor}</span>
          </span>
        </span>
        <span className="text-right leading-tight">
          {i > 0 && <>
            <span className="block text-[12px] font-semibold tabular-nums text-gray-700">{camada.pct}%</span>
            {base && <span className="block text-[9px] text-gray-400">{base}</span>}
          </>}
        </span>
      </button>
    )
  }

  // Conversão (catálogo de métricas): iniciativas que chegaram ao marco ÷ total de experimentos, com uma casa decimal,
  // exatamente como no slide do Semanal (lib/semanal.ts, montarResumo).
  const pct1 = (n: number) => (totalExperimentos > 0 ? Math.round((n / totalExperimentos) * 1000) / 10 : 0)
  const conversoes = [
    { rotulo: 'Para piloto', valor: pct1(chegouAPiloto), base: `${chegouAPiloto} de ${totalExperimentos} experimentos`, dica: 'Conversão para piloto: experimentos concluídos com a iniciativa em Aguardando piloto, Em piloto ou Em escala ÷ total de experimentos', cor: RED_700 },
    { rotulo: 'Para escala', valor: pct1(conv.escala.length), base: `${conv.escala.length} de ${totalExperimentos} experimentos`, dica: 'Conversão para escala: experimentos concluídos com a iniciativa em Em escala ÷ total de experimentos', cor: RED_800 },
    { rotulo: 'Validação', valor: pctDe(validadas, decididas), base: `${validadas} de ${decididas} concluídos`, dica: 'Taxa de validação: hipóteses validadas ÷ experimentos concluídos', cor: RED_400 },
  ]

  return (
    <div className="flex h-full min-w-0 select-none flex-col gap-3">
      {/* ── Total + alternância ── */}
      <div className="flex flex-shrink-0 items-end justify-between gap-3">
        <div className="leading-tight">
          <p className="text-[22px] font-bold tabular-nums text-gray-900">{totalExperimentos}</p>
          <p className="text-[10.5px] text-gray-500">experimentos no período</p>
        </div>
        <div role="tablist" aria-label="Visão do funil" className="flex rounded-full bg-gray-100 p-0.5">
          {([[true, 'Simplificado'], [false, 'Detalhado']] as const).map(([simples, rotulo]) => (
            <button key={rotulo} type="button" role="tab" aria-selected={visaoSimplificada === simples} onClick={() => setVisaoSimplificada(simples)}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${visaoSimplificada === simples ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {/* ── Funil: experimentos e, abaixo, as iniciativas que seguiram para piloto e escala ── */}
      <div className="flex min-h-0 flex-1 flex-col">
        <p className="mb-1 pl-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-gray-400">Experimentos</p>
        <div className="flex flex-1 flex-col gap-1">{experimentosDaVisao.map((c, i) => linha(c, i))}</div>
        {iniciativasDaVisao.length > 0 && <>
          <p className="mb-1 mt-2.5 border-t border-gray-100 pl-1 pt-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-gray-400">Iniciativas · % sobre o total de experimentos</p>
          <div className="flex flex-1 flex-col gap-1">{iniciativasDaVisao.map(c => linha(c, 1))}</div>
        </>}
      </div>

      {/* ── Taxas de conversão ── */}
      <p className="-mb-1 flex-shrink-0 border-t border-gray-100 pl-1 pt-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-gray-400">Taxas de conversão</p>
      <div className="grid flex-shrink-0 grid-cols-3 gap-2">
        {conversoes.map(c => (
          <div key={c.rotulo} className="rounded-xl bg-gray-50 px-2.5 py-2" title={`${c.dica}: ${c.valor}% (${c.base})`}>
            <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-gray-500">
              <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: c.cor }} />{c.rotulo}
            </p>
            <p className="text-[18px] font-bold tabular-nums leading-tight text-gray-900">{c.valor.toLocaleString('pt-BR')}%</p>
            <p className="truncate text-[9.5px] text-gray-400">{c.base}</p>
          </div>
        ))}
      </div>
      <p className="flex flex-shrink-0 items-center gap-1 text-[9.5px] text-gray-400">
        <MousePointer2 size={10} aria-hidden /> Clique numa barra para ver os experimentos ou as iniciativas
      </p>

      {/* ── Modal de detalhes do experimento ── */}
      {selectedEpic && (
        <ExperimentoModal epic={selectedEpic} onClose={() => setSelectedEpic(null)} />
      )}

      {/* ── Modal de Epics (para camadas de Epic) ── */}
      {modalEpics && (
        <ModalEpicsList
          title={modalTitulo}
          epics={modalEpics}
          onClose={() => setModalEpics(null)}
          onSelectEpic={setSelectedEpic}
        />
      )}

      {/* ── Modal de Iniciativas (para camadas de pipeline) ── */}
      {modalIniciativas && (
        <IniciativaModal
          title={modalTitulo}
          iniciativas={modalIniciativas}
          onClose={() => setModalIniciativas(null)}
        />
      )}
    </div>
  )
}

// ── Modal de lista de Epics (substitui o modal inline anterior) ──
function ModalEpicsList({
  title, epics, onClose, onSelectEpic
}: {
  title: string
  epics: EpicDetail[]
  onClose: () => void
  onSelectEpic: (epic: EpicDetail) => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl flex flex-col"
        style={{ width: '92vw', maxWidth: 900, maxHeight: '85vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-2">
            <p className="font-bold text-gray-800" style={{ fontSize: 14 }}>{title}</p>
            <span className="text-gray-400 text-xs">
              {epics.length} experimento{epics.length !== 1 ? 's' : ''}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1 hover:bg-gray-100 transition-colors text-gray-500"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>

        {/* Lista */}
        <div className="overflow-auto flex-1 px-5 py-3 flex flex-col gap-2">
          {epics.length === 0 && (
            <p className="text-center text-gray-400 py-8 text-sm">Nenhum experimento encontrado</p>
          )}
          {epics.map(epic => (
            <div
              key={epic.key}
              className="flex items-center gap-3 p-2.5 rounded-lg border border-gray-100 hover:border-gray-200 hover:bg-gray-50 transition-all cursor-pointer"
              onClick={() => onSelectEpic(epic)}
            >
              <span className="font-mono font-bold text-xs px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: '#FFF0F0', color: '#CC0000' }}>
                {epic.key}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{epic.nome}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
                    {epic.status.name}
                  </span>
                  {epic.sponsor && (
                    <span className="text-[10px] text-gray-400">{epic.sponsor}</span>
                  )}
                  {epic.dominio && (
                    <span className="text-[10px] text-gray-400">· {epic.dominio}</span>
                  )}
                </div>
              </div>
              {epic.beneficioQuantitativo != null && epic.beneficioQuantitativo > 0 && (
                <span className="text-xs font-bold flex-shrink-0" style={{ color: '#CC0000' }}>
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(epic.beneficioQuantitativo)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}