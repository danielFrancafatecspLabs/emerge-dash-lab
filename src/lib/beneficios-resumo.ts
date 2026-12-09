// Controle financeiro de benefícios: as contas que o Board, a Tabela e o Reporte usam (uma regra só para as três
// visões). O status de validação vem do Financeiro (data/beneficios.json); a situação de execução vem do Jira, pela
// regra única de "Em andamento" (lib/metricas/regras.ts).

import type { StatusValidacao, ValidacaoBeneficio } from './beneficios'

/** Situação de execução do experimento no Jira. */
export type SituacaoExecucao = 'nao_iniciado' | 'andamento' | 'concluido' | 'cancelado'

export const ORDEM_VALIDACAO: StatusValidacao[] = ['nao_validado', 'em_validacao', 'validado', 'rejeitado']
export const ORDEM_SITUACAO: SituacaoExecucao[] = ['andamento', 'nao_iniciado', 'concluido', 'cancelado']

export const NOME_SITUACAO: Record<SituacaoExecucao, { nome: string; descricao: string }> = {
  andamento: { nome: 'Em andamento', descricao: 'Em refinamento, em andamento ou em validação no Jira' },
  nao_iniciado: { nome: 'Não iniciado', descricao: 'Backlog ou pronto para execução' },
  concluido: { nome: 'Concluído', descricao: 'Experimentação encerrada' },
  cancelado: { nome: 'Cancelado', descricao: 'Fora da conta do potencial' },
}

export interface LinhaBeneficio {
  key: string
  beneficioPotencial: number | null
  situacao: SituacaoExecucao
  validacao: ValidacaoBeneficio | null
}

export const statusDe = (r: Pick<LinhaBeneficio, 'validacao'>): StatusValidacao => r.validacao?.statusValidacao ?? 'nao_validado'

/** Potencial que entra na conta: o do Jira, sem os cancelados (a mesma regra da Estratégia). */
export const potencialDe = (r: Pick<LinhaBeneficio, 'beneficioPotencial' | 'situacao'>) =>
  r.situacao === 'cancelado' ? 0 : Math.max(0, r.beneficioPotencial ?? 0)

/**
 * Valor confirmado pelo Financeiro: o valor validado informado ou, sem ele, o potencial do Jira. Só para validados e,
 * como no potencial, sem os cancelados.
 */
export const validadoDe = (r: Pick<LinhaBeneficio, 'beneficioPotencial' | 'situacao' | 'validacao'>) =>
  statusDe(r) === 'validado' && r.situacao !== 'cancelado' ? Math.max(0, r.validacao?.beneficioValidado ?? r.beneficioPotencial ?? 0) : 0

/** bruto: o potencial do Jira sem tirar os cancelados (para mostrar o que ficou fora da conta). */
export interface Agregado { qtd: number; potencial: number; validado: number; bruto: number }
const vazio = (): Agregado => ({ qtd: 0, potencial: 0, validado: 0, bruto: 0 })
const somar = (a: Agregado, r: LinhaBeneficio) => { a.qtd++; a.potencial += potencialDe(r); a.validado += validadoDe(r); a.bruto += Math.max(0, r.beneficioPotencial ?? 0) }

export interface ResumoBeneficios {
  total: Agregado
  porStatus: Record<StatusValidacao, Agregado>
  porSituacao: Record<SituacaoExecucao, Agregado>
  /** Situação de execução × status de validação. */
  matriz: Record<SituacaoExecucao, Record<StatusValidacao, Agregado>>
  /** Validado ÷ potencial (sem cancelados), em %. */
  taxaValidacao: number
  /** Potencial ainda sem decisão do Financeiro (não validado + em validação). */
  pendente: number
}

export function resumirBeneficios(linhas: LinhaBeneficio[]): ResumoBeneficios {
  const porStatus = Object.fromEntries(ORDEM_VALIDACAO.map(s => [s, vazio()])) as Record<StatusValidacao, Agregado>
  const porSituacao = Object.fromEntries(ORDEM_SITUACAO.map(s => [s, vazio()])) as Record<SituacaoExecucao, Agregado>
  const matriz = Object.fromEntries(ORDEM_SITUACAO.map(s => [s, Object.fromEntries(ORDEM_VALIDACAO.map(v => [v, vazio()]))])) as ResumoBeneficios['matriz']
  const total = vazio()
  for (const r of linhas) {
    somar(total, r); somar(porStatus[statusDe(r)], r); somar(porSituacao[r.situacao], r); somar(matriz[r.situacao][statusDe(r)], r)
  }
  return {
    total, porStatus, porSituacao, matriz,
    taxaValidacao: total.potencial > 0 ? Math.round((total.validado / total.potencial) * 100) : 0,
    pendente: porStatus.nao_validado.potencial + porStatus.em_validacao.potencial,
  }
}
