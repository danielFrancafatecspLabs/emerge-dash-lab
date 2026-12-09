import { fetchDashboardRaw } from './jira'
import { buildDashboardData } from './mappers'
import { buildWeeklyData, statusIdsDeExploracao } from './weekly'
import { buildSemanalData, type SemanalData } from './semanal'
import { aplicarFiltrosSemanal, FILTROS_PADRAO, type FiltrosSemanal } from './semanal-filtros'

/**
 * Dados do deck do Comitê, da leitura diária do Jira, com os filtros de período e laboratório (lib/semanal-filtros.ts).
 * Sem o Jira (e sem leitura guardada), o erro sobe.
 */
export async function carregarSemanal(filtros: FiltrosSemanal = FILTROS_PADRAO): Promise<SemanalData> {
  const raw = await fetchDashboardRaw()
  const todos = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config)
  const data = aplicarFiltrosSemanal(todos, filtros, statusIdsDeExploracao(raw.board2735Config))
  const weekly = buildWeeklyData(data, raw.epicChangelogs, raw.board2735Config)
  return { ...buildSemanalData(data, weekly, raw.epicChangelogs), filtros }
}
