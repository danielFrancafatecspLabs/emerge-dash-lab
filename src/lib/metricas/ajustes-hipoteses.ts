// Ajustes manuais de hipótese: experimentos concluídos que o time confirmou como validados, mas cuja iniciativa-mãe
// ainda não está em Aguardando piloto, Em piloto ou Em escala no Jira. Valem em todas as telas (hipóteses e benefício
// potencial). O caminho certo é mover a iniciativa no Jira; quando isso acontecer, o ajuste pode sair daqui.

import { nomeBaseDoExperimento } from './beneficio-repetido'

export interface AjusteDeHipotese {
  /** Nome do experimento no Jira (vale para todos os ciclos com esse nome). */
  nome: string
  /** Por que o ajuste existe, como aparece nas telas. */
  motivo: string
}

export const HIPOTESES_VALIDADAS_MANUALMENTE: AjusteDeHipotese[] = [
  {
    nome: 'Aceitação remota de elementos da rede com visão computacional',
    motivo: 'Hipótese validada, confirmada pelo time em dez/2026 (a iniciativa-mãe ainda não foi movida no Jira).',
  },
]

const BASES = HIPOTESES_VALIDADAS_MANUALMENTE.map(a => ({ ...a, base: nomeBaseDoExperimento(a.nome) }))

/** O ajuste que valida a hipótese do experimento, pelo nome (sem acento, caixa ou marcador de ciclo). */
export function ajusteDeHipotese(nome: string | null | undefined): AjusteDeHipotese | null {
  const base = nomeBaseDoExperimento(nome ?? '')
  if (!base) return null
  return BASES.find(a => base === a.base || base.startsWith(`${a.base} `)) ?? null
}
