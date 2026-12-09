import { describe, expect, it } from 'vitest'
import { media, mediana, normalizarStatus, porMes, semOutliers } from './regras'

describe('regras das métricas', () => {
  it('calcula média e mediana', () => {
    expect(media([10, 20, 31])).toBe(20)
    expect(mediana([5, 1, 3])).toBe(3)
    expect(mediana([1, 2, 3, 4])).toBe(3)
    expect(media([])).toBe(0)
  })

  it('tira os outliers pela regra de Tukey', () => {
    const { mantidos, removidos } = semOutliers([30, 35, 40, 42, 45, 50, 400])
    expect(removidos).toEqual([400])
    expect(mantidos).toHaveLength(6)
  })

  it('não tira nada com poucos valores', () => {
    expect(semOutliers([10, 900, 20]).removidos).toEqual([])
  })

  it('compara status sem caixa nem acento', () => {
    expect(normalizarStatus('Aguardando piloto')).toBe(normalizarStatus('AGUARDANDO PILOTO'))
    expect(normalizarStatus('Em validação')).toBe('EM VALIDACAO')
  })

  it('distribui por mês com acumulado', () => {
    const meses = [{ mes: 'Jan', ano: 2026, mesIdx: 0 }, { mes: 'Fev', ano: 2026, mesIdx: 1 }]
    const s = porMes(['2026-01-05', '2026-01-20', '2026-02-01', '2025-12-31', null], meses, d => d)
    expect(s.map(p => [p.noMes.length, p.acumulado])).toEqual([[2, 2], [1, 3]])
  })
})

describe('em andamento (regra única)', () => {
  it('soma Em refinamento, Em andamento e Em validação', async () => {
    const { ehStatusEmAndamento, ehStatusEmRefinamento, ehColunaEmAndamento } = await import('./regras')
    expect(ehStatusEmAndamento({ id: '10139', name: 'Em refinamento' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '999', name: 'Em refinamento (migrated)' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '3', name: 'Em andamento' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '10204', name: 'EM VALIDAÇÃO' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '10004', name: 'BACKLOG' })).toBe(false)
    expect(ehStatusEmAndamento({ id: '10019', name: 'Concluído' })).toBe(false)
    expect(ehStatusEmRefinamento({ id: '3', name: 'Em andamento' })).toBe(false)
    expect(ehColunaEmAndamento('Em refinamento')).toBe(true)
    expect(ehColunaEmAndamento('BACKLOG')).toBe(false)
  })
})
