import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail } from '@/lib/types'
import { buildWeeklyData } from '@/lib/weekly'
import { buildSemanalData, type SemanalRow } from './semanal'

const epic = (key: string, over: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: { id: '3', name: 'Em andamento' }, parentKey: null, tecnologia: null, sponsor: null, bo: null, complexidade: null,
  timeResponsavel: 'Beon Labs', beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null,
  segmento: null, portfolio: null, diretoria: null, metaCategoria: null, tipo: 'Epic', mercado: 'Consumo', descricao: null, motivoBloqueio: null,
  criadoEm: '2026-03-01T10:00:00.000-0300', ...over,
})
const row = (key: string, beneficio: number | null): SemanalRow => ({
  key, nome: key, descricao: '', situacao: null, pendencia: null, lab: 'Beon Labs', diretor: null, pontoFocal: null, area: null,
  beneficio, estrategico: false, previsao: null, fase: 'Em andamento',
})

describe('cartões: ativos de hoje criados antes do período', () => {
  const a = epic('GL-1', { beneficioQuantitativo: 5_000_000 })
  const data = { allEpics: [a], iniciativas: [], pilotoStatusIds: [], escalaStatusIds: [], mercadosSegmento: [], beneficioTotal: 0 } as unknown as DashboardData
  const weekly = buildWeeklyData(data)

  it('entram na quantidade e na lista do cartão, sem o valor; as fatias do topo não mudam', () => {
    const sem = buildSemanalData(data, weekly)
    const com = buildSemanalData(data, weekly, {}, {
      rows: { andamento: [row('GL-1', 5_000_000), row('GL-9', 3_000_000)] },
      itens: { 'GL-9': epic('GL-9', { criadoEm: '2025-12-19T10:00:00.000-0300' }) },
    })
    expect(sem.resumo.experimentacao).toEqual({ experimentos: 1, beneficio: 5_000_000 })
    // GL-1 já está no cartão (não duplica); GL-9 entra sem o valor.
    expect(com.resumo.experimentacao).toEqual({ experimentos: 2, beneficio: 5_000_000 })
    expect(com.detalhes!.listas['meio-experimentacao']).toEqual(['GL-1', 'GL-9'])
    expect(com.secoes.find(s => s.id === 'andamento')!.rows.find(r => r.key === 'GL-9')).toMatchObject({ beneficio: null, antesDoPeriodo: true })
    expect(com.resumo.fatias).toEqual(sem.resumo.fatias)
    expect(com.resumo.beneficioTotal).toBe(sem.resumo.beneficioTotal)
  })
})
