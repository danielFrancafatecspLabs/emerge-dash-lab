import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '@/lib/types'
import { buildWeeklyData } from '@/lib/weekly'
import { buildSemanalData, SAMPLE_SEMANAL_DATA } from '@/lib/semanal'
import { aplicarFiltrosSemanal, comPortfolioAtual, ehBeonLabs, filtrosNaUrl, lerFiltrosSemanal } from './semanal-filtros'

const CONCLUIDO = { id: '10019', name: 'Concluído' }
const ANDAMENTO = { id: '3', name: 'Em andamento' }
const AGUARDANDO = { id: '13045', name: 'Aguardando Piloto' }

const epic = (key: string, parentKey: string | null, over: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: ANDAMENTO, parentKey, tecnologia: null, sponsor: null, bo: null, complexidade: null, timeResponsavel: null,
  beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null, segmento: null,
  portfolio: null, diretoria: null, metaCategoria: null, tipo: 'Epic', mercado: 'Consumo', descricao: null, motivoBloqueio: null,
  criadoEm: '2025-03-01T10:00:00.000-0300', ...over,
})
const ini = (key: string, epics: EpicDetail[], over: Partial<Iniciativa> = {}): Iniciativa => ({
  key, nome: key, status: AGUARDANDO, metaCategoria: null, epics, beneficioQuantitativo: null, beneficioQuantitativoTotal: 0, dominios: [], sponsors: [],
  segmentos: [], timeResponsavel: null, sponsor: null, criadoEm: '2025-01-10T10:00:00.000-0300', descricao: null, bo: null, dominio: null, ...over,
})

// GL-1: beOn Labs, concluído no 1º sem/25. GL-2: Lab de Dados, em andamento criado no 2º sem/25.
// GL-3: sem lab no épico, herda o beOn Labs da iniciativa (propagado na montagem), criado em 2026.
// GL-4: sem laboratório nenhum.
const e1 = epic('GL-1', 'GL-100', { status: CONCLUIDO, concluidoEm: '2025-04-10', timeResponsavel: 'Beon Labs', beneficioQuantitativo: 10 })
const e2 = epic('GL-2', 'GL-200', { timeResponsavel: 'Laboratório de Dados e IA', criadoEm: '2025-09-01T10:00:00.000-0300', beneficioQuantitativo: 5 })
const e3 = epic('GL-3', 'GL-300', { timeResponsavel: 'Beon Labs', criadoEm: '2026-02-01T10:00:00.000-0300', beneficioQuantitativo: 3 })
const e4 = epic('GL-4', null, { criadoEm: '2026-08-01T10:00:00.000-0300', beneficioQuantitativo: 1 })
const data = {
  allEpics: [e1, e2, e3, e4],
  iniciativas: [ini('GL-100', [e1], { timeResponsavel: 'Beon Labs' }), ini('GL-200', [e2], { timeResponsavel: 'Laboratório de Dados e IA' }), ini('GL-300', [e3], { timeResponsavel: 'BeOn Labs - TI' })],
  pilotoStatusIds: [], escalaStatusIds: [], mercadosSegmento: [], beneficioTotal: 0,
} as unknown as DashboardData
const chaves = (d: DashboardData) => d.allEpics.map(e => e.key)

describe('filtros da Semanal', () => {
  it('reconhece o beOn Labs em qualquer grafia', () => {
    for (const l of ['Beon Labs', 'BeOn Labs - TI', 'BeonLabs', 'beon labs']) expect(ehBeonLabs(l)).toBe(true)
    for (const l of ['Laboratório de Dados e IA', 'CX Lab', null, '']) expect(ehBeonLabs(l)).toBe(false)
  })

  it('sem filtro, os dados ficam iguais', () => {
    expect(aplicarFiltrosSemanal(data, { periodo: 'tudo', lab: 'todos' })).toBe(data)
  })

  it('laboratório: só o beOn Labs, ou todos menos ele (inclui os sem laboratório)', () => {
    expect(chaves(aplicarFiltrosSemanal(data, { periodo: 'tudo', lab: 'beon' }))).toEqual(['GL-1', 'GL-3'])
    const outros = aplicarFiltrosSemanal(data, { periodo: 'tudo', lab: 'outros' })
    expect(chaves(outros)).toEqual(['GL-2', 'GL-4'])
    expect(outros.iniciativas.map(i => i.key)).toEqual(['GL-200'])
  })

  it('período: pela conclusão (ou criação, em aberto), e combina com o laboratório', () => {
    expect(chaves(aplicarFiltrosSemanal(data, { periodo: '2025-1', lab: 'todos' }))).toEqual(['GL-1'])
    expect(chaves(aplicarFiltrosSemanal(data, { periodo: '2025', lab: 'todos' }))).toEqual(['GL-1', 'GL-2'])
    expect(chaves(aplicarFiltrosSemanal(data, { periodo: '2026', lab: 'beon' }))).toEqual(['GL-3'])
  })

  it('a Semanal conta só o que passou no filtro', () => {
    const w = buildWeeklyData(aplicarFiltrosSemanal(data, { periodo: 'tudo', lab: 'beon' }))
    expect(w.totalEpics).toBe(2)
    expect(w.beneficioConsiderado).toBe(13)
  })

  it('lê e escreve os filtros na URL, ignorando valores desconhecidos', () => {
    expect(lerFiltrosSemanal(new URLSearchParams('periodo=2026-2&lab=outros'))).toEqual({ periodo: '2026-2', lab: 'outros' })
    expect(lerFiltrosSemanal(new URLSearchParams('periodo=xyz'))).toEqual({ periodo: 'tudo', lab: 'todos' })
    expect(filtrosNaUrl({ periodo: 'tudo', lab: 'todos' })).toBe('')
    expect(filtrosNaUrl({ periodo: '2025', lab: 'beon' })).toBe('?periodo=2025&lab=beon')
  })

  it('o benefício potencial segue o período e o laboratório', () => {
    expect(buildWeeklyData(aplicarFiltrosSemanal(data, { periodo: '2025-1', lab: 'todos' })).beneficioConsiderado).toBe(10)
    expect(buildWeeklyData(aplicarFiltrosSemanal(data, { periodo: '2026', lab: 'outros' })).beneficioConsiderado).toBe(1)
  })

  it('o portfólio atual (meio do painel e listas) vem do deck sem período; o resto segue o filtro', () => {
    const atual = SAMPLE_SEMANAL_DATA
    const filtrada = {
      ...atual, secoes: [],
      resumo: { ...atual.resumo, totalExperimentos: 7, beneficioTotal: 1, exploracao: { oportunidades: 1, ideiasNaoAvaliadas: 0, beneficio: 0 } },
    }
    const r = comPortfolioAtual(filtrada, atual)
    expect(r.resumo.totalExperimentos).toBe(7)
    expect(r.resumo.beneficioTotal).toBe(1)
    expect(r.resumo.metricas).toBe(filtrada.resumo.metricas)
    expect(r.resumo.exploracao).toBe(atual.resumo.exploracao)
    expect(r.resumo.piloto).toBe(atual.resumo.piloto)
    expect(r.secoes).toBe(atual.secoes)
  })

  it('cada número do painel é o tamanho da lista que abre ao clicar', () => {
    const sem = buildSemanalData(data, buildWeeklyData(data))
    const { listas, itens } = sem.detalhes!
    const r = sem.resumo
    expect(listas.total.length).toBe(r.totalExperimentos)
    for (const f of r.fatias) expect(listas[f.id].length).toBe(f.quantidade)
    expect(listas['meio-exploracao'].length).toBe(r.exploracao.oportunidades)
    expect(listas['meio-experimentacao'].length).toBe(r.experimentacao.experimentos)
    expect(listas['meio-piloto'].length).toBe(r.piloto.total)
    expect(listas['meio-aguardando'].length).toBe(r.piloto.aguardando.quantidade)
    expect(listas['meio-escala'].length).toBe(r.escala.experimentos)
    expect(listas['meio-execucao'].length + listas['meio-outlier'].length).toBe(r.piloto.execucao.quantidade)
    expect(listas.potencial.reduce((s, k) => s + (itens[k].beneficioQuantitativo ?? 0), 0)).toBe(r.beneficioTotal)
    expect(listas.validado.reduce((s, k) => s + (itens[k].beneficioQuantitativo ?? 0), 0)).toBe(r.beneficioValidado)
    for (const ks of Object.values(listas)) for (const k of ks) expect(itens[k]).toBeDefined()
  })
})
