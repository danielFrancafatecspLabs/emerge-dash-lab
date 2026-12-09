// Benefício repetido: o mesmo experimento em vários épicos (ciclos, cópias) não pode somar duas vezes no benefício.
// Regra única, aplicada na montagem dos dados (buildDashboardData) — vale para todas as telas que falam de benefício.
//
// - Mesmo experimento: mesmo nome sem o marcador de ciclo ("Otimização de bateria — Ciclo 2" = "Otimização de
//   bateria"), ou mesma iniciativa-mãe com o mesmo valor de benefício (cópia).
// - No grupo, conta UM épico: o de maior benefício (empate: o não cancelado e, depois, o mais recente). Os outros com
//   benefício ficam com o valor zerado na conta, guardam o valor informado e apontam para o épico que conta.
// - Épico sem benefício no grupo não muda nada (não soma de qualquer forma).

import { normalizarStatus } from './regras'

export interface EpicComBeneficio {
  key: string
  nome: string
  parentKey?: string | null
  beneficioQuantitativo: number | null
  status?: { name?: string | null } | null
  criadoEm?: string | null
  /** Valor informado no Jira, quando o épico é um repetido (o beneficioQuantitativo dele fica null). */
  beneficioInformado?: number | null
  /** Chave do épico cujo benefício conta no lugar deste. */
  beneficioRepetidoDe?: string | null
}

/** Nome sem acento, caixa e marcador de ciclo: a chave de "mesmo experimento". */
export function nomeBaseDoExperimento(nome: string): string {
  return normalizarStatus(nome)
    .replace(/[([{]?\b(CICLO|CYCLE)\s*(\d+|[IVX]+)\b[)\]}]?/g, ' ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
}

const cancelado = (e: EpicComBeneficio) => /CANCEL|DESCONTINU/.test(normalizarStatus(e.status?.name))

/** Marca os épicos com benefício repetido (muta e devolve a mesma lista). */
export function marcarBeneficiosRepetidos<T extends EpicComBeneficio>(epics: T[]): T[] {
  const comBeneficio = epics.filter(e => (e.beneficioQuantitativo ?? 0) > 0)
  // União de grupos: pelo nome base e pela cópia (mesma mãe + mesmo valor).
  const pai = new Map<string, string>()
  const raiz = (k: string): string => { let r = k; while (pai.get(r) !== r) r = pai.get(r)!; return r }
  const unir = (a: string, b: string) => { const ra = raiz(a), rb = raiz(b); if (ra !== rb) pai.set(rb, ra) }
  for (const e of comBeneficio) pai.set(e.key, e.key)
  const porChave = new Map<string, string>()
  for (const e of comBeneficio) {
    const chaves = [`n:${nomeBaseDoExperimento(e.nome)}`]
    if (e.parentKey) chaves.push(`c:${e.parentKey}:${e.beneficioQuantitativo}`)
    for (const c of chaves) {
      const outro = porChave.get(c)
      if (outro) unir(outro, e.key)
      else porChave.set(c, e.key)
    }
  }
  const grupos = new Map<string, T[]>()
  for (const e of comBeneficio) {
    const g = grupos.get(raiz(e.key)) ?? []
    g.push(e); grupos.set(raiz(e.key), g)
  }
  for (const g of grupos.values()) {
    if (g.length < 2) continue
    const [conta, ...repetidos] = [...g].sort((a, b) =>
      (b.beneficioQuantitativo ?? 0) - (a.beneficioQuantitativo ?? 0)
      || Number(cancelado(a)) - Number(cancelado(b))
      || (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''))
    for (const r of repetidos) {
      r.beneficioInformado = r.beneficioQuantitativo
      r.beneficioQuantitativo = null
      r.beneficioRepetidoDe = conta.key
    }
  }
  return epics
}

/** Para quem lê os épicos crus do Jira (OKRs, Priorização): chave do épico repetido → chave do que conta. */
export function repetidosDoJira(epics: { key: string; fields: { summary?: string; status?: { name?: string }; created?: string; parent?: { key?: string } | null; customfield_30216?: number | null } }[]): Map<string, string> {
  const leves = marcarBeneficiosRepetidos(epics.map(e => ({
    key: e.key, nome: e.fields.summary ?? '', parentKey: e.fields.parent?.key ?? null,
    beneficioQuantitativo: e.fields.customfield_30216 ?? null, status: e.fields.status ?? null, criadoEm: e.fields.created ?? null,
  } as EpicComBeneficio)))
  return new Map(leves.filter(e => e.beneficioRepetidoDe).map(e => [e.key, e.beneficioRepetidoDe!]))
}
