// Slide "Onde o beOn Labs está presente na Claro" (Semanal, logo depois do Painel de experimentos).
//
// Base: os cartões do Painel de experimentos (Exploração, Experimentação, Piloto e Escala), com os filtros de período e
// laboratório do deck.
// - Ativos: exatamente os itens desses cartões (experimentos em Exploração e Experimentação; iniciativas em Piloto e
//   Escala, como os cartões contam). A soma dos ativos do slide é a soma dos cartões.
// - Benefício: o mesmo valor de cada item no cartão (✓ quando validado pelo Financeiro, lib/estrategia/validados.ts).
// - Pilar da ambição 70-70-50: o campo "Meta Estratégica" (NPS 70, Receita 70, Margem 50).
// - Grupo de áreas: o campo Domínio do experimento (sem ele, o da iniciativa-mãe), agrupado em GRUPOS_DE_AREAS.
// - Cultura de cada grupo: regra pelos dados (culturaDoGrupo).

import type { DashboardData } from './types'
import type { MetaCategoria } from './meta-estrategica'
import type { SemanalRow } from './semanal'
import { validadosPorExperimento, type BeneficioValidado } from './estrategia/validados'
import { ehAreaDeNegocio, ehBeonLabs } from './semanal-filtros'
import { reaisMi } from './semanal-deck'

export const PILARES_ONDE: { id: MetaCategoria; rotulo: string; meta: number; grupo: string }[] = [
  { id: 'NPS', rotulo: 'NPS', meta: 70, grupo: 'Melhoram a experiência' },
  { id: 'Receita', rotulo: 'RECEITA', meta: 70, grupo: 'Alavancam e protegem receita' },
  { id: 'EBITDA', rotulo: 'MARGEM', meta: 50, grupo: 'Reduzem custo' },
]

/** Grupos de áreas da tabela, pelos valores do campo Domínio. O que não está aqui vai para "Demais áreas". */
export const GRUPOS_DE_AREAS: { nome: string; dominios: string[] }[] = [
  { nome: 'Digital', dominios: ['Digital'] },
  { nome: 'Atendimento e Comercial', dominios: ['Atendimento', 'Comercial', 'Vendas', 'TV', 'SVA'] },
  { nome: 'Operações Técnicas', dominios: ['Operações Técnicas'] },
  { nome: 'Financeiro e GE', dominios: ['Financeiro / ADM', 'Financeiro', 'GE'] },
]
export const DEMAIS_AREAS = 'Demais áreas'

export type Cultura = 'Autônoma' | 'Em adoção' | 'Inicial'

export const REGRA_CULTURA: Record<Cultura, string> = {
  'Autônoma': 'metade ou mais dos experimentos conduzidos por um laboratório próprio da área (não o beOn Labs)',
  'Em adoção': 'pelo menos 2 experimentos com benefício mapeado, e pelo menos 1 em cada 4',
  Inicial: 'pouco benefício mapeado (menos de 2 experimentos, ou menos de 1 em cada 4)',
}

export interface ItemOnde {
  key: string
  nome: string
  /** Benefício em R$ (potencial ou validado); 0 sem benefício mapeado. */
  valor: number
  /** Validado pelo Financeiro (✓). */
  validado: boolean
  /** Fase, para quem não tem benefício: "em escala", "piloto", "experimentação"… */
  estagio: string
}

export interface PilarOnde {
  id: MetaCategoria
  rotulo: string
  meta: number
  grupo: string
  ativos: number
  beneficio: number
  /** O benefício inclui valor validado pelo Financeiro. */
  incluiValidado: boolean
  principais: ItemOnde[]
}

export interface AreaOnde {
  nome: string
  ativos: number
  beneficio: number
  incluiValidado: boolean
  cultura: Cultura
  /** Laboratório próprio da área, quando a cultura é Autônoma. */
  labProprio: string | null
}

export interface SemanalOnde {
  pilares: PilarOnde[]
  semPilar: { ativos: number; beneficio: number }
  areas: AreaOnde[]
  /** Os domínios que caíram em "Demais áreas". */
  demaisDominios: string[]
  total: { ativos: number; beneficio: number; comBeneficio: number }
  /** Validados pelo Financeiro incluídos nos valores (nota de rodapé). */
  validados: { nome: string; valor: number }[]
  leitura: string[]
}

const normal = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()

/** O grupo de áreas de um domínio (ou de uma área do validado). */
export function grupoDaArea(dominio: string | null | undefined): string {
  const n = normal(dominio)
  if (!n) return DEMAIS_AREAS
  return GRUPOS_DE_AREAS.find(g => g.dominios.some(d => normal(d) === n))?.nome ?? DEMAIS_AREAS
}

/** Laboratório próprio da área: um laboratório que não é o beOn Labs nem "Área de Negócio". */
const labProprio = (lab: string | null | undefined) => !!lab && !ehBeonLabs(lab) && !ehAreaDeNegocio(lab) && normal(lab) !== 'OUTROS LABORATORIOS'

/** A cultura do grupo pela regra (REGRA_CULTURA). */
export function culturaDoGrupo(labs: (string | null)[], comBeneficio: number): { cultura: Cultura; labProprio: string | null } {
  // labs: um por experimento ativo do grupo; comBeneficio: quantos têm benefício mapeado (ou validado).
  const proprios = labs.filter(labProprio) as string[]
  if (labs.length && proprios.length * 2 >= labs.length) {
    const cont = new Map<string, number>()
    for (const l of proprios) cont.set(l, (cont.get(l) ?? 0) + 1)
    return { cultura: 'Autônoma', labProprio: [...cont].sort((a, b) => b[1] - a[1])[0][0] }
  }
  return { cultura: comBeneficio >= 2 && comBeneficio * 4 >= labs.length ? 'Em adoção' : 'Inicial', labProprio: null }
}

/** A Meta Estratégica do Jira (do épico ou da iniciativa); a classificação por IA não conta como pilar. */
const metaDoJira = (x: { metaCategoria?: string | null; metaOrigem?: string | null } | undefined): MetaCategoria | null =>
  x && x.metaOrigem !== 'ia' && PILARES_ONDE.some(p => p.id === x.metaCategoria) ? (x.metaCategoria as MetaCategoria) : null

const ORDEM_ESTAGIO = ['em escala', 'piloto', 'aguardando piloto', 'experimentação', 'exploração']

interface Linha {
  /** Com benefício mapeado (o valor do cartão). */
  temBeneficio: boolean
  pilar: MetaCategoria | null
  grupo: string
  dominio: string | null
  lab: string | null
  item: ItemOnde
}

/** Uma fase do painel: o nome da fase e as linhas do cartão (experimentos ou iniciativas, como o cartão conta). */
export interface FaseDoPainel { estagio: string; rows: SemanalRow[] }

/**
 * Monta o slide a partir dos cartões do painel (Exploração, Experimentação, Piloto e Escala): os ativos são exatamente
 * os itens desses cartões, e a soma bate com eles. Cada item vai para o pilar pela Meta Estratégica do Jira (do
 * experimento ou da iniciativa) e para o grupo de áreas pelo Domínio; o benefício é o mesmo valor do cartão.
 */
export function montarOnde(data: DashboardData, fases: FaseDoPainel[], validados: BeneficioValidado[]): SemanalOnde {
  const epicPorKey = new Map(data.allEpics.map(e => [e.key, e]))
  const iniPorKey = new Map(data.iniciativas.map(i => [i.key, i]))
  const ligados = validadosPorExperimento(data.allEpics, data.iniciativas, validados)
  // Item validado pelo Financeiro (✓): o próprio experimento, a iniciativa da lista ou um experimento dela ligado ao validado.
  const validadoDe = (key: string): BeneficioValidado | undefined => {
    if (ligados.has(key)) return ligados.get(key)
    const ini = iniPorKey.get(key)
    return validados.find(v => v.chave === key) ?? (ini ? ini.epics.map(e => ligados.get(e.key)).find(Boolean) : undefined)
  }
  const pilarDe = (key: string, v: BeneficioValidado | undefined): MetaCategoria | null => {
    const e = epicPorKey.get(key)
    if (e) return metaDoJira(e) ?? metaDoJira(e.parentKey ? iniPorKey.get(e.parentKey) : undefined) ?? v?.pilar ?? null
    const ini = iniPorKey.get(key)
    return metaDoJira(ini) ?? ini?.epics.map(x => metaDoJira(x)).find(Boolean) ?? v?.pilar ?? null
  }
  const dominioDe = (r: SemanalRow): string | null => {
    if (r.area) return r.area
    const e = epicPorKey.get(r.key)
    const ini = iniPorKey.get(r.key) ?? (e?.parentKey ? iniPorKey.get(e.parentKey) : undefined)
    return e?.dominio ?? ini?.dominio ?? ini?.epics.map(x => x.dominio).find(Boolean) ?? null
  }

  const linhas: Linha[] = fases.flatMap(f => f.rows.map(r => {
    const v = validadoDe(r.key)
    const dominio = dominioDe(r)
    const valor = r.beneficio ?? 0
    return {
      temBeneficio: valor > 0,
      pilar: pilarDe(r.key, v),
      grupo: grupoDaArea(dominio),
      dominio,
      lab: r.lab,
      item: { key: r.key, nome: r.nome, valor, validado: !!v, estagio: f.estagio },
    }
  }))

  const soma = (ls: Linha[]) => ls.reduce((a, l) => a + l.item.valor, 0)
  const principais = (ls: Linha[]): ItemOnde[] => ls.map(l => l.item)
    .sort((a, b) => b.valor - a.valor || ORDEM_ESTAGIO.indexOf(a.estagio) - ORDEM_ESTAGIO.indexOf(b.estagio) || a.nome.localeCompare(b.nome))
    .slice(0, 3)

  const pilares: PilarOnde[] = PILARES_ONDE.map(p => {
    const ls = linhas.filter(l => l.pilar === p.id)
    return { ...p, ativos: ls.length, beneficio: soma(ls), incluiValidado: ls.some(l => l.item.validado && l.item.valor > 0), principais: principais(ls) }
  })
  const semPilarLs = linhas.filter(l => !l.pilar)

  const nomesGrupos = [...GRUPOS_DE_AREAS.map(g => g.nome), DEMAIS_AREAS]
  const areas: AreaOnde[] = nomesGrupos.map(nome => {
    const ls = linhas.filter(l => l.grupo === nome)
    const c = culturaDoGrupo(ls.map(l => l.lab), ls.filter(l => l.temBeneficio).length)
    return { nome, ativos: ls.length, beneficio: soma(ls), incluiValidado: ls.some(l => l.item.validado && l.item.valor > 0), cultura: c.cultura, labProprio: c.labProprio }
  }).filter(a => a.ativos > 0)

  const todosDemais = [...new Set(linhas.filter(l => l.grupo === DEMAIS_AREAS && l.dominio).map(l => l.dominio!))].sort((a, b) => a.localeCompare(b))
  // No máximo 10 nomes, para a nota caber numa linha e meia acima da Leitura executiva.
  const demaisDominios = todosDemais.length > 10 ? [...todosDemais.slice(0, 9), `mais ${todosDemais.length - 9}`] : todosDemais
  const total = { ativos: linhas.length, beneficio: soma(linhas), comBeneficio: linhas.filter(l => l.temBeneficio).length }

  return {
    pilares,
    semPilar: { ativos: semPilarLs.length, beneficio: soma(semPilarLs) },
    areas,
    demaisDominios,
    total,
    validados: linhas.filter(l => l.item.validado && l.item.valor > 0).map(l => ({ nome: l.item.nome, valor: l.item.valor })),
    leitura: leituraExecutiva(areas, linhas),
  }
}

/** Até três frases, só com o que os números mostram. */
function leituraExecutiva(areas: AreaOnde[], linhas: Linha[]): string[] {
  const frases: string[] = []
  const autonomo = areas.filter(a => a.cultura === 'Autônoma').sort((a, b) => b.beneficio - a.beneficio)[0]
  if (autonomo) {
    frases.push(`${autonomo.nome} é o grupo mais autônomo: laboratório próprio (${autonomo.labProprio})${autonomo.beneficio > 0 ? ` e ${reaisMi(autonomo.beneficio)} em benefício` : ''}.`)
  }
  const maior = [...areas].sort((a, b) => b.beneficio - a.beneficio)[0]
  if (maior && maior.beneficio > 0 && maior !== autonomo) {
    const topo = linhas.filter(l => l.grupo === maior.nome).sort((a, b) => b.item.valor - a.item.valor)[0]
    frases.push(topo && topo.item.valor >= maior.beneficio * 0.6
      ? `${maior.nome} concentra o maior valor, puxado por um único caso (${topo.item.nome}).`
      : `${maior.nome} concentra o maior valor: ${reaisMi(maior.beneficio)}.`)
  }
  const demais = areas.find(a => a.nome === DEMAIS_AREAS)
  if (demais && demais.ativos >= 5) {
    const mapeados = linhas.filter(l => l.grupo === DEMAIS_AREAS && l.temBeneficio).length
    if (mapeados * 4 < demais.ativos) frases.push(`${demais.ativos} experimentos em demais áreas somam só ${reaisMi(demais.beneficio)} mapeado: qualificar o benefício é o próximo passo.`)
  }
  return frases.slice(0, 3)
}
