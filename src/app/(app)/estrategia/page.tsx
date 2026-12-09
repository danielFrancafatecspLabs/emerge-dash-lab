import { fetchDashboardRaw } from '@/lib/jira'
import { talvezRodarAgenteAnalitico } from '@/lib/analytics/agente'
import { buildDashboardData, buildMonitoramentoData } from '@/lib/mappers'
import { classifyPortfolios, estadoDaClassificacao } from '@/lib/portfolio-classifier'
import { classifySegmentos } from '@/lib/segmento-classifier'
import EstrategiaClient from '@/components/dashboard/EstrategiaClient'
import { statusIdsDeExploracao } from '@/lib/weekly'
import type { MonitoramentoData } from '@/lib/types'
import { PortalDataError } from '@/components/shell/PortalDataError'

export const dynamic = 'force-dynamic'
export const revalidate = 300
export const maxDuration = 60 // 60 segundos para acomodar fetch de changelogs

export default async function PortfolioPage() {
  let data
  let monitoramento
  let idsExploracao: string[] | undefined
  let error: string | null = null

  try {
    const raw = await fetchDashboardRaw()
    const epicInputs = raw.epics.map(e => ({
      key: e.key,
      summary: e.fields.summary,
      dominio: e.fields.customfield_11987?.value ?? null,
    }))
    const segmentoInputs = raw.epics.map(e => ({
      key: e.key,
      summary: e.fields.summary,
      dominio: e.fields.customfield_11987?.value ?? null,
    }))
    const [classification, segmentoClassification] = await Promise.all([
      classifyPortfolios(epicInputs),
      classifySegmentos(segmentoInputs),
    ])
    data = buildDashboardData(raw.iniciativas, raw.epics, classification, segmentoClassification, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
    monitoramento = buildMonitoramentoData(data)
    // Os mesmos status de exploração do Semanal, para o benefício potencial bater entre as abas.
    idsExploracao = statusIdsDeExploracao(raw.board2735Config)
    // Agente de analytics: confere em segundo plano se as visões batem entre si (não segura a página).
    talvezRodarAgenteAnalitico()
  } catch (e) {
    error = String(e)
  }

  if (error || !data || !monitoramento) {
    return <PortalDataError title="Estratégia" error={error} />
  }

  // Benefício validado: lista fixa em lib/estrategia/validados.ts (ainda sem fonte no Jira).
  return <EstrategiaClient data={data} monitoramento={monitoramento} jiraUrl={process.env.JIRA_BASE_URL ?? null} classificacao={estadoDaClassificacao()} idsExploracao={idsExploracao} />
}
