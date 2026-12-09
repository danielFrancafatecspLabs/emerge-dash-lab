/**
 * Tradução do campo "Meta Estratégica" do Jira (customfield_32432) para a categoria usada no dashboard.
 *
 * Módulo sem dependências de Node: é importado também por componentes de cliente (via mappers), e
 * `portfolio-classifier.ts` importa `fs`/`path` e não pode entrar no bundle do navegador.
 */
export type MetaCategoria = 'EBITDA' | 'NPS' | 'Receita'

export const METAS_VALIDAS: MetaCategoria[] = ['EBITDA', 'NPS', 'Receita']

/**
 * As opções do campo são "50 - Margem (Eficiência)", "70 - NPS (Net Promoter Score)" e
 * "70 - Receita (Valor gerado pelas vendas de produtos e serviços)": Margem é o EBITDA.
 */
export function metaDoCampoJira(rotulo: unknown): MetaCategoria | null {
  const t = String(rotulo ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (!t.trim()) return null
  if (t.includes('margem') || t.includes('ebitda') || t.includes('eficiencia')) return 'EBITDA'
  if (t.includes('nps') || t.includes('net promoter')) return 'NPS'
  if (t.includes('receita') || t.includes('faturamento')) return 'Receita'
  return null
}
