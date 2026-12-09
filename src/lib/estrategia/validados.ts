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
}

export const BENEFICIOS_VALIDADOS: BeneficioValidado[] = [
  {
    nome: 'Integridade do Produto', chave: 'GL-920', valor: 254_000_000, periodo: 'por ano', anoDaValidacao: 2026,
    descricao: 'Identifica e explica divergências nas faturas para prevenir erros de faturamento e reduzir o risco de multas.',
    diretor: 'Patricia Mofato', pontoFocal: 'Kamila Tairine', area: 'Financeiro',
  },
  {
    nome: 'Coach de Televendas', chave: 'GL-626', valor: 5_000_000, anoDaValidacao: 2026,
    descricao: 'Identifica os argumentos que mais convertem nas vendas por telefone e orienta os vendedores.',
    diretor: 'Leandro Bueno', pontoFocal: 'Simone Lacerda', area: 'Comercial',
  },
  {
    nome: 'Smart Capex', chave: 'GL-907', valor: 4_000_000, anoDaValidacao: 2026,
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

/** O validado a que o experimento pertence: pela chave do próprio épico ou da iniciativa-mãe. */
export function validadoDoExperimento(e: { key: string; parentKey?: string | null }, lista: BeneficioValidado[]): BeneficioValidado | undefined {
  return lista.find(b => !!b.chave && (b.chave === e.key || b.chave === e.parentKey))
}
