import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '@/lib/types'
import type { SemanalRow } from '@/lib/semanal'
import type { BeneficioValidado } from '@/lib/estrategia/validados'
import { culturaDoGrupo, DEMAIS_AREAS, grupoDaArea, montarOnde } from './semanal-onde'

const epic = (key: string, over: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: { id: '3', name: 'Em andamento' }, parentKey: null, tecnologia: null, sponsor: null, bo: null, complexidade: null,
  timeResponsavel: 'Beon Labs', beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null,
  segmento: null, portfolio: null, diretoria: null, metaCategoria: null, tipo: 'Epic', mercado: 'Consumo', descricao: null, motivoBloqueio: null, ...over,
})

describe('slide Onde: grupos de áreas e cultura', () => {
  it('agrupa os domínios; o que não está na lista vai para Demais áreas', () => {
    expect(grupoDaArea('Digital')).toBe('Digital')
    expect(grupoDaArea('comercial')).toBe('Atendimento e Comercial')
    expect(grupoDaArea('Financeiro / ADM')).toBe('Financeiro e GE')
    expect(grupoDaArea('Jurídico')).toBe(DEMAIS_AREAS)
    expect(grupoDaArea(null)).toBe(DEMAIS_AREAS)
  })

  it('cultura: lab próprio da área na metade ou mais = Autônoma; benefício mapeado em 2+ e 1 em cada 4 = Em adoção', () => {
    expect(culturaDoGrupo(['COE Digital', 'COE Digital', 'Beon Labs'], 0)).toEqual({ cultura: 'Autônoma', labProprio: 'COE Digital' })
    expect(culturaDoGrupo(['Beon Labs', 'Área de Negócio', 'Beon Labs', 'Beon Labs'], 2).cultura).toBe('Em adoção')
    expect(culturaDoGrupo(Array(40).fill('Beon Labs'), 4).cultura).toBe('Inicial')
    expect(culturaDoGrupo(['Beon Labs'], 1).cultura).toBe('Inicial')
  })
})

describe('slide Onde: números (os ativos são os itens dos cartões do painel)', () => {
  const a = epic('GL-1', { metaCategoria: 'NPS' })
  const b = epic('GL-2', { metaCategoria: 'EBITDA' })
  const c = epic('GL-3', { metaCategoria: null })
  // GL-40: iniciativa em piloto sem Meta própria; o pilar vem do experimento dela. Validada pelo Financeiro.
  const d = epic('GL-4', { parentKey: 'GL-40', metaCategoria: 'Receita' })
  const ini = { key: 'GL-40', nome: 'Integridade', status: { id: '12847', name: 'EM PILOTO' }, metaCategoria: null, epics: [d], dominio: null } as unknown as Iniciativa
  const data = { allEpics: [a, b, c, d], iniciativas: [ini] } as unknown as DashboardData
  const row = (key: string, over: Partial<SemanalRow> = {}): SemanalRow => ({
    key, nome: key, descricao: '', situacao: null, pendencia: null, lab: 'Beon Labs', diretor: null, pontoFocal: null, area: null,
    beneficio: null, estrategico: false, previsao: null, fase: '', ...over,
  })
  const fases = [
    { estagio: 'exploração', rows: [row('GL-3', { area: 'TI' })] },
    { estagio: 'experimentação', rows: [row('GL-1', { area: 'Digital', lab: 'COE Digital', beneficio: 10_000_000 }), row('GL-2', { area: 'Jurídico', beneficio: 3_000_000 })] },
    { estagio: 'piloto', rows: [row('GL-40', { nome: 'Integridade', area: 'Financeiro / ADM', beneficio: 254_000_000 })] },
  ]
  const validados: BeneficioValidado[] = [{ nome: 'Integridade', chave: 'GL-40', valor: 254_000_000, anoDaValidacao: 2026, descricao: '', diretor: '', pontoFocal: '', area: 'Financeiro' }]
  const o = montarOnde(data, fases, validados)

  it('os ativos e o benefício são a soma dos cartões', () => {
    expect(o.total).toEqual({ ativos: 4, beneficio: 267_000_000, comBeneficio: 3 })
  })

  it('pilar pela Meta Estratégica do item (iniciativa sem meta usa a do experimento) e ✓ no validado', () => {
    const p = Object.fromEntries(o.pilares.map(x => [x.id, x]))
    expect(p.NPS).toMatchObject({ ativos: 1, beneficio: 10_000_000, incluiValidado: false })
    expect(p.Receita).toMatchObject({ ativos: 1, beneficio: 254_000_000, incluiValidado: true })
    expect(p.Receita.principais[0]).toMatchObject({ nome: 'Integridade', valor: 254_000_000, validado: true, estagio: 'piloto' })
    expect(o.semPilar).toEqual({ ativos: 1, beneficio: 0 })
    expect(o.pilares.reduce((s, x) => s + x.ativos, 0) + o.semPilar.ativos).toBe(o.total.ativos)
  })

  it('a soma das áreas é o total', () => {
    expect(o.areas.reduce((s, x) => s + x.beneficio, 0)).toBe(o.total.beneficio)
    expect(o.areas.reduce((s, x) => s + x.ativos, 0)).toBe(o.total.ativos)
    expect(o.areas.find(x => x.nome === 'Digital')).toMatchObject({ ativos: 1, cultura: 'Autônoma', labProprio: 'COE Digital' })
  })
})
