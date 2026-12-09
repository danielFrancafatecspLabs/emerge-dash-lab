import { describe, expect, it } from 'vitest'
import { experimentacaoMensal } from './mappers'

describe('evolução do tempo de experimentação (média acumulada)', () => {
  const hoje = new Date(2026, 11, 9) // dez/2026
  const fim = (m: number, d = 10) => new Date(2026, m, d).getTime()
  const serie = experimentacaoMensal([
    { dias: 60, fim: fim(9) },                              // out: média 60
    { dias: 80, fim: fim(10) }, { dias: 100, fim: fim(10, 20) }, // nov: média de tudo = 80
  ], hoje, 4)

  it('traz os últimos meses, com a média de todos os concluídos até o fim de cada mês', () => {
    expect(serie.map(m => m.mes)).toEqual(['Set', 'Out', 'Nov', 'Dez'])
    expect(serie.map(m => m.dias)).toEqual([null, 60, 80, 80]) // dezembro sem conclusão repete a média
    expect(serie.map(m => m.experimentos)).toEqual([0, 1, 3, 3])
    expect(serie.map(m => m.noMes)).toEqual([0, 1, 2, 0])
  })
})
