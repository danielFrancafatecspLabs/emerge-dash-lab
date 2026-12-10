import { describe, expect, it } from 'vitest'
import { contarHipoteses, hipoteseDoCampo, hipoteseValidadaDoEpic } from './hipoteses'

const CONCLUIDO = { id: '10019', name: 'Concluído' }
const ANDAMENTO = { id: '3', name: 'Em andamento' }
const EM_PILOTO = { id: '12847', name: 'EM PILOTO' }
const BACKLOG = { id: '10004', name: 'Backlog' }

describe('hipóteses pelo campo "Hipótese" do Jira', () => {
  it('lê a opção do campo em qualquer grafia; vazio ou desconhecido = null', () => {
    expect(hipoteseDoCampo({ value: 'Validada' })).toBe('Validada')
    expect(hipoteseDoCampo('REFUTADA')).toBe('Refutada')
    for (const v of [null, undefined, '', { value: 'Talvez' }]) expect(hipoteseDoCampo(v)).toBeNull()
  })

  it('o campo decide, mesmo contra a etapa da iniciativa-mãe', () => {
    expect(hipoteseValidadaDoEpic({ hipotese: 'Validada' }, BACKLOG)).toBe(true)
    expect(hipoteseValidadaDoEpic({ hipotese: 'Refutada' }, EM_PILOTO)).toBe(false)
  })

  it('com o campo vazio, vale a regra antiga (etapa da mãe)', () => {
    expect(hipoteseValidadaDoEpic({ hipotese: null }, EM_PILOTO)).toBe(true)
    expect(hipoteseValidadaDoEpic({}, BACKLOG)).toBe(false)
  })

  it('conta só os concluídos, e não depende da mãe estar na lista (filtro de laboratório)', () => {
    const epics = [
      { key: 'A', status: CONCLUIDO, hipotese: 'Validada' as const },
      { key: 'B', status: CONCLUIDO, hipotese: 'Refutada' as const },
      { key: 'C', status: ANDAMENTO, hipotese: 'Validada' as const },
      { key: 'D', status: CONCLUIDO, hipotese: null },
    ]
    const c = contarHipoteses(epics, () => null)
    expect(c.validadas.map(e => e.key)).toEqual(['A'])
    expect(c.refutadas.map(e => e.key)).toEqual(['B', 'D'])
  })
})
