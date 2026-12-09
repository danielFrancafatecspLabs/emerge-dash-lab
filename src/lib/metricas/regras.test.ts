import { describe, expect, it } from 'vitest'
import { media, mediana, normalizarStatus, porMes, semOutliers } from './regras'

describe('regras das métricas', () => {
  it('calcula média e mediana', () => {
    expect(media([10, 20, 31])).toBe(20)
    expect(mediana([5, 1, 3])).toBe(3)
    expect(mediana([1, 2, 3, 4])).toBe(3)
    expect(media([])).toBe(0)
  })

  it('tira os outliers pela regra de Tukey', () => {
    const { mantidos, removidos } = semOutliers([30, 35, 40, 42, 45, 50, 400])
    expect(removidos).toEqual([400])
    expect(mantidos).toHaveLength(6)
  })

  it('não tira nada com poucos valores', () => {
    expect(semOutliers([10, 900, 20]).removidos).toEqual([])
  })

  it('compara status sem caixa nem acento', () => {
    expect(normalizarStatus('Aguardando piloto')).toBe(normalizarStatus('AGUARDANDO PILOTO'))
    expect(normalizarStatus('Em validação')).toBe('EM VALIDACAO')
  })

  it('distribui por mês com acumulado', () => {
    const meses = [{ mes: 'Jan', ano: 2026, mesIdx: 0 }, { mes: 'Fev', ano: 2026, mesIdx: 1 }]
    const s = porMes(['2026-01-05', '2026-01-20', '2026-02-01', '2025-12-31', null], meses, d => d)
    expect(s.map(p => [p.noMes.length, p.acumulado])).toEqual([[2, 2], [1, 3]])
  })
})

describe('em andamento (regra única)', () => {
  it('soma Em refinamento, Em andamento e Em validação', async () => {
    const { ehStatusEmAndamento, ehStatusEmRefinamento, ehColunaEmAndamento } = await import('./regras')
    expect(ehStatusEmAndamento({ id: '10139', name: 'Em refinamento' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '999', name: 'Em refinamento (migrated)' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '3', name: 'Em andamento' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '10204', name: 'EM VALIDAÇÃO' })).toBe(true)
    expect(ehStatusEmAndamento({ id: '10004', name: 'BACKLOG' })).toBe(false)
    expect(ehStatusEmAndamento({ id: '10019', name: 'Concluído' })).toBe(false)
    expect(ehStatusEmRefinamento({ id: '3', name: 'Em andamento' })).toBe(false)
    expect(ehColunaEmAndamento('Em refinamento')).toBe(true)
    expect(ehColunaEmAndamento('BACKLOG')).toBe(false)
  })
})

describe('Em andamento pela coluna do board', () => {
  it('a coluna do board decide: qualquer status na coluna Em andamento conta', async () => {
    const { ehStatusEmAndamento, ehStatusEmExecucao, ehStatusEmRefinamento, ehStatusEmValidacao } = await import('./regras')
    const experimentacao = { id: '12848', name: 'EM EXPERIMENTAÇÃO', coluna: 'Em andamento' }
    const bloqueado = { id: '11111', name: 'Bloqueado', coluna: 'Em andamento' }
    expect(ehStatusEmExecucao(experimentacao)).toBe(true)
    expect(ehStatusEmAndamento(bloqueado)).toBe(true)
    expect(ehStatusEmValidacao({ id: '99', name: 'Homologação', coluna: 'EM VALIDAÇÃO' })).toBe(true)
    expect(ehStatusEmRefinamento({ id: '98', name: 'Discovery', coluna: 'Em refinamento' })).toBe(true)
    // Pronto para execução e Backlog não são Em andamento, mesmo com um nome parecido
    expect(ehStatusEmAndamento({ id: '10067', name: 'PRONTO PARA EXECUÇÃO', coluna: 'PRONTO PARA EXECUÇÃO' })).toBe(false)
    expect(ehStatusEmAndamento({ id: '3', name: 'Em andamento', coluna: 'BACKLOG' })).toBe(false)
  })

  it('sem a coluna, valem o id e o nome conhecidos', async () => {
    const { ehStatusEmExecucao, ehStatusEmValidacao } = await import('./regras')
    expect(ehStatusEmExecucao({ id: '3', name: 'Em andamento' })).toBe(true)
    expect(ehStatusEmValidacao({ id: '10204', name: 'EM VALIDAÇÃO' })).toBe(true)
    expect(ehStatusEmExecucao({ id: '12848', name: 'EM EXPERIMENTAÇÃO' })).toBe(false)
  })

  it('a leitura do Jira anota a coluna em cada épico', async () => {
    const { anotarColunasDoBoard } = await import('../jira')
    const raw = {
      iniciativas: [], epicChangelogs: {}, iniciativaChangelogs: {}, board2734Config: {},
      board2735Config: { columnConfig: { columns: [{ name: 'Em andamento', statuses: [{ id: '3' }, { id: '12848' }] }, { name: 'BACKLOG', statuses: [{ id: '10004' }] }] } },
      epics: [{ key: 'GL-1', fields: { status: { id: '12848', name: 'EM EXPERIMENTAÇÃO' } } }, { key: 'GL-2', fields: { status: { id: '777', name: 'Outro' } } }],
    } as unknown as Parameters<typeof anotarColunasDoBoard>[0]
    anotarColunasDoBoard(raw)
    expect(raw.epics[0].fields.status.coluna).toBe('Em andamento')
    expect(raw.epics[1].fields.status.coluna).toBeUndefined()
  })
})
