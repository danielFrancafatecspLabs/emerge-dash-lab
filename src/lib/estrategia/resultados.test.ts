import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '@/lib/types'
import { buildWeeklyData } from '@/lib/weekly'
import { buildSemanalData } from '@/lib/semanal'
import { epicNoPeriodo, filtrarDashboardData, hipoteses, resultadosDaEstrategia } from './resultados'

const CONCLUIDO = { id: '10019', name: 'Concluído' }
const CANCELADO = { id: '10015', name: 'CANCELADO' }
const ANDAMENTO = { id: '3', name: 'Em andamento' }

const epic = (key: string, parentKey: string | null, over: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: ANDAMENTO, parentKey, tecnologia: null, sponsor: null, bo: null, complexidade: null, timeResponsavel: null,
  beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null, segmento: null,
  portfolio: null, diretoria: null, metaCategoria: null, tipo: 'Epic', mercado: 'Consumo', descricao: null, motivoBloqueio: null,
  criadoEm: '2025-03-01T10:00:00.000-0300', ...over,
})

const ini = (key: string, status: { id: string; name: string }, epics: EpicDetail[], criadoEm = '2025-01-10T10:00:00.000-0300'): Iniciativa => ({
  key, nome: key, status, metaCategoria: null, epics, beneficioQuantitativo: null, beneficioQuantitativoTotal: 0, dominios: [], sponsors: [],
  segmentos: [], timeResponsavel: null, sponsor: null, criadoEm, descricao: null, bo: null, dominio: null,
})

const AGUARDANDO = { id: '13045', name: 'Aguardando Piloto' }
const PILOTO = { id: '12847', name: 'EM PILOTO' }
const FINALIZADO = { id: '10003', name: 'FINALIZADO' }
const EXPERIMENTACAO = { id: '14460', name: 'Em experimentação' }

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-04T12:00:00-03:00')) })
afterEach(() => { vi.useRealTimers() })

describe('período pela conclusão do experimento', () => {
  const s1_26 = { tipo: 'semestre', ano: 2026, semestre: 1 } as const
  it('concluído conta no período em que foi concluído, não no da criação', () => {
    const e = epic('GL-1', null, { status: CONCLUIDO, criadoEm: '2025-05-01T10:00:00Z', concluidoEm: '2026-03-15T10:00:00Z' })
    expect(epicNoPeriodo(e, s1_26)).toBe(true)
    expect(epicNoPeriodo(e, { tipo: 'semestre', ano: 2025, semestre: 1 })).toBe(false)
  })
  it('cancelado conta no período do cancelamento', () => {
    const e = epic('GL-2', null, { status: CANCELADO, criadoEm: '2025-05-01T10:00:00Z', canceladoEm: '2026-02-01T10:00:00Z' })
    expect(epicNoPeriodo(e, s1_26)).toBe(true)
    expect(epicNoPeriodo(e, { tipo: 'ano', ano: 2025 })).toBe(false)
  })
  it('em aberto conta no período em que foi criado (cada experimento cai em um período só)', () => {
    const e = epic('GL-3', null, { criadoEm: '2026-08-01T10:00:00Z' })
    expect(epicNoPeriodo(e, s1_26)).toBe(false)
    expect(epicNoPeriodo(e, { tipo: 'semestre', ano: 2026, semestre: 2 })).toBe(true)
    expect(epicNoPeriodo(e, { tipo: 'ultimos12' })).toBe(true)
  })
})

describe('hipóteses: sempre em épicos, a mesma conta do Semanal', () => {
  const BACKLOG = { id: '10004', name: 'BACKLOG' }
  const epics = [
    epic('GL-10', 'GL-1', { status: CONCLUIDO }),
    epic('GL-11', 'GL-1', { status: CONCLUIDO }),
    epic('GL-12', 'GL-2', { status: CONCLUIDO }),
    epic('GL-13', 'GL-3', { status: CONCLUIDO }),
    epic('GL-14', 'GL-4', { status: CONCLUIDO }),
    epic('GL-15', 'GL-5', { status: CANCELADO }),
    epic('GL-16', 'GL-6'),
    epic('GL-17', null, { status: BACKLOG }),
  ]
  const filhos = (k: string) => epics.filter(e => e.parentKey === k)
  const iniciativas = [
    ini('GL-1', AGUARDANDO, filhos('GL-1')), ini('GL-2', PILOTO, filhos('GL-2')), ini('GL-3', FINALIZADO, filhos('GL-3')),
    ini('GL-4', EXPERIMENTACAO, filhos('GL-4')), ini('GL-5', CANCELADO, filhos('GL-5')), ini('GL-6', PILOTO, filhos('GL-6')),
    ini('GL-7', AGUARDANDO, []), // aguardando piloto sem experimento concluído: conta, como no Semanal
  ]
  const data = { iniciativas, allEpics: epics, pipeline: {}, mercadosSegmento: [], pilotoStatusIds: ['12847'], escalaStatusIds: [] } as unknown as DashboardData

  it('hipóteses em épicos: concluído com a iniciativa em aguardando piloto, piloto ou escala (Finalizado incluso)', () => {
    const h = hipoteses(iniciativas, epics)
    expect(h.validadas.map(e => e.key)).toEqual(['GL-10', 'GL-11', 'GL-12', 'GL-13'])
    expect(h.refutadas.map(e => e.key)).toEqual(['GL-14'])
    // As etapas contam iniciativas, como as seções do Semanal.
    expect(h.porEtapa['AGUARDANDO PILOTO'].map(i => i.key)).toEqual(['GL-1', 'GL-7'])
    expect(h.porEtapa['EM PILOTO'].map(i => i.key)).toEqual(['GL-2', 'GL-6'])
    expect(h.porEtapa['EM ESCALA'].map(i => i.key)).toEqual(['GL-3'])

    const semanal = buildSemanalData(data, buildWeeklyData(data))
    const fatia = (id: string) => semanal.resumo.fatias.find(f => f.id === id)?.quantidade
    expect(fatia('validadas')).toBe(4)
    expect(fatia('refutadas')).toBe(1)
    expect(semanal.resumo.fatias.reduce((s, f) => s + f.quantidade, 0)).toBe(epics.length)
  })
})

describe('benefício potencial', () => {
  const epics = [
    epic('GL-20', 'GL-7', { beneficioQuantitativo: 10_000_000, metaCategoria: 'Receita' }),
    epic('GL-21', 'GL-7', { status: CONCLUIDO, beneficioQuantitativo: 5_000_000, metaCategoria: 'EBITDA', concluidoEm: '2026-04-01T10:00:00Z' }),
    epic('GL-22', 'GL-8', { status: CANCELADO, beneficioQuantitativo: 250_000_000, metaCategoria: 'Receita', canceladoEm: '2026-05-01T10:00:00Z' }),
    epic('GL-23', 'GL-8', { beneficioQuantitativo: 1_000_000 }),
  ]
  const data = {
    iniciativas: [ini('GL-7', PILOTO, epics.slice(0, 2)), ini('GL-8', EXPERIMENTACAO, epics.slice(2))],
    allEpics: epics, mercadosSegmento: [],
  } as unknown as DashboardData

  it('nunca soma os cancelados, que ficam à parte; top 5 e metas também sem eles', () => {
    const d = filtrarDashboardData(data, { tipo: 'tudo' })
    const r = resultadosDaEstrategia(d)
    expect(r.beneficio).toBe(16_000_000)
    expect(d.beneficioTotal).toBe(16_000_000)
    expect(r.cancelados).toEqual({ valor: 250_000_000, epics: [epics[2]] })
    expect(d.top5Epics.map(e => e.key)).toEqual(['GL-20', 'GL-21', 'GL-23'])
    expect(d.metasAgregadas.Receita).toEqual({ count: 1, valor: 10_000_000 })
    expect(d.metasAgregadas.EBITDA).toEqual({ count: 1, valor: 5_000_000 })
    expect(r.semMeta.map(e => e.key)).toEqual(['GL-23'])
    expect(d.iniciativas.find(i => i.key === 'GL-8')?.beneficioQuantitativoTotal).toBe(1_000_000)
  })

  it('no período, cancelado e concluído contam pela data do evento; os abertos, pela criação', () => {
    const d = filtrarDashboardData(data, { tipo: 'semestre', ano: 2025, semestre: 1 })
    // Em 2025/1: os abertos criados em mar/2025; o concluído e o cancelado são de 2026.
    expect(d.allEpics.map(e => e.key)).toEqual(['GL-20', 'GL-23'])
    expect(resultadosDaEstrategia(d).cancelados.valor).toBe(0)
    expect(filtrarDashboardData(data, { tipo: 'semestre', ano: 2025, semestre: 2 }).allEpics).toEqual([])
  })

  it('os semestres somam o ano: nenhum experimento conta em dois períodos', () => {
    const ben = (p: Parameters<typeof filtrarDashboardData>[1]) => resultadosDaEstrategia(filtrarDashboardData(data, p)).beneficio
    for (const ano of [2025, 2026]) {
      expect(ben({ tipo: 'semestre', ano, semestre: 1 }) + ben({ tipo: 'semestre', ano, semestre: 2 })).toBe(ben({ tipo: 'ano', ano }))
    }
    expect(ben({ tipo: 'ano', ano: 2025 }) + ben({ tipo: 'ano', ano: 2026 })).toBe(ben({ tipo: 'tudo' }))
  })
})

describe('cancelado pelo nome do status (o Jira reaproveita ids entre boards)', () => {
  // Como no Jira real: "Cancelado" chegando com o id de outra etapa (Concluído, Em andamento).
  const CANCELADO_COM_ID_DE_CONCLUIDO = { id: '10019', name: 'Cancelado' }
  const CANCELADO_COM_ID_DE_ANDAMENTO = { id: '3', name: 'CANCELADO' }
  const epics = [
    epic('GL-30', 'GL-9', { beneficioQuantitativo: 10_000_000 }),
    epic('GL-31', 'GL-9', { status: CANCELADO_COM_ID_DE_CONCLUIDO, beneficioQuantitativo: 20_000_000 }),
    epic('GL-32', 'GL-9', { status: CANCELADO_COM_ID_DE_ANDAMENTO, beneficioQuantitativo: 30_000_000 }),
    epic('GL-33', 'GL-9', { status: { id: '10019', name: 'Concluído' }, beneficioQuantitativo: 1_000_000 }),
  ]
  const data = { iniciativas: [ini('GL-9', AGUARDANDO, epics)], allEpics: epics, mercadosSegmento: [] } as unknown as DashboardData

  it('fica fora do benefício potencial, da lista e das hipóteses, e entra nos cancelados', () => {
    const r = resultadosDaEstrategia(filtrarDashboardData(data, { tipo: 'tudo' }))
    expect(r.beneficio).toBe(11_000_000)
    expect(r.comBeneficio.map(e => e.key)).toEqual(['GL-30', 'GL-33'])
    expect(r.cancelados.valor).toBe(50_000_000)
    expect(r.hipoteses.validadas.map(e => e.key)).toEqual(['GL-33'])
  })

  it('getPipelineStage e epicCancelado leem o nome antes do id', async () => {
    const { epicCancelado, getPipelineStage } = await import('@/lib/mappers')
    expect(getPipelineStage(CANCELADO_COM_ID_DE_CONCLUIDO)).toBe('CANCELADO')
    expect(getPipelineStage({ id: '999', name: 'Descontinuado' })).toBe('CANCELADO')
    expect(epicCancelado({ status: CANCELADO_COM_ID_DE_ANDAMENTO })).toBe(true)
    expect(epicCancelado({ status: { id: '10019', name: 'Concluído' } })).toBe(false)
  })
})

describe('o que fica fora do benefício potencial', () => {
  const PRONTO = { id: '10067', name: 'PRONTO PARA EXECUÇÃO' }
  const BACKLOG = { id: '10004', name: 'BACKLOG' }
  const epics = [
    epic('GL-1', 'GL-100', { status: CONCLUIDO, beneficioQuantitativo: 10 }),     // validada (mãe aguardando piloto): conta
    epic('GL-2', 'GL-200', { status: CONCLUIDO, beneficioQuantitativo: 4 }),      // refutada (mãe em experimentação)
    epic('GL-3', null, { status: CANCELADO, beneficioQuantitativo: 7 }),          // cancelado
    epic('GL-4', null, { status: PRONTO, beneficioQuantitativo: 3 }),             // outras fases (Pronto para execução): conta
    epic('GL-5', null, { status: BACKLOG, beneficioQuantitativo: 2 }),            // exploração: conta
    epic('GL-6', null, { beneficioQuantitativo: null, beneficioInformado: 5, beneficioRepetidoDe: 'GL-7' }), // repetido
    epic('GL-7', null, { beneficioQuantitativo: 5 }),                             // em andamento: conta
    // Refutada pela mãe, mas validada por ajuste manual (ajustes-hipoteses.ts): conta
    epic('GL-8', 'GL-200', { nome: 'Aceitação Remota de Elementos da Rede com Visão Computacional', status: CONCLUIDO, beneficioQuantitativo: 6 }),
    // O ciclo 1 terminou sem a mãe validada, mas o ciclo 2 segue em andamento: o ciclo 1 conta
    epic('GL-9', 'GL-300', { nome: 'Roteirização de Campo', status: CONCLUIDO, beneficioQuantitativo: 8 }),
    epic('GL-10', 'GL-301', { nome: 'Roteirização de Campo — Ciclo 2', beneficioQuantitativo: null }),
  ]
  const data = {
    allEpics: epics,
    iniciativas: [ini('GL-100', AGUARDANDO, []), ini('GL-200', EXPERIMENTACAO, []), ini('GL-300', EXPERIMENTACAO, []), ini('GL-301', EXPERIMENTACAO, [])],
  } as unknown as DashboardData
  const r = resultadosDaEstrategia(data)

  it('entra tudo o que não é cancelado, refutado nem repetido (Pronto para execução incluído)', () => {
    expect(r.beneficio).toBe(10 + 3 + 2 + 5 + 6 + 8)
    expect(r.foraDoPotencial.map(i => [i.epic.key, i.motivo])).toEqual([['GL-3', 'cancelado'], ['GL-6', 'repetido'], ['GL-2', 'refutado']])
    expect(r.foraDoPotencial.find(i => i.motivo === 'refutado')?.detalhe).toBe('Iniciativa-mãe GL-200 em Em experimentação; nenhum outro ciclo em aberto ou validado')
  })

  it('mostra o que entra por regra especial: o ajuste de hipótese e o ciclo que continua', () => {
    expect(r.porRegraEspecial.map(i => [i.epic.key, i.grupo])).toEqual([['GL-9', 'outro_ciclo'], ['GL-8', 'validada']])
    expect(r.porRegraEspecial[0].detalhe).toContain('Continua em GL-10')
    expect(r.porRegraEspecial[1].detalhe).toMatch(/^Ajuste: /)
    expect(r.hipoteses.validadas.map(e => e.key)).toContain('GL-8')
  })

  it('potencial + fora da conta = todo o benefício informado no Jira', () => {
    const cadastrado = epics.reduce((s, e) => s + (e.beneficioQuantitativo ?? e.beneficioInformado ?? 0), 0)
    expect(r.beneficio + r.foraDoPotencial.reduce((s, i) => s + i.valor, 0)).toBe(cadastrado)
  })
})

describe('potencial = o que ainda não foi validado; validado pelo Financeiro', () => {
  // GL-920 (Integridade do Produto) é validado em 2026; o experimento dele sai do potencial a partir de 2026.
  const integridade = epic('GL-921', 'GL-920', { status: ANDAMENTO, beneficioQuantitativo: 250, criadoEm: '2025-03-01T10:00:00.000-0300' })
  const outro = epic('GL-30', 'GL-300', { status: ANDAMENTO, beneficioQuantitativo: 40, criadoEm: '2025-03-01T10:00:00.000-0300' })
  const data = {
    allEpics: [integridade, outro],
    iniciativas: [ini('GL-920', PILOTO, [integridade]), ini('GL-300', EXPERIMENTACAO, [outro])],
    mercadosSegmento: [], pilotoStatusIds: [], escalaStatusIds: [],
  } as unknown as DashboardData

  it('em todo o período: o validado sai do potencial e conta no Validado', () => {
    const r = resultadosDaEstrategia(filtrarDashboardData(data, { tipo: 'tudo' }))
    expect(r.beneficio).toBe(40)
    expect(r.validado.total).toBe(254_000_000 + 5_000_000 + 4_000_000)
    expect(r.foraDoPotencial.find(i => i.epic.key === 'GL-921')?.motivo).toBe('validado')
    expect(buildWeeklyData(filtrarDashboardData(data, { tipo: 'tudo' })).beneficioConsiderado).toBe(40)
  })

  it('em 2025 a validação ainda não tinha acontecido: tudo é potencial e o Validado é zero', () => {
    const d = filtrarDashboardData(data, { tipo: 'ano', ano: 2025 })
    const r = resultadosDaEstrategia(d)
    expect(r.beneficio).toBe(290)
    expect(r.validado.total).toBe(0)
    const w = buildWeeklyData(d)
    expect(w.beneficioConsiderado).toBe(290)
    expect(w.beneficioValidado).toBe(0)
  })
})

describe('etapas da iniciativa pela coluna do board de Ideação', () => {
  it('a coluna decide Aguardando piloto, Em piloto (Em execução) e Em escala', async () => {
    const { etapaValidada } = await import('@/lib/hipoteses')
    const s = (coluna: string, id = '1', name = 'Qualquer') => ({ id, name, coluna })
    expect(etapaValidada(s('Aguardando Piloto'))).toBe('aguardando')
    expect(etapaValidada(s('EM EXECUÇÃO'))).toBe('piloto')
    expect(etapaValidada(s('Em piloto'))).toBe('piloto')
    expect(etapaValidada(s('EM ESCALA'))).toBe('escala')
    expect(etapaValidada(s('FINALIZADO'))).toBe('escala')
    expect(etapaValidada(s('PRONTO PARA EXECUÇÃO', '10067', 'PRONTO PARA EXECUÇÃO'))).toBeNull()
    // O status tem o id de Em piloto, mas o time o deixou na coluna Concluído: vale a coluna
    expect(etapaValidada(s('Concluído', '12847', 'EM PILOTO'))).toBeNull()
  })
})

describe('o validado sai do potencial em qualquer período, pela chave ou pelo nome', () => {
  it('outro ciclo do validado, com outra chave e outra mãe, também sai do potencial', () => {
    const ciclo2 = epic('GL-950', 'GL-949', { nome: 'Integridade do Produto — Ciclo 2', status: ANDAMENTO, beneficioQuantitativo: 254 })
    const filho = epic('GL-960', 'GL-959', { nome: 'Assistente de faturas', status: ANDAMENTO, beneficioQuantitativo: 30 })
    const outro = epic('GL-30', 'GL-300', { status: ANDAMENTO, beneficioQuantitativo: 40 })
    const data = {
      allEpics: [ciclo2, filho, outro],
      iniciativas: [ini('GL-949', EXPERIMENTACAO, [ciclo2]), { ...ini('GL-959', EXPERIMENTACAO, [filho]), nome: 'Smart Capex' }, ini('GL-300', EXPERIMENTACAO, [outro])],
      mercadosSegmento: [], pilotoStatusIds: [], escalaStatusIds: [],
    } as unknown as DashboardData
    for (const d of [data, filtrarDashboardData(data, { tipo: 'tudo' })]) {
      const r = resultadosDaEstrategia(d)
      expect(r.beneficio).toBe(40)
      expect(buildWeeklyData(d).beneficioConsiderado).toBe(40)
    }
  })
})

describe('o mesmo total de experimentos no Crescimento, no Funil e no Semanal', () => {
  it('experimentos no período do Crescimento = total do Funil (concluído pela conclusão, cancelado pelo cancelamento, aberto pela criação)', async () => {
    const { buildMonitoramentoData } = await import('@/lib/mappers')
    const epics = [
      epic('GL-1', null, { status: CONCLUIDO, criadoEm: '2025-05-01T10:00:00.000-0300', concluidoEm: '2026-03-10T10:00:00.000-0300' }), // criado em 2025, concluído em 2026: conta em 2026
      epic('GL-2', null, { status: CANCELADO, criadoEm: '2025-02-01T10:00:00.000-0300', canceladoEm: '2026-04-10T10:00:00.000-0300' }), // cancelado em 2026
      epic('GL-3', null, { status: ANDAMENTO, criadoEm: '2026-02-01T10:00:00.000-0300' }),                                               // aberto, criado em 2026
      epic('GL-4', null, { status: CONCLUIDO, criadoEm: '2026-01-05T10:00:00.000-0300', concluidoEm: '2025-12-20T10:00:00.000-0300' }), // concluído em 2025: fora
      epic('GL-5', null, { status: ANDAMENTO, criadoEm: '2025-06-01T10:00:00.000-0300' }),                                               // aberto, criado em 2025: fora
    ]
    const data = { allEpics: epics, iniciativas: [], mercadosSegmento: [], pilotoStatusIds: [], escalaStatusIds: [] } as unknown as DashboardData
    const periodo = { tipo: 'ano' as const, ano: 2026 }
    const filtrado = filtrarDashboardData(data, periodo)
    const mon = buildMonitoramentoData(filtrado, periodo, data.allEpics)
    expect(filtrado.allEpics.map(e => e.key).sort()).toEqual(['GL-1', 'GL-2', 'GL-3'])
    expect(mon.burnup.avaliadosNoPeriodo).toBe(filtrado.allEpics.length)
    expect(mon.burnup.noPeriodo).toBe(1)
  })
})

describe('arquivadas ficam fora de todas as contas, sempre', () => {
  it('fora da busca do Jira = arquivada; se a busca falhar, as arquivadas da leitura anterior continuam fora', async () => {
    const { semArquivadas } = await import('@/lib/jira')
    const issue = (key: string, extra: Record<string, unknown> = {}) => ({ key, fields: { updated: '2026-12-09T10:00:00Z', ...extra } }) as never
    const issues = [issue('GL-1'), issue('GL-2'), issue('GL-3', { archiveddate: '2026-11-01' }), ...Array.from({ length: 20 }, (_, i) => issue(`GL-${10 + i}`))]
    const chaves = (issues as { key: string }[]).map(i => i.key)
    // Busca ok: GL-2 não aparece (arquivada); GL-3 tem archiveddate
    expect(semArquivadas(issues, new Set(chaves.filter(k => k !== 'GL-2'))).arquivadas).toEqual(['GL-2', 'GL-3'])
    // Busca falhou: vale a lista da leitura anterior
    expect(semArquivadas(issues, null, ['GL-2']).arquivadas).toEqual(['GL-2', 'GL-3'])
  })
})

describe('data de conclusão estável sem o histórico', () => {
  it('sem o histórico do Jira, a conclusão vem da data em que o status mudou de categoria', async () => {
    const { buildDashboardData } = await import('@/lib/mappers')
    const raw = {
      key: 'GL-77', id: '77',
      fields: { summary: 'Teste', status: { id: '10019', name: 'Concluído' }, issuetype: { name: 'Epic' }, created: '2025-05-01T10:00:00.000-0300',
        statuscategorychangedate: '2026-03-02T10:00:00.000-0300' },
    }
    const d = buildDashboardData([], [raw as never], {}, {}, undefined, {})
    expect(d.allEpics[0].concluidoEm).toBe('2026-03-02T10:00:00.000-0300')
  })
})
