import { describe, expect, it } from 'vitest'
import { GRUPOS, METRICAS } from './catalogo'
import { porteDe, reais } from './valores'

describe('catálogo de métricas', () => {
  it('tem ids únicos e toda métrica num grupo existente', () => {
    const ids = METRICAS.map(m => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    const grupos = new Set(GRUPOS.map(g => g.id))
    for (const m of METRICAS) expect(grupos.has(m.grupo)).toBe(true)
  })

  it('todo grupo tem ao menos uma métrica e toda métrica tem a ficha completa', () => {
    for (const g of GRUPOS) expect(METRICAS.some(m => m.grupo === g.id)).toBe(true)
    for (const m of METRICAS) {
      expect(m.oQueE.length).toBeGreaterThan(10)
      expect(m.calculo.length).toBeGreaterThan(10)
      expect(m.composicao.length).toBeGreaterThan(0)
      expect(m.ondeAparece.length).toBeGreaterThan(0)
      expect(m.curto.length).toBeLessThanOrEqual(30)
    }
  })

  it('fala de experimentos, não de épicos', () => {
    const texto = METRICAS.map(m => [m.nome, m.curto, m.oQueE, m.calculo, ...m.composicao].join(' ')).join(' ')
    expect(texto).not.toMatch(/[ée]pico|\bepic\b/i)
  })
})

describe('valores', () => {
  it('formata reais de forma curta', () => {
    expect(reais(27_300_000)).toBe('R$ 27,3 mi')
    expect(reais(450_000)).toBe('R$ 450 mil')
    expect(reais(900)).toBe('R$ 900')
  })

  it('lê a complexidade por extenso ou abreviada', () => {
    expect(porteDe('Baixa')).toBe('Baixa')
    expect(porteDe('M')).toBe('Média')
    expect(porteDe('Média')).toBe('Média')
    expect(porteDe('G')).toBe('Alta')
    expect(porteDe(null)).toBeNull()
  })
})
