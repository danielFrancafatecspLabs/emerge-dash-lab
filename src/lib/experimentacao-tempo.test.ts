import { describe, expect, it } from 'vitest'
import { buildDashboardData } from './mappers'
import type { JiraIssue } from './types'
import type { ChangelogEntry } from './jira'

const DIA = 864e5
const T0 = Date.UTC(2026, 0, 1)
const em = (d: number) => new Date(T0 + d * DIA).toISOString()
const status = (d: number, de: string, para: string): ChangelogEntry => ({ created: em(d), items: [{ field: 'status', fieldId: 'status', fromString: de, toString: para }] })
const flag = (d: number, ligada: boolean): ChangelogEntry => ({ created: em(d), items: [{ field: 'Flagged', fieldId: 'customfield_10021', fromString: ligada ? null : 'Impediment', toString: ligada ? 'Impediment' : null }] })
const epic = (key: string, porte: string): JiraIssue => ({ key, fields: { summary: key, status: { id: '10019', name: 'Concluído' }, issuetype: { name: 'Epic' }, created: em(0), customfield_30358: porte } } as unknown as JiraIssue)

describe('tempo de experimentação (régua da Jornada)', () => {
  // Um experimento "normal": 30 dias em andamento (10 com a flag de impedimento) + 20 em validação = 40 líquidos.
  const logs: Record<string, ChangelogEntry[]> = {
    'GL-1': [status(0, 'BACKLOG', 'Em andamento'), flag(5, true), flag(15, false), status(30, 'Em andamento', 'Em validação'), status(50, 'Em validação', 'Concluído')],
  }
  const epics = [epic('GL-1', 'Média')]
  // Mais 7 experimentos médios de 40 dias e um de 400 dias, fora da curva.
  for (let i = 2; i <= 8; i++) { logs[`GL-${i}`] = [status(0, 'BACKLOG', 'Em andamento'), status(40, 'Em andamento', 'Concluído')]; epics.push(epic(`GL-${i}`, 'Média')) }
  logs['GL-9'] = [status(0, 'BACKLOG', 'Em andamento'), status(400, 'Em andamento', 'Concluído')]; epics.push(epic('GL-9', 'Média'))
  const data = buildDashboardData([], epics, {}, {}, undefined, logs, {})
  const detalhe = data.leadTimeJornada!.experimentacaoDetalhe!

  it('soma Em andamento + Em validação e tira o tempo bloqueado (inclusive pela flag de impedimento)', () => {
    expect(detalhe.find(d => d.key === 'GL-1')).toMatchObject({ andamento: 30, validacao: 20, bloqueado: 10, dias: 40, outlier: false })
  })

  it('deixa fora da média o experimento muito fora da curva', () => {
    expect(detalhe.find(d => d.key === 'GL-9')).toMatchObject({ dias: 400, outlier: true })
    expect(data.cycleTimeExperimentacaoGeral.mediaDias).toBe(40)
    expect(data.leadTimeJornada!.fases.find(f => f.fase === 'Experimentação')?.dias).toBe(40)
  })
})
