import { PortalPage } from '@/components/shell/PortalPage'
import MapaDeMetricas from '@/components/metricas/MapaDeMetricas'
import { fetchDashboardRaw } from '@/lib/jira'
import { buildDashboardData } from '@/lib/mappers'
import { buildWeeklyData } from '@/lib/weekly'
import { experimentosDoSemanal, montarComparativo } from '@/lib/comparativo/montar'
import { montarPainelExploracao } from '@/lib/exploracao/painel'
import { valoresDasMetricas, type ValorMetrica } from '@/lib/metricas/valores'

export const dynamic = 'force-dynamic'
export const maxDuration = 60 // os históricos dos dois boards levam alguns segundos

export default async function MetricasPage() {
  // As definições não dependem do Jira; os valores, sim (sem o Jira, o mapa mostra só as definições).
  let valores: Record<string, ValorMetrica> | null = null
  const agora = new Date()
  try {
    const raw = await fetchDashboardRaw()
    const data = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
    const weekly = buildWeeklyData(data, raw.epicChangelogs, raw.board2735Config)
    const comparativo = montarComparativo({ ...raw, experimentos: experimentosDoSemanal(data, weekly) }, agora)
    const painel = montarPainelExploracao(data, raw.board2735Config, agora)
    valores = valoresDasMetricas({ data, weekly, comparativo, painel })
  } catch {
    valores = null
  }
  return (
    <PortalPage title="Mapa de Métricas" description="Todas as métricas de experimentação: o que medem, como se compõem e como são calculadas" refreshable>
      <MapaDeMetricas valores={valores} lidoEm={valores ? agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : null} />
    </PortalPage>
  )
}
