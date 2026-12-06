/**
 * Visão do CDO: o funil de inovação quebrado pelas áreas da organização (beOn Labs, CRO, Hubs, Open Innovation,
 * Startups…). A área de cada Iniciativa vem do campo "Lab Responsável" / "Time Responsável" no Jira (o da própria
 * Iniciativa ou, sem ele, o primeiro dos experimentos). As áreas da estrutura do CDO aparecem sempre, mesmo sem
 * iniciativas no Jira; qualquer outra área preenchida no Jira entra como uma linha própria, sem agrupamento inventado.
 */

import { montarFunil, type FunilInovacao } from './funil'
import type { DashboardData, Iniciativa, JiraBoardConfiguration } from '@/lib/types'

export interface DefArea {
  id: string
  nome: string
  descricao: string
  cor: string
  /** Área da estrutura do CDO (aparece mesmo sem iniciativas). */
  cdo: boolean
}

/** As áreas da estrutura do CDO e como reconhecê-las no campo do Jira. */
export const AREAS_CDO: (DefArea & { regra: RegExp })[] = [
  { id: 'beon-labs', nome: 'beOn Labs', descricao: 'Laboratório de experimentação', cor: '#D31809', cdo: true, regra: /be\s*on/i },
  { id: 'cro', nome: 'CRO', descricao: 'Receita e negócios', cor: '#0F766E', cdo: true, regra: /\bcro\b/i },
  { id: 'hubs', nome: 'Hubs', descricao: 'Hubs de inovação e digitais', cor: '#2563EB', cdo: true, regra: /\bhubs?\b/i },
  { id: 'open-innovation', nome: 'Open Innovation', descricao: 'Inovação aberta e parcerias', cor: '#0891B2', cdo: true, regra: /open\s*innovation|inova[çc][ãa]o\s*aberta/i },
  { id: 'startups', nome: 'Startups', descricao: 'Startups e ICTs', cor: '#D97706', cdo: true, regra: /startup|\bicts?\b/i },
]

const OUTRAS_CORES = ['#475569', '#15803D', '#B45309', '#0E7490', '#9F1239', '#4D7C0F', '#1D4ED8', '#78716C']
export const SEM_AREA: DefArea = { id: 'sem-area', nome: 'Sem área definida', descricao: 'Lab Responsável vazio no Jira', cor: '#A8A29E', cdo: false }

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** O valor do Jira que define a área: o da Iniciativa ou, sem ele, o primeiro dos experimentos. */
export function campoDeArea(ini: Iniciativa): string | null {
  return [ini.timeResponsavel, ...ini.epics.map(e => e.timeResponsavel)].map(v => v?.trim()).find(Boolean) ?? null
}

/** A área de uma Iniciativa: uma das áreas do CDO quando o campo casa; senão, o próprio valor do Jira. */
export function areaDe(valor: string | null): { id: string; nome: string; cdo: boolean } {
  if (!valor) return { id: SEM_AREA.id, nome: SEM_AREA.nome, cdo: false }
  const cdo = AREAS_CDO.find(a => a.regra.test(valor))
  return cdo ? { id: cdo.id, nome: cdo.nome, cdo: true } : { id: `jira-${slug(valor)}`, nome: valor, cdo: false }
}

export interface AreaDoFunil extends DefArea {
  /** Valores do Jira que caíram nesta área. */
  valoresNoJira: string[]
  funil: FunilInovacao
}

export interface VisaoCdo {
  geral: FunilInovacao
  areas: AreaDoFunil[]
}

export function montarVisaoCdo(data: Pick<DashboardData, 'iniciativas'>, board?: JiraBoardConfiguration | null, hoje = new Date()): VisaoCdo {
  const grupos = new Map<string, { nome: string; cdo: boolean; iniciativas: Iniciativa[]; valores: Set<string> }>()
  for (const a of AREAS_CDO) grupos.set(a.id, { nome: a.nome, cdo: true, iniciativas: [], valores: new Set() })
  for (const ini of data.iniciativas) {
    const valor = campoDeArea(ini)
    const area = areaDe(valor)
    const g = grupos.get(area.id) ?? { nome: area.nome, cdo: area.cdo, iniciativas: [], valores: new Set<string>() }
    g.iniciativas.push(ini)
    if (valor) g.valores.add(valor)
    grupos.set(area.id, g)
  }

  const montadas = [...grupos.entries()].map(([id, g]) => ({ id, g, funil: montarFunil({ iniciativas: g.iniciativas }, board, hoje) }))
  const cdo = AREAS_CDO.map(a => montadas.find(m => m.id === a.id)!)
  const outras = montadas
    .filter(m => !m.g.cdo && m.id !== SEM_AREA.id)
    .sort((a, b) => b.funil.total.iniciativasAtivas - a.funil.total.iniciativasAtivas || a.g.nome.localeCompare(b.g.nome))
  const sem = montadas.find(m => m.id === SEM_AREA.id)

  const areas: AreaDoFunil[] = [
    ...cdo.map(m => {
      const def = AREAS_CDO.find(a => a.id === m.id)!
      return { id: def.id, nome: def.nome, descricao: def.descricao, cor: def.cor, cdo: true, valoresNoJira: [...m.g.valores].sort(), funil: m.funil }
    }),
    ...outras.map((m, i) => ({
      id: m.id, nome: m.g.nome, descricao: 'Área registrada no Jira', cor: OUTRAS_CORES[i % OUTRAS_CORES.length], cdo: false,
      valoresNoJira: [...m.g.valores].sort(), funil: m.funil,
    })),
    ...(sem && (sem.funil.total.iniciativasAtivas || sem.funil.canceladas) ? [{ ...SEM_AREA, valoresNoJira: [], funil: sem.funil }] : []),
  ]

  return { geral: montarFunil(data, board, hoje), areas }
}
