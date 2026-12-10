import { epicCancelado, getPipelineStage } from '@/lib/mappers'
import { ehStatusEmExecucao, ehStatusEmRefinamento, ehStatusEmValidacao } from '../metricas/regras'
import { getPeriodoIntervalo, isDataNoPeriodo, type PeriodoFiltro } from '@/lib/periodo-filter'
import { epicBloqueado } from '@/lib/bloqueio'
import { ehExperimentoConcluido } from '@/lib/concluido'
import { contarHipoteses, ESTAGIO_DA_ETAPA, etapaValidada } from '@/lib/hipoteses'
import { totalValidado, validadosAte, validadosPorExperimento, type BeneficioValidado } from './validados'
import { classificarNoPotencial, IDS_EXPLORACAO_PADRAO, type ClasseNoPotencial, type GrupoNoPotencial } from '../metricas/potencial'
import type {
  DashboardData, EpicDetail, Iniciativa, MercadoAgregado, MetaCategoria, PipelineCount,
} from '@/lib/types'

/**
 * Regras do painel Estratégia (puro, roda na tela).
 *
 * Período: vale a data em que o experimento (Epic) terminou.
 * - Concluído entra no período em que foi concluído; cancelado, no período em que foi cancelado (sem o histórico do
 *   Jira, vale a data de criação).
 * - Em aberto (backlog, refinamento, andamento, validação) entra no período em que foi criado.
 * Cada experimento cai em UM período só, então os períodos somam: 1º semestre + 2º semestre = o ano todo.
 *
 * Benefício potencial: nunca soma experimentos cancelados. O que foi cancelado com benefício aparece à parte.
 *
 * Hipóteses: sempre em épicos (lib/hipoteses.ts). Validada: épico concluído no período com a iniciativa em
 * Aguardando piloto, Em piloto ou Em escala. Refutada: os demais épicos concluídos no período.
 */

/** Experimento cancelado: a mesma regra do resto do app (lib/mappers.ts). */
export const ehCancelado = epicCancelado

export const beneficioDe = (e: Pick<EpicDetail, 'beneficioQuantitativo'>) => e.beneficioQuantitativo ?? 0

/** Soma do benefício potencial, sem os cancelados. */
export const beneficioPotencial = (epics: EpicDetail[]) => epics.reduce((s, e) => s + (ehCancelado(e) ? 0 : beneficioDe(e)), 0)

/**
 * A data que decide o período do experimento: a conclusão, o cancelamento ou, em aberto, a criação. Antes o aberto
 * contava em todo período em que já existia, e o mesmo experimento entrava no 1º e no 2º semestre. O Comparativo usa
 * esta mesma data no benefício potencial.
 */
export function dataDoExperimentoNoPeriodo(e: EpicDetail): string | null {
  if (ehExperimentoConcluido(e)) return e.concluidoEm ?? e.criadoEm ?? null
  if (ehCancelado(e)) return e.canceladoEm ?? e.criadoEm ?? null
  return e.criadoEm ?? null
}

/** O experimento conta no período? (ver a regra no topo) */
export function epicNoPeriodo(e: EpicDetail, periodo: PeriodoFiltro): boolean {
  if (periodo.tipo === 'tudo') return true
  return isDataNoPeriodo(dataDoExperimentoNoPeriodo(e), periodo)
}

// ── Hipóteses ─────────────────────────────────────────────────────────────────────────────────

export type EtapaValidada = 'AGUARDANDO PILOTO' | 'EM PILOTO' | 'EM ESCALA'

export interface Hipoteses {
  /** Épicos concluídos com a iniciativa em Aguardando piloto, Em piloto ou Em escala (lib/hipoteses.ts). */
  validadas: EpicDetail[]
  /** Épicos concluídos com a iniciativa fora dessas colunas. */
  refutadas: EpicDetail[]
  /** Iniciativas em cada etapa (como as seções do Semanal). */
  porEtapa: Record<EtapaValidada, Iniciativa[]>
}

/** Hipóteses do período, sempre em épicos: a regra oficial de lib/hipoteses.ts. */
export function hipoteses(iniciativas: Iniciativa[], epics: EpicDetail[]): Hipoteses {
  const statusDaIniciativa = new Map(iniciativas.map(i => [i.key, i.status]))
  const c = contarHipoteses(epics, e => (e.parentKey ? statusDaIniciativa.get(e.parentKey) : null))
  const naEtapa = (etapa: string) => iniciativas.filter(i => etapaValidada(i.status) === etapa)
  return {
    validadas: c.validadas,
    refutadas: c.refutadas,
    porEtapa: { 'AGUARDANDO PILOTO': naEtapa('aguardando'), 'EM PILOTO': naEtapa('piloto'), 'EM ESCALA': naEtapa('escala') },
  }
}

// ── Funil (as contagens que a tela mostra) ────────────────────────────────────────────────────

// Em andamento (regra única em lib/metricas/regras.ts): Em refinamento + Em andamento; Em validação à parte, para o detalhado.
const emAndamento = (e: EpicDetail) => !ehCancelado(e) && (ehStatusEmRefinamento(e.status) || ehStatusEmExecucao(e.status))
const emValidacao = (e: EpicDetail) => !ehCancelado(e) && ehStatusEmValidacao(e.status)

export interface ContagensDoFunil {
  total: number
  emAndamento: number
  emValidacao: number
  concluidos: number
  cancelados: number
}

/** Os experimentos de cada camada do Funil de Experimentos (o agente de analytics confere item por item). */
export function gruposDoFunil(epics: EpicDetail[]) {
  return {
    total: epics,
    emAndamento: epics.filter(emAndamento),
    emValidacao: epics.filter(emValidacao),
    concluidos: epics.filter(ehExperimentoConcluido),
    cancelados: epics.filter(ehCancelado),
  }
}

/** As contagens de experimentos do Funil de Experimentos (a tela e o agente de analytics usam esta mesma função). */
export function contagensDoFunil(epics: EpicDetail[]): ContagensDoFunil {
  const g = gruposDoFunil(epics)
  return { total: g.total.length, emAndamento: g.emAndamento.length, emValidacao: g.emValidacao.length, concluidos: g.concluidos.length, cancelados: g.cancelados.length }
}

// ── Resultados do período ─────────────────────────────────────────────────────────────────────

// ── Benefício potencial: a regra do Semanal ──────────────────────────────────────────────────────

export { IDS_EXPLORACAO_PADRAO, GRUPOS_DO_POTENCIAL, type GrupoNoPotencial, type ClasseNoPotencial } from '../metricas/potencial'

/**
 * A classe de cada experimento no benefício potencial (regra única em lib/metricas/potencial.ts, a mesma do Semanal).
 * Calculada sobre TODOS os experimentos, antes do filtro de período: um ciclo de outro período ainda conta para saber
 * se o experimento continua, e os períodos seguem somando.
 */
export function classesDoPotencial(data: DashboardData, idsExploracao: string[] = IDS_EXPLORACAO_PADRAO): Record<string, ClasseNoPotencial> {
  return data.classesNoPotencial ?? Object.fromEntries(classificarNoPotencial(data.allEpics, data.iniciativas, idsExploracao))
}

/**
 * Os experimentos que entram no benefício potencial: os da regra do potencial que ainda não foram validados (o
 * validado sai do potencial e entra no Validado; lib/estrategia/validados.ts).
 */
export function epicsDoPotencial(epics: EpicDetail[], classes: Record<string, ClasseNoPotencial>, validadoDe: Map<string, BeneficioValidado> = new Map()): EpicDetail[] {
  return epics.filter(e => classes[e.key]?.grupo && !validadoDe.has(e.key))
}

// ── O que fica fora do benefício potencial, e por quê ────────────────────────────────────────────

export type MotivoForaDoPotencial = 'validado' | 'cancelado' | 'refutado' | 'repetido'

export const MOTIVOS_FORA_DO_POTENCIAL: Record<MotivoForaDoPotencial, { titulo: string; regra: string }> = {
  validado: { titulo: 'Já validados', regra: 'O Financeiro já validou o benefício: sai do potencial e conta no Validado, com o valor validado.' },
  cancelado: { titulo: 'Cancelados', regra: 'O experimento foi cancelado no Jira.' },
  refutado: { titulo: 'Hipóteses refutadas', regra: 'Concluído, a iniciativa-mãe não seguiu para Aguardando piloto, Em piloto ou Em escala e nenhum outro ciclo do experimento continua.' },
  repetido: { titulo: 'Repetidos', regra: 'O mesmo experimento em outro épico (ciclo ou cópia): o benefício conta uma vez só, no épico de maior valor.' },
}

export interface ItemForaDoPotencial {
  epic: EpicDetail
  motivo: MotivoForaDoPotencial
  /** O benefício informado no Jira (para os repetidos, o valor original do épico). */
  valor: number
  /** O porquê, com o dado do caso: o status da mãe, o épico que conta no lugar, o status do experimento. */
  detalhe: string
}

/** Experimento que entra no potencial por uma regra especial (ajuste de hipótese ou ciclo que continua). */
export interface ItemPorRegraEspecial {
  epic: EpicDetail
  grupo: GrupoNoPotencial
  valor: number
  detalhe: string
}

/**
 * Todo experimento do período com benefício informado que NÃO entra no benefício potencial, com o motivo. Somado ao
 * potencial, dá todo o benefício cadastrado no Jira para o período.
 */
export function foraDoPotencial(data: DashboardData, classes: Record<string, ClasseNoPotencial>, validadoDe: Map<string, BeneficioValidado> = new Map()): ItemForaDoPotencial[] {
  const nomeDe = new Map(data.allEpics.map(e => [e.key, e.nome]))
  const itens: ItemForaDoPotencial[] = []
  for (const e of data.allEpics) {
    const valor = beneficioDe(e) || (e.beneficioInformado ?? 0)
    if (valor <= 0) continue
    const c = classes[e.key]
    const validado = c?.grupo ? validadoDe.get(e.key) : undefined
    if (validado && beneficioDe(e) > 0) { itens.push({ epic: e, motivo: 'validado', valor, detalhe: `Conta no Validado: ${validado.nome}, validado pelo Financeiro em ${validado.anoDaValidacao}` }); continue }
    if (beneficioDe(e) > 0 && c?.grupo) continue
    if (ehCancelado(e)) itens.push({ epic: e, motivo: 'cancelado', valor, detalhe: `Status no Jira: ${e.status?.name}` })
    else if (e.beneficioRepetidoDe) itens.push({ epic: e, motivo: 'repetido', valor, detalhe: `Repete ${e.beneficioRepetidoDe}${nomeDe.get(e.beneficioRepetidoDe) ? ` (${nomeDe.get(e.beneficioRepetidoDe)})` : ''}, que fica na conta` })
    else itens.push({ epic: e, motivo: 'refutado', valor, detalhe: c?.detalhe ?? 'Concluído com hipótese refutada' })
  }
  return itens.sort((a, b) => b.valor - a.valor)
}

export interface ResultadosEstrategia {
  /** Benefício potencial pela regra do Semanal: exploração + andamento + hipóteses validadas (sem cancelados nem refutados). */
  beneficio: number
  /** Experimentos que entram no benefício potencial, com benefício informado. */
  comBeneficio: EpicDetail[]
  /** Soma sem os cancelados apenas (refutados incluídos): a conta do Portfólio, para o agente de analytics. */
  beneficioSemCancelados: number
  /** O que tem benefício informado e ficou fora do potencial, com o motivo. */
  foraDoPotencial: ItemForaDoPotencial[]
  /** O que entra no potencial por ajuste de hipótese ou porque continua em outro ciclo. */
  porRegraEspecial: ItemPorRegraEspecial[]
  /** Benefício validado pelo Financeiro que já valia no período (lib/estrategia/validados.ts). */
  validado: { total: number; itens: BeneficioValidado[] }
  cancelados: { valor: number; epics: EpicDetail[] }
  hipoteses: Hipoteses
  /** Experimentos não cancelados sem meta estratégica (campo "Meta Estratégica" vazio no Epic e na Iniciativa-mãe). */
  semMeta: EpicDetail[]
}

export function resultadosDaEstrategia(data: DashboardData, idsExploracao: string[] = IDS_EXPLORACAO_PADRAO): ResultadosEstrategia {
  const ativos = data.allEpics.filter(e => !ehCancelado(e))
  const canceladosComBeneficio = data.allEpics.filter(e => ehCancelado(e) && beneficioDe(e) > 0)
  const classes = classesDoPotencial(data, idsExploracao)
  const validados = validadosAte(data.periodo)
  const validadoDe = validadosPorExperimento(data.allEpics, data.iniciativas, validados)
  const doPotencial = epicsDoPotencial(data.allEpics, classes, validadoDe)
  return {
    validado: { total: totalValidado(validados), itens: validados },
    beneficio: doPotencial.reduce((s, e) => s + beneficioDe(e), 0),
    comBeneficio: doPotencial.filter(e => beneficioDe(e) > 0),
    beneficioSemCancelados: beneficioPotencial(data.allEpics),
    foraDoPotencial: foraDoPotencial(data, classes, validadoDe),
    porRegraEspecial: doPotencial
      .filter(e => beneficioDe(e) > 0 && classes[e.key]?.detalhe)
      .map(e => ({ epic: e, grupo: classes[e.key].grupo!, valor: beneficioDe(e), detalhe: classes[e.key].detalhe! }))
      .sort((a, b) => b.valor - a.valor),
    cancelados: { valor: canceladosComBeneficio.reduce((s, e) => s + beneficioDe(e), 0), epics: canceladosComBeneficio },
    hipoteses: hipoteses(data.iniciativas, data.allEpics),
    semMeta: ativos.filter(e => !e.metaCategoria),
  }
}

// ── Dashboard do período ──────────────────────────────────────────────────────────────────────

const STATUS_DONUT_ORDER: (keyof PipelineCount)[] = [
  'EM ESCALA', 'EM PILOTO', 'AGUARDANDO PILOTO', 'FINALIZADO',
  'EM EXPERIMENTAÇÃO', 'PRONTO PARA EXECUÇÃO', 'EM REFINAMENTO', 'BACKLOG', 'CANCELADO',
]
const DONUT_COLORS: Record<string, string> = {
  'EM ESCALA': '#22c55e', 'EM PILOTO': '#16a34a', 'AGUARDANDO PILOTO': '#84cc16',
  FINALIZADO: '#6b7280', 'EM EXPERIMENTAÇÃO': '#ea580c', 'PRONTO PARA EXECUÇÃO': '#d4d4d4',
  'EM REFINAMENTO': '#a8a29e', BACKLOG: '#9ca3af', CANCELADO: '#ef4444',
}
const STATUS_DISPLAY_NAME: Partial<Record<keyof PipelineCount, string>> = { CANCELADO: 'DESCONTINUADO', FINALIZADO: 'CONCLUÍDO' }

function agregarMercado<T extends { epics: EpicDetail[] }>(base: T, epics: EpicDetail[]) {
  const domCount = new Map<string, number>()
  for (const e of epics) if (e.dominio) domCount.set(e.dominio, (domCount.get(e.dominio) ?? 0) + 1)
  const total = epics.length
  return {
    ...base,
    epics,
    qtdExperimentos: epics.length,
    valorPotencial: beneficioPotencial(epics),
    dominios: [...domCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([nome, count]) => ({ nome, count, pct: total ? Math.round((count / total) * 100) : 0 })),
    alertas: {
      bloqueadosIA: epics.filter(epicBloqueado).length,
      aguardandoDelivery: epics.filter(e => e.status.id === '10067').length,
      semSponsor: epics.filter(e => !e.sponsor).length,
    },
  }
}

/**
 * O DashboardData do período: os experimentos que contam nele (pela conclusão), as iniciativas desses experimentos
 * e todos os agregados recalculados, com o benefício potencial sempre sem os cancelados.
 */
export function filtrarDashboardData(data: DashboardData, periodo: PeriodoFiltro, idsExploracao: string[] = IDS_EXPLORACAO_PADRAO): DashboardData {
  const classesNoPotencial = classesDoPotencial(data, idsExploracao)
  const allEpics = data.allEpics.filter(e => epicNoPeriodo(e, periodo))
  const doPeriodo = new Set(allEpics.map(e => e.key))

  // Iniciativas: as que têm experimento no período; sem experimento nenhum, pela data de criação.
  const iniciativas: Iniciativa[] = data.iniciativas
    .filter(ini => (ini.epics.length
      ? ini.epics.some(e => doPeriodo.has(e.key))
      : periodo.tipo === 'tudo' || isDataNoPeriodo(ini.criadoEm, periodo)))
    .map(ini => {
      const epics = ini.epics.filter(e => doPeriodo.has(e.key))
      const ativos = epics.filter(e => !ehCancelado(e))
      return {
        ...ini,
        epics,
        beneficioQuantitativoTotal: beneficioPotencial(epics),
        dominios: [...new Set(ativos.map(e => e.dominio).filter((v): v is string => !!v))],
        sponsors: [...new Set(ativos.map(e => e.sponsor).filter((v): v is string => !!v))],
        segmentos: [...new Set(ativos.map(e => e.segmento).filter((v): v is string => !!v))],
      }
    })

  const pipeline: PipelineCount = {
    BACKLOG: 0, 'EM REFINAMENTO': 0, 'PRONTO PARA EXECUÇÃO': 0, 'EM EXPERIMENTAÇÃO': 0, 'AGUARDANDO PILOTO': 0,
    'EM PILOTO': 0, 'EM ESCALA': 0, FINALIZADO: 0, CANCELADO: 0,
  }
  for (const ini of iniciativas) {
    const etapa = etapaValidada(ini.status)
    pipeline[etapa ? ESTAGIO_DA_ETAPA[etapa] : getPipelineStage(ini.status) ?? 'BACKLOG']++
  }

  const ativos = allEpics.filter(e => !ehCancelado(e))
  const comBeneficio = ativos.filter(e => beneficioDe(e) > 0)
  const beneficioTotal = beneficioPotencial(allEpics)

  const sponsorCount = new Map<string, number>()
  for (const e of allEpics) if (e.sponsor) sponsorCount.set(e.sponsor, (sponsorCount.get(e.sponsor) ?? 0) + 1)

  const mercadoMap = new Map<string, EpicDetail[]>()
  for (const e of allEpics) {
    const cat = e.metaCategoria ?? 'Não classificado'
    mercadoMap.set(cat, [...(mercadoMap.get(cat) ?? []), e])
  }
  const mercados: MercadoAgregado[] = [...mercadoMap.entries()]
    .map(([nome, epics]) => agregarMercado({ nome, epics } as MercadoAgregado, epics))
    .sort((a, b) => b.qtdExperimentos - a.qtdExperimentos)

  // Metas: cada experimento (não cancelado) conta na meta do campo "Meta Estratégica" do Jira — do próprio Epic ou,
  // quando vazio, da iniciativa-mãe (ver lib/mappers.ts, bloco 1.1). O valor é o benefício do experimento.
  const metasAgregadas: Record<MetaCategoria, { count: number; valor: number }> = {
    EBITDA: { count: 0, valor: 0 }, NPS: { count: 0, valor: 0 }, Receita: { count: 0, valor: 0 },
  }
  const epicsPorMeta: Record<MetaCategoria, EpicDetail[]> = { EBITDA: [], NPS: [], Receita: [] }
  for (const e of ativos) {
    const meta = e.metaCategoria as MetaCategoria | null
    if (!meta || !(meta in metasAgregadas)) continue
    epicsPorMeta[meta].push(e)
    metasAgregadas[meta].count++
    metasAgregadas[meta].valor += beneficioDe(e)
  }

  return {
    ...data,
    iniciativas,
    allEpics,
    totalEpicsAtivos: allEpics.filter(e => !ehCancelado(e) && !ehExperimentoConcluido(e)).length,
    beneficioTotal,
    beneficioMedio: comBeneficio.length ? beneficioTotal / comBeneficio.length : 0,
    pipeline,
    iniciativasAguardandoPiloto: iniciativas.filter(i => getPipelineStage(i.status) === 'AGUARDANDO PILOTO').length,
    iniciativasEmPiloto: iniciativas.filter(i => getPipelineStage(i.status) === 'EM PILOTO').length,
    mercados,
    mercadosSegmento: (data.mercadosSegmento ?? []).map(ms => agregarMercado(ms, ms.epics.filter(e => doPeriodo.has(e.key)))),
    // Top 5 do benefício potencial: o mesmo universo do Impacto Entregue (regra do Semanal).
    top5Epics: epicsDoPotencial(allEpics, classesNoPotencial, validadosPorExperimento(allEpics, data.iniciativas, validadosAte(periodo))).filter(e => beneficioDe(e) > 0).sort((a, b) => beneficioDe(b) - beneficioDe(a)).slice(0, 5),
    topSponsors: [...sponsorCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nome, count]) => ({ nome, count })),
    statusDistribuicao: STATUS_DONUT_ORDER
      .map(key => ({
        name: STATUS_DISPLAY_NAME[key] ?? key,
        value: allEpics.filter(e => getPipelineStage(e.status) === key).length,
        color: DONUT_COLORS[key] ?? '#888',
      }))
      .filter(d => d.value > 0),
    metasAgregadas,
    epicsPorMeta,
    classesNoPotencial,
    periodo,
  }
}
