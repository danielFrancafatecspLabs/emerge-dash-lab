import type { EpicDetail } from './types'

/**
 * Experimento concluído: a mesma regra da fase "Concluídos" da Weekly e do report Semanal (a contagem oficial). Um só
 * lugar para a regra, para a aba Estratégia, o Semanal, o Comparativo e os reports nunca divergirem.
 */
export const STATUS_EPIC_CONCLUIDO = '10019'

/**
 * O nome do status diz que está cancelado ("Cancelado", "CANCELADO", "Cancelled", "Descontinuado")? Vale mais que o id:
 * o Jira reaproveita ids entre boards, então um "Cancelado" pode vir com o id de outra etapa.
 */
export const nomeDeCancelado = (nome: string | null | undefined) => {
  const n = (nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
  return n.includes('CANCEL') || n.includes('DESCONTINU')
}

/** Concluído pelo id, desde que o nome não diga cancelado. */
export const ehExperimentoConcluido = (e: Pick<EpicDetail, 'status'>) =>
  e.status?.id === STATUS_EPIC_CONCLUIDO && !nomeDeCancelado(e.status?.name)

/**
 * A data que decide em que período o experimento conta (regra única: Estratégia, Semanal, Crescimento da
 * Experimentação e o agente de analytics): concluído, pela data de conclusão; cancelado, pela de cancelamento; em
 * aberto, pela de criação. Sem a data de conclusão ou cancelamento, vale a de criação.
 */
export function dataDoExperimento(e: Pick<EpicDetail, 'status' | 'criadoEm' | 'concluidoEm' | 'canceladoEm' | 'dataNoPeriodo'>): string | null {
  // Exceção de período (lib/metricas/periodo-ajustado.ts): o item conta inteiro no ano indicado.
  if (e.dataNoPeriodo) return e.dataNoPeriodo
  if (ehExperimentoConcluido(e)) return e.concluidoEm ?? e.criadoEm ?? null
  if (e.status?.id === '10015' || nomeDeCancelado(e.status?.name)) return e.canceladoEm ?? e.criadoEm ?? null
  return e.criadoEm ?? null
}
