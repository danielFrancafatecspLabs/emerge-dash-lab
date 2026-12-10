import { fetchDashboardRaw } from './jira'
import { buildDashboardData } from './mappers'
import { buildWeeklyData, statusIdsDeExploracao } from './weekly'
import { buildSemanalData, type SemanalData } from './semanal'
import { aplicarFiltrosSemanal, FILTROS_PADRAO, PERIODOS_SEMANAL, type FiltrosSemanal } from './semanal-filtros'
import { isDataNoPeriodo } from './periodo-filter'
import type { AtivosDeAntes } from './semanal'

/**
 * Dados do deck do Comitê, da leitura diária do Jira, com os filtros de período e laboratório (lib/semanal-filtros.ts).
 * Sem o Jira (e sem leitura guardada), o erro sobe.
 */
export async function carregarSemanal(filtros: FiltrosSemanal = FILTROS_PADRAO): Promise<SemanalData> {
  const raw = await fetchDashboardRaw()
  const todos = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
  const ids = statusIdsDeExploracao(raw.board2735Config)
  const montar = (f: FiltrosSemanal, ativosDeAntes?: AtivosDeAntes) => {
    const data = aplicarFiltrosSemanal(todos, f, ids)
    return buildSemanalData(data, buildWeeklyData(data, raw.epicChangelogs, raw.board2735Config), raw.epicChangelogs, ativosDeAntes)
  }
  // O período e o laboratório valem para o painel inteiro (topo, meio, métricas e listas). Exceção dos cartões
  // Exploração, Experimentação e Piloto num período que inclui hoje: o que está ativo hoje no board e foi criado antes
  // também entra, sem o valor (AtivosDeAntes em lib/semanal.ts).
  const periodo = PERIODOS_SEMANAL.find(p => p.id === filtros.periodo)!.valor
  let ativosDeAntes: AtivosDeAntes | undefined
  if (periodo.tipo !== 'tudo' && isDataNoPeriodo(new Date().toISOString(), periodo)) {
    const hoje = montar({ periodo: 'tudo', lab: filtros.lab })
    const rows = (id: 'backlog' | 'andamento' | 'aguardando' | 'piloto') => hoje.secoes.find(s => s.id === id)?.rows ?? []
    ativosDeAntes = { rows: { backlog: rows('backlog'), andamento: rows('andamento'), aguardando: rows('aguardando'), piloto: rows('piloto') }, itens: hoje.detalhes?.itens ?? {} }
  }
  return { ...montar(filtros, ativosDeAntes), filtros }
}
