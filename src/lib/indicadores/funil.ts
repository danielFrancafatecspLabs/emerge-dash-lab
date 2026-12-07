/**
 * Funil de Inovação 360°: a posição de cada Iniciativa no caminho da estratégia de portfólio beOn Labs
 * (Entradas → Exploração → Gate 1 → Experimentação → Gate 2 → Piloto → Gate 3 → Escala), com o que cada etapa
 * movimenta (experimentos, diretorias, sponsors, áreas solucionadoras, benefício) e a governança do portfólio
 * (direcionadores estratégicos, balanceamento, budget, valor e risco, revisão).
 *
 * A etapa vem do status da Iniciativa no board de Ideação, pela mesma regra das outras telas: Aguardando piloto,
 * Em piloto e Em escala (Finalizado incluído) pela regra oficial; o resto pela coluna do board; sem board, pelo id.
 */

import { etapaValidada, ESTAGIO_DA_ETAPA } from '@/lib/hipoteses'
import { epicCancelado, getPipelineStage } from '@/lib/mappers'
import type { DashboardData, EpicDetail, Iniciativa, JiraBoardConfiguration, JiraStatus, MetaCategoria, PipelineCount } from '@/lib/types'

type Estagio = keyof PipelineCount

export type EtapaId = 'radar' | 'exploracao' | 'experimentacao' | 'piloto' | 'escala'

export interface DefEtapa {
  id: EtapaId
  numero: number | null
  nome: string
  sub: string
  /** Quem conduz a etapa, como na estratégia (beOn Labs ou outras esteiras). */
  dono: string
  objetivo: string
  saida: string
  estagios: Estagio[]
  cor: string
  /** Gate depois da etapa: a pergunta que decide a passagem. */
  gate?: { numero: number; pergunta: string }
}

export const ETAPAS: DefEtapa[] = [
  {
    id: 'radar', numero: null, nome: 'Radar de Oportunidades', sub: 'Entradas', dono: 'Portfólio',
    objetivo: 'Captar desafios, apostas e ideias das áreas, do C-Level, do radar de tecnologias, da ideação e dos parceiros.',
    saida: 'Oportunidades registradas para exploração.',
    estagios: ['BACKLOG'], cor: '#64748B',
  },
  {
    id: 'exploracao', numero: 1, nome: 'Exploração', sub: 'Discovery', dono: 'beOn Labs',
    objetivo: 'Entender e validar o problema e o benefício potencial e definir as bases para experimentação.',
    saida: 'Hipóteses, escopo, critérios de sucesso, métricas e benefícios potenciais.',
    estagios: ['EM REFINAMENTO', 'PRONTO PARA EXECUÇÃO'], cor: '#E8702A',
    gate: { numero: 1, pergunta: 'Vale a pena experimentar?' },
  },
  {
    id: 'experimentacao', numero: 2, nome: 'Experimentação', sub: 'Testes rápidos', dono: 'beOn Labs',
    objetivo: 'Testar hipóteses rapidamente para gerar evidências e reduzir incertezas.',
    saida: 'Evidências validadas e aprendizados sobre valor, viabilidade e solução.',
    estagios: ['EM EXPERIMENTAÇÃO'], cor: '#3D8FA0',
    gate: { numero: 2, pergunta: 'Tem valor para o negócio?' },
  },
  {
    id: 'piloto', numero: 3, nome: 'Piloto', sub: 'Pré-escala', dono: 'Outras esteiras',
    objetivo: 'Validar a solução em ambiente controlado e confirmar o potencial de escala.',
    saida: 'Solução validada e pronta para escalar, com plano de transição.',
    estagios: ['AGUARDANDO PILOTO', 'EM PILOTO'], cor: '#E9A23B',
    gate: { numero: 3, pergunta: 'Atendeu os critérios do piloto?' },
  },
  {
    id: 'escala', numero: null, nome: 'Escala', sub: 'Operação', dono: 'Hub Digital, TI, HITSS',
    objetivo: 'Operar e evoluir a solução com foco em geração de valor e escala.',
    saida: 'Valor recorrente para o negócio.',
    estagios: ['EM ESCALA', 'FINALIZADO'], cor: '#B3261E',
  },
]

/** Os direcionadores estratégicos da governança e a meta do Jira que cada um lê. */
export const DIRECIONADORES: { id: MetaCategoria; nome: string; descricao: string; cor: string }[] = [
  { id: 'Receita', nome: 'Receita', descricao: 'Crescimento sustentável e geração de valor', cor: '#15803D' },
  { id: 'NPS', nome: 'Experiência do Cliente', descricao: 'NPS, satisfação e lealdade', cor: '#2563EB' },
  { id: 'EBITDA', nome: 'Eficiência Operacional', descricao: 'Produtividade, qualidade e redução de custos', cor: '#D97706' },
]

export interface ItemDoFunil {
  key: string
  nome: string
  etapa: EtapaId
  status: string
  sponsor: string | null
  area: string | null
  diretoria: string | null
  direcionador: MetaCategoria | null
  experimentos: number
  beneficio: number
  /** Custo estimado somado dos experimentos ativos. */
  custo: number
  bloqueado: boolean
  /** Fora da Escala e sem atualização no Jira há mais de 90 dias. */
  parado: boolean
}

export interface ResumoDaEtapa {
  id: EtapaId
  iniciativas: number
  experimentos: number
  diretorias: number
  sponsors: number
  beneficio: number
  bloqueadas: number
  /** Áreas solucionadoras (time responsável), da maior para a menor. */
  areas: { nome: string; quantidade: number }[]
  /** Iniciativas por direcionador (as sem experimento classificado ficam em "semDirecionador"). */
  porDirecionador: Record<MetaCategoria, number>
  semDirecionador: number
  itens: ItemDoFunil[]
}

export interface Gate {
  numero: number
  pergunta: string
  /** Das iniciativas que chegaram à etapa antes do gate, quantas já passaram dele (posição atual). */
  passaram: number
  chegaram: number
  taxa: number | null
}

export interface FunilInovacao {
  etapas: ResumoDaEtapa[]
  gates: Gate[]
  total: {
    iniciativasAtivas: number
    experimentosAtivos: number
    diretorias: number
    sponsors: number
    beneficio: number
    areas: { nome: string; quantidade: number }[]
  }
  direcionadores: { id: MetaCategoria; iniciativas: number; experimentos: number; beneficio: number }[]
  semDirecionador: number
  governanca: {
    custoEstimado: number
    beneficio: number
    /** Benefício potencial por real de custo estimado (só experimentos com os dois preenchidos). */
    retornoPorReal: number | null
    comCustoEBeneficio: number
    bloqueadas: number
    beneficioEmRisco: number
    atualizadasNoMes: number
    paradasHaMaisDe90: number
  }
  canceladas: number
  /** Iniciativas sem etapa reconhecida (status fora das colunas conhecidas): ficam fora do funil. */
  semEtapa: number
}

const DIA = 86_400_000

function colunasDoBoard(config: JiraBoardConfiguration | null | undefined) {
  const m = new Map<string, string>()
  for (const col of config?.columnConfig?.columns ?? []) {
    for (const s of col.statuses ?? []) m.set(String((s as { id: string }).id), col.name.trim().toUpperCase())
  }
  return m
}

function estagioDaColuna(nome: string): Estagio | undefined {
  if (nome.includes('BACKLOG')) return 'BACKLOG'
  if (nome.includes('REFINAMENTO')) return 'EM REFINAMENTO'
  if (nome.includes('PRONTO')) return 'PRONTO PARA EXECUÇÃO'
  if (nome.includes('EXPERIMENTA')) return 'EM EXPERIMENTAÇÃO'
  if (nome.includes('AGUARDANDO PILOTO')) return 'AGUARDANDO PILOTO'
  if (nome.includes('PILOTO')) return 'EM PILOTO'
  if (nome.includes('ESCALA')) return 'EM ESCALA'
  if (nome.includes('FINALIZADO') || nome.includes('CONCLUÍDO')) return 'FINALIZADO'
  if (nome.includes('CANCELADO')) return 'CANCELADO'
  return undefined
}

/** O estágio do pipeline da Iniciativa (a mesma regra da contagem do pipeline em buildDashboardData). */
export function estagioDaIniciativa(status: JiraStatus, colunas: Map<string, string>): Estagio | undefined {
  const etapa = etapaValidada(status)
  if (etapa) return ESTAGIO_DA_ETAPA[etapa]
  const coluna = colunas.get(status.id)
  const pelaColuna = coluna ? estagioDaColuna(coluna) : undefined
  return pelaColuna ?? getPipelineStage(status)
}

const etapaDoEstagio = (e: Estagio) => ETAPAS.find(d => d.estagios.includes(e))?.id

const bloqueado = (e: EpicDetail) => !!e.flagged || (e.sinaisBloqueio?.length ?? 0) > 0

function contar(valores: (string | null | undefined)[]) {
  const m = new Map<string, number>()
  for (const v of valores) { const t = v?.trim(); if (t) m.set(t, (m.get(t) ?? 0) + 1) }
  return [...m.entries()].map(([nome, quantidade]) => ({ nome, quantidade })).sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome))
}

const distintos = (valores: (string | null | undefined)[]) => new Set(valores.map(v => v?.trim()).filter(Boolean)).size

/** O que cada Iniciativa traz para o funil: experimentos ativos (sem cancelados), sponsors, diretorias e áreas. */
function lerIniciativa(ini: Iniciativa) {
  const ativos = ini.epics.filter(e => !epicCancelado(e))
  const beneficioDosEpics = ativos.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  return {
    ativos,
    beneficio: beneficioDosEpics || ini.beneficioQuantitativo || 0,
    sponsors: [ini.sponsor, ...ini.sponsors, ...ativos.map(e => e.sponsor)],
    diretorias: ativos.length ? ativos.map(e => e.diretoria || e.dominio || ini.dominio) : [ini.dominio],
    areas: [...new Set([ini.timeResponsavel, ...ativos.map(e => e.timeResponsavel)].map(a => a?.trim()).filter(Boolean) as string[])],
  }
}

export function montarFunil(data: Pick<DashboardData, 'iniciativas'>, board?: JiraBoardConfiguration | null, hoje = new Date()): FunilInovacao {
  const colunas = colunasDoBoard(board)
  const porEtapa = new Map<EtapaId, Iniciativa[]>(ETAPAS.map(e => [e.id, []]))
  const etapaDaIniciativa = new Map<string, EtapaId>()
  let canceladas = 0
  let semEtapa = 0
  for (const ini of data.iniciativas) {
    const estagio = estagioDaIniciativa(ini.status, colunas)
    if (estagio === 'CANCELADO') { canceladas++; continue }
    const etapa = estagio ? etapaDoEstagio(estagio) : undefined
    if (!etapa) { semEtapa++; continue }
    porEtapa.get(etapa)!.push(ini)
    etapaDaIniciativa.set(ini.key, etapa)
  }

  const etapas: ResumoDaEtapa[] = ETAPAS.map(def => {
    const lista = porEtapa.get(def.id)!
    const lidas = lista.map(ini => ({ ini, ...lerIniciativa(ini) }))
    const porDirecionador = { Receita: 0, NPS: 0, EBITDA: 0 } as Record<MetaCategoria, number>
    let semDirecionador = 0
    for (const { ini } of lidas) { if (ini.metaCategoria) porDirecionador[ini.metaCategoria]++; else semDirecionador++ }
    const itens: ItemDoFunil[] = lidas.map(({ ini, ativos, beneficio, areas, diretorias }) => ({
      key: ini.key,
      nome: ini.nome,
      etapa: def.id,
      status: ini.status.name,
      sponsor: ini.sponsor ?? ini.sponsors[0] ?? null,
      area: areas[0] ?? null,
      diretoria: diretorias.find(Boolean) ?? null,
      direcionador: ini.metaCategoria,
      experimentos: ativos.length,
      beneficio,
      custo: ativos.reduce((s, e) => s + (e.custoEstimado ?? 0), 0),
      bloqueado: ativos.some(bloqueado),
      parado: def.id !== 'escala' && !!ini.atualizadoEm && hoje.getTime() - Date.parse(ini.atualizadoEm) > 90 * DIA,
    })).sort((a, b) => b.beneficio - a.beneficio || a.nome.localeCompare(b.nome))
    return {
      id: def.id,
      iniciativas: lista.length,
      experimentos: lidas.reduce((s, l) => s + l.ativos.length, 0),
      diretorias: distintos(lidas.flatMap(l => l.diretorias)),
      sponsors: distintos(lidas.flatMap(l => l.sponsors)),
      beneficio: lidas.reduce((s, l) => s + l.beneficio, 0),
      bloqueadas: itens.filter(i => i.bloqueado).length,
      areas: contar(lidas.flatMap(l => l.areas)),
      porDirecionador,
      semDirecionador,
      itens,
    }
  })

  // Gates pela posição atual: das que chegaram à etapa (estão nela ou depois), quantas já passaram do gate.
  const gates: Gate[] = []
  ETAPAS.forEach((def, i) => {
    if (!def.gate) return
    const chegaram = etapas.slice(i).reduce((s, e) => s + e.iniciativas, 0)
    const passaram = etapas.slice(i + 1).reduce((s, e) => s + e.iniciativas, 0)
    gates.push({ numero: def.gate.numero, pergunta: def.gate.pergunta, chegaram, passaram, taxa: chegaram ? passaram / chegaram : null })
  })

  const todas = [...porEtapa.values()].flat()
  const lidas = todas.map(ini => ({ ini, ...lerIniciativa(ini) }))
  const epicsAtivos = lidas.flatMap(l => l.ativos)

  const direcionadores = DIRECIONADORES.map(d => {
    const das = lidas.filter(l => l.ini.metaCategoria === d.id)
    return {
      id: d.id,
      iniciativas: das.length,
      experimentos: epicsAtivos.filter(e => e.metaCategoria === d.id).length,
      beneficio: das.reduce((s, l) => s + l.beneficio, 0),
    }
  })

  const comOsDois = epicsAtivos.filter(e => (e.custoEstimado ?? 0) > 0 && (e.beneficioQuantitativo ?? 0) > 0)
  const custoDosDois = comOsDois.reduce((s, e) => s + (e.custoEstimado ?? 0), 0)
  const beneficioDosDois = comOsDois.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  const atualizada = (ini: Iniciativa) => (ini.atualizadoEm ? hoje.getTime() - Date.parse(ini.atualizadoEm) : Infinity)
  // Paradas: fora da Escala e sem nenhuma atualização no Jira há mais de 90 dias.
  const emAndamento = lidas.filter(l => etapaDaIniciativa.get(l.ini.key) !== 'escala')

  return {
    etapas,
    gates,
    total: {
      iniciativasAtivas: todas.length,
      experimentosAtivos: epicsAtivos.length,
      diretorias: distintos(lidas.flatMap(l => l.diretorias)),
      sponsors: distintos(lidas.flatMap(l => l.sponsors)),
      beneficio: lidas.reduce((s, l) => s + l.beneficio, 0),
      areas: contar(lidas.flatMap(l => l.areas)),
    },
    direcionadores,
    semDirecionador: lidas.filter(l => !l.ini.metaCategoria).length,
    governanca: {
      custoEstimado: epicsAtivos.reduce((s, e) => s + (e.custoEstimado ?? 0), 0),
      beneficio: lidas.reduce((s, l) => s + l.beneficio, 0),
      retornoPorReal: custoDosDois > 0 ? beneficioDosDois / custoDosDois : null,
      comCustoEBeneficio: comOsDois.length,
      bloqueadas: etapas.reduce((s, e) => s + e.bloqueadas, 0),
      beneficioEmRisco: etapas.flatMap(e => e.itens).filter(i => i.bloqueado).reduce((s, i) => s + i.beneficio, 0),
      atualizadasNoMes: lidas.filter(l => atualizada(l.ini) <= 30 * DIA).length,
      paradasHaMaisDe90: emAndamento.filter(l => !!l.ini.atualizadoEm && atualizada(l.ini) > 90 * DIA).length,
    },
    canceladas,
    semEtapa,
  }
}
