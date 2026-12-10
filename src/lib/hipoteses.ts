/**
 * Hipóteses: a regra oficial do beOn Labs, a mesma em todas as telas (Semanal, Estratégia, Portfólio, Operacional,
 * Comparativo e o agente de analytics). Sempre contada em ÉPICOS (experimentos):
 *
 * - Hipótese validada: épico concluído cuja iniciativa-mãe está em Aguardando piloto, Em piloto ou Em escala, ou
 *   validado por ajuste manual (metricas/ajustes-hipoteses.ts).
 * - Hipótese refutada: épico concluído cuja iniciativa-mãe não está nessas colunas (ou que não tem iniciativa).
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

export interface ContagemHipoteses<E> {
  /** Épicos concluídos com a iniciativa em Aguardando piloto, Em piloto ou Em escala. */
  validadas: E[]
  /** Épicos concluídos com a iniciativa fora dessas colunas (ou sem iniciativa). */
  refutadas: E[]
}

/**
 * Classifica os épicos concluídos. `statusDaMae` devolve o status da iniciativa-mãe do épico (ou null sem mãe).
 */
export function contarHipoteses<E extends { status: Status; nome?: string | null }>(epics: E[], statusDaMae: (e: E) => Status | null | undefined): ContagemHipoteses<E> {
  const validadas: E[] = []
  const refutadas: E[] = []
  for (const e of epics) {
    if (!epicConcluido(e)) continue
    if (etapaValidada(statusDaMae(e)) || ajusteDeHipotese(e.nome)) validadas.push(e)
    else refutadas.push(e)
  }
  return { validadas, refutadas }
}

/**
 * Conversão, sempre em ÉPICOS: cada experimento concluído cuja iniciativa-mãe foi para Aguardando piloto, Em piloto ou
 * Em escala conta 1 na conversão para piloto; com a mãe em Em escala, conta 1 também na conversão para escala.
 * O denominador (na tela) é o total de experimentos. Regra única: Semanal, Weekly e Estratégia.
 */
export function convertidos<E extends { status: Status }>(epics: E[], statusDaMae: (e: E) => Status | null | undefined): { piloto: E[]; escala: E[] } {
  const piloto: E[] = []
  const escala: E[] = []
  for (const e of epics) {
    if (!epicConcluido(e)) continue
    const etapa = etapaValidada(statusDaMae(e))
    if (!etapa) continue
    piloto.push(e)
    if (etapa === 'escala') escala.push(e)
  }
  return { piloto, escala }
}
