/**
 * Hipóteses: a regra oficial do beOn Labs, a mesma em todas as telas (Semanal, Estratégia, Portfólio, Operacional,
 * Comparativo e o agente de analytics). Sempre contada em ÉPICOS (experimentos) concluídos:
 *
 * - A fonte é o campo "Hipótese" do épico no Jira (customfield_33647: Validada / Refutada), preenchido pelo time.
 * - Só quando o campo está vazio vale a regra antiga: validada se a iniciativa-mãe está em Aguardando piloto, Em
 *   piloto ou Em escala (ou por ajuste manual, metricas/ajustes-hipoteses.ts); refutada nos demais casos.
 *
 * "Finalizado" é o status antigo de Em escala e conta como Em escala enquanto ainda houver iniciativa com ele.
 */

import { nomeDeCancelado } from './concluido'
import { ajusteDeHipotese } from './metricas/ajustes-hipoteses'

export type EtapaValidada = 'aguardando' | 'piloto' | 'escala'
export const ETAPAS_VALIDADAS: EtapaValidada[] = ['aguardando', 'piloto', 'escala']

type Status = { id: string; name: string; coluna?: string | null }

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim()

/**
 * Etapa pela COLUNA do board de Ideação (a fonte da verdade, anotada na leitura do Jira, lib/jira.ts): Aguardando
 * piloto; Em piloto / Em execução; Em escala ou Finalizado. Outras colunas (Pronto para execução, Concluído…): nenhuma.
 */
function etapaDaColuna(coluna: string): EtapaValidada | null {
  const c = normal(coluna)
  if (c.includes('AGUARDANDO') && c.includes('PILOTO')) return 'aguardando'
  if (c.includes('ESCALA') || c === 'FINALIZADO') return 'escala'
  if ((c.includes('PILOTO') || c.includes('EXECUC')) && !c.includes('PRONTO')) return 'piloto'
  return null
}

/**
 * Etapa da iniciativa que valida a hipótese: Aguardando piloto, Em piloto ou Em escala (Finalizado incluído). Com a
 * coluna do board, vale a coluna; sem ela (dados de exemplo), o id e o nome conhecidos.
 */
export function etapaValidada(status: Status | null | undefined): EtapaValidada | null {
  if (!status) return null
  if (status.coluna) return etapaDaColuna(status.coluna)
  const nome = normal(status.name ?? '')
  if (status.id === '13045' || status.id === '14468' || nome === 'AGUARDANDO PILOTO') return 'aguardando'
  if (status.id === '12847' || status.id === '14459' || nome === 'EM PILOTO') return 'piloto'
  if (status.id === '13562' || status.id === '10504' || nome === 'EM ESCALA' || nome === 'FINALIZADO') return 'escala'
  return null
}

/** O estágio do pipeline de cada etapa validada (para as telas que contam por estágio, como o Operacional). */
export const ESTAGIO_DA_ETAPA = { aguardando: 'AGUARDANDO PILOTO', piloto: 'EM PILOTO', escala: 'EM ESCALA' } as const

const STATUS_CONCLUIDO = '10019'
/** Concluído pelo id, desde que o nome do status não diga cancelado. */
export const epicConcluido = (e: { status: Status }) => e.status?.id === STATUS_CONCLUIDO && !nomeDeCancelado(e.status?.name)

/** O valor do campo "Hipótese" do Jira (option ou texto), normalizado; vazio ou desconhecido = null. */
export function hipoteseDoCampo(valor: unknown): 'Validada' | 'Refutada' | null {
  const v = typeof valor === 'object' && valor !== null ? (valor as { value?: unknown }).value : valor
  const n = normal(String(v ?? ''))
  if (n.startsWith('VALIDAD')) return 'Validada'
  if (n.startsWith('REFUTAD')) return 'Refutada'
  return null
}

type ComHipotese = { nome?: string | null; hipotese?: 'Validada' | 'Refutada' | null }

/**
 * A hipótese do experimento foi validada? O campo "Hipótese" do Jira decide; vazio, a regra antiga (a etapa da
 * iniciativa-mãe ou o ajuste manual). Única regra: Semanal, Estratégia, potencial e Portfólio passam por aqui.
 */
export function hipoteseValidadaDoEpic(e: ComHipotese, statusDaMae: Status | null | undefined): boolean {
  if (e.hipotese) return e.hipotese === 'Validada'
  return !!etapaValidada(statusDaMae) || !!ajusteDeHipotese(e.nome)
}

export interface ContagemHipoteses<E> {
  /** Épicos concluídos com a iniciativa em Aguardando piloto, Em piloto ou Em escala. */
  validadas: E[]
  /** Épicos concluídos com a iniciativa fora dessas colunas (ou sem iniciativa). */
  refutadas: E[]
}

/**
 * Classifica os épicos concluídos. `statusDaMae` devolve o status da iniciativa-mãe do épico (ou null sem mãe).
 */
export function contarHipoteses<E extends { status: Status } & ComHipotese>(epics: E[], statusDaMae: (e: E) => Status | null | undefined): ContagemHipoteses<E> {
  const validadas: E[] = []
  const refutadas: E[] = []
  for (const e of epics) {
    if (!epicConcluido(e)) continue
    if (hipoteseValidadaDoEpic(e, statusDaMae(e))) validadas.push(e)
    else refutadas.push(e)
  }
  return { validadas, refutadas }
}
