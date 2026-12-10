import { PortalPage } from '@/components/shell/PortalPage'
import ExploracaoClient from '@/components/exploracao/ExploracaoClient'
import { PainelExploracaoView, PortfolioExploracaoView } from '@/components/exploracao/VisoesExploracao'
import { JiraIndisponivel } from '@/components/jira/JiraIndisponivel'
import { fetchDashboardRaw } from '@/lib/jira'
import { buildDashboardData } from '@/lib/mappers'
import { montarPainelExploracao, type PainelExploracao } from '@/lib/exploracao/painel'
import { oportunidadesDeExemplo } from '@/lib/exploracao/exemplo'
import { resumirExploracao } from '@/lib/exploracao/modelo'

export const dynamic = 'force-dynamic'

export default async function ExploracaoPage() {
  const hoje = new Date()

  // Painel e portfólio: da leitura do Jira (as mesmas regras do deck Semanal).
  let painel: PainelExploracao | null = null
  let erro: string | null = null
  try {
    const raw = await fetchDashboardRaw()
    const data = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
    painel = montarPainelExploracao(data, raw.board2735Config, hoje)
  } catch (e) {
    erro = String(e)
  }
  const dataLabel = hoje.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

  // O Discovery Flow 2.0 ainda não tem fonte no Jira: essa parte usa a base ilustrativa (e avisa na tela).
  const oportunidades = oportunidadesDeExemplo(hoje)
  return (
    <PortalPage title="Exploração" description="Oportunidades em exploração no Jira e o Discovery Flow 2.0" refreshable>
      <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 pt-5 sm:px-6">
        {painel ? (
          <>
            <PainelExploracaoView p={painel} data={dataLabel} />
            <PortfolioExploracaoView p={painel} jiraUrl={process.env.JIRA_BASE_URL ?? null} />
          </>
        ) : (
          <div className="flex justify-center py-6"><JiraIndisponivel detalhe={erro} /></div>
        )}
      </div>
      <ExploracaoClient oportunidades={oportunidades} resumo={resumirExploracao(oportunidades, hoje)} hoje={hoje.toISOString()} ilustrativo />
    </PortalPage>
  )
}
