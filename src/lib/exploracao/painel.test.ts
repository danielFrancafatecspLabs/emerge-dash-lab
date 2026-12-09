import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '../types'
import { etapaDoStatus, montarPainelExploracao, nomeDoLab } from './painel'

function epic(key: string, over: Partial<EpicDetail> = {}): EpicDetail {
  return {
    key, nome: `Epic ${key}`, status: { id: '10004', name: 'Backlog' }, parentKey: null, tecnologia: null, sponsor: 'Almir Alves',
    bo: null, complexidade: null, timeResponsavel: 'Beon Labs', beneficioQuantitativo: null, beneficioQualitativo: null,
    dominio: null, custoEstimado: null, custoRealizado: null, segmento: null, portfolio: null, diretoria: 'TI / Operações',
    metaCategoria: null, tipo: 'Epic', mercado: '', descricao: 'Descrição do experimento', motivoBloqueio: null, ...over,
  }
}

function iniciativa(key: string, over: Partial<Iniciativa> = {}): Iniciativa {
  return {
    key, nome: `Ini ${key}`, status: { id: '14538', name: 'EM REFINAMENTO' }, metaCategoria: null, epics: [],
    beneficioQuantitativo: null, beneficioQuantitativoTotal: 0, dominios: [], sponsors: [], segmentos: [],
    timeResponsavel: null, sponsor: 'Almir Alves', criadoEm: null, descricao: null, bo: null, dominio: 'TI / Operações', ...over,
  }
}

const dados = (iniciativas: Iniciativa[], allEpics: EpicDetail[]) => ({ iniciativas, allEpics } as unknown as DashboardData)
const HOJE = new Date('2026-12-03T12:00:00Z')

describe('etapaDoStatus', () => {
  it('lê a etapa pelo nome do status, com os ids de Backlog e Em refinamento como reserva', () => {
    expect(etapaDoStatus({ id: '10057', name: 'BACKLOG' })).toBe(1)
    expect(etapaDoStatus({ id: '14538', name: 'EM REFINAMENTO' })).toBe(2)
    expect(etapaDoStatus({ name: 'Estruturar Ficha' })).toBe(3)
    expect(etapaDoStatus({ name: 'Gate 1' })).toBe(4)
    expect(etapaDoStatus({ name: 'Direcionar às esteiras' })).toBe(5)
    expect(etapaDoStatus({ id: '12848', name: 'EM EXPERIMENTAÇÃO' })).toBeNull()
  })
})

describe('nomeDoLab', () => {
  it('padroniza o beOn Labs e ignora vazio ou "Não definido"', () => {
    expect(nomeDoLab('Beon Labs')).toBe('beOn Labs')
    expect(nomeDoLab('Digital')).toBe('Digital')
    expect(nomeDoLab('Não definido')).toBeNull()
    expect(nomeDoLab(null)).toBeNull()
  })
})

describe('montarPainelExploracao', () => {
  const iniciativas = [
    iniciativa('GL-1', { nome: 'Guardflow' }),                                                          // em estruturação (etapa 2)
    iniciativa('GL-2', { status: { id: '10057', name: 'BACKLOG' }, epics: [epic('GL-20')] }),           // já tem experimento: não conta
    iniciativa('GL-3', { status: { id: '10015', name: 'CANCELADO' }, atualizadoEm: '2026-11-20T00:00:00Z' }), // cancelada recente
    iniciativa('GL-4', { status: { id: '10015', name: 'CANCELADO' }, atualizadoEm: '2025-01-10T00:00:00Z' }), // cancelada antiga
    iniciativa('GL-5', { status: { id: '12848', name: 'EM EXPERIMENTAÇÃO' } }),                          // fora da exploração
    iniciativa('GL-9', { timeResponsavel: 'Digital' }),
  ]
  const epics = [
    epic('GL-20', { parentKey: 'GL-2' }),
    epic('GL-21', { beneficioQuantitativo: 500_000 }),
    epic('GL-22', { diretoria: null, dominio: 'Engenharia', sponsor: null }),
    epic('GL-23', { parentKey: 'GL-9', timeResponsavel: null, diretoria: 'Marketing', sponsor: 'Fábio Nahoum' }),
    epic('GL-24', { status: { id: '3', name: 'Em andamento' } }),                                      // em execução: fora
    epic('GL-25', { status: { id: '10015', name: 'Cancelado' } }),                                     // cancelado: fora
    epic('GL-26', { status: { id: '10139', name: 'Em refinamento' } }),                                // em refinamento conta como em andamento: fora
  ]
  const p = montarPainelExploracao(dados(iniciativas, epics), undefined, HOJE)

  it('soma as iniciativas em estruturação e os experimentos direcionados', () => {
    expect(p.emEstruturacao).toBe(2)
    expect(p.direcionadas).toBe(4)
    expect(p.total).toBe(6)
    expect(p.comBeneficio).toBe(1)
  })

  it('conta por laboratório só os direcionados, com o laboratório da iniciativa-mãe', () => {
    expect(p.porLab).toEqual([{ nome: 'beOn Labs', quantidade: 3 }, { nome: 'Digital', quantidade: 1 }])
  })

  it('conta por área solicitante todas as oportunidades, da diretoria ou do domínio', () => {
    expect(p.porArea).toEqual([
      { nome: 'TI / Operações', quantidade: 4 }, { nome: 'Engenharia', quantidade: 1 }, { nome: 'Marketing', quantidade: 1 },
    ])
  })

  it('distribui as iniciativas pelas etapas e calcula as saídas', () => {
    expect(p.etapas.map(e => e.quantidade)).toEqual([0, 2, 0, 0, 0])
    expect(p.saidas).toMatchObject({ experimentacao: 4, outrasEsteiras: 0, canceladas: 1 })
  })

  it('monta o portfólio: em estruturação primeiro, depois um grupo por laboratório, por diretoria', () => {
    expect(p.grupos.map(g => [g.titulo, g.quantidade])).toEqual([['Em estruturação', 2], ['beOn Labs', 3], ['Digital', 1]])
    const beon = p.grupos[1]
    expect(beon.responsaveis).toEqual(['Marco Asterito', 'Daniel Frauches'])
    expect(beon.diretorias.map(d => [d.diretoria, d.itens.length, d.diretores])).toEqual([
      ['TI / Operações', 2, ['Almir Alves']], ['Engenharia', 1, []],
    ])
    const status = epics.slice(0, 2).map(e => p.grupos.flatMap(g => g.diretorias.flatMap(d => d.itens)).find(i => i.key === e.key)?.status)
    expect(status).toEqual(['Backlog Experimentação', 'Backlog Experimentação'])
  })

  it('usa o status do Jira quando a iniciativa não tem descrição', () => {
    const guard = p.grupos[0].diretorias[0].itens.find(i => i.key === 'GL-1')!
    expect(guard.descricao).toBe('Em refinamento')
    expect(p.grupos[0].unidade).toBe('iniciativa')
  })

  it('escreve os insights a partir dos dados', () => {
    expect(p.insights[0]).toBe('TI / Operações concentra 4 das 6 oportunidades (67%), todas com diretor Almir Alves.')
    expect(p.insights[1]).toMatch(/^5 de 6 oportunidades ainda sem benefício potencial mapeado/)
    expect(p.insights[2]).toBe('Pendências: 2 em estruturação até o Gate 1 e 1 sem diretor definido. Direcionadas em 2 laboratórios.')
  })
})
