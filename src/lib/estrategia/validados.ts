/**
 * Benefício validado: a validação do Financeiro sobre o benefício potencial que a área de negócio informou no início do
 * experimento. Ainda não há fonte no Jira para isso, então a lista é fixa: hoje são três iniciativas. Para incluir uma
 * nova, basta acrescentar aqui (a tela soma e lista o que estiver nesta lista).
 *
 * Regra única (Estratégia e Semanal): o benefício potencial é o que AINDA NÃO foi validado. O experimento validado (o
 * próprio épico ou os épicos da iniciativa da lista) sai do potencial e o valor validado pelo Financeiro entra no
 * Validado. A validação vale a partir do ano em que aconteceu: num período anterior, o benefício ainda era potencial.
 */

import type { PeriodoFiltro } from '../periodo-filter'
import type { MetaCategoria } from '../meta-estrategica'
import { nomeBaseDoExperimento } from '../metricas/beneficio-repetido'

export interface BeneficioValidado {
  nome: string
  /** Chave da iniciativa/experimento no Jira, para o link (quando conhecida). */
  chave: string | null
  /** Valor validado pelo Financeiro, em R$. */
  valor: number
  /** Período do valor (ex.: "por ano"), quando o Financeiro validou assim. */
  periodo?: string
  /** Ano em que o Financeiro validou: antes dele, o benefício ainda era potencial. */
  anoDaValidacao: number
  descricao: string
  diretor: string
  pontoFocal: string
  area: string
  /** Pilar da ambição 70-70-50, quando o experimento ligado não tem a Meta Estratégica no Jira (slide "Onde"). */
  pilar?: MetaCategoria
}

export const BENEFICIOS_VALIDADOS: BeneficioValidado[] = [
  {
    nome: 'Integridade do Produto', chave: 'GL-920', valor: 254_000_000, periodo: 'por ano', anoDaValidacao: 2026, pilar: 'Receita',
    descricao: 'Identifica e explica divergências nas faturas para prevenir erros de faturamento e reduzir o risco de multas.',
    diretor: 'Patricia Mofato', pontoFocal: 'Kamila Tairine', area: 'Financeiro',
  },
  {
    nome: 'Coach de Televendas', chave: 'GL-626', valor: 5_000_000, anoDaValidacao: 2026, pilar: 'Receita',
    descricao: 'Identifica os argumentos que mais convertem nas vendas por telefone e orienta os vendedores.',
    diretor: 'Leandro Bueno', pontoFocal: 'Simone Lacerda', area: 'Comercial',
  },
  {
    nome: 'Smart Capex', chave: 'GL-907', valor: 4_000_000, anoDaValidacao: 2026, pilar: 'EBITDA',
    descricao: 'Prioriza investimentos de rede em áreas brownfield com visão computacional sobre imagens de satélite.',
    diretor: 'André Guerreiro', pontoFocal: 'Heloisa Ubrig', area: 'Estratégia',
  },
]

export const totalValidado = (lista: BeneficioValidado[] = BENEFICIOS_VALIDADOS) => lista.reduce((s, b) => s + b.valor, 0)

/** O que já estava validado no período: a validação aconteceu até o fim dele. Sem período (ou "Tudo"), todos. */
export function validadosAte(periodo?: PeriodoFiltro | null, lista: BeneficioValidado[] = BENEFICIOS_VALIDADOS): BeneficioValidado[] {
  if (!periodo || periodo.tipo === 'tudo') return lista
  const anoFim = periodo.tipo === 'ultimos12' ? new Date().getFullYear() : periodo.ano
  return lista.filter(b => b.anoDaValidacao <= anoFim)
}

/** O mesmo nome (sem acento, caixa e "Ciclo N"), ou começando por ele: "Smart Capex" casa com "Smart Capex — Rede". */
const mesmoNome = (nome: string | null | undefined, base: string) => {
  const n = nomeBaseDoExperimento(nome ?? '')
  return !!n && !!base && (n === base || n.startsWith(`${base} `))
}

/**
 * Os experimentos de cada benefício validado (chave do épico → validado). O experimento é do validado pela chave do
 * próprio épico ou da iniciativa-mãe, ou pelo nome do experimento ou da iniciativa-mãe (outros ciclos e cópias, com
 * outra chave, também saem do potencial). Regra única: Estratégia e Semanal.
 */
export function validadosPorExperimento(
  epics: { key: string; nome: string; parentKey?: string | null }[],
  iniciativas: { key: string; nome: string }[],
  lista: BeneficioValidado[],
): Map<string, BeneficioValidado> {
  const nomeDaMae = new Map(iniciativas.map(i => [i.key, i.nome]))
  const bases = lista.map(b => ({ b, base: nomeBaseDoExperimento(b.nome) }))
  const mapa = new Map<string, BeneficioValidado>()
  for (const e of epics) {
    const mae = e.parentKey ? nomeDaMae.get(e.parentKey) : null
    const achado = bases.find(({ b, base }) =>
      (!!b.chave && (b.chave === e.key || b.chave === e.parentKey)) || mesmoNome(e.nome, base) || mesmoNome(mae, base))
    if (achado) mapa.set(e.key, achado.b)
  }
  return mapa
}
