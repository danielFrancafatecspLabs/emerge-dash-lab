import { describe, expect, it } from 'vitest'
import { dataDoExperimento } from '@/lib/concluido'
import { isDataNoPeriodo } from '@/lib/periodo-filter'
import { dataDoPeriodoAjustado, PERIODOS_AJUSTADOS } from './periodo-ajustado'

describe('exceção de período', () => {
  const lista = [{ chave: 'GL-432', ano: 2026, motivo: 'teste' }]

  it('vale pela chave do experimento ou da iniciativa-mãe', () => {
    expect(dataDoPeriodoAjustado('GL-432', null, lista)).toContain('2026-01-01')
    expect(dataDoPeriodoAjustado('GL-10', 'GL-432', lista)).toContain('2026-01-01')
    expect(dataDoPeriodoAjustado('GL-11', 'GL-999', lista)).toBeNull()
  })

  it('o experimento concluído em 2025 passa a contar em 2026, e só nele', () => {
    const e = { status: { id: '10019', name: 'Concluído' }, criadoEm: '2025-03-01', concluidoEm: '2025-10-01', canceladoEm: null,
      dataNoPeriodo: dataDoPeriodoAjustado('GL-10', 'GL-432', lista) }
    const d = dataDoExperimento(e)
    expect(isDataNoPeriodo(d, { tipo: 'ano', ano: 2026 })).toBe(true)
    expect(isDataNoPeriodo(d, { tipo: 'ano', ano: 2025 })).toBe(false)
    expect(isDataNoPeriodo(d, { tipo: 'semestre', ano: 2026, semestre: 1 })).toBe(true)
  })

  it('cada caso da lista tem chave, ano e motivo', () => {
    for (const p of PERIODOS_AJUSTADOS) {
      expect(p.chave).toMatch(/^GL-\d+$/)
      expect(p.ano).toBeGreaterThan(2024)
      expect(p.motivo.length).toBeGreaterThan(5)
    }
  })
})
