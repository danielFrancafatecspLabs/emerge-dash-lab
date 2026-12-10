import { describe, expect, it } from 'vitest'
import type { DashboardData, EpicDetail, Iniciativa } from '@/lib/types'
import type { EpicConsiderado } from '@/lib/weekly'
import type { BeneficioValidado } from '@/lib/estrategia/validados'
import { culturaDoGrupo, DEMAIS_AREAS, grupoDaArea, montarOnde } from './semanal-onde'

const epic = (key: string, over: Partial<EpicDetail> = {}): EpicDetail => ({
  key, nome: key, status: { id: '3', name: 'Em andamento' }, parentKey: null, tecnologia: null, sponsor: null, bo: null, complexidade: null,
  timeResponsavel: 'Beon Labs', beneficioQuantitativo: null, beneficioQualitativo: null, dominio: null, custoEstimado: null, custoRealizado: null,
  segmento: null, portfolio: null, diretoria: null, metaCategoria: null, tipo: 'Epic', mercado: 'Consumo', descricao: null, motivoBloqueio: null, ...over,
})
const considerado = (e: EpicDetail, over: Partial<EpicConsiderado> = {}): EpicConsiderado => ({
  key: e.key, nome: e.nome, grupo: 'andamento', status: e.status.name, iniciativa: null, beneficio: e.beneficioQuantitativo, semBeneficio: false,
  sponsor: null, concluidoEm: null, ...over,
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

describe('slide Onde: números', () => {
  const a = epic('GL-1', { metaCategoria: 'NPS', dominio: 'Digital', timeResponsavel: 'COE Digital', beneficioQuantitativo: 10_000_000 })
  const b = epic('GL-2', { metaCategoria: 'EBITDA', dominio: 'Jurídico', beneficioQuantitativo: 3_000_000 })
  const c = epic('GL-3', { metaCategoria: null, dominio: 'TI' })
  // GL-4 está ligado ao validado (mesma chave): entra como ativo, mas o valor vem do validado (não soma duas vezes).
  const d = epic('GL-4', { metaCategoria: 'Receita', dominio: 'Financeiro / ADM', beneficioQuantitativo: 250_000_000 })
  const data = { allEpics: [a, b, c, d], iniciativas: [] as Iniciativa[] } as unknown as DashboardData
  const considerados = [considerado(a), considerado(b), considerado(c), considerado(d, { grupo: 'validada', validado: 'Integridade' })]
  const validados: BeneficioValidado[] = [{ nome: 'Integridade', chave: 'GL-4', valor: 254_000_000, anoDaValidacao: 2026, descricao: '', diretor: '', pontoFocal: '', area: 'Financeiro' }]
  const o = montarOnde(data, considerados, validados)

  it('total = potencial + validado, e os ativos são os experimentos do benefício', () => {
    expect(o.total).toEqual({ ativos: 4, beneficio: 267_000_000, comBeneficio: 3 })
  })

  it('pilar pela Meta Estratégica, com o validado marcado e sem somar o épico ligado a ele', () => {
    const p = Object.fromEntries(o.pilares.map(x => [x.id, x]))
    expect(p.NPS).toMatchObject({ ativos: 1, beneficio: 10_000_000, incluiValidado: false })
    expect(p.Receita).toMatchObject({ ativos: 1, beneficio: 254_000_000, incluiValidado: true })
    expect(p.Receita.principais[0]).toMatchObject({ nome: 'Integridade', valor: 254_000_000, validado: true })
    expect(o.semPilar).toEqual({ ativos: 1, beneficio: 0 })
  })

  it('a soma das áreas é o total', () => {
    expect(o.areas.reduce((s, x) => s + x.beneficio, 0)).toBe(o.total.beneficio)
    expect(o.areas.reduce((s, x) => s + x.ativos, 0)).toBe(o.total.ativos)
    expect(o.areas.find(x => x.nome === 'Digital')).toMatchObject({ cultura: 'Autônoma', labProprio: 'COE Digital' })
  })
})
