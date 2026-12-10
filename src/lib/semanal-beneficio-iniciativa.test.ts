import { describe, expect, it } from 'vitest'
import { beneficioDaIniciativa } from './semanal'

describe('benefício da iniciativa nos cartões: épico; senão, iniciativa', () => {
  it('usa a soma dos épicos quando algum épico tem benefício, mesmo com a iniciativa preenchida', () => {
    // GL-805 Agente Filtro de VT: iniciativa 5,5 mi, épico GL-806 12,2 mi → 12,2 (não 5,5 nem 17,7)
    expect(beneficioDaIniciativa({ beneficioQuantitativo: 5_500_000, beneficioQuantitativoTotal: 12_200_000 })).toBe(12_200_000)
  })
  it('sem benefício nos épicos, usa o da iniciativa', () => {
    expect(beneficioDaIniciativa({ beneficioQuantitativo: 2_000_000, beneficioQuantitativoTotal: 0 })).toBe(2_000_000)
  })
  it('sem nenhum dos dois, fica sem benefício', () => {
    expect(beneficioDaIniciativa({ beneficioQuantitativo: null, beneficioQuantitativoTotal: 0 })).toBeNull()
    expect(beneficioDaIniciativa({ beneficioQuantitativo: 0, beneficioQuantitativoTotal: 0 })).toBeNull()
  })
})
