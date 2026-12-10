import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from './types'
import type { WeeklyData, WeeklyExperimentoRow, WeeklyStage } from './weekly'
import {
  buildSemanalData, hojeEmBrasilia, inicioDaExecucao, montarCancelamento, ordenarRows, percentuaisInteiros, progressoDoPrazo,
  SAMPLE_SEMANAL_DATA, type SemanalRow,
} from './semanal'
import { legendaPrazo } from './semanal-deck'

function epic(key: string, over: Partial<EpicDetail> = {}): EpicDetail {
  return {
    key, nome: `Epic ${key}`, status: { id: '3', name: 'Em andamento' }, parentKey: null, tecnologia: null, sponsor: 'Diretor',
    bo: 'BO', complexidade: null, timeResponsavel: 'Beon Labs', beneficioQuantitativo: null, beneficioQualitativo: null,
    dominio: 'Digital', custoEstimado: null, custoRealizado: null, segmento: null, portfolio: null, diretoria: null,
    metaCategoria: null, tipo: 'Epic', mercado: '', descricao: 'Objetivo: testar', motivoBloqueio: null, ...over,
  }
}

function iniciativa(key: string, over: Partial<Iniciativa> = {}): Iniciativa {
  return {
    key, nome: `Ini ${key}`, status: { id: '13045', name: 'Aguardando Piloto' }, metaCategoria: null, epics: [],
    beneficioQuantitativo: null, beneficioQuantitativoTotal: 0, dominios: [], sponsors: [], segmentos: [],
    timeResponsavel: 'Beon Labs', sponsor: 'Sponsor', criadoEm: null, descricao: null, bo: null, dominio: 'TI', ...over,
  }
}

const row = (key: string) => ({ key } as WeeklyExperimentoRow)
const stage = (id: string, keys: string[], quantidade = keys.length): WeeklyStage =>
  ({ id, label: id, descricao: '', quantidade, experimentos: keys.map(row) })

describe('percentuaisInteiros', () => {
  it('soma exatamente 100 usando o maior resto', () => {
    const p = percentuaisInteiros([4, 19, 39, 60, 88])
    expect(p).toEqual([2, 9, 19, 28, 42])
    expect(p.reduce((a, b) => a + b, 0)).toBe(100)
  })

  it('retorna zeros quando não há valores', () => {
    expect(percentuaisInteiros([0, 0])).toEqual([0, 0])
  })
})

describe('ordenarRows', () => {
  it('coloca estratégicos primeiro e depois ordena por benefício potencial', () => {
    const base = { descricao: '', situacao: null, pendencia: null, lab: null, diretor: null, pontoFocal: null, area: null, previsao: null, fase: '' }
    const rows: SemanalRow[] = [
      { ...base, key: 'a', nome: 'A', beneficio: 5, estrategico: false },
      { ...base, key: 'b', nome: 'B', beneficio: null, estrategico: true },
      { ...base, key: 'c', nome: 'C', beneficio: 26, estrategico: false },
      { ...base, key: 'd', nome: 'D', beneficio: null, estrategico: false },
    ]
    expect(ordenarRows(rows).map(r => r.key)).toEqual(['b', 'c', 'a', 'd'])
  })
})

describe('buildSemanalData', () => {
  it('monta as 5 fatias somando o total e usa os campos ricos das issues', () => {
    const epics = [
      epic('GL-1', { status: { id: '10004', name: 'Backlog' }, beneficioQuantitativo: 3_600_000 }),
      epic('GL-2', { beneficioQuantitativo: 16_000_000, prioridade: 'Highest', motivoBloqueio: 'Pendente Status', duedate: '2026-10-30' }),
      epic('GL-3', { status: { id: '10015', name: 'Cancelado' } }),
      // Hipóteses em épicos: concluídos com a iniciativa em aguardando piloto (GL-10) e em piloto (GL-11) = validadas.
      epic('GL-4', { status: { id: '10019', name: 'Concluído' }, parentKey: 'GL-10' }),
      epic('GL-5', { status: { id: '10019', name: 'Concluído' }, parentKey: 'GL-11' }),
    ]
    const inis = [
      iniciativa('GL-10', { beneficioQuantitativo: 2_000_000 }),
      iniciativa('GL-11', { status: { id: '14459', name: 'EM PILOTO' }, beneficioQuantitativoTotal: 254_000_000 }),
    ]
    const data = { iniciativas: inis, allEpics: epics, beneficioTotal: 300_000_000 } as unknown as DashboardData
    const weekly = {
      geradoEm: '2026-10-09T12:00:00Z', isSample: false, experimentosAprovados: epics.length,
      pendenteAnalise: stage('pendente-analise', [], 45),
      semBeneficio: { count: 1, pct: 50, base: 2 }, semSponsor: { count: 1, pct: 50, base: 2 },
      beneficioConsiderado: 19_600_000, epicsConsiderados: [], foraDaConta: { cancelados: 1, refutados: 2 },
      stages: [
        stage('backlog', ['GL-1']), stage('andamento', ['GL-2']), stage('cancelados', ['GL-3']), stage('concluidos', ['GL-4', 'GL-5']),
        stage('aguardando', ['GL-10']), stage('piloto', ['GL-11']), stage('escala', []),
      ],
    } as unknown as WeeklyData

    const out = buildSemanalData(data, weekly)
    const q = Object.fromEntries(out.resumo.fatias.map(f => [f.id, f.quantidade]))
    expect(q).toEqual({ exploracao: 1, andamento: 1, validadas: 2, refutadas: 0, cancelados: 1 })
    expect(out.resumo.totalExperimentos).toBe(5)
    expect(out.resumo.exploracao).toEqual({ oportunidades: 1, ideiasNaoAvaliadas: 45, beneficio: 3_600_000 })
    expect(out.resumo.piloto.aguardando.beneficio).toBe(2_000_000)
    expect(out.resumo.piloto.execucao.beneficio).toBe(254_000_000)

    // Benefício e cadastro: só os experimentos considerados (sem cancelados e refutados), não o total aprovado.
    expect(out.resumo.beneficioTotal).toBe(19_600_000)
    expect(out.resumo.beneficioDetalhe.fora).toEqual({ cancelados: 1, refutados: 2 })
    // Painel novo: as principais métricas são as duas conversões.
    expect(out.resumo.metricas.map(m => m.titulo)).toEqual(['Conversão para piloto', 'Conversão para escala'])
    const andamento = out.secoes.find(s => s.id === 'andamento')!.rows[0]
    expect(andamento).toMatchObject({ estrategico: true, pendencia: 'Pendente Status', previsao: '2026-10-30', descricao: 'testar' })
  })

  it('os dados de exemplo reproduzem os números do Comitê V7 (cadastro sobre os experimentos considerados)', () => {
    const r = SAMPLE_SEMANAL_DATA.resumo
    expect(r.totalExperimentos).toBe(210)
    expect(r.fatias.map(f => f.pct)).toEqual([2, 9, 19, 28, 42])
    expect(Math.round(r.piloto.execucao.beneficio / 1e5) / 10).toBe(266.6)
    expect(r.piloto.execucao.destaque?.nome).toBe('Integridade do Produto')
    // Conversão para piloto: aguardando (18) + em execução (5) + em escala (16) = 39 de 210
    expect(r.metricas.map(m => m.pct)).toEqual([18.6, 7.6])
  })
})

describe('montarCancelamento', () => {
  it('ordena os motivos, calcula % com uma casa e destaca os dois principais', () => {
    const c = montarCancelamento([
      { motivo: 'Despriorizado pelo Solicitante', count: 1 }, { motivo: 'Inatividade do Ponto Focal', count: 5 },
      { motivo: 'Direcionado para Outra Área', count: 3 },
    ])
    expect(c.total).toBe(9)
    expect(c.motivos.map(m => [m.motivo, m.quantidade, m.pct])).toEqual([
      ['Inatividade do Ponto Focal', 5, 55.6], ['Direcionado para Outra Área', 3, 33.3], ['Despriorizado pelo Solicitante', 1, 11.1],
    ])
    expect(c.motivos[0].descricao).toMatch(/ausência de acompanhamento/)
    expect(c.destaque).toEqual({ pct: 88.9, motivos: ['Inatividade do Ponto Focal', 'Direcionado para Outra Área'] })
  })

  it('agrupa a partir do 5º motivo em "Outros motivos" e deixa os sem motivo por último, fora do destaque', () => {
    const c = montarCancelamento([
      { motivo: 'Motivo não registrado', count: 10 },
      ...['A', 'B', 'C', 'D', 'E', 'F'].map((motivo, i) => ({ motivo, count: 6 - i })),
    ])
    expect(c.total).toBe(31)
    expect(c.motivos.map(m => [m.motivo, m.quantidade])).toEqual([
      ['A', 6], ['B', 5], ['C', 4], ['D', 3], ['Outros motivos', 3], ['Motivo não registrado', 10],
    ])
    expect(c.destaque?.motivos).toEqual(['A', 'B'])
  })

  it('não tem destaque sem cancelados', () => {
    expect(montarCancelamento([])).toEqual({ total: 0, motivos: [], destaque: null })
  })
})

describe('barra de progresso dos experimentos em andamento', () => {
  it('início é a primeira entrada em "Em andamento" no histórico', () => {
    const st = (created: string, para: string) => ({ created, items: [{ field: 'status', fieldId: 'status', fromString: 'BACKLOG', toString: para }] })
    expect(inicioDaExecucao([st('2026-09-10T10:00:00.000-0300', 'EM VALIDAÇÃO'), st('2026-08-01T10:00:00.000-0300', 'Em andamento')])).toBe('2026-08-01')
    expect(inicioDaExecucao([])).toBeNull()
  })

  it('prazo decorrido, atenção a partir de 80% e atraso depois da previsão', () => {
    expect(progressoDoPrazo('2026-10-01', '2026-10-31', '2026-10-16')).toEqual({ inicio: '2026-10-01', pct: 50, diasRestantes: 15, situacao: 'no-prazo' })
    expect(progressoDoPrazo('2026-10-01', '2026-10-11', '2026-10-09').situacao).toBe('atencao')
    const atrasado = progressoDoPrazo('2026-10-01', '2026-10-11', '2026-10-14')
    expect(atrasado).toMatchObject({ pct: 130, diasRestantes: -3, situacao: 'atrasado' })
    expect(legendaPrazo(atrasado)).toBe('Atrasado há 3 dias')
    expect(legendaPrazo(progressoDoPrazo('2026-10-01', '2026-10-31', '2026-10-30'))).toBe('97% do prazo · faltam 1 dia')
    expect(legendaPrazo(progressoDoPrazo('2026-10-01', null, '2026-10-30'))).toBe('Sem previsão de conclusão')
  })

  it('"hoje" é a data de Brasília', () => {
    expect(hojeEmBrasilia('2026-10-24T02:00:00.000Z')).toBe('2026-10-23')
  })
})
