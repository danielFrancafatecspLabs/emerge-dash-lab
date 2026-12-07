import { describe, expect, it } from 'vitest'
import { areaDe, montarVisaoCdo } from './areas'
import type { Iniciativa } from '@/lib/types'

const ini = (key: string, status: [string, string], area: string | null, epicArea: string | null = null): Iniciativa => ({
  key, nome: key, status: { id: status[0], name: status[1] }, metaCategoria: null, beneficioQuantitativo: null, beneficioQuantitativoTotal: 0,
  dominios: [], sponsors: [], segmentos: [], timeResponsavel: area, sponsor: null, criadoEm: null, descricao: null, bo: null, dominio: null,
  epics: epicArea ? [{ key: `${key}-E`, status: { id: '3', name: 'Em andamento' }, timeResponsavel: epicArea } as never] : [],
} as Iniciativa)

describe('visão do CDO por área', () => {
  it('reconhece as áreas do CDO pelo campo do Jira e mantém as demais como estão', () => {
    expect(areaDe('Beon Labs').id).toBe('beon-labs')
    expect(areaDe('beOn Labs / Hitss').id).toBe('beon-labs')
    expect(areaDe('Startups e ICTs').id).toBe('startups')
    expect(areaDe('Hub Digital').id).toBe('hubs')
    expect(areaDe('Open Innovation').id).toBe('open-innovation')
    expect(areaDe('CRO').id).toBe('cro')
    expect(areaDe('Hitss')).toMatchObject({ id: 'jira-hitss', nome: 'Hitss', cdo: false })
    expect(areaDe(null).id).toBe('sem-area')
  })

  it('reparte o portfólio pelas áreas sem perder nem repetir iniciativas', () => {
    const v = montarVisaoCdo({
      iniciativas: [
        ini('A', ['10004', 'Backlog'], 'Beon Labs'),
        ini('B', ['12848', 'Em experimentação'], null, 'Startups e ICTs'),
        ini('C', ['12847', 'Em piloto'], 'Hitss'),
        ini('D', ['10139', 'Em refinamento'], null),
        ini('E', ['10015', 'Cancelado'], 'Beon Labs'),
      ],
    })
    const por = Object.fromEntries(v.areas.map(a => [a.id, a.funil.total.iniciativasAtivas]))
    expect(por).toMatchObject({ 'beon-labs': 1, cro: 0, hubs: 0, 'open-innovation': 0, startups: 1, 'jira-hitss': 1, 'sem-area': 1 })
    expect(v.areas.slice(0, 5).map(a => a.nome)).toEqual(['beOn Labs', 'CRO', 'Hubs', 'Open Innovation', 'Startups'])
    expect(v.areas.reduce((s, a) => s + a.funil.total.iniciativasAtivas, 0)).toBe(v.geral.total.iniciativasAtivas)
    expect(v.areas.find(a => a.id === 'beon-labs')!.funil.canceladas).toBe(1)
  })
})
