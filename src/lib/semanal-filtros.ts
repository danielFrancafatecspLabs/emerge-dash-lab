// Filtros da Semanal: período e laboratório. Valem para o deck inteiro (tela e PPTX) e aparecem no cabeçalho do
// Painel de experimentos, ao lado da data.
//
// - Período: a regra da Estratégia (lib/estrategia/resultados.ts, epicNoPeriodo). O experimento conta no período em
//   que foi concluído ou cancelado; em aberto, no período em que foi criado. As iniciativas são as dos experimentos do
//   período (sem experimento, pela data de criação).
// - Laboratório: o Lab Responsável do experimento (épico) ou, vazio, o da iniciativa-mãe (já propagado na montagem
//   dos dados, lib/mappers.ts). A iniciativa é do laboratório pelo próprio campo ou pelos experimentos dela.
//   "beOn Labs + Áreas de Negócio" soma ao beOn Labs as iniciativas com Lab Responsável = "Área de Negócio" no Jira:
//   a área conduz o experimento e o beOn Labs dá o apoio técnico. As quatro opções usam o mesmo campo, então os
//   números fecham entre si: beOn + Áreas = só beOn + as de Área de Negócio; todos = só beOn + todos exceto o beOn.

import type { DashboardData, Iniciativa } from './types'
import type { PeriodoFiltro } from './periodo-filter'
import { filtrarDashboardData } from './estrategia/resultados'

export type PeriodoSemanal = 'tudo' | '2025-1' | '2025-2' | '2026-1' | '2026-2' | '2025' | '2026'
export type LabSemanal = 'todos' | 'beon' | 'beon-areas' | 'outros'

export const PERIODOS_SEMANAL: { id: PeriodoSemanal; label: string; valor: PeriodoFiltro }[] = [
  { id: 'tudo', label: 'Todo o período', valor: { tipo: 'tudo' } },
  { id: '2025-1', label: '1º semestre de 2025', valor: { tipo: 'semestre', ano: 2025, semestre: 1 } },
  { id: '2025-2', label: '2º semestre de 2025', valor: { tipo: 'semestre', ano: 2025, semestre: 2 } },
  { id: '2026-1', label: '1º semestre de 2026', valor: { tipo: 'semestre', ano: 2026, semestre: 1 } },
  { id: '2026-2', label: '2º semestre de 2026', valor: { tipo: 'semestre', ano: 2026, semestre: 2 } },
  { id: '2025', label: '2025 inteiro', valor: { tipo: 'ano', ano: 2025 } },
  { id: '2026', label: '2026 inteiro', valor: { tipo: 'ano', ano: 2026 } },
]

export const LABS_SEMANAL: { id: LabSemanal; label: string; descricao: string }[] = [
  { id: 'todos', label: 'Todos os laboratórios', descricao: 'Visão de governança: todos os laboratórios' },
  { id: 'beon', label: 'Só o beOn Labs', descricao: 'Visão do beOn Labs: só os experimentos com o beOn Labs como laboratório responsável' },
  { id: 'beon-areas', label: 'beOn Labs + Áreas de Negócio', descricao: 'O beOn Labs e os experimentos conduzidos pelas áreas de negócio com apoio técnico do beOn Labs (Lab Responsável = Área de Negócio)' },
  { id: 'outros', label: 'Todos, exceto o beOn Labs', descricao: 'Os demais laboratórios e os experimentos sem laboratório responsável' },
]

export interface FiltrosSemanal { periodo: PeriodoSemanal; lab: LabSemanal }

export const FILTROS_PADRAO: FiltrosSemanal = { periodo: 'tudo', lab: 'todos' }

/** Lê os filtros da URL (?periodo=2025-1&lab=beon); o que não reconhece volta ao padrão. */
export function lerFiltrosSemanal(params: URLSearchParams): FiltrosSemanal {
  const periodo = PERIODOS_SEMANAL.find(p => p.id === params.get('periodo'))?.id ?? FILTROS_PADRAO.periodo
  const lab = LABS_SEMANAL.find(l => l.id === params.get('lab'))?.id ?? FILTROS_PADRAO.lab
  return { periodo, lab }
}

export function filtrosNaUrl(f: FiltrosSemanal): string {
  const q = new URLSearchParams()
  if (f.periodo !== FILTROS_PADRAO.periodo) q.set('periodo', f.periodo)
  if (f.lab !== FILTROS_PADRAO.lab) q.set('lab', f.lab)
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const filtroAtivo = (f: FiltrosSemanal) => f.periodo !== FILTROS_PADRAO.periodo || f.lab !== FILTROS_PADRAO.lab

export const rotuloPeriodo = (id: PeriodoSemanal) => PERIODOS_SEMANAL.find(p => p.id === id)!.label
export const rotuloLab = (id: LabSemanal) => LABS_SEMANAL.find(l => l.id === id)!.label

/** O laboratório é o beOn Labs? (aceita as grafias do Jira: "Beon Labs", "BeOn Labs - TI", "BeonLabs"...) */
export function ehBeonLabs(lab: string | null | undefined): boolean {
  return (lab ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '').startsWith('BEONLABS')
}

/** Lab Responsável = "Área de Negócio": a área conduz e o beOn Labs apoia tecnicamente. */
export function ehAreaDeNegocio(lab: string | null | undefined): boolean {
  return (lab ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '') === 'AREADENEGOCIO'
}

/** O laboratório (Lab Responsável) entra na opção escolhida? */
export function labNaOpcao(lab: string | null | undefined, opcao: LabSemanal): boolean {
  switch (opcao) {
    case 'todos': return true
    case 'beon': return ehBeonLabs(lab)
    case 'beon-areas': return ehBeonLabs(lab) || ehAreaDeNegocio(lab)
    case 'outros': return !ehBeonLabs(lab)
  }
}

/** Só os experimentos (e iniciativas) do laboratório escolhido: a mesma regra na Semanal e na Estratégia. */
export function filtrarPorLaboratorio(data: DashboardData, lab: LabSemanal): DashboardData {
  if (lab === 'todos') return data
  const quer = (l: string | null | undefined) => labNaOpcao(l, lab)
  const allEpics = data.allEpics.filter(e => quer(e.timeResponsavel))
  const ficam = new Set(allEpics.map(e => e.key))
  // A iniciativa fica pelo próprio Lab Responsável ou por algum experimento dela que ficou.
  const ficaIni = (i: Iniciativa) => (lab === 'outros'
    ? !(ehBeonLabs(i.timeResponsavel) || i.epics.some(e => ehBeonLabs(e.timeResponsavel)))
    : quer(i.timeResponsavel) || i.epics.some(e => ficam.has(e.key)))
  const iniciativas = data.iniciativas.filter(ficaIni).map(i => ({ ...i, epics: i.epics.filter(e => ficam.has(e.key)) }))
  return { ...data, allEpics, iniciativas }
}

/** O DashboardData com os filtros da Semanal aplicados (sem filtro, o mesmo objeto). */
export function aplicarFiltrosSemanal(data: DashboardData, f: FiltrosSemanal, idsExploracao?: string[]): DashboardData {
  if (!filtroAtivo(f)) return data
  const periodo = PERIODOS_SEMANAL.find(p => p.id === f.periodo)!.valor
  return filtrarDashboardData(filtrarPorLaboratorio(data, f.lab), periodo, idsExploracao)
}

/** Legenda do total no Painel de experimentos, conforme o laboratório. */
export function legendaDoTotal(f?: FiltrosSemanal): string {
  if (f?.lab === 'beon') return 'experimentos do beOn Labs'
  if (f?.lab === 'beon-areas') return 'experimentos do beOn Labs e das áreas de negócio'
  if (f?.lab === 'outros') return 'experimentos dos demais labs'
  return 'experimentos no beOn Labs'
}

