import { describe, expect, it } from 'vitest'
import { experimentacaoMensal } from './mappers'

describe('tempo de experimentação dos últimos 3 meses', () => {
  it('traz sempre os 3 últimos meses, com null no mês sem conclusão', () => {
    const hoje = new Date(2026, 11, 9) // dez/2026
    const fim = (m: number, d = 10) => new Date(2026, m, d).getTime()
    const serie = experimentacaoMensal([
      { dias: 60, fim: fim(10) }, { dias: 80, fim: fim(10, 20) }, // nov: média 70
      { dias: 98, fim: fim(7) },                                  // ago: fora da janela
    ], hoje)
    expect(serie.map(m => m.mes)).toEqual(['Out', 'Nov', 'Dez'])
    expect(serie.map(m => m.dias)).toEqual([null, 70, null])
    expect(serie.map(m => m.experimentos)).toEqual([0, 2, 0])
  })
})
