// Exceção de período: itens que contam num ano diferente do que a regra daria (lib/concluido.ts, dataDoExperimento).
//
// Uso: iniciativas e experimentos ativos hoje no board (Exploração, Experimentação, Piloto) que foram criados ou
// concluídos num ano anterior, mas que o time acompanha no ano atual. O item conta INTEIRO no ano indicado
// (quantidade, benefício e hipótese) e sai do ano original, em todas as telas (Estratégia, Semanal, Crescimento,
// Comparativo). A chave pode ser do próprio experimento ou da iniciativa (vale para todos os experimentos dela).
// Para incluir um caso novo, basta acrescentar aqui.

export interface PeriodoAjustado {
  chave: string
  ano: number
  motivo: string
}

export const PERIODOS_AJUSTADOS: PeriodoAjustado[] = [
  { chave: 'GL-49', ano: 2026, motivo: 'Wi-Fi Sensing: no Backlog do board hoje, criado em 2025.' },
  { chave: 'GL-652', ano: 2026, motivo: 'VOC - Correlação de Alarmes: Em validação hoje, criado em 2025.' },
  { chave: 'GL-432', ano: 2026, motivo: 'Autoinspeção: iniciativa em Aguardando piloto hoje; experimentos concluídos em 2025.' },
  { chave: 'GL-534', ano: 2026, motivo: 'Claro Ajuda: iniciativa em Piloto hoje; experimento concluído em 2025.' },
]

/** A data que põe o experimento no ano ajustado (1º de janeiro, meio-dia de Brasília), ou null sem exceção. */
export function dataDoPeriodoAjustado(key: string, parentKey?: string | null, lista: PeriodoAjustado[] = PERIODOS_AJUSTADOS): string | null {
  const p = lista.find(x => x.chave === key || (!!parentKey && x.chave === parentKey))
  return p ? `${p.ano}-01-01T12:00:00.000-03:00` : null
}
