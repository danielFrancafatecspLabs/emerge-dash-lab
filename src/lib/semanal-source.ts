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
  const todos = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
  const ids = statusIdsDeExploracao(raw.board2735Config)
  const montar = (f: FiltrosSemanal) => {
    const data = aplicarFiltrosSemanal(todos, f, ids)
    return buildSemanalData(data, buildWeeklyData(data, raw.epicChangelogs, raw.board2735Config), raw.epicChangelogs)
  }
  // O período e o laboratório valem para o painel inteiro (topo, meio, métricas e listas).
  return { ...montar(filtros), filtros }
}
