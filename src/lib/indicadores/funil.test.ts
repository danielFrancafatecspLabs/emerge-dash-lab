import { describe, expect, it } from 'vitest'
import { montarFunil } from './funil'
import type { EpicDetail, Iniciativa } from '@/lib/types'

const epic = (key: string, extra: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: { id: '3', name: 'Em andamento' }, parentKey: null, tecnologia: null, sponsor: null, bo: null, complexidade: null,
  timeResponsavel: null, beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null,
  segmento: null, portfolio: null, diretoria: null, metaCategoria: null, tipo: null, mercado: 'Consumo', descricao: null, motivoBloqueio: null, ...extra,
} as EpicDetail)

const ini = (key: string, status: { id: string; name: string }, extra: Partial<Iniciativa> = {}): Iniciativa => ({
  key, nome: key, status, metaCategoria: null, epics: [], beneficioQuantitativo: null, beneficioQuantitativoTotal: 0, dominios: [], sponsors: [],
  segmentos: [], timeResponsavel: null, sponsor: null, criadoEm: null, descricao: null, bo: null, dominio: null, ...extra,
} as Iniciativa)

describe('funil de inovação', () => {
  const hoje = new Date('2026-12-01T00:00:00Z')
  const iniciativas = [
    ini('GL-1', { id: '10004', name: 'Backlog' }),
    ini('GL-2', { id: '10139', name: 'Em refinamento' }, { sponsor: 'Ana', dominio: 'Consumo' }),
    ini('GL-3', { id: '12848', name: 'Em experimentação' }, {
      metaCategoria: 'Receita', sponsor: 'Ana', timeResponsavel: 'beOn Lab', atualizadoEm: '2026-11-20T00:00:00Z',
      epics: [
        epic('GL-31', { beneficioQuantitativo: 1_000_000, custoEstimado: 100_000, diretoria: 'Varejo', sponsor: 'Bruno', metaCategoria: 'Receita' }),
        epic('GL-32', { status: { id: '10015', name: 'Cancelado' }, beneficioQuantitativo: 9_000_000 }),
        epic('GL-33', { flagged: true, diretoria: 'Rede', beneficioQuantitativo: 500_000 }),
      ],
    }),
    ini('GL-4', { id: '13045', name: 'Aguardando piloto' }, { atualizadoEm: '2026-05-01T00:00:00Z' }),
    ini('GL-5', { id: '10504', name: 'Finalizado' }, { metaCategoria: 'NPS' }),
    ini('GL-6', { id: '10015', name: 'Cancelado' }),
  ]
  const f = montarFunil({ iniciativas }, null, hoje)
  const etapa = (id: string) => f.etapas.find(e => e.id === id)!

  it('coloca cada iniciativa na etapa da estratégia e separa as canceladas', () => {
    expect(f.etapas.map(e => e.iniciativas)).toEqual([1, 1, 1, 1, 1])
    expect(f.canceladas).toBe(1)
    expect(f.total.iniciativasAtivas).toBe(5)
  })

  it('soma só experimentos não cancelados e conta pessoas e diretorias sem repetir', () => {
    const e = etapa('experimentacao')
    expect(e.experimentos).toBe(2)
    expect(e.beneficio).toBe(1_500_000)
    expect(e.sponsors).toBe(2)
    expect(e.diretorias).toBe(2)
    expect(e.bloqueadas).toBe(1)
    expect(e.areas).toEqual([{ nome: 'beOn Lab', quantidade: 1 }])
  })

  it('calcula a passagem pelos gates pela posição atual', () => {
    expect(f.gates.map(g => [g.numero, g.chegaram, g.passaram])).toEqual([[1, 4, 3], [2, 3, 2], [3, 2, 1]])
  })

  it('lê a governança: direcionadores, retorno por real, risco e revisão', () => {
    expect(f.direcionadores.find(d => d.id === 'Receita')).toMatchObject({ iniciativas: 1, experimentos: 1 })
    expect(f.semDirecionador).toBe(3)
    expect(f.governanca.retornoPorReal).toBe(10)
    expect(f.governanca.beneficioEmRisco).toBe(1_500_000)
    expect(f.governanca.atualizadasNoMes).toBe(1)
    expect(f.governanca.paradasHaMaisDe90).toBe(1)
  })
})
