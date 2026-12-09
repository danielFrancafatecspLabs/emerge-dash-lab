import { describe, expect, it } from 'vitest'
import { marcarBeneficiosRepetidos, nomeBaseDoExperimento, type EpicComBeneficio } from './beneficio-repetido'

const e = (key: string, nome: string, valor: number | null, extra: Partial<EpicComBeneficio> = {}): EpicComBeneficio =>
  ({ key, nome, beneficioQuantitativo: valor, status: { name: 'Em andamento' }, ...extra })

describe('benefício repetido', () => {
  it('reconhece o mesmo experimento sem o marcador de ciclo', () => {
    expect(nomeBaseDoExperimento('Otimização de Bateria — Ciclo 2')).toBe(nomeBaseDoExperimento('Otimização de bateria'))
    expect(nomeBaseDoExperimento('Evolução da Clarinha (Ciclo II)')).toBe('EVOLUCAO DA CLARINHA')
  })

  it('conta uma vez só: o ciclo com benefício; o sem benefício não muda nada', () => {
    const lista = marcarBeneficiosRepetidos([
      e('GL-1', 'Otimização de bateria', 5_000_000),
      e('GL-2', 'Otimização de bateria - Ciclo 2', 5_000_000, { criadoEm: '2026-05-01' }),
      e('GL-3', 'Otimização de bateria - Ciclo 3', null),
      e('GL-4', 'Outro experimento', 2_000_000),
    ])
    const soma = lista.reduce((s, x) => s + (x.beneficioQuantitativo ?? 0), 0)
    expect(soma).toBe(7_000_000)
    expect(lista.find(x => x.key === 'GL-1')).toMatchObject({ beneficioQuantitativo: null, beneficioInformado: 5_000_000, beneficioRepetidoDe: 'GL-2' })
    expect(lista.find(x => x.key === 'GL-3')?.beneficioRepetidoDe).toBeUndefined()
  })

  it('trata como cópia o épico da mesma iniciativa com o mesmo valor, e prefere o não cancelado', () => {
    const lista = marcarBeneficiosRepetidos([
      e('GL-7', 'Piloto de IA no atendimento', 3_000_000, { parentKey: 'GL-100', status: { name: 'Cancelado' } }),
      e('GL-8', 'IA no atendimento (piloto)', 3_000_000, { parentKey: 'GL-100' }),
      e('GL-9', 'Experimento diferente', 1_000_000, { parentKey: 'GL-100' }),
    ])
    expect(lista.find(x => x.key === 'GL-7')?.beneficioRepetidoDe).toBe('GL-8')
    expect(lista.find(x => x.key === 'GL-9')?.beneficioQuantitativo).toBe(1_000_000)
  })
})
