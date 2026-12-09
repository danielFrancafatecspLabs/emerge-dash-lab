import { describe, expect, it } from 'vitest'
import { resumirBeneficios, type LinhaBeneficio } from './beneficios-resumo'
import type { StatusValidacao } from './beneficios'

const val = (status: StatusValidacao, valor: number | null = null) => ({
  epicKey: 'x', statusValidacao: status, beneficioValidado: valor, observacoes: null, validadoPor: null, dataValidacao: null, historico: [], atualizadoEm: '',
})
const linha = (key: string, potencial: number | null, situacao: LinhaBeneficio['situacao'], status?: StatusValidacao, valor?: number | null): LinhaBeneficio =>
  ({ key, beneficioPotencial: potencial, situacao, validacao: status ? val(status, valor ?? null) : null })

describe('resumo financeiro dos benefícios', () => {
  const linhas = [
    linha('A', 10_000_000, 'concluido', 'validado', 8_000_000), // validado com valor próprio
    linha('B', 5_000_000, 'concluido', 'validado'),             // validado sem valor: vale o potencial
    linha('C', 3_000_000, 'andamento', 'em_validacao'),
    linha('D', 2_000_000, 'nao_iniciado'),                       // sem registro: não validado
    linha('E', 4_000_000, 'concluido', 'rejeitado'),
    linha('F', 9_000_000, 'cancelado'),                          // cancelado: fora do potencial
    linha('G', 1_000_000, 'cancelado', 'validado'),              // cancelado validado: fora do validado também
  ]
  const r = resumirBeneficios(linhas)

  it('soma o potencial sem os cancelados e o validado pelo valor do Financeiro', () => {
    expect(r.total.potencial).toBe(24_000_000)
    expect(r.total.validado).toBe(13_000_000)
    expect(r.taxaValidacao).toBe(54)
    expect(r.pendente).toBe(5_000_000)
  })

  it('separa por status de validação e por situação de execução', () => {
    expect(r.porStatus.validado).toEqual({ qtd: 3, potencial: 15_000_000, validado: 13_000_000, bruto: 16_000_000 })
    expect(r.porStatus.nao_validado.qtd).toBe(2)
    expect(r.porSituacao.andamento).toEqual({ qtd: 1, potencial: 3_000_000, validado: 0, bruto: 3_000_000 })
    expect(r.porSituacao.cancelado).toEqual({ qtd: 2, potencial: 0, validado: 0, bruto: 10_000_000 })
    expect(r.matriz.concluido.rejeitado.potencial).toBe(4_000_000)
  })
})
