// Slide "Onde o beOn Labs está presente na Claro" (Semanal, logo depois do Painel de experimentos).
//
// Base: a mesma do benefício do painel, com os filtros de período e laboratório do deck.
// - Ativos: os experimentos que contam no benefício potencial (sem cancelados e sem hipótese refutada; weekly.ts).
// - Benefício: o potencial desses experimentos + o validado pelo Financeiro (lib/estrategia/validados.ts, com ✓).
//   O experimento ligado a um validado entra como ativo, mas o valor dele vem do validado (nunca soma duas vezes).
// - Pilar da ambição 70-70-50: o campo "Meta Estratégica" (NPS 70, Receita 70, Margem 50).
// - Grupo de áreas: o campo Domínio do experimento (sem ele, o da iniciativa-mãe), agrupado em GRUPOS_DE_AREAS.
// - Cultura de cada grupo: regra pelos dados (culturaDoGrupo).

import type { DashboardData, EpicDetail, Iniciativa } from './types'
import type { MetaCategoria } from './meta-estrategica'
import type { EpicConsiderado } from './weekly'
import { validadosPorExperimento, type BeneficioValidado } from './estrategia/validados'
import { etapaValidada } from './hipoteses'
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

const ESTAGIO_DO_GRUPO: Record<string, string> = {
  exploracao: 'exploração', andamento: 'experimentação', outras_fases: 'exploração', validada: 'concluído', outro_ciclo: 'novo ciclo',
}
const ORDEM_ESTAGIO = ['em escala', 'piloto', 'aguardando piloto', 'experimentação', 'concluído', 'novo ciclo', 'exploração']

function estagioDe(c: EpicConsiderado, mae: Iniciativa | undefined): string {
  const etapa = etapaValidada(mae?.status)
  if (etapa === 'escala') return 'em escala'
  if (etapa === 'piloto') return 'piloto'
  if (etapa === 'aguardando') return 'aguardando piloto'
  return ESTAGIO_DO_GRUPO[c.grupo] ?? 'exploração'
}

/** A Meta Estratégica do Jira (do épico ou da iniciativa-mãe); a classificação por IA não conta como pilar. */
const metaDoJira = (x: { metaCategoria?: string | null; metaOrigem?: string | null } | undefined): MetaCategoria | null =>
  x && x.metaOrigem !== 'ia' && PILARES_ONDE.some(p => p.id === x.metaCategoria) ? (x.metaCategoria as MetaCategoria) : null

interface Linha {
  ativo: boolean
  /** Experimento ativo com benefício mapeado (valor próprio ou ligado a um validado). */
  temBeneficio: boolean
  pilar: MetaCategoria | null
  grupo: string
  dominio: string | null
  lab: string | null
  item: ItemOnde
  /** Agrupa os ciclos da mesma iniciativa nos "principais". */
  chaveIniciativa: string
}

/** Monta o slide a partir dos dados do painel (já filtrados por período e laboratório). */
export function montarOnde(data: DashboardData, considerados: EpicConsiderado[], validados: BeneficioValidado[]): SemanalOnde {
  const epicPorKey = new Map(data.allEpics.map(e => [e.key, e]))
  const iniPorKey = new Map(data.iniciativas.map(i => [i.key, i]))
  const dominioDe = (e: EpicDetail | undefined) => e?.dominio ?? (e?.parentKey ? iniPorKey.get(e.parentKey)?.dominio ?? null : null)

  // Validado → o experimento ligado a ele: de preferência um que está entre os ativos (outros ciclos, cancelados e
  // refutados também casam pelo nome).
  const ligados = validadosPorExperimento(data.allEpics, data.iniciativas, validados)
  const ativosKeys = new Set(considerados.map(c => c.key))
  const epicDoValidado = new Map<BeneficioValidado, string>()
  for (const [key, v] of ligados) {
    const atual = epicDoValidado.get(v)
    if (!atual || (!ativosKeys.has(atual) && ativosKeys.has(key))) epicDoValidado.set(v, key)
  }
  // Pilar e área de um experimento (e do validado ligado a ele): épico, iniciativa-mãe e, por fim, o cadastro do validado.
  const origem = (e: EpicDetail | undefined, mae: Iniciativa | undefined, v: BeneficioValidado | undefined) => ({
    pilar: metaDoJira(e) ?? metaDoJira(mae) ?? v?.pilar ?? null,
    dominio: dominioDe(e) ?? mae?.dominio ?? v?.area ?? null,
  })

  const linhas: Linha[] = []
  for (const c of considerados) {
    const e = epicPorKey.get(c.key)
    const mae = e?.parentKey ? iniPorKey.get(e.parentKey) : undefined
    const { pilar, dominio } = origem(e, mae, ligados.get(c.key))
    linhas.push({
      ativo: true,
      temBeneficio: !!c.validado || (c.beneficio ?? 0) > 0,
      pilar,
      grupo: grupoDaArea(dominio),
      dominio,
      lab: e?.timeResponsavel ?? null,
      // O experimento ligado a um validado entra como ativo; o valor vem do validado, logo abaixo.
      item: { key: c.key, nome: mae?.nome ?? c.nome, valor: c.validado ? 0 : c.beneficio ?? 0, validado: false, estagio: estagioDe(c, mae) },
      chaveIniciativa: mae?.key ?? c.key,
    })
  }

  // Validados pelo Financeiro: o valor entra no mesmo pilar e área do experimento ligado.
  for (const v of validados) {
    const epicKey = epicDoValidado.get(v)
    const e = epicKey ? epicPorKey.get(epicKey) : undefined
    const mae = e?.parentKey ? iniPorKey.get(e.parentKey) : v.chave ? iniPorKey.get(v.chave) : undefined
    const { pilar, dominio } = origem(e, mae, v)
    linhas.push({
      ativo: false,
      temBeneficio: false,
      pilar,
      grupo: grupoDaArea(dominio),
      dominio,
      lab: e?.timeResponsavel ?? mae?.timeResponsavel ?? null,
      item: { key: v.chave ?? v.nome, nome: v.nome, valor: v.valor, validado: true, estagio: 'validado' },
      chaveIniciativa: mae?.key ?? v.chave ?? v.nome,
    })
  }

  const soma = (ls: Linha[]) => ls.reduce((a, l) => a + l.item.valor, 0)

  const principais = (ls: Linha[]): ItemOnde[] => {
    // Um item por iniciativa (os ciclos somam); validado conta pelo validado.
    const porIni = new Map<string, ItemOnde>()
    for (const l of ls) {
      const atual = porIni.get(l.chaveIniciativa)
      if (!atual) { porIni.set(l.chaveIniciativa, { ...l.item }); continue }
      atual.valor += l.item.valor
      atual.validado ||= l.item.validado
      if (l.item.validado) atual.nome = l.item.nome
      if (ORDEM_ESTAGIO.indexOf(l.item.estagio) >= 0 && ORDEM_ESTAGIO.indexOf(l.item.estagio) < ORDEM_ESTAGIO.indexOf(atual.estagio)) atual.estagio = l.item.estagio
    }
    return [...porIni.values()]
      .sort((a, b) => b.valor - a.valor || ORDEM_ESTAGIO.indexOf(a.estagio) - ORDEM_ESTAGIO.indexOf(b.estagio) || a.nome.localeCompare(b.nome))
      .slice(0, 3)
  }

  const pilares: PilarOnde[] = PILARES_ONDE.map(p => {
    const ls = linhas.filter(l => l.pilar === p.id)
    return {
      ...p,
      ativos: ls.filter(l => l.ativo).length,
      beneficio: soma(ls),
      incluiValidado: ls.some(l => l.item.validado),
      principais: principais(ls),
    }
  })
  const semPilarLs = linhas.filter(l => !l.pilar)

  const nomesGrupos = [...GRUPOS_DE_AREAS.map(g => g.nome), DEMAIS_AREAS]
  const areas: AreaOnde[] = nomesGrupos.map(nome => {
    const ls = linhas.filter(l => l.grupo === nome)
    const ativos = ls.filter(l => l.ativo)
    const c = culturaDoGrupo(ativos.map(l => l.lab), ativos.filter(l => l.temBeneficio).length)
    return { nome, ativos: ativos.length, beneficio: soma(ls), incluiValidado: ls.some(l => l.item.validado), cultura: c.cultura, labProprio: c.labProprio }
  }).filter(a => a.ativos > 0 || a.beneficio > 0)

  const todosDemais = [...new Set(linhas.filter(l => l.grupo === DEMAIS_AREAS && l.dominio).map(l => l.dominio!))].sort((a, b) => a.localeCompare(b))
  // No máximo 10 nomes, para a nota caber numa linha e meia acima da Leitura executiva.
  const demaisDominios = todosDemais.length > 10 ? [...todosDemais.slice(0, 9), `mais ${todosDemais.length - 9}`] : todosDemais
  const total = { ativos: linhas.filter(l => l.ativo).length, beneficio: soma(linhas), comBeneficio: linhas.filter(l => l.ativo && l.temBeneficio).length }

  return {
    pilares,
    semPilar: { ativos: semPilarLs.filter(l => l.ativo).length, beneficio: soma(semPilarLs) },
    areas,
    demaisDominios,
    total,
    validados: validados.map(v => ({ nome: v.nome, valor: v.valor })),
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
    const mapeados = linhas.filter(l => l.grupo === DEMAIS_AREAS && l.ativo && l.temBeneficio).length
    if (mapeados * 4 < demais.ativos) frases.push(`${demais.ativos} experimentos em demais áreas somam só ${reaisMi(demais.beneficio)} mapeado: qualificar o benefício é o próximo passo.`)
  }
  return frases.slice(0, 3)
}
