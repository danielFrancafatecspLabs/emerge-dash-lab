/**
 * Regras únicas das métricas de experimentação.
 *
 * Toda conta que mais de uma tela usa mora aqui (ou é chamada daqui). Antes de mudar uma regra, ou de criar uma
 * métrica parecida, revise juntos:
 *   1. a ficha da métrica em `catalogo.ts` (o que é, como se compõe, como é calculada, onde aparece);
 *   2. as telas listadas em `ondeAparece` (Estratégia, Operacional, Monitoramento, Semanal, Comparativo…);
 *   3. os testes em `regras.test.ts`.
 * Assim a mesma métrica não ganha duas contas diferentes em telas diferentes.
 */

/** Média arredondada (0 quando não há valores). */
export function media(valores: number[]): number {
  return valores.length ? Math.round(valores.reduce((s, v) => s + v, 0) / valores.length) : 0
}

/** Mediana arredondada (0 quando não há valores). */
export function mediana(valores: number[]): number {
  if (!valores.length) return 0
  const v = [...valores].sort((a, b) => a - b)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2)
}

/**
 * Tira os valores fora da curva pela regra de Tukey: abaixo de Q1 − 1,5·IQR ou acima de Q3 + 1,5·IQR. Com menos de
 * 4 valores não há base para dizer o que é outlier, e nada sai.
 */
export function semOutliers<T>(itens: T[], valor: (i: T) => number = i => i as unknown as number): { mantidos: T[]; removidos: T[] } {
  if (itens.length < 4) return { mantidos: [...itens], removidos: [] }
  const v = itens.map(valor).sort((a, b) => a - b)
  const quartil = (p: number) => {
    const pos = (v.length - 1) * p
    const base = Math.floor(pos)
    return v[base] + (v[Math.min(base + 1, v.length - 1)] - v[base]) * (pos - base)
  }
  const q1 = quartil(0.25)
  const q3 = quartil(0.75)
  const iqr = q3 - q1
  const min = q1 - 1.5 * iqr
  const max = q3 + 1.5 * iqr
  const mantidos: T[] = []
  const removidos: T[] = []
  for (const i of itens) (valor(i) < min || valor(i) > max ? removidos : mantidos).push(i)
  return { mantidos, removidos }
}

/** Normaliza o nome de um status do Jira para comparar ("Aguardando piloto" = "AGUARDANDO PILOTO"). */
export const normalizarStatus = (nome: string | null | undefined) =>
  (nome ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase()

/** Uma série mensal: quantos itens caem em cada mês e o acumulado. */
export interface PontoMensal<T> { mes: string; ano: number; mesIdx: number; noMes: T[]; acumulado: number }

/**
 * Distribui itens pelos meses pela data que a métrica define (criação, conclusão…). Base do "Crescimento da
 * Experimentação": avaliados contam pela criação; concluídos, pela conclusão.
 */
export function porMes<T>(itens: T[], meses: { mes: string; ano: number; mesIdx: number }[], data: (i: T) => string | null | undefined): PontoMensal<T>[] {
  let acumulado = 0
  return meses.map(m => {
    const noMes = itens.filter(i => {
      const d = data(i)
      if (!d) return false
      const dt = dataLocal(d)
      return dt.getFullYear() === m.ano && dt.getMonth() === m.mesIdx
    })
    acumulado += noMes.length
    return { ...m, noMes, acumulado }
  })
}

/**
 * Data no fuso local. `new Date('2026-02-01')` é lido como UTC meia-noite e, em fusos negativos (Brasília, UTC-3),
 * cai no dia anterior — o que jogaria o item para o mês errado. Datas só com dia (YYYY-MM-DD) são montadas como
 * locais; as demais (com hora ou ISO completo) seguem o parser normal.
 */
function dataLocal(valor: string): Date {
  const soData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim())
  if (soData) return new Date(Number(soData[1]), Number(soData[2]) - 1, Number(soData[3]))
  return new Date(valor)
}

// ── Em andamento (experimentos do board de Experimentação) ─────────────────────────────────────────────────
// Regra única, usada por Semanal, Weekly, Estratégia, Comparativo, Operacional, Exploração e agente de analytics:
// Em andamento = Em refinamento + Em andamento + Em validação (sem cancelados). Exploração fica só com o Backlog.

// A COLUNA do board é a fonte da verdade: a leitura do Jira anota em cada status a coluna onde ele está no board de
// Experimentação (status.coluna, ver anotarColunasDoBoard em lib/jira.ts). Assim, qualquer status que o time colocar
// na coluna Em andamento (Em experimentação, Bloqueado, Em desenvolvimento…) conta. Sem a coluna (dados de exemplo,
// configuração do board indisponível), valem o id e o nome conhecidos.

type StatusJira = { id?: string | null; name?: string | null; coluna?: string | null } | null | undefined

/** A fase pela coluna do board; null quando a leitura não trouxe a coluna. */
function faseDaColuna(s: StatusJira): 'refinamento' | 'execucao' | 'validacao' | 'outra' | null {
  const c = normalizarStatus(s?.coluna)
  if (!c) return null
  if (c.includes('REFINAMENTO')) return 'refinamento'
  if (c.includes('VALIDA')) return 'validacao'
  if (c.includes('ANDAMENTO')) return 'execucao'
  return 'outra'
}

/** Experimento em Em refinamento (pela coluna; sem ela, id 10139 ou o nome, inclusive "Em refinamento (migrated)"). */
export const ehStatusEmRefinamento = (s: StatusJira) => {
  const f = faseDaColuna(s)
  return f ? f === 'refinamento' : s?.id === '10139' || normalizarStatus(s?.name).includes('REFINAMENTO')
}

/** Experimento em Em andamento propriamente dito (pela coluna; sem ela, id 3 ou o nome). */
export const ehStatusEmExecucao = (s: StatusJira) => {
  const f = faseDaColuna(s)
  return f ? f === 'execucao' : s?.id === '3' || normalizarStatus(s?.name) === 'EM ANDAMENTO'
}

/** Experimento em Em validação (pela coluna; sem ela, id 10204 ou o nome). */
export const ehStatusEmValidacao = (s: StatusJira) => {
  const f = faseDaColuna(s)
  return f ? f === 'validacao' : s?.id === '10204' || normalizarStatus(s?.name) === 'EM VALIDACAO'
}

/** A fase "Em andamento" de todos os reportes: Em refinamento + Em andamento + Em validação. */
export const ehStatusEmAndamento = (s: StatusJira) => ehStatusEmRefinamento(s) || ehStatusEmExecucao(s) || ehStatusEmValidacao(s)

/** Coluna do board de Experimentação que conta como "Em andamento" (pelo nome da coluna). */
export const ehColunaEmAndamento = (coluna: string | null | undefined) => {
  const c = normalizarStatus(coluna)
  return c.includes('REFINAMENTO') || c.includes('ANDAMENTO') || c.includes('VALIDA')
}
