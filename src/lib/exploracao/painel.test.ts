import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '../types'
import { ehDaResponsavel, etapaDaColuna, montarPainelExploracao, nomeDoLab } from './painel'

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

describe('etapaDaColuna', () => {
  it('lê a etapa pela coluna do board de Ideação; Gate 1 e Direcionar ainda sem coluna', () => {
    expect(etapaDaColuna({ name: 'Backlog', coluna: 'BACKLOG' })).toBe(1)
    expect(etapaDaColuna({ name: 'Refinamento', coluna: 'DESCOBERTA' })).toBe(2)
    expect(etapaDaColuna({ name: 'Em Progresso', coluna: 'Estruturação e Consolidação' })).toBe(3)
    expect(etapaDaColuna({ name: 'Em experimentação', coluna: 'Em Experimentação' })).toBeNull()
    // Sem a coluna, pelo status de cada coluna.
    expect(etapaDaColuna({ name: 'Em Progresso' })).toBe(3)
  })
})

describe('ehDaResponsavel', () => {
  it('casa o nome completo do Jira, sem acento e caixa', () => {
    expect(ehDaResponsavel('DEBORA APARECIDA PEREIRA LEOTERIO')).toBe(true)
    expect(ehDaResponsavel('Débora Silva')).toBe(true)
    expect(ehDaResponsavel('Deborah X')).toBe(false)
    expect(ehDaResponsavel(null)).toBe(false)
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

describe('montarPainelExploracao: só as iniciativas da responsável da exploração', () => {
  const DEB = 'DEBORA APARECIDA PEREIRA LEOTERIO'
  const iniciativas = [
    iniciativa('GL-1', { nome: 'Guardflow', responsavel: DEB, status: { id: '1', name: 'Em Progresso', coluna: 'Estruturação e Consolidação' } as never, diretoria: 'TI', timeResponsavel: 'Beon Labs' }),
    iniciativa('GL-2', { responsavel: DEB, status: { id: '2', name: 'Backlog', coluna: 'BACKLOG' } as never, dominio: 'TI', timeResponsavel: 'Beon Labs', beneficioQuantitativo: 2_000_000 }),
    iniciativa('GL-3', { responsavel: DEB, status: { id: '3', name: 'Em experimentação', coluna: 'Em Experimentação' } as never, dominio: 'TI', timeResponsavel: 'Beon Labs', epics: [] }),
    iniciativa('GL-4', { responsavel: DEB, status: { id: '10015', name: 'Cancelado' }, dominio: 'Marketing', timeResponsavel: 'COE Digital', saida: 'GoWide/Dados & IA' }),
    iniciativa('GL-9', { responsavel: 'Outra Pessoa', status: { id: '2', name: 'Backlog', coluna: 'BACKLOG' } as never }), // de outra pessoa: fora
  ]
  const epics = [
    epic('GL-30', { parentKey: 'GL-3' }),                                       // no Backlog do board de Experimentação: saída experimentação
    epic('GL-31', { parentKey: 'GL-3', status: { id: '3', name: 'Em andamento' } }), // em andamento: fora
    epic('GL-90', { parentKey: 'GL-9' }),                                       // de outra pessoa: fora
  ]
  const p = montarPainelExploracao(dados(iniciativas, epics), undefined, HOJE)

  it('oportunidades = as iniciativas da responsável', () => {
    expect(p.total).toBe(4)
    expect(p.responsavel).toBe('Débora')
    expect(p.comBeneficio).toBe(1)
  })

  it('etapas pela coluna do board de Ideação; Gate 1 e Direcionar sem coluna', () => {
    expect(p.etapas.map(e => e.quantidade)).toEqual([1, 0, 1, 0, 0])
    expect(p.etapas.map(e => e.coluna)).toEqual(['Backlog', 'Descoberta', 'Estruturação e Consolidação', null, null])
  })

  it('saídas: Backlog do board de Experimentação, Saída diferente de Experimento e canceladas', () => {
    expect(p.saidas).toEqual({ experimentacao: 1, outrasEsteiras: 1, canceladas: 1 })
    expect(p.direcionadas).toBe(1)
  })

  it('por laboratório pelo Lab Responsável e por área pela Diretoria (sem ela, Domínio)', () => {
    expect(p.porLab).toEqual([{ nome: 'beOn Labs', quantidade: 3 }, { nome: 'COE Digital', quantidade: 1 }])
    expect(p.porArea).toEqual([{ nome: 'TI', quantidade: 3 }, { nome: 'Marketing', quantidade: 1 }])
  })

  it('portfólio: em estruturação (etapas 1 a 3) e os experimentos direcionados por laboratório', () => {
    expect(p.grupos.map(g => [g.titulo, g.quantidade])).toEqual([['Em estruturação', 2], ['beOn Labs', 1]])
  })
})
